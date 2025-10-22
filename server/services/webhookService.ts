import axios from 'axios';
import { storage } from '../storage';
import { InsertWebhookLog, WebhookLog, Meeting, Transcript } from '@shared/schema';
import { config } from '../config/environment';
import { webhookRetryService } from './webhookRetryService';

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
      // Handle both new column (ghl_contact_id_string) and legacy column (ghl_contact_id as integer)
      const meetingLink = await db.execute(sql`
        SELECT 
          COALESCE(
            mcl.ghl_contact_id_string, -- First try the new correct column
            gc2.ghl_contact_id          -- Fallback to looking up via integer ID
          ) as "ghlContactId",
          COALESCE(gc1.first_name, gc2.first_name) as "firstName",
          COALESCE(gc1.last_name, gc2.last_name) as "lastName",
          COALESCE(gc1.email, gc2.email) as "email",
          COALESCE(gc1.phone, gc2.phone) as "phone",
          mcl.confidence_score as "confidenceScore"
        FROM meeting_client_links mcl
        -- Try joining with the new string column if it exists
        LEFT JOIN ghl_contacts gc1 ON mcl.ghl_contact_id_string = gc1.ghl_contact_id
        -- Also try joining with the legacy integer column (database row ID)
        LEFT JOIN ghl_contacts gc2 ON mcl.ghl_contact_id = gc2.id
        WHERE mcl.meeting_id = ${meeting.id}
          AND (gc1.id IS NOT NULL OR gc2.id IS NOT NULL)
        ORDER BY mcl.confidence_score DESC
        LIMIT 1
      `);
      
      if (meetingLink.rows && meetingLink.rows.length > 0) {
        const contact = meetingLink.rows[0] as any;
        console.log(`[WebhookService] Found contact via meetingClientLinks (confidence: ${contact.confidenceScore}):`, {
          ghlContactId: contact.ghlContactId,
          name: `${contact.firstName} ${contact.lastName}`,
          email: contact.email
        });
        
        ghlContactId = contact.ghlContactId;
        clientName = `${contact.firstName || ''} ${contact.lastName || ''}`.trim() || 'Unknown';
        if (contact.email) {
          clientEmail = String(contact.email);
        }
        if (contact.phone) {
          clientMobile = String(contact.phone);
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
      
      // Check if response is HTML (error page) instead of JSON
      if (error.response?.data && typeof error.response.data === 'string') {
        const responseText = error.response.data as string;
        
        // Check if it's an HTML error page
        if (responseText.toLowerCase().includes('<!doctype') || 
            responseText.toLowerCase().includes('<html') ||
            responseText.toLowerCase().includes('internal server error') ||
            responseText.toLowerCase().includes('internal s')) {
          
          // Extract error from HTML if possible
          if (responseText.toLowerCase().includes('internal server error')) {
            errorMessage = 'CRO Bot returned Internal Server Error - the webhook service may be experiencing issues';
          } else {
            errorMessage = 'CRO Bot returned an HTML error page instead of JSON - the service may be down or misconfigured';
          }
          
          console.error('[WebhookService] Received HTML error response from webhook:', responseText.substring(0, 200));
        } else {
          // It's a text error message
          errorMessage = responseText.substring(0, 500); // Limit error message length
        }
      }
      
      // Provide more specific error messages
      if (error.code === 'ECONNABORTED' || errorMessage.includes('timeout')) {
        const isDev = this.isDevelopmentHost(host);
        errorMessage = `Request timeout after ${isDev ? 60 : 30} seconds. The CRO Bot may be processing the request slowly.`;
        console.error('[WebhookService] Timeout sending to webhook:', webhookUrl);
      } else if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
        errorMessage = `Cannot connect to CRO Bot at ${webhookUrl}. Please check if the service is running.`;
        console.error('[WebhookService] Connection failed to webhook:', webhookUrl);
      } else if (statusCode === 500 || statusCode === 502 || statusCode === 503) {
        errorMessage = `CRO Bot service error (HTTP ${statusCode}). The webhook service appears to be having technical difficulties.`;
        console.error(`[WebhookService] Service error ${statusCode} from webhook:`, webhookUrl);
      } else if (statusCode === 404) {
        errorMessage = `CRO Bot webhook endpoint not found (HTTP 404). The webhook URL may have changed.`;
        console.error('[WebhookService] Webhook endpoint not found:', webhookUrl);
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
      
      // Schedule automatic retry with exponential backoff
      // Don't retry for client errors (4xx) except 429 (rate limit)
      if (!statusCode || statusCode >= 500 || statusCode === 429 || error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND') {
        console.log(`[WebhookService] Scheduling automatic retry for webhook ${webhookLog.id}`);
        await webhookRetryService.scheduleRetry(webhookLog.id, host);
      }
      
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
      // Determine error type for better messaging
      let errorMessage = error.response?.data?.error || error.message || 'Unknown error';
      const statusCode = error.response?.status;
      
      // Check if response is HTML (error page) instead of JSON
      if (error.response?.data && typeof error.response.data === 'string') {
        const responseText = error.response.data as string;
        
        // Check if it's an HTML error page
        if (responseText.toLowerCase().includes('<!doctype') || 
            responseText.toLowerCase().includes('<html') ||
            responseText.toLowerCase().includes('internal server error') ||
            responseText.toLowerCase().includes('internal s')) {
          
          // Extract error from HTML if possible
          if (responseText.toLowerCase().includes('internal server error')) {
            errorMessage = 'CRO Bot returned Internal Server Error - the webhook service may be experiencing issues';
          } else {
            errorMessage = 'CRO Bot returned an HTML error page instead of JSON - the service may be down or misconfigured';
          }
          
          console.error('[WebhookService] Received HTML error response from webhook:', responseText.substring(0, 200));
        } else {
          // It's a text error message
          errorMessage = responseText.substring(0, 500); // Limit error message length
        }
      }
      
      // Provide more specific error messages
      if (error.code === 'ECONNABORTED' || errorMessage.includes('timeout')) {
        const isDev = this.isDevelopmentHost(host);
        errorMessage = `Request timeout after ${isDev ? 60 : 30} seconds. The CRO Bot may be processing the request slowly.`;
      } else if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
        errorMessage = `Cannot connect to CRO Bot. Please check if the service is running.`;
      } else if (statusCode === 500 || statusCode === 502 || statusCode === 503) {
        errorMessage = `CRO Bot service error (HTTP ${statusCode}). The webhook service appears to be having technical difficulties.`;
      } else if (statusCode === 404) {
        errorMessage = `CRO Bot webhook endpoint not found (HTTP 404). The webhook URL may have changed.`;
      }
      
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
   * Get webhook URLs based on environment
   */
  private getWebhookUrls(host?: string): { croBot: string } {
    return {
      croBot: this.getWebhookUrl(host)
    };
  }

  async checkWebhookHealth(host?: string): Promise<{
    status: 'healthy' | 'degraded' | 'down';
    details: {
      croBot: {
        isReachable: boolean;
        responseTime?: number;
        lastError?: string;
        recentFailures?: number;
        webhookUrl?: string;
      };
    };
  }> {
    const webhookUrls = this.getWebhookUrls(host);
    const result: any = {
      status: 'healthy',
      details: {
        croBot: {
          isReachable: false,
          webhookUrl: webhookUrls.croBot
        }
      }
    };

    // Check CRO Bot webhook health
    try {
      const startTime = Date.now();
      // Try a GET request to the webhook URL (most webhooks accept GET for health checks)
      const response = await axios.get(webhookUrls.croBot, {
        timeout: 5000, // 5 second timeout
        validateStatus: () => true // Don't throw on any status code
      });
      const responseTime = Date.now() - startTime;
      
      // Consider it reachable if we get any response (even errors like 404, 405)
      result.details.croBot.isReachable = response.status < 500;
      result.details.croBot.responseTime = responseTime;
      
      if (response.status >= 400) {
        result.details.croBot.lastError = `HTTP ${response.status}`;
      }
    } catch (error: any) {
      result.details.croBot.isReachable = false;
      result.details.croBot.lastError = error.message || 'Connection failed';
    }

    // Check recent failures from database
    try {
      const recentLogs = await storage.getWebhookLogs(50);
      const recentFailures = recentLogs.filter(log => {
        const createdAt = log.createdAt;
        if (!createdAt) return false;
        const createdTime = typeof createdAt === 'string' ? new Date(createdAt).getTime() : createdAt.getTime();
        return log.status === 'failed' && createdTime > Date.now() - 3600000; // Last hour
      });
      result.details.croBot.recentFailures = recentFailures.length;
      
      // Determine overall status based on health checks
      if (!result.details.croBot.isReachable) {
        result.status = 'down';
      } else if (recentFailures.length > 5) {
        result.status = 'degraded';
      }
    } catch (error) {
      console.error('Error checking recent failures:', error);
    }

    return result;
  }
}

// Export singleton instance
export const webhookService = new WebhookService();