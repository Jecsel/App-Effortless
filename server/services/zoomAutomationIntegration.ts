// Integration between Zoom sync and automation queue system
import { addTranscriptDetectionJob } from '../queues/automationQueues';
import { automationDebugLogger } from './automationDebugLogger';
import { db } from '../db';
import { meetings, transcripts } from '../../shared/schema';
import { eq } from 'drizzle-orm';

// Pattern matching for Strategy Sessions (TradieVA, BuildersVA, ContractorVA)
const STRATEGY_SESSION_PATTERNS = [
  // TradieVA patterns
  /tradieva.*strategy.*session/i,
  /strategy.*session.*tradieva/i,
  /tradieva.*strategic/i,
  /tradieva.*consultation/i,
  /tradieva.*onboarding/i,
  // BuildersVA/ContractorVA patterns
  /buildersva.*strategy.*session/i,
  /strategy.*session.*buildersva/i,
  /contractorva.*strategy.*session/i,
  /strategy.*session.*contractorva/i,
  /buildersva.*\/?.*contractorva.*strategy.*session/i,
  /contractorva.*\/?.*buildersva.*strategy.*session/i
];

export class ZoomAutomationIntegration {
  /**
   * Check if a meeting title indicates a Strategy Session (TradieVA, BuildersVA, or ContractorVA)
   */
  static isStrategySession(meetingTitle: string): boolean {
    return STRATEGY_SESSION_PATTERNS.some(pattern => pattern.test(meetingTitle));
  }

  /**
   * Process a newly downloaded transcript for automation
   */
  static async processTranscriptForAutomation(
    meetingId: number,
    transcriptContent: string,
    meetingTitle: string,
    participantEmails: string[],
    zoomMeetingUuid: string
  ): Promise<void> {
    try {
      // Check if this is a Strategy Session
      if (!this.isStrategySession(meetingTitle)) {
        automationDebugLogger.logWorkflowStep(
          'ZoomAutomationIntegration',
          'skipped_non_strategy_session',
          {
            meetingId,
            meetingTitle
          },
          'debug'
        );
        return;
      }

      automationDebugLogger.logWorkflowStep(
        'ZoomAutomationIntegration',
        'strategy_session_detected',
        {
          meetingId,
          meetingTitle,
          participantCount: participantEmails.length,
          transcriptLength: transcriptContent.length
        }
      );

      // Add to transcript detection queue for automated processing
      const job = await addTranscriptDetectionJob(
        meetingId,
        meetingTitle,
        transcriptContent,
        participantEmails,
        zoomMeetingUuid
      );

      automationDebugLogger.logWorkflowStep(
        'ZoomAutomationIntegration',
        'automation_triggered',
        {
          meetingId,
          meetingTitle,
          jobId: job.id,
          queueName: job.queueName
        }
      );

      console.log(`🤖 Automation triggered for Strategy Session: ${meetingTitle} (Meeting ID: ${meetingId})`);
      
    } catch (error) {
      automationDebugLogger.logError(
        'ZoomAutomationIntegration',
        'automation_trigger_failed',
        error as Error,
        {
          meetingId,
          meetingTitle
        }
      );
      console.error(`❌ Failed to trigger automation for meeting ${meetingId}:`, error);
    }
  }

  /**
   * Hook to be called when a transcript is successfully downloaded
   */
  static async onTranscriptDownloaded(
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
        console.error(`Meeting ${meetingId} not found in database`);
        return;
      }

      // Extract participant emails from meeting data
      const participantEmails = meeting.participants?.map(p => p.email).filter(Boolean) as string[] || [];
      
      // Process for automation
      await this.processTranscriptForAutomation(
        meetingId,
        transcriptContent,
        meeting.title,
        participantEmails,
        meeting.zoomMeetingId || ''
      );
      
    } catch (error) {
      console.error(`Error processing transcript for automation:`, error);
    }
  }

  /**
   * Batch process existing transcripts for Strategy Sessions
   */
  static async processExistingTranscripts(): Promise<void> {
    try {
      console.log('🔍 Scanning existing transcripts for Strategy Sessions...');
      
      // Get all meetings with transcripts
      const meetingsWithTranscripts = await db
        .select({
          meeting: meetings,
          transcript: transcripts
        })
        .from(meetings)
        .innerJoin(transcripts, eq(meetings.id, transcripts.meetingId))
        .limit(100); // Process in batches

      let strategySessionCount = 0;
      
      for (const { meeting, transcript } of meetingsWithTranscripts) {
        if (this.isStrategySession(meeting.title)) {
          strategySessionCount++;
          
          // Convert transcript content to string if it's an array
          const transcriptText = Array.isArray(transcript.content) 
            ? transcript.content.map(t => `${t.speaker}: ${t.text}`).join('\n')
            : transcript.content;
          
          // Extract participant emails from meeting data
          const participantEmails = meeting.participants?.map(p => p.email).filter(Boolean) as string[] || [];
          
          await this.processTranscriptForAutomation(
            meeting.id,
            transcriptText,
            meeting.title,
            participantEmails,
            meeting.zoomMeetingId || ''
          );
          
          // Add delay to avoid overwhelming the queue
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      }
      
      console.log(`✅ Processed ${strategySessionCount} Strategy Sessions for automation`);
      
    } catch (error) {
      console.error('Error processing existing transcripts:', error);
    }
  }
}

export default ZoomAutomationIntegration;