import { Worker, Job } from 'bullmq';
import { getWorkerConnection } from '../redisConnection';
import { TranscriptDetectionJob } from '../types';
import { QUEUE_NAMES } from '../types';
import { automationDebugLogger } from '../../services/automationDebugLogger';
import { addAIAnalysisJob, workflowOrchestrationQueue } from '../automationQueues';
import { db } from '../../db';
import { analysisShareLinks } from '../../../shared/schema';

// Pattern matching for Strategy Sessions (TradieVA, BuildersVA, ContractorVA)
const STRATEGY_SESSION_PATTERNS = [
  // TradieVA patterns
  /tradieva.*strategy.*session/i,
  /strategy.*session.*tradieva/i,
  /tradieva.*strategic/i,
  /tradieva.*consultation/i,
  /tradieva.*onboarding/i,
  /tradieva.*meeting/i,
  // BuildersVA/ContractorVA patterns
  /buildersva.*strategy.*session/i,
  /strategy.*session.*buildersva/i,
  /contractorva.*strategy.*session/i,
  /strategy.*session.*contractorva/i,
  /buildersva.*\/?.*contractorva.*strategy.*session/i,
  /contractorva.*\/?.*buildersva.*strategy.*session/i
];

const isStrategySession = (meetingTitle: string): boolean => {
  return STRATEGY_SESSION_PATTERNS.some(pattern => pattern.test(meetingTitle));
};

export const createTranscriptDetectionWorker = () => {
  const worker = new Worker<TranscriptDetectionJob>(
    QUEUE_NAMES.TRANSCRIPT_DETECTION,
    async (job: Job<TranscriptDetectionJob>) => {
      const startTime = Date.now();
      const { meetingId, meetingTitle, transcriptContent, participantEmails } = job.data;

      try {
        automationDebugLogger.logWorkflowStep(
          'TranscriptDetection',
          'processing_started',
          {
            meetingId,
            meetingTitle,
            jobId: job.id,
            transcriptLength: transcriptContent.length
          }
        );

        // Check if this is a Strategy Session
        const isStrategy = isStrategySession(meetingTitle);
        
        if (!isStrategy) {
          automationDebugLogger.logWorkflowStep(
            'TranscriptDetection',
            'skipped_non_strategy_session',
            {
              meetingId,
              meetingTitle
            },
            'debug'
          );
          return {
            success: true,
            skipped: true,
            reason: 'Not a Strategy Session'
          };
        }

        // Check if analysis already exists
        const existingAnalysis = await db
          .select()
          .from(analysisShareLinks)
          .where(eq(analysisShareLinks.meetingId, meetingId))
          .limit(1);

        if (existingAnalysis.length > 0) {
          automationDebugLogger.logWorkflowStep(
            'TranscriptDetection',
            'analysis_exists',
            {
              meetingId,
              analysisId: existingAnalysis[0].id,
              meetingTitle
            },
            'debug'
          );
          
          // Check if analysis is incomplete
          const analysis = existingAnalysis[0];
          if (analysis.analysisStatus !== 'complete') {
            // Resume incomplete analysis
            await workflowOrchestrationQueue.add(
              'resume-workflow',
              {
                meetingId,
                transcriptContent,
                participantEmails,
                startedAt: new Date()
              }
            );
            
            return {
              success: true,
              resumed: true,
              analysisId: analysis.id
            };
          }
          
          return {
            success: true,
            skipped: true,
            reason: 'Analysis already completed',
            analysisId: analysis.id
          };
        }

        // Create new shared analysis record
        const [newAnalysis] = await db
          .insert(analysisShareLinks)
          .values({
            meetingId,
            shareToken: generateShareToken(),
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
            analysisStatus: 'processing',
            analysisStartedAt: new Date()
          })
          .returning();

        automationDebugLogger.logWorkflowStep(
          'TranscriptDetection',
          'analysis_created',
          {
            meetingId,
            analysisId: newAnalysis.id,
            meetingTitle,
            shareToken: newAnalysis.shareToken
          }
        );

        // Start workflow orchestration
        await workflowOrchestrationQueue.add(
          'start-workflow',
          {
            meetingId,
            transcriptContent,
            participantEmails,
            startedAt: new Date()
          },
          {
            priority: 1
          }
        );

        const processingTime = Date.now() - startTime;
        automationDebugLogger.logWorkflowStep(
          'TranscriptDetection',
          'processing_completed',
          {
            meetingId,
            analysisId: newAnalysis.id,
            processingTime,
            isStrategySession: isStrategy
          }
        );

        return {
          success: true,
          analysisId: newAnalysis.id,
          shareToken: newAnalysis.shareToken,
          processingTime
        };

      } catch (error) {
        automationDebugLogger.logError(
          'TranscriptDetection',
          'processing_failed',
          error as Error,
          {
            meetingId,
            meetingTitle,
            jobId: job.id
          }
        );
        throw error;
      }
    },
    {
      connection: getWorkerConnection(),
      concurrency: 5, // Process up to 5 transcripts simultaneously
      limiter: {
        max: 10,
        duration: 60000 // Max 10 jobs per minute
      }
    }
  );

  worker.on('completed', (job) => {
    console.log(`✅ Transcript detection completed: ${job.id}`);
  });

  worker.on('failed', (job, err) => {
    console.error(`❌ Transcript detection failed: ${job?.id}`, err);
  });

  return worker;
};

// Helper function to generate share token
function generateShareToken(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let token = '';
  for (let i = 0; i < 32; i++) {
    token += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return token;
}

// Import eq from drizzle-orm
import { eq } from 'drizzle-orm';