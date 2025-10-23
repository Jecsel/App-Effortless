// Auto-analysis service for all meetings with transcripts
import { automationDebugLogger } from './automationDebugLogger';
import { UnifiedAnalysisOrchestrator } from './unifiedAnalysisOrchestrator';
import { db } from '../db';
import { 
  analysisShareLinks, 
  sharedAnalysisWorkflowSubmissions, 
  meetings,
  transcripts 
} from '../../shared/schema';
import { eq } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../config/environment';

interface AutoAnalysisJob {
  id: string;
  meetingId: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  createdAt: Date;
  processedAt?: Date;
  error?: string;
}

export class AutoAnalysisService {
  private static instance: AutoAnalysisService;
  private jobs: Map<number, AutoAnalysisJob> = new Map(); // Keyed by meetingId for deduplication
  
  // Feature flag from centralized config
  private autoAnalysisEnabled = config.features.autoAnalysisEnabled;

  private constructor() {
    console.log(`🚀 Auto-Analysis Service initialized (enabled: ${this.autoAnalysisEnabled})`);
  }

  static getInstance(): AutoAnalysisService {
    if (!AutoAnalysisService.instance) {
      AutoAnalysisService.instance = new AutoAnalysisService();
    }
    return AutoAnalysisService.instance;
  }

  /**
   * Process a transcript for auto-analysis
   */
  async processTranscript(
    meetingId: number,
    transcriptContent: string,
    meetingTitle: string
  ): Promise<void> {
    try {
      // Check if auto-analysis is enabled
      if (!this.autoAnalysisEnabled) {
        console.log(`⏭️ Auto-analysis disabled, routing to CRO Bot for meeting ${meetingId}`);
        
        // When auto-analysis is disabled, send transcript to CRO Bot instead
        await this.sendToCROBot(meetingId, transcriptContent, meetingTitle);
        return;
      }

      console.log(`🎯 Auto-analysis triggered for meeting: ${meetingTitle} (ID: ${meetingId})`);
      
      // Check for in-memory job to prevent duplicates
      const existingJob = this.jobs.get(meetingId);
      if (existingJob && existingJob.status === 'processing') {
        console.log(`⏳ Analysis already in progress for meeting ${meetingId}`);
        return;
      }

      // Check if analysis already exists and its status
      const [existingAnalysis] = await db
        .select()
        .from(analysisShareLinks)
        .where(eq(analysisShareLinks.meetingId, meetingId))
        .limit(1);

      if (existingAnalysis) {
        if (existingAnalysis.analysisStatus === 'complete') {
          console.log(`✅ Analysis already completed for meeting ${meetingId}`);
          return;
        }
        if (existingAnalysis.analysisStatus === 'processing' && !existingJob) {
          // Stuck in processing state, continue
          console.log(`🔄 Resuming stuck analysis for meeting ${meetingId}`);
        }
      }

      // Create job entry for deduplication
      const job: AutoAnalysisJob = {
        id: uuidv4(),
        meetingId,
        status: 'processing',
        createdAt: new Date()
      };
      this.jobs.set(meetingId, job);

      // Create or update analysis record with share link
      const shareToken = existingAnalysis?.shareToken || this.generateShareToken();
      
      if (!existingAnalysis) {
        await db.insert(analysisShareLinks).values({
          meetingId,
          shareToken,
          expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
          analysisStatus: 'processing',
          analysisStartedAt: new Date()
        });
        console.log(`🔗 Created share link: ${shareToken}`);
      } else {
        await db
          .update(analysisShareLinks)
          .set({
            analysisStatus: 'processing',
            analysisStartedAt: new Date()
          })
          .where(eq(analysisShareLinks.id, existingAnalysis.id));
      }

      // Get meeting details
      const [meeting] = await db
        .select()
        .from(meetings)
        .where(eq(meetings.id, meetingId))
        .limit(1);

      if (!meeting) {
        throw new Error(`Meeting ${meetingId} not found`);
      }

      // Skip TradieVA sessions if new automation system is enabled
      // This prevents duplicate processing between old and new systems
      if (config.features.tradievaAutomationEnabled) {
        // Check if this is a TradieVA Strategy Session
        const { ZoomAutomationIntegration } = await import('./zoomAutomationIntegration');
        if (ZoomAutomationIntegration.isTradiVASession(meeting.title)) {
          console.log(`⏭️  Skipping TradieVA session (${meeting.title}) - handled by BullMQ automation`);
          return; // Early return to prevent duplicate processing
        }
      }

      // Extract participant emails
      const participantEmails = meeting.participants?.map(p => p.email).filter(Boolean) as string[] || [];

      // Perform comprehensive AI analysis using UnifiedAnalysisOrchestrator
      console.log(`🧠 Starting comprehensive AI analysis for meeting ${meetingId}...`);
      
      const analysisContext = {
        meetingDuration: meeting.duration || 60,
        participantEmails: participantEmails,
        transcriptAvailable: true,
        meetingTitle: meeting.title,
        meetingDate: meeting.startTime
      };

      const analysisResults = await UnifiedAnalysisOrchestrator.analyzeComprehensive(meetingId);
      
      if (!analysisResults) {
        throw new Error('Analysis returned no results');
      }

      // Save analysis results to sharedAnalysisWorkflowSubmissions
      await this.saveAnalysisResults(shareToken, meetingId, analysisResults);

      // Update analysis status to complete
      await db
        .update(analysisShareLinks)
        .set({
          analysisStatus: 'complete',
          analysisCompletedAt: new Date(),
          cachedAnalysisData: {}
        })
        .where(eq(analysisShareLinks.meetingId, meetingId));

      // Update job status
      job.status = 'completed';
      job.processedAt = new Date();
      
      console.log(`✅ Auto-analysis completed for meeting ${meetingId}`);
      console.log(`📊 Overall confidence: ${(analysisResults.overallConfidence * 100).toFixed(1)}%`);
      console.log(`🔗 Share link available at: /shared-analysis/${shareToken}`);
      
      automationDebugLogger.logWorkflowStep(
        'AutoAnalysis',
        'analysis_complete',
        { 
          meetingId, 
          shareToken,
          confidence: analysisResults.overallConfidence,
          phase1Fields: Object.keys(analysisResults.phase1 || {}),
          phase2Fields: Object.keys(analysisResults.phase2 || {})
        },
        'info'
      );

    } catch (error: any) {
      console.error(`❌ Error in auto-analysis for meeting ${meetingId}:`, error);
      
      // Update job status
      const job = this.jobs.get(meetingId);
      if (job) {
        job.status = 'failed';
        job.error = error.message;
        job.processedAt = new Date();
      }

      // Update analysis status to failed
      await db
        .update(analysisShareLinks)
        .set({
          analysisStatus: 'failed'
        })
        .where(eq(analysisShareLinks.meetingId, meetingId));

      automationDebugLogger.logWorkflowStep(
        'AutoAnalysis',
        'analysis_failed',
        { 
          meetingId,
          error: error.message 
        },
        'info'
      );

      throw error;
    } finally {
      // Clean up job entry after completion/failure
      setTimeout(() => {
        this.jobs.delete(meetingId);
      }, 60000); // Keep for 1 minute for deduplication
    }
  }

  /**
   * Save analysis results to sharedAnalysisWorkflowSubmissions
   */
  private async saveAnalysisResults(
    shareToken: string,
    meetingId: number,
    analysisResults: any
  ): Promise<void> {
    try {
      // Check if submission already exists
      const [existingSubmission] = await db
        .select()
        .from(sharedAnalysisWorkflowSubmissions)
        .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken))
        .limit(1);

      // Prepare data from analysis results
      const submissionData = {
        shareToken,
        meetingId,
        // Step 1 - Personal Profile
        fullName: analysisResults.phase1?.fullName || '',
        email: analysisResults.phase1?.email || '',
        mobile: analysisResults.phase1?.mobile || '',
        passions: Array.isArray(analysisResults.phase1?.passions) 
          ? analysisResults.phase1.passions.join(', ') 
          : analysisResults.phase1?.passions || '',
        personality: analysisResults.phase1?.personality || '',
        techComfortLevel: analysisResults.phase1?.techComfortLevel || '',
        freeTimeActivities: Array.isArray(analysisResults.phase1?.freeTimeActivities)
          ? analysisResults.phase1.freeTimeActivities.join(', ')
          : analysisResults.phase1?.freeTimeActivities || '',
        currentReading: Array.isArray(analysisResults.phase1?.currentReading)
          ? analysisResults.phase1.currentReading.join(', ')
          : analysisResults.phase1?.currentReading || '',
        
        // Step 2 - Business Core
        website: analysisResults.phase1?.website || '',
        socialPages: Array.isArray(analysisResults.phase1?.socialPages)
          ? analysisResults.phase1.socialPages.join(', ')
          : analysisResults.phase1?.socialPages || '',
        industryType: analysisResults.phase1?.industryType || '',
        businessRunningLength: analysisResults.phase1?.businessRunningLength || '',
        businessDescription: analysisResults.phase2?.businessDescription || '',
        primaryClientTypes: analysisResults.phase2?.primaryClientTypes || [],
        coreCompanyValues: analysisResults.phase2?.coreCompanyValues || [],
        currentSoftwareTools: analysisResults.phase1?.currentSoftwareTools || [],
        
        // Step 3 - Operational Insights
        currentChallenges: analysisResults.phase2?.currentChallenges || [],
        goals12Months: analysisResults.phase2?.goals12Months || {},
        timeAllocationData: analysisResults.phase2?.timeAllocation || {},
        teamStructureData: analysisResults.phase1?.teamStructure || {},
        busyImpactData: analysisResults.phase1?.busyImpact || {},
        
        // Step 4 - Core Objectives
        coreObjectives: analysisResults.phase2?.coreObjectives || [],
        talentWorkHours: analysisResults.phase1?.workHours || '',
        talentWorkTimezone: analysisResults.phase1?.workTimezone || '',
        
        // Step 5 - Key Tasks
        keyTasks: analysisResults.phase2?.keyTasks || [],
        
        // Metadata
        confidence: analysisResults.overallConfidence || 0,
        lastUpdated: new Date(),
        updatedAt: new Date(),
        aiConfidenceScores: {
          autoAnalyzed: true,
          analysisTimestamp: analysisResults.analysisTimestamp || new Date().toISOString(),
          confidence: analysisResults.overallConfidence || 0,
          source: 'Auto-Analysis',
          phase1Confidence: analysisResults.phase1?.confidence || {},
          phase2Confidence: analysisResults.phase2?.confidence || {}
        },
        aiAnalysisMetadata: {
          phase1Confidence: analysisResults.phase1?.confidence || {},
          phase2Confidence: analysisResults.phase2?.confidence || {},
          sourcesUsed: analysisResults.sourcesUsed || [],
          transcriptAvailable: true,
          analysisTimestamp: analysisResults.analysisTimestamp || new Date().toISOString()
        }
      };

      if (existingSubmission) {
        // Update existing submission
        await db
          .update(sharedAnalysisWorkflowSubmissions)
          .set(submissionData)
          .where(eq(sharedAnalysisWorkflowSubmissions.id, existingSubmission.id));
        console.log(`📝 Updated existing submission for share token: ${shareToken}`);
      } else {
        // Create new submission
        await db
          .insert(sharedAnalysisWorkflowSubmissions)
          .values(submissionData);
        console.log(`📝 Created new submission for share token: ${shareToken}`);
      }
    } catch (error) {
      console.error('Error saving analysis results:', error);
      throw error;
    }
  }

  private generateShareToken(): string {
    return uuidv4();
  }

  /**
   * Get status of all active jobs
   */
  getActiveJobs(): AutoAnalysisJob[] {
    return Array.from(this.jobs.values());
  }

  /**
   * Check if a meeting is currently being analyzed
   */
  isAnalyzing(meetingId: number): boolean {
    const job = this.jobs.get(meetingId);
    return job?.status === 'processing' || false;
  }

  /**
   * Send transcript to CRO Bot when auto-analysis is disabled
   */
  private async sendToCROBot(
    meetingId: number,
    transcriptContent: string,
    meetingTitle: string
  ): Promise<void> {
    try {
      // Check if this meeting has already been sent to CRO Bot
      const [meeting] = await db
        .select()
        .from(meetings)
        .where(eq(meetings.id, meetingId))
        .limit(1);

      if (!meeting) {
        console.error(`[AutoAnalysis] Meeting ${meetingId} not found`);
        return;
      }

      // Check if CRO Bot webhook was already sent for this meeting
      const { webhookLogs } = await import('../../shared/schema');
      const existingLogs = await db
        .select()
        .from(webhookLogs)
        .where(eq(webhookLogs.meetingId, meetingId))
        .limit(1);
      
      if (existingLogs.length > 0 && existingLogs[0].status === 'sent') {
        console.log(`[AutoAnalysis] CRO Bot webhook already sent for meeting ${meetingId}`);
        return;
      }

      console.log(`🤖 [AutoAnalysis] Sending transcript to CRO Bot for meeting: ${meetingTitle} (ID: ${meetingId})`);

      // Import webhook service
      const { webhookService } = await import('./webhookService');

      // Send to CRO Bot
      const result = await webhookService.sendToCROBot(meeting, transcriptContent);

      if (result.success) {
        console.log(`✅ [AutoAnalysis] Successfully sent to CRO Bot for meeting ${meetingId}`);
        console.log(`📊 [AutoAnalysis] Chat URL: ${result.chatUrl}`);
        
        // Send chat URL to GoHighLevel webhook if available
        if (result.chatUrl && process.env.GHL_CRO_WEBHOOK_URL) {
          await this.sendCROBotUrlToGHL(meeting, result.chatUrl);
        }
      } else {
        console.error(`❌ [AutoAnalysis] Failed to send to CRO Bot for meeting ${meetingId}:`, result.error);
      }
    } catch (error) {
      console.error(`[AutoAnalysis] Error sending to CRO Bot:`, error);
    }
  }

  /**
   * Send CRO Bot chat URL to GoHighLevel webhook
   */
  private async sendCROBotUrlToGHL(meeting: any, chatUrl: string): Promise<void> {
    try {
      const ghlWebhookUrl = process.env.GHL_CRO_WEBHOOK_URL;
      if (!ghlWebhookUrl) {
        console.log(`[AutoAnalysis] GHL_CRO_WEBHOOK_URL not configured, skipping GHL notification`);
        return;
      }

      console.log(`📤 [AutoAnalysis] Sending CRO Bot URL to GoHighLevel for meeting ${meeting.id}`);

      // Get client information from meeting participants or GHL contacts
      let clientName = 'Unknown';
      let clientEmail = 'unknown@example.com';
      let clientPhone = '+1-000-000-0000';
      let ghlContactId = '';

      // Try to get participant info
      if (meeting.participants && meeting.participants.length > 0) {
        const participant = meeting.participants[0];
        if (participant.name) clientName = participant.name;
        if (participant.email) clientEmail = participant.email;
      }

      // Try to get GHL contact info from meeting linkages
      if (meeting.ghlContactIds && meeting.ghlContactIds.length > 0) {
        ghlContactId = meeting.ghlContactIds[0];
        
        // Fetch GHL contact details
        try {
          const { ghlContacts } = await import('../../shared/schema');
          const contact = await db
            .select()
            .from(ghlContacts)
            .where(eq(ghlContacts.ghlContactId, ghlContactId))
            .limit(1);
          
          if (contact.length > 0) {
            if (contact[0].firstName || contact[0].lastName) {
              clientName = `${contact[0].firstName || ''} ${contact[0].lastName || ''}`.trim();
            }
            if (contact[0].email) clientEmail = contact[0].email;
            if (contact[0].phone) clientPhone = contact[0].phone;
          }
        } catch (err) {
          console.error(`[AutoAnalysis] Error fetching GHL contact:`, err);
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
        meeting_participants: meeting.participants || [],
        platform: 'CRO_BOT',
        webhook_triggered_at: new Date().toISOString(),
        source: 'cro_bot_chat_created'
      };

      // Send to GoHighLevel webhook
      const response = await fetch(ghlWebhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'EVA-Platform/1.0'
        },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        console.log(`✅ [AutoAnalysis] Successfully sent CRO Bot URL to GoHighLevel for meeting ${meeting.id}`);
        
        // Log GHL webhook send in webhookLogs table
        const { webhookLogs } = await import('../../shared/schema');
        await db.insert(webhookLogs).values({
          meetingId: meeting.id,
          webhookUrl: ghlWebhookUrl,
          status: 'sent',
          requestPayload: payload,
          statusCode: response.status,
          responseData: { 
            statusText: response.statusText,
            chatUrl,
            platform: 'GHL_CRO_BOT'
          },
          errorMessage: null,
          retryCount: 0,
          sentAt: new Date(),
          responseReceivedAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date()
        });
      } else {
        console.error(`❌ [AutoAnalysis] Failed to send to GoHighLevel: ${response.status} ${response.statusText}`);
      }
    } catch (error) {
      console.error(`[AutoAnalysis] Error sending CRO Bot URL to GoHighLevel:`, error);
    }
  }
}

// Hook to be called when a transcript is downloaded
export async function onTranscriptDownloaded(
  meetingId: number,
  transcriptContent: string
): Promise<void> {
  try {
    // Get meeting details
    const [meeting] = await db
      .select()
      .from(meetings)
      .where(eq(meetings.id, meetingId))
      .limit(1);

    if (!meeting) {
      console.error(`Meeting ${meetingId} not found`);
      return;
    }

    const autoAnalysis = AutoAnalysisService.getInstance();
    await autoAnalysis.processTranscript(
      meetingId,
      transcriptContent,
      meeting.title
    );
    
  } catch (error) {
    console.error(`Error in auto-analysis hook:`, error);
    // Don't throw - we don't want to fail transcript creation if analysis fails
  }
}

export default AutoAnalysisService;