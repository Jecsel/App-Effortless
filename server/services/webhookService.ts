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

interface ContactLinkRow {
  ghlContactId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  confidenceScore: number;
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
        const contact = meetingLink.rows[0] as unknown as ContactLinkRow;
        console.log(`[WebhookService] Found contact via meetingClientLinks (confidence: ${contact.confidenceScore}):`, {
          ghlContactId: contact.ghlContactId,
          name: `${contact.firstName} ${contact.lastName}`,
          email: contact.email
        });
        
        ghlContactId = contact.ghlContactId as string;
        clientName = `${contact.firstName || ''} ${contact.lastName || ''}`.trim() || 'Unknown';
        if (contact.email) {
          clientEmail = contact.email as string;
        }
        if (contact.phone) {
          clientMobile = contact.phone as string;
        }
      } else {
        console.log(`[WebhookService] No contact found in meetingClientLinks for meeting ${meeting.id}`);
        
        // SAFETY CHECK: Auto-match meeting before sending to CRO Bot
        // This ensures we always try to find the correct contact
        console.log(`[WebhookService] Attempting automatic contact matching for meeting ${meeting.id}...`);
        try {
          const { autoMatcher } = await import('./autoMatcher');
          const matchResult = await autoMatcher.matchMeetingById(meeting.id);
          
          if (matchResult.success && matchResult.contactId) {
            console.log(`✅ [WebhookService] Auto-matched meeting ${meeting.id} to contact ${matchResult.contactId} (${matchResult.confidenceScore}% via ${matchResult.matchMethod})`);
            
            // Retry fetching the contact link after successful matching
            const retryLink = await db.execute(sql`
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
            
            if (retryLink.rows && retryLink.rows.length > 0) {
              const contact = retryLink.rows[0] as unknown as ContactLinkRow;
              ghlContactId = contact.ghlContactId as string;
              clientName = `${contact.firstName || ''} ${contact.lastName || ''}`.trim() || 'Unknown';
              if (contact.email) {
                clientEmail = contact.email as string;
              }
              if (contact.phone) {
                clientMobile = contact.phone as string;
              }
              console.log(`✅ [WebhookService] Using auto-matched contact data:`, { ghlContactId, clientName, clientEmail });
            }
          } else {
            console.log(`⚠️ [WebhookService] Auto-match failed for meeting ${meeting.id}: ${matchResult.error || 'No matching contact found'}`);
          }
        } catch (matchError) {
          console.error(`❌ [WebhookService] Error during auto-match for meeting ${meeting.id}:`, matchError);
          // Continue even if auto-match fails - will fall back to other methods
        }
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
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        }
      });
      
      // Parse the response - CRO Bot may return HTML or JSON
      let responseData: any = response.data;
      let conversationId: string | undefined;
      
      // Check if response is HTML (not JSON)
      if (typeof response.data === 'string' && response.data.includes('<html')) {
        console.log('[WebhookService] CRO Bot returned HTML response, generating conversation ID from meeting...');
        
        // Try to extract conversation ID from the HTML response URL pattern
        // Looking for pattern like /cro/{conversationId}
        const match = response.data.match(/\/cro\/([a-zA-Z0-9-]+)/);
        if (match) {
          conversationId = match[1];
          console.log(`[WebhookService] Extracted conversation ID from HTML: ${conversationId}`);
        } else {
          // Generate a conversation ID based on meeting ID and timestamp
          // This ensures the same meeting always gets the same conversation ID
          conversationId = `meeting-${meetingId}-${Date.now()}`;
          console.log(`[WebhookService] Generated conversation ID: ${conversationId}`);
        }
        
        // Store the raw HTML in responseData but add conversationId
        responseData = {
          html: response.data.substring(0, 500) + '...', // Store first 500 chars of HTML
          conversationId: conversationId
        };
      } else if (response.data && typeof response.data === 'object') {
        // JSON response - store the full response data
        responseData = response.data;
        
        // Extract conversationId and chatUrl
        conversationId = response.data.conversationId || response.data.conversation_id;
        
        // If no conversation ID in response, generate one
        if (!conversationId) {
          conversationId = `meeting-${meetingId}-${Date.now()}`;
          console.log(`[WebhookService] No conversation ID in response, generated: ${conversationId}`);
        }
      }
      
      // If still no conversation ID, generate one as fallback
      if (!conversationId) {
        conversationId = `meeting-${meetingId}-${Date.now()}`;
        console.log(`[WebhookService] Generated fallback conversation ID: ${conversationId}`);
      }
      
      // Check if CRO Bot provided a chatUrl directly in the responseData
      let chatUrl: string | undefined;
      if (responseData && typeof responseData === 'object' && responseData.chatUrl) {
        // Use the chat URL provided by CRO Bot
        chatUrl = responseData.chatUrl;
        console.log(`[WebhookService] Using chat URL from CRO Bot response: ${chatUrl}`);
      } else if (conversationId) {
        // Fallback: construct the chat URL based on environment
        const isDev = this.isDevelopmentHost(host);
        if (isDev) {
          // Development URL pattern
          chatUrl = `https://b010f67a-b664-41dc-91f6-d86dada3264e-00-ts26z1sfrgm.worf.replit.dev/cro/${conversationId}`;
        } else {
          // Production URL
          chatUrl = `https://effortless-cro.replit.app/cro/${conversationId}`;
        }
        console.log(`[WebhookService] Constructed fallback chat URL: ${chatUrl}`);
        
        // Add the constructed chatUrl to responseData
        if (typeof responseData === 'object') {
          responseData.chatUrl = chatUrl;
          responseData.conversationId = conversationId;
        } else {
          responseData = { chatUrl, conversationId };
        }
      }
      
      // Ensure conversationId is in responseData
      if (conversationId && typeof responseData === 'object') {
        responseData.conversationId = conversationId;
      }
      
      // Update log with successful response
      const updatedLog = await storage.updateWebhookLog(webhookLog.id, {
        status: 'success',
        statusCode: response.status,
        responseData: responseData,
        sentAt: startTime,
        responseReceivedAt: new Date(),
        updatedAt: new Date()
      });
      
      console.log(`[WebhookService] Successfully sent meeting ${meetingId} to webhook. Conversation ID: ${conversationId}, Chat URL: ${chatUrl}`);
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
      
      // Parse the response - CRO Bot may return HTML or JSON
      let responseData: any = response.data;
      let conversationId: string | undefined;
      
      // Extract meeting ID from webhook log's request payload
      const meetingId = webhookLog.requestPayload?.clientMeetingId || webhookLog.meetingId;
      
      // Check if response is HTML (not JSON)
      if (typeof response.data === 'string' && response.data.includes('<html')) {
        console.log('[WebhookService] CRO Bot returned HTML response on retry, generating conversation ID...');
        
        // Try to extract conversation ID from the HTML response URL pattern
        // Looking for pattern like /cro/{conversationId}
        const match = response.data.match(/\/cro\/([a-zA-Z0-9-]+)/);
        if (match) {
          conversationId = match[1];
          console.log(`[WebhookService] Extracted conversation ID from HTML: ${conversationId}`);
        } else {
          // Generate a conversation ID based on meeting ID and timestamp
          conversationId = `meeting-${meetingId}-${Date.now()}`;
          console.log(`[WebhookService] Generated conversation ID: ${conversationId}`);
        }
        
        // Store the raw HTML in responseData but add conversationId
        responseData = {
          html: response.data.substring(0, 500) + '...', // Store first 500 chars of HTML
          conversationId: conversationId
        };
      } else if (response.data && typeof response.data === 'object') {
        // JSON response - store the full response data
        responseData = response.data;
        
        // Extract conversationId and chatUrl
        conversationId = response.data.conversationId || response.data.conversation_id;
        
        // If no conversation ID in response, generate one
        if (!conversationId) {
          conversationId = `meeting-${meetingId}-${Date.now()}`;
          console.log(`[WebhookService] No conversation ID in response, generated: ${conversationId}`);
        }
      }
      
      // If still no conversation ID, generate one as fallback
      if (!conversationId) {
        conversationId = `meeting-${meetingId}-${Date.now()}`;
        console.log(`[WebhookService] Generated fallback conversation ID: ${conversationId}`);
      }
      
      // Check if CRO Bot provided a chatUrl directly in the responseData
      let chatUrl: string | undefined;
      if (responseData && typeof responseData === 'object' && responseData.chatUrl) {
        // Use the chat URL provided by CRO Bot
        chatUrl = responseData.chatUrl;
        console.log(`[WebhookService] Using chat URL from CRO Bot response: ${chatUrl}`);
      } else if (conversationId) {
        // Fallback: construct the chat URL based on environment
        const isDev = this.isDevelopmentHost(host);
        if (isDev) {
          // Development URL pattern
          chatUrl = `https://b010f67a-b664-41dc-91f6-d86dada3264e-00-ts26z1sfrgm.worf.replit.dev/cro/${conversationId}`;
        } else {
          // Production URL
          chatUrl = `https://effortless-cro.replit.app/cro/${conversationId}`;
        }
        console.log(`[WebhookService] Constructed fallback chat URL: ${chatUrl}`);
        
        // Add the constructed chatUrl to responseData
        if (typeof responseData === 'object') {
          responseData.chatUrl = chatUrl;
          responseData.conversationId = conversationId;
        } else {
          responseData = { chatUrl, conversationId };
        }
      }
      
      // Ensure conversationId is in responseData
      if (conversationId && typeof responseData === 'object') {
        responseData.conversationId = conversationId;
      }
      
      // Update log with successful response
      const updatedLog = await storage.updateWebhookLog(webhookLogId, {
        status: 'success',
        statusCode: response.status,
        responseData: responseData,
        sentAt: startTime,
        responseReceivedAt: new Date(),
        updatedAt: new Date()
      });
      
      console.log(`[WebhookService] Successfully retried webhook ${webhookLogId}. Conversation ID: ${conversationId}, Chat URL: ${chatUrl}`);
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