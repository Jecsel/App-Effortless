import axios from 'axios';
import { storage } from '../storage';
import { InsertWebhookLog, WebhookLog, Meeting, Transcript } from '@shared/schema';
import { config } from '../config/environment';

export interface WebhookPayload {
  clientName: string;
  clientEmail: string;
  clientMobile: string;
  clientGhlContactId?: string;
  clientMeetingId?: string;
  clientMeetingTitle?: string;
  clientMeetingDate?: string;
  clientMeetingParticipants?: string;
  zoomTranscript: string;
}

export interface WebhookResponse {
  success: boolean;
  conversationId?: string;
  chatUrl?: string;
  message?: string;
  error?: string;
}

export class WebhookService {
  private webhookUrl: string;
  
  constructor(webhookUrl?: string) {
    // Detect environment and use appropriate CRO Bot URL
    if (webhookUrl) {
      // Use provided URL if specified
      this.webhookUrl = webhookUrl;
    } else if (process.env.CRO_BOT_WEBHOOK_URL) {
      // Use environment variable if set
      this.webhookUrl = process.env.CRO_BOT_WEBHOOK_URL;
    } else {
      // Auto-detect based on environment
      if (config.isProduction) {
        // Production CRO Bot URL
        this.webhookUrl = 'https://effortless-cro.replit.app/api/webhook';
        console.log('[WebhookService] Using PRODUCTION CRO Bot URL:', this.webhookUrl);
      } else {
        // Development CRO Bot URL
        this.webhookUrl = 'https://b010f67a-b664-41dc-91f6-d86dada3264e-00-ts26z1sfrgm.worf.replit.dev/api/webhook';
        console.log('[WebhookService] Using DEVELOPMENT CRO Bot URL:', this.webhookUrl);
      }
    }
    
    console.log('[WebhookService] Initialized with URL:', this.webhookUrl);
    console.log('[WebhookService] Environment:', config.isProduction ? 'PRODUCTION' : 'DEVELOPMENT');
  }
  
  /**
   * Format meeting data into webhook payload
   */
  async formatMeetingPayload(meeting: Meeting, transcript: Transcript): Promise<WebhookPayload> {
    // Extract participant information
    const participants = meeting.participants as Array<{name: string, email?: string}>;
    const primaryParticipant = participants[0] || { name: 'Unknown', email: '' };
    
    // Format participants list
    const participantsList = participants
      .map(p => p.name)
      .join(', ');
    
    // Format transcript text
    let transcriptText = '';
    if (transcript.rawText) {
      transcriptText = transcript.rawText;
    } else if (transcript.content && Array.isArray(transcript.content)) {
      // Format from structured content if rawText not available
      const content = transcript.content as Array<{speaker: string; text: string; timestamp?: string}>;
      transcriptText = content
        .map(entry => `${entry.speaker}: ${entry.text}`)
        .join('\n\n');
    }
    
    // Get GHL contact if available
    let ghlContactId: string | undefined;
    if (meeting.ghlContactId) {
      const ghlContact = await storage.getGhlContactById(meeting.ghlContactId);
      if (ghlContact?.ghlContactId) {
        ghlContactId = ghlContact.ghlContactId;
      }
    }
    
    const payload: WebhookPayload = {
      clientName: primaryParticipant.name,
      clientEmail: primaryParticipant.email || 'unknown@example.com',
      clientMobile: '+1-000-000-0000', // Default phone since we don't track it
      clientGhlContactId: ghlContactId,
      clientMeetingId: meeting.zoomMeetingId || `app-eva-${meeting.id}`,
      clientMeetingTitle: meeting.title,
      clientMeetingDate: meeting.startTime?.toISOString(),
      clientMeetingParticipants: participantsList,
      zoomTranscript: transcriptText
    };
    
    return payload;
  }
  
  /**
   * Send meeting transcript to webhook
   */
  async sendMeetingToWebhook(meetingId: number): Promise<WebhookLog> {
    // Get meeting and transcript
    const meeting = await storage.getMeetingById(meetingId);
    if (!meeting) {
      throw new Error(`Meeting ${meetingId} not found`);
    }
    
    const transcript = await storage.getTranscriptByMeetingId(meetingId);
    if (!transcript) {
      throw new Error(`Transcript for meeting ${meetingId} not found`);
    }
    
    // Format the payload
    const payload = await this.formatMeetingPayload(meeting, transcript);
    
    // Create initial log entry
    const webhookLog = await storage.createWebhookLog({
      meetingId: meetingId,
      webhookUrl: this.webhookUrl,
      requestPayload: payload,
      status: 'pending',
      retryCount: 0
    } as InsertWebhookLog);
    
    try {
      // Send the webhook
      const startTime = new Date();
      // Use longer timeout for development environment
      const timeout = config.isProduction ? 30000 : 60000; // 30s for prod, 60s for dev
      console.log(`[WebhookService] Sending webhook with ${timeout/1000}s timeout to:`, this.webhookUrl);
      
      const response = await axios.post<WebhookResponse>(this.webhookUrl, payload, {
        timeout: timeout,
        headers: {
          'Content-Type': 'application/json'
        }
      });
      
      // Update log with successful response
      const updatedLog = await storage.updateWebhookLog(webhookLog.id, {
        status: 'success',
        statusCode: response.status,
        responseData: response.data,
        sentAt: startTime,
        responseReceivedAt: new Date(),
        updatedAt: new Date()
      });
      
      console.log(`[WebhookService] Successfully sent meeting ${meetingId} to webhook. Conversation ID: ${response.data.conversationId}`);
      return updatedLog || webhookLog;
      
    } catch (error: any) {
      // Determine error type for better messaging
      let errorMessage = error.response?.data?.error || error.message || 'Unknown error';
      const statusCode = error.response?.status;
      
      // Provide more specific error messages
      if (error.code === 'ECONNABORTED' || errorMessage.includes('timeout')) {
        errorMessage = `Request timeout after ${config.isProduction ? 30 : 60} seconds. The CRO Bot may be processing the request slowly.`;
        console.error('[WebhookService] Timeout sending to webhook:', this.webhookUrl);
      } else if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
        errorMessage = `Cannot connect to CRO Bot at ${this.webhookUrl}. Please check if the service is running.`;
        console.error('[WebhookService] Connection failed to webhook:', this.webhookUrl);
      } else {
        console.error(`[WebhookService] Failed to send meeting ${meetingId} to webhook:`, errorMessage);
      }
      
      const updatedLog = await storage.updateWebhookLog(webhookLog.id, {
        status: 'failed',
        statusCode: statusCode,
        errorMessage: errorMessage,
        responseData: error.response?.data,
        sentAt: new Date(),
        updatedAt: new Date()
      });
      
      throw new Error(`Failed to send webhook: ${errorMessage}`);
    }
  }
  
  /**
   * Retry a failed webhook
   */
  async retryWebhook(webhookLogId: number): Promise<WebhookLog> {
    const webhookLog = await storage.getWebhookLogById(webhookLogId);
    if (!webhookLog) {
      throw new Error(`Webhook log ${webhookLogId} not found`);
    }
    
    if (webhookLog.status === 'success') {
      throw new Error('Cannot retry successful webhook');
    }
    
    // Update retry count
    await storage.updateWebhookLog(webhookLogId, {
      retryCount: (webhookLog.retryCount || 0) + 1,
      status: 'retrying',
      updatedAt: new Date()
    });
    
    try {
      // Resend the webhook
      const startTime = new Date();
      // Use longer timeout for development environment
      const timeout = config.isProduction ? 30000 : 60000; // 30s for prod, 60s for dev
      console.log(`[WebhookService] Retrying webhook with ${timeout/1000}s timeout to:`, webhookLog.webhookUrl);
      
      const response = await axios.post<WebhookResponse>(
        webhookLog.webhookUrl,
        webhookLog.requestPayload,
        {
          timeout: timeout,
          headers: {
            'Content-Type': 'application/json'
          }
        }
      );
      
      // Update log with successful response
      const updatedLog = await storage.updateWebhookLog(webhookLogId, {
        status: 'success',
        statusCode: response.status,
        responseData: response.data,
        sentAt: startTime,
        responseReceivedAt: new Date(),
        updatedAt: new Date()
      });
      
      console.log(`[WebhookService] Successfully retried webhook ${webhookLogId}. Conversation ID: ${response.data.conversationId}`);
      return updatedLog || webhookLog;
      
    } catch (error: any) {
      // Update log with error
      const errorMessage = error.response?.data?.error || error.message || 'Unknown error';
      const statusCode = error.response?.status;
      
      const updatedLog = await storage.updateWebhookLog(webhookLogId, {
        status: 'failed',
        statusCode: statusCode,
        errorMessage: errorMessage,
        responseData: error.response?.data,
        updatedAt: new Date()
      });
      
      console.error(`[WebhookService] Failed to retry webhook ${webhookLogId}:`, errorMessage);
      throw new Error(`Failed to retry webhook: ${errorMessage}`);
    }
  }
}

// Export singleton instance
export const webhookService = new WebhookService();