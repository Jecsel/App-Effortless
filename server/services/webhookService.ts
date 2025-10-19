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
  constructor() {
    // Log initialization
    console.log('[WebhookService] Initialized. Environment detection will be based on request host.');
    console.log('[WebhookService] CRO_BOT_ENV override:', process.env.CRO_BOT_ENV || 'not set');
  }
  
  /**
   * Format meeting data into webhook payload
   */
  async formatMeetingPayload(meeting: Meeting, transcript: Transcript): Promise<WebhookPayload> {
    // Extract participant information
    const participants = meeting.participants as Array<{name: string, email?: string}>;
    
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
    
    // Initialize client data with defaults - DON'T use first participant
    let clientName = 'Unknown';
    let clientEmail = 'unknown@example.com';
    let clientMobile = '+1-000-000-0000'; // Default phone
    let ghlContactId: string | undefined;
    
    // Try to extract client name from meeting title first
    // Pattern: "TradieVA Process Discovery / Extraction Session - Andrew Mitchell"
    const titleMatch = meeting.title.match(/[-–]\s*(.+?)(?:\s*[-–]|$)/);
    if (titleMatch) {
      const extractedName = titleMatch[1].trim();
      console.log(`[WebhookService] Extracted client name from title: ${extractedName}`);
      clientName = extractedName;
      
      // Try to find matching participant by name
      const matchingParticipant = participants.find(p => {
        const pName = p.name.toLowerCase();
        const extractedLower = extractedName.toLowerCase();
        return pName.includes(extractedLower) || extractedLower.includes(pName);
      });
      
      if (matchingParticipant) {
        console.log(`[WebhookService] Found matching participant: ${matchingParticipant.name}`);
        if (matchingParticipant.email) {
          clientEmail = matchingParticipant.email;
        }
      }
    }
    
    // Try to get complete client data from multiple sources
    console.log(`[WebhookService] Fetching client data for meeting ${meeting.id}`);
    
    // 1. Try to get data from GHL contact - but DON'T override the client name from title
    if (meeting.ghlContactId) {
      const ghlContact = await storage.getGhlContactById(meeting.ghlContactId);
      if (ghlContact) {
        console.log(`[WebhookService] Found GHL contact: ${ghlContact.ghlContactId}`);
        ghlContactId = ghlContact.ghlContactId;
        
        // Only override name if we couldn't extract it from title
        if (clientName === 'Unknown' && (ghlContact.firstName || ghlContact.lastName)) {
          clientName = `${ghlContact.firstName || ''} ${ghlContact.lastName || ''}`.trim();
        }
        // Always use GHL email/phone if available
        if (ghlContact.email) {
          clientEmail = ghlContact.email;
        }
        if (ghlContact.phone) {
          clientMobile = ghlContact.phone;
          console.log(`[WebhookService] Using phone from GHL contact: ${clientMobile}`);
        }
      }
    }
    
    // 2. Try to get data from workflow submission if mobile is still default
    if (clientMobile === '+1-000-000-0000' || !ghlContactId) {
      try {
        // Import schema at runtime to avoid circular dependencies
        const { sharedAnalysisWorkflowSubmissions, analysisShareLinks } = await import('../../shared/schema');
        const { db } = await import('../db');
        const { eq, and } = await import('drizzle-orm');
        
        // Find workflow submission for this meeting
        const submission = await db
          .select({
            fullName: sharedAnalysisWorkflowSubmissions.fullName,
            email: sharedAnalysisWorkflowSubmissions.email,
            mobile: sharedAnalysisWorkflowSubmissions.mobile,
          })
          .from(sharedAnalysisWorkflowSubmissions)
          .innerJoin(
            analysisShareLinks,
            eq(sharedAnalysisWorkflowSubmissions.shareToken, analysisShareLinks.shareToken)
          )
          .where(eq(analysisShareLinks.meetingId, meeting.id))
          .limit(1);
        
        if (submission.length > 0) {
          const workflowData = submission[0];
          console.log(`[WebhookService] Found workflow submission for meeting ${meeting.id}`);
          
          // Only use workflow data if not already set from better sources
          if (workflowData.fullName && clientName === 'Unknown') {
            clientName = workflowData.fullName;
          }
          if (workflowData.email && clientEmail === 'unknown@example.com') {
            clientEmail = workflowData.email;
          }
          if (workflowData.mobile && clientMobile === '+1-000-000-0000') {
            clientMobile = workflowData.mobile;
            console.log(`[WebhookService] Using mobile from workflow submission: ${clientMobile}`);
          }
        }
      } catch (error) {
        console.error(`[WebhookService] Error fetching workflow submission:`, error);
      }
    }
    
    // 3. Try to get GHL contact ID by name or email if not found yet
    if (!ghlContactId) {
      try {
        const { ghlContacts } = await import('../../shared/schema');
        const { db } = await import('../db');
        const { eq, or, and, ilike, sql } = await import('drizzle-orm');
        
        // First try by email if we have one
        if (clientEmail !== 'unknown@example.com') {
          const contactByEmail = await db
            .select({
              ghlContactId: ghlContacts.ghlContactId,
              phone: ghlContacts.phone,
              firstName: ghlContacts.firstName,
              lastName: ghlContacts.lastName,
              email: ghlContacts.email,
            })
            .from(ghlContacts)
            .where(eq(ghlContacts.email, clientEmail))
            .limit(1);
          
          if (contactByEmail.length > 0) {
            ghlContactId = contactByEmail[0].ghlContactId;
            console.log(`[WebhookService] Found GHL contact ID by email: ${ghlContactId}`);
            
            // Also get phone if still default
            if (contactByEmail[0].phone && clientMobile === '+1-000-000-0000') {
              clientMobile = contactByEmail[0].phone;
              console.log(`[WebhookService] Using phone from GHL contact (by email): ${clientMobile}`);
            }
          }
        }
        
        // If still no match and we have a name from title, try to find by name
        if (!ghlContactId && clientName !== 'Unknown') {
          // Parse the name to try different combinations
          const nameParts = clientName.split(' ');
          const firstName = nameParts[0];
          const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : '';
          
          console.log(`[WebhookService] Searching for GHL contact by name: ${firstName} ${lastName}`);
          
          const contactByName = await db
            .select({
              ghlContactId: ghlContacts.ghlContactId,
              phone: ghlContacts.phone,
              email: ghlContacts.email,
              firstName: ghlContacts.firstName,
              lastName: ghlContacts.lastName,
            })
            .from(ghlContacts)
            .where(
              or(
                and(
                  firstName ? ilike(ghlContacts.firstName, firstName) : sql`false`,
                  lastName ? ilike(ghlContacts.lastName, lastName) : sql`false`
                ),
                // Also try full name match in either field
                ilike(ghlContacts.firstName, clientName),
                ilike(ghlContacts.lastName, clientName),
                // Try concatenated name
                sql`LOWER(CONCAT(${ghlContacts.firstName}, ' ', ${ghlContacts.lastName})) = ${clientName.toLowerCase()}`
              )
            )
            .limit(1);
          
          if (contactByName.length > 0) {
            const contact = contactByName[0];
            ghlContactId = contact.ghlContactId;
            console.log(`[WebhookService] Found GHL contact by name: ${ghlContactId} (${contact.firstName} ${contact.lastName})`);
            
            // Update email/phone if not already set
            if (contact.email && clientEmail === 'unknown@example.com') {
              clientEmail = contact.email;
            }
            if (contact.phone && clientMobile === '+1-000-000-0000') {
              clientMobile = contact.phone;
              console.log(`[WebhookService] Using phone from GHL contact (by name): ${clientMobile}`);
            }
          }
        }
      } catch (error) {
        console.error(`[WebhookService] Error looking up GHL contact:`, error);
      }
    }
    
    // Log final client data for debugging
    console.log(`[WebhookService] Final client data for webhook:`, {
      clientName,
      clientEmail,
      clientMobile,
      clientGhlContactId: ghlContactId,
      meetingId: meeting.id,
      meetingTitle: meeting.title
    });
    
    const payload: WebhookPayload = {
      clientName,
      clientEmail,
      clientMobile,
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
   * Determine if we're in development based on the host
   */
  private isDevelopmentHost(host?: string): boolean {
    if (!host) return !config.isProduction;
    
    // Check for development indicators in the host
    const devIndicators = [
      '.replit.dev',      // Replit development domains
      'localhost',        // Local development
      '127.0.0.1',       // Local IP
      ':5000',           // Development port
      ':3000'            // Alternative dev port
    ];
    
    return devIndicators.some(indicator => host.includes(indicator));
  }
  
  /**
   * Get the appropriate webhook URL based on the environment
   */
  private getWebhookUrl(host?: string): string {
    // First check for environment variable override
    if (process.env.CRO_BOT_ENV === 'development') {
      return 'https://b010f67a-b664-41dc-91f6-d86dada3264e-00-ts26z1sfrgm.worf.replit.dev/api/webhook';
    }
    if (process.env.CRO_BOT_ENV === 'production') {
      return 'https://effortless-cro.replit.app/api/webhook';
    }
    
    // Check if CRO_BOT_WEBHOOK_URL is explicitly set
    if (process.env.CRO_BOT_WEBHOOK_URL) {
      return process.env.CRO_BOT_WEBHOOK_URL;
    }
    
    // Determine based on host
    const isDev = this.isDevelopmentHost(host);
    
    if (isDev) {
      console.log(`[WebhookService] Detected DEVELOPMENT environment from host: ${host}`);
      return 'https://b010f67a-b664-41dc-91f6-d86dada3264e-00-ts26z1sfrgm.worf.replit.dev/api/webhook';
    } else {
      console.log(`[WebhookService] Detected PRODUCTION environment from host: ${host}`);
      return 'https://effortless-cro.replit.app/api/webhook';
    }
  }
  
  /**
   * Send meeting transcript to webhook
   */
  async sendMeetingToWebhook(meetingId: number, host?: string): Promise<WebhookLog> {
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
    
    // Determine the webhook URL based on the host
    const webhookUrl = this.getWebhookUrl(host);
    
    // Create initial log entry
    const webhookLog = await storage.createWebhookLog({
      meetingId: meetingId,
      webhookUrl: webhookUrl,
      requestPayload: payload,
      status: 'pending',
      retryCount: 0
    } as InsertWebhookLog);
    
    try {
      // Send the webhook
      const startTime = new Date();
      // Use longer timeout for development environment
      const isDev = this.isDevelopmentHost(host);
      const timeout = isDev ? 60000 : 30000; // 60s for dev, 30s for prod
      console.log(`[WebhookService] Sending webhook with ${timeout/1000}s timeout to:`, webhookUrl);
      
      const response = await axios.post<WebhookResponse>(webhookUrl, payload, {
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
        const isDev = this.isDevelopmentHost(host);
        errorMessage = `Request timeout after ${isDev ? 60 : 30} seconds. The CRO Bot may be processing the request slowly.`;
        console.error('[WebhookService] Timeout sending to webhook:', webhookUrl);
      } else if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
        errorMessage = `Cannot connect to CRO Bot at ${webhookUrl}. Please check if the service is running.`;
        console.error('[WebhookService] Connection failed to webhook:', webhookUrl);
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
  async retryWebhook(webhookLogId: number, host?: string): Promise<WebhookLog> {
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
      // Determine the webhook URL based on the host (may differ from original)
      const webhookUrl = this.getWebhookUrl(host);
      // Use longer timeout for development environment
      const isDev = this.isDevelopmentHost(host);
      const timeout = isDev ? 60000 : 30000; // 60s for dev, 30s for prod
      console.log(`[WebhookService] Retrying webhook with ${timeout/1000}s timeout to:`, webhookUrl);
      
      const response = await axios.post<WebhookResponse>(
        webhookUrl,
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