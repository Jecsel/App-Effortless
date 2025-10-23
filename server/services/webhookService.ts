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
    
    // Initialize client data with defaults
    let clientName = 'Unknown';
    let clientEmail = 'unknown@example.com';
    let clientMobile = '+1-000-000-0000'; // Default phone
    let ghlContactId: string | undefined;
    
    console.log(`[WebhookService] Starting client identification for meeting ${meeting.id}`);
    
    // AUTO-MATCH CHECK: If no meeting_client_links exist, try auto-matching first
    try {
      const { db } = await import('../db');
      const { sql } = await import('drizzle-orm');
      
      // Check if meeting has any client links
      const linkCheck = await db.execute(sql`
        SELECT COUNT(*) as count 
        FROM meeting_client_links 
        WHERE meeting_id = ${meeting.id}
      `);
      
      const linkCount = parseInt(linkCheck.rows[0]?.count || '0');
      
      if (linkCount === 0) {
        console.log(`[WebhookService] No client links found for meeting ${meeting.id}, attempting auto-match...`);
        
        try {
          const { autoMatcher } = await import('../services/autoMatcher');
          const matchResult = await autoMatcher.matchMeetingById(meeting.id);
          
          if (matchResult.success) {
            console.log(`✅ [WebhookService] Auto-matched meeting ${meeting.id} to contact ${matchResult.contactId} (${matchResult.confidenceScore}% confidence)`);
          } else {
            console.log(`⚠️ [WebhookService] Could not auto-match meeting ${meeting.id}: ${matchResult.error}`);
          }
        } catch (matchError) {
          console.error(`❌ [WebhookService] Error auto-matching meeting ${meeting.id}:`, matchError);
        }
      }
    } catch (error) {
      console.error(`[WebhookService] Error checking for client links:`, error);
    }
    
    // PRIORITY 1: Use meetingClientLinks table to find the best matching contact
    // This is the same approach used by the interactive workflow
    try {
      const { db } = await import('../db');
      const { eq, desc, sql } = await import('drizzle-orm');
      
      // Use raw SQL for better compatibility with snake_case columns
      const meetingLink = await db.execute(sql`
        SELECT 
          gc.ghl_contact_id as "ghlContactId",
          gc.first_name as "firstName",
          gc.last_name as "lastName",
          gc.email,
          gc.phone,
          mcl.confidence_score as "confidenceScore"
        FROM meeting_client_links mcl
        INNER JOIN ghl_contacts gc ON mcl.ghl_contact_id = gc.id
        WHERE mcl.meeting_id = ${meeting.id}
        ORDER BY mcl.confidence_score DESC
        LIMIT 1
      `);
      
      if (meetingLink.rows && meetingLink.rows.length > 0) {
        const contact = meetingLink.rows[0];
        console.log(`[WebhookService] Found contact via meetingClientLinks (confidence: ${contact.confidenceScore}):`, {
          ghlContactId: contact.ghlContactId,
          name: `${contact.firstName} ${contact.lastName}`,
          email: contact.email
        });
        
        ghlContactId = contact.ghlContactId;
        clientName = `${contact.firstName || ''} ${contact.lastName || ''}`.trim() || 'Unknown';
        if (contact.email) {
          clientEmail = contact.email;
        }
        if (contact.phone) {
          clientMobile = contact.phone;
        }
      } else {
        console.log(`[WebhookService] No contact found in meetingClientLinks for meeting ${meeting.id}`);
      }
    } catch (error) {
      console.error(`[WebhookService] Error fetching from meetingClientLinks:`, error);
    }
    
    // PRIORITY 2: If no meetingClientLinks match, try the old GHL contact ID field
    if (!ghlContactId && meeting.ghlContactId) {
      const ghlContact = await storage.getGhlContactById(meeting.ghlContactId);
      if (ghlContact) {
        console.log(`[WebhookService] Found GHL contact via meeting.ghlContactId: ${ghlContact.ghlContactId}`);
        ghlContactId = ghlContact.ghlContactId;
        
        // Only override if we don't have data yet
        if (clientName === 'Unknown' && (ghlContact.firstName || ghlContact.lastName)) {
          clientName = `${ghlContact.firstName || ''} ${ghlContact.lastName || ''}`.trim();
        }
        if (clientEmail === 'unknown@example.com' && ghlContact.email) {
          clientEmail = ghlContact.email;
        }
        if (clientMobile === '+1-000-000-0000' && ghlContact.phone) {
          clientMobile = ghlContact.phone;
          console.log(`[WebhookService] Using phone from GHL contact: ${clientMobile}`);
        }
      }
    }
    
    // PRIORITY 3: Try to get data from workflow submission
    if (clientMobile === '+1-000-000-0000' || clientEmail === 'unknown@example.com') {
      try {
        // Import schema at runtime to avoid circular dependencies
        const { sharedAnalysisWorkflowSubmissions, analysisShareLinks } = await import('../../shared/schema');
        const { db } = await import('../db');
        const { eq } = await import('drizzle-orm');
        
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
    
    // PRIORITY 4: If still no GHL contact ID, try to find by email
    if (!ghlContactId && clientEmail !== 'unknown@example.com') {
      try {
        const { ghlContacts } = await import('../../shared/schema');
        const { db } = await import('../db');
        const { eq } = await import('drizzle-orm');
        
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
          
          // Also update name and phone if still defaults
          if (clientName === 'Unknown' && (contactByEmail[0].firstName || contactByEmail[0].lastName)) {
            clientName = `${contactByEmail[0].firstName || ''} ${contactByEmail[0].lastName || ''}`.trim();
          }
          if (contactByEmail[0].phone && clientMobile === '+1-000-000-0000') {
            clientMobile = contactByEmail[0].phone;
            console.log(`[WebhookService] Using phone from GHL contact (by email): ${clientMobile}`);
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
    // Check for separate dev/prod webhook URLs
    const isDev = this.isDevelopmentHost(host);
    
    // First check for environment-specific webhook URLs
    if (isDev && process.env.CRO_BOT_DEV_WEBHOOK_URL) {
      console.log(`[WebhookService] Using DEV webhook URL from CRO_BOT_DEV_WEBHOOK_URL`);
      return process.env.CRO_BOT_DEV_WEBHOOK_URL;
    }
    
    if (!isDev && process.env.CRO_BOT_PROD_WEBHOOK_URL) {
      console.log(`[WebhookService] Using PROD webhook URL from CRO_BOT_PROD_WEBHOOK_URL`);
      return process.env.CRO_BOT_PROD_WEBHOOK_URL;
    }
    
    // Fallback to CRO_BOT_WEBHOOK_URL if set (works for both environments)
    if (process.env.CRO_BOT_WEBHOOK_URL) {
      console.log(`[WebhookService] Using webhook URL from CRO_BOT_WEBHOOK_URL`);
      return process.env.CRO_BOT_WEBHOOK_URL;
    }
    
    // Default URLs based on environment detection
    if (isDev) {
      console.log(`[WebhookService] Detected DEVELOPMENT environment from host: ${host}`);
      // Development CRO Bot URL
      return 'https://b010f67a-b664-41dc-91f6-d86dada3264e-00-ts26z1sfrgm.worf.replit.dev/api/webhook';
    } else {
      console.log(`[WebhookService] Detected PRODUCTION environment from host: ${host}`);
      // Production CRO Bot URL - update this when you have the production URL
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
      
      console.log(`[WebhookService] Successfully sent meeting ${meetingId} to webhook. Conversation ID: ${response.data.conversationId}, Chat URL: ${response.data.chatUrl}`);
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
      
      console.log(`[WebhookService] Successfully retried webhook ${webhookLogId}. Conversation ID: ${response.data.conversationId}, Chat URL: ${response.data.chatUrl}`);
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

  /**
   * Send meeting transcript to CRO Bot
   */
  async sendToCROBot(meeting: Meeting, transcriptContent: string): Promise<{
    success: boolean;
    chatUrl?: string;
    error?: string;
    webhookLogId?: number;
  }> {
    try {
      // Get transcript
      const transcript = await storage.getTranscriptByMeetingId(meeting.id);
      if (!transcript) {
        throw new Error(`Transcript for meeting ${meeting.id} not found`);
      }

      // Format the payload
      const payload = await this.formatMeetingPayload(meeting, transcript);

      // Get CRO Bot webhook URL
      const croWebhookUrl = config.webhooks.croBotWebhookUrl;
      if (!croWebhookUrl) {
        throw new Error('CRO_BOT_WEBHOOK_URL not configured');
      }

      // Create initial log entry
      const webhookLog = await storage.createWebhookLog({
        meetingId: meeting.id,
        webhookUrl: croWebhookUrl,
        requestPayload: payload,
        status: 'pending',
        retryCount: 0
      } as InsertWebhookLog);

      console.log(`[WebhookService] Sending to CRO Bot:`, {
        meetingId: meeting.id,
        meetingTitle: meeting.title,
        webhookUrl: croWebhookUrl
      });

      // Send to CRO Bot
      const response = await axios.post<WebhookResponse>(croWebhookUrl, payload, {
        timeout: 60000, // 60 seconds timeout for CRO Bot processing
        headers: {
          'Content-Type': 'application/json'
        }
      });

      // Update log with successful response
      const updatedLog = await storage.updateWebhookLog(webhookLog.id, {
        status: 'sent',
        statusCode: response.status,
        responseData: response.data,
        sentAt: new Date(),
        responseReceivedAt: new Date(),
        updatedAt: new Date()
      });

      const chatUrl = response.data.chatUrl;
      console.log(`✅ [WebhookService] CRO Bot success for meeting ${meeting.id}. Chat URL: ${chatUrl}`);

      // If successful and we have a chat URL, forward to GoHighLevel
      if (chatUrl && config.webhooks.ghlCroWebhookUrl) {
        console.log(`📤 [WebhookService] Forwarding CRO Bot URL to GoHighLevel...`);
        await this.sendCROBotUrlToGHL(meeting, chatUrl);
      }

      return {
        success: true,
        chatUrl: chatUrl,
        webhookLogId: webhookLog.id
      };

    } catch (error: any) {
      console.error(`[WebhookService] Error sending to CRO Bot:`, error.message);
      
      // Update log with error if we have one
      if (error.webhookLogId) {
        await storage.updateWebhookLog(error.webhookLogId, {
          status: 'failed',
          statusCode: error.response?.status,
          errorMessage: error.message,
          responseData: error.response?.data,
          updatedAt: new Date()
        });
      }

      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Send CRO Bot chat URL to GoHighLevel webhook
   */
  private async sendCROBotUrlToGHL(meeting: Meeting, chatUrl: string): Promise<void> {
    try {
      const ghlWebhookUrl = config.webhooks.ghlCroWebhookUrl;
      if (!ghlWebhookUrl) {
        console.log(`[WebhookService] GHL_CRO_WEBHOOK_URL not configured, skipping GHL notification`);
        return;
      }

      // Get client information from meeting
      let clientName = 'Unknown';
      let clientEmail = 'unknown@example.com';
      let clientPhone = '+1-000-000-0000';
      let ghlContactId = '';

      // Try to get participant info
      const participants = meeting.participants as Array<{name: string; email?: string}>;
      if (participants && participants.length > 0) {
        const participant = participants[0];
        if (participant.name) clientName = participant.name;
        if (participant.email) clientEmail = participant.email;
      }

      // Try to get GHL contact info
      if (meeting.ghlContactId) {
        const ghlContact = await storage.getGhlContactById(meeting.ghlContactId);
        if (ghlContact) {
          ghlContactId = ghlContact.ghlContactId;
          if (ghlContact.firstName || ghlContact.lastName) {
            clientName = `${ghlContact.firstName || ''} ${ghlContact.lastName || ''}`.trim();
          }
          if (ghlContact.email) clientEmail = ghlContact.email;
          if (ghlContact.phone) clientPhone = ghlContact.phone;
        }
      }

      // Prepare webhook payload (similar to EVA analysis URL structure)
      const payload = {
        url: chatUrl,
        token: `cro_${meeting.id}`,
        mode: 'cro_bot',
        expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(), // 30 days
        updated_date: new Date().toISOString(),
        full_name: clientName,
        first_name: clientName.split(' ')[0] || '',
        last_name: clientName.split(' ').slice(1).join(' ') || '',
        client_name: clientName,
        email: clientEmail,
        phone: clientPhone,
        ghl_contact_id: ghlContactId,
        id: ghlContactId || `meeting_${meeting.id}`,
        meeting_id: meeting.id,
        meeting_title: meeting.title,
        meeting_start_time: meeting.startTime?.toISOString(),
        meeting_duration: meeting.duration || 0,
        meeting_participants: participants || [],
        platform: 'CRO_BOT',
        webhook_triggered_at: new Date().toISOString(),
        source: 'cro_bot_chat_created'
      };

      // Send to GoHighLevel webhook
      const response = await axios.post(ghlWebhookUrl, payload, {
        timeout: 30000,
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'EVA-Platform/1.0'
        }
      });

      if (response.status === 200 || response.status === 201) {
        console.log(`✅ [WebhookService] Successfully sent CRO Bot URL to GoHighLevel for meeting ${meeting.id}`);
        
        // Log GHL webhook send
        await storage.createWebhookLog({
          meetingId: meeting.id,
          webhookUrl: ghlWebhookUrl,
          requestPayload: payload,
          status: 'sent',
          statusCode: response.status,
          responseData: { 
            statusText: response.statusText,
            chatUrl,
            platform: 'GHL_CRO_BOT'
          },
          sentAt: new Date(),
          responseReceivedAt: new Date(),
          retryCount: 0
        } as InsertWebhookLog);
      } else {
        console.error(`❌ [WebhookService] Failed to send to GoHighLevel: ${response.status} ${response.statusText}`);
      }
    } catch (error: any) {
      console.error(`[WebhookService] Error sending CRO Bot URL to GoHighLevel:`, error.message);
    }
  }
}

// Export singleton instance
export const webhookService = new WebhookService();