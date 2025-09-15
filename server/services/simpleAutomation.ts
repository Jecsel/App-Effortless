// Simplified automation system for TradieVA sessions without requiring Redis
import { automationDebugLogger } from './automationDebugLogger';
import { AIWorkflowAnalyzer } from './aiWorkflowAnalyzer';
import { db } from '../db';
import { analysisShareLinks, sharedAnalysisWorkflowSubmissions, meetings } from '../../shared/schema';
import { eq } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';

// Pattern matching for TradieVA Strategy Sessions
const TRADIEVA_PATTERNS = [
  /tradieva.*strategy.*session/i,
  /strategy.*session.*tradieva/i,
  /tradieva.*strategic/i,
  /tradieva.*consultation/i,
  /tradieva.*onboarding/i
];

interface AutomationJob {
  id: string;
  type: 'transcript_detection' | 'ai_analysis' | 'workflow_orchestration';
  data: any;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  createdAt: Date;
  processedAt?: Date;
  error?: string;
}

export class SimpleAutomationService {
  private static instance: SimpleAutomationService;
  private jobs: Map<string, AutomationJob> = new Map();
  private processing = false;
  private aiAnalyzer: AIWorkflowAnalyzer;

  private constructor() {
    this.aiAnalyzer = new AIWorkflowAnalyzer();
    console.log('🤖 Simple Automation Service initialized');
  }

  static getInstance(): SimpleAutomationService {
    if (!SimpleAutomationService.instance) {
      SimpleAutomationService.instance = new SimpleAutomationService();
    }
    return SimpleAutomationService.instance;
  }

  /**
   * Check if a meeting title indicates a TradieVA Strategy Session
   */
  isTradiVASession(meetingTitle: string): boolean {
    return TRADIEVA_PATTERNS.some(pattern => pattern.test(meetingTitle));
  }

  /**
   * Process a transcript for automation
   */
  async processTranscript(
    meetingId: number,
    transcriptContent: string,
    meetingTitle: string
  ): Promise<void> {
    try {
      // Check if this is a TradieVA session
      if (!this.isTradiVASession(meetingTitle)) {
        automationDebugLogger.logWorkflowStep(
          'SimpleAutomation',
          'skipped_non_tradieva',
          { meetingId, meetingTitle },
          'debug'
        );
        return;
      }

      console.log(`🎯 TradieVA session detected: ${meetingTitle}`);
      
      // Check if analysis already exists
      const [existingAnalysis] = await db
        .select()
        .from(analysisShareLinks)
        .where(eq(analysisShareLinks.meetingId, meetingId))
        .limit(1);

      if (existingAnalysis && existingAnalysis.analysisStatus === 'complete') {
        console.log(`✅ Analysis already completed for meeting ${meetingId}`);
        return;
      }

      // Create or update analysis record
      const shareToken = existingAnalysis?.shareToken || this.generateShareToken();
      
      if (!existingAnalysis) {
        await db.insert(analysisShareLinks).values({
          meetingId,
          shareToken,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
          analysisStatus: 'processing',
          analysisStartedAt: new Date()
        });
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

      // Extract participant emails from participants array
      const participantEmails = meeting.participants?.map(p => p.email).filter(Boolean) as string[] || [];

      // Perform AI analysis
      console.log(`🧠 Starting AI analysis for meeting ${meetingId}...`);
      
      const analysisContext = {
        meetingId,
        meetingTranscript: transcriptContent,
        participantEmails,
        meetingDuration: 60, // Default 60 minutes for TradieVA sessions
        confidenceThreshold: 0.7
      };

      // Analyze Foundation Phase
      console.log('📊 Analyzing Foundation Phase...');
      const personalProfileResult = await AIWorkflowAnalyzer.analyzePersonalProfile(analysisContext);
      const personalProfile = personalProfileResult.data;
      
      // Check if submission already exists
      const existingSubmission = await db.query.sharedAnalysisWorkflowSubmissions.findFirst({
        where: (submissions, { eq }) => eq(submissions.shareToken, shareToken)
      });

      if (existingSubmission) {
        // Update existing submission
        await db
          .update(sharedAnalysisWorkflowSubmissions)
          .set({
            fullName: personalProfile.fullName || '',
            email: personalProfile.email || '',
            mobile: personalProfile.mobile || '',
            passions: personalProfile.passions || '',
            personality: personalProfile.personality || '',
            techComfortLevel: personalProfile.techComfortLevel || '',
            freeTimeActivities: personalProfile.freeTimeActivities || '',
            currentReading: personalProfile.currentReading || ''
          })
          .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken));
      } else {
        // Insert new submission
        await db.insert(sharedAnalysisWorkflowSubmissions).values({
          shareToken,
          meetingId,
          currentStep: 1,
          fullName: personalProfile.fullName || '',
          email: personalProfile.email || '',
          mobile: personalProfile.mobile || '',
          passions: personalProfile.passions || '',
          personality: personalProfile.personality || '',
          techComfortLevel: personalProfile.techComfortLevel || '',
          freeTimeActivities: personalProfile.freeTimeActivities || '',
          currentReading: personalProfile.currentReading || ''
        });
      }

      // Analyze Intelligence Phase
      console.log('🏢 Analyzing Intelligence Phase...');
      const businessCoreResult = await AIWorkflowAnalyzer.analyzeBusinessCore(analysisContext);
      const businessOverview = businessCoreResult.data;
      
      await db
        .update(sharedAnalysisWorkflowSubmissions)
        .set({
          currentStep: 2,
          website: businessOverview.website || '',
          industryType: businessOverview.industryType || '',
          businessDescription: businessOverview.businessDescription || '',
          primaryClientTypes: businessOverview.primaryClientTypes || [],
          coreCompanyValues: businessOverview.coreCompanyValues || []
        })
        .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken));

      // Update analysis status
      await db
        .update(analysisShareLinks)
        .set({
          analysisStatus: 'complete',
          analysisCompletedAt: new Date(),
          cachedAnalysisData: {
            passions: personalProfile.passions ? { 
              value: personalProfile.passions, 
              confidence: 0.8, 
              sourceQuotes: [], 
              summary: personalProfile.passions 
            } : undefined,
            personality: personalProfile.personality ? {
              value: personalProfile.personality,
              confidence: 0.8,
              sourceQuotes: [],
              summary: personalProfile.personality
            } : undefined,
            analysisVersion: 'v1.0.0',
            processedAt: new Date().toISOString()
          }
        })
        .where(eq(analysisShareLinks.shareToken, shareToken));

      // Auto-update GHL contact with share URL
      try {
        const { ghlService } = await import('./ghlService');
        const appUrl = process.env.FRONTEND_URL;
        
        // Guard against localhost/invalid URLs in production
        if (!appUrl || appUrl.includes('localhost')) {
          console.log('⚠️ GHL contact update skipped: FRONTEND_URL not set or contains localhost');
          console.log('  Set FRONTEND_URL environment variable to enable GHL integration');
        } else {
          const shareUrl = `${appUrl}/share/${shareToken}`;
          
          console.log('🔗 Updating GHL contact with EVA Shared Link URL...');
          const ghlResult = await ghlService.updateEVASharedLinkForMeeting(meetingId, shareUrl);
          
          if (ghlResult.success) {
            console.log(`✅ GHL contact updated successfully: ${ghlResult.message}`);
          } else {
            console.log(`⚠️ GHL contact update failed: ${ghlResult.message}`);
          }
        }
      } catch (ghlError) {
        console.error('Failed to update GHL contact:', ghlError);
        // Don't fail the entire process if GHL update fails
      }

      // Send notification if email or phone is available
      try {
        const { NotificationService } = await import('./notificationService');
        const appUrl = process.env.FRONTEND_URL || 'https://localhost:5000';
        const shareUrl = `${appUrl}/share/${shareToken}`;
        
        const notificationResult = await NotificationService.sendShareLinkNotification({
          recipientEmail: personalProfile.email || '',
          recipientName: personalProfile.fullName || 'Valued Client',
          recipientPhone: personalProfile.mobile,
          shareUrl,
          meetingTitle,
          deliveryMethods: personalProfile.mobile ? ['email', 'sms'] : ['email']
        });
        
        console.log('📧 Notification results:', notificationResult);
      } catch (notifyError) {
        console.error('Failed to send notification:', notifyError);
        // Don't fail the entire process if notification fails
      }
      
      console.log(`✅ Automation completed for meeting ${meetingId}`);
      
      automationDebugLogger.logWorkflowStep(
        'SimpleAutomation',
        'analysis_completed',
        {
          meetingId,
          shareToken,
          phases: ['foundation', 'intelligence']
        }
      );

    } catch (error) {
      console.error(`❌ Automation failed for meeting ${meetingId}:`, error);
      automationDebugLogger.logError(
        'SimpleAutomation',
        'automation_failed',
        error as Error,
        { meetingId }
      );
    }
  }

  /**
   * Process existing TradieVA sessions on startup
   */
  async processExistingTranscripts(): Promise<void> {
    try {
      console.log('🔍 Scanning for existing TradieVA sessions...');
      
      // Get meetings with transcripts that are TradieVA sessions
      const meetingRecords = await db
        .select()
        .from(meetings)
        .limit(100);

      let processedCount = 0;
      
      for (const meeting of meetingRecords) {
        if (this.isTradiVASession(meeting.title)) {
          console.log(`📋 Found TradieVA session: ${meeting.title}`);
          
          // Check if transcript exists
          const transcript = await db.query.transcripts.findFirst({
            where: (transcripts, { eq }) => eq(transcripts.meetingId, meeting.id)
          });

          if (transcript) {
            // Convert transcript content to string if it's an array
            const transcriptText = Array.isArray(transcript.content) 
              ? transcript.content.map(t => `${t.speaker}: ${t.text}`).join('\n')
              : transcript.content;
              
            await this.processTranscript(
              meeting.id,
              transcriptText,
              meeting.title
            );
            processedCount++;
            
            // Add delay between processing
            await new Promise(resolve => setTimeout(resolve, 2000));
          }
        }
      }
      
      console.log(`✅ Processed ${processedCount} TradieVA sessions`);
      
    } catch (error) {
      console.error('Error processing existing transcripts:', error);
    }
  }

  private generateShareToken(): string {
    return uuidv4();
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

    const automation = SimpleAutomationService.getInstance();
    await automation.processTranscript(
      meetingId,
      transcriptContent,
      meeting.title
    );
    
  } catch (error) {
    console.error(`Error processing transcript for automation:`, error);
  }
}

export default SimpleAutomationService;