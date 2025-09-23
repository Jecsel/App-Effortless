// Integration between Zoom sync and automation queue system
import { addTranscriptDetectionJob } from '../queues/automationQueues';
import { automationDebugLogger } from './automationDebugLogger';
import { db } from '../db';
import { meetings, transcripts } from '../../shared/schema';
import { eq } from 'drizzle-orm';

// Pattern matching for TradieVA Strategy Sessions
const TRADIEVA_PATTERNS = [
  /tradieva.*strategy.*session/i,
  /strategy.*session.*tradieva/i,
  /tradieva.*strategic/i,
  /tradieva.*consultation/i,
  /tradieva.*onboarding/i
];

export class ZoomAutomationIntegration {
  /**
   * Check if a meeting title indicates a TradieVA Strategy Session
   */
  static isTradiVASession(meetingTitle: string): boolean {
    return TRADIEVA_PATTERNS.some(pattern => pattern.test(meetingTitle));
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
      // Check if this is a TradieVA session
      if (!this.isTradiVASession(meetingTitle)) {
        automationDebugLogger.logWorkflowStep(
          'ZoomAutomationIntegration',
          'skipped_non_tradieva',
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
        'tradieva_session_detected',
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

      console.log(`🤖 Automation triggered for TradieVA session: ${meetingTitle} (Meeting ID: ${meetingId})`);
      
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
      const participantEmails = (meeting.participants || []).map(p => p.email).filter((email): email is string => !!email);
      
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
   * Batch process existing transcripts for TradieVA sessions
   */
  static async processExistingTranscripts(): Promise<void> {
    try {
      console.log('🔍 Scanning existing transcripts for TradieVA sessions...');
      
      // Get all meetings with transcripts
      const meetingsWithTranscripts = await db
        .select({
          meeting: meetings,
          transcript: transcripts
        })
        .from(meetings)
        .innerJoin(transcripts, eq(meetings.id, transcripts.meetingId))
        .limit(100); // Process in batches

      let tradieVACount = 0;
      
      for (const { meeting, transcript } of meetingsWithTranscripts) {
        if (this.isTradiVASession(meeting.title)) {
          tradieVACount++;
          
          await this.processTranscriptForAutomation(
            meeting.id,
            transcript.rawText,
            meeting.title,
            (meeting.participants || []).map(p => p.email).filter((email): email is string => !!email),
            meeting.zoomMeetingId || ''
          );
          
          // Add delay to avoid overwhelming the queue
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      }
      
      console.log(`✅ Processed ${tradieVACount} TradieVA sessions for automation`);
      
    } catch (error) {
      console.error('Error processing existing transcripts:', error);
    }
  }
}

export default ZoomAutomationIntegration;