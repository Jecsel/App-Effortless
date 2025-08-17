import { Worker, Job } from 'bullmq';
import { getWorkerConnection } from '../redisConnection';
import { WorkflowOrchestrationJob } from '../types';
import { QUEUE_NAMES, PHASE_DEPENDENCIES } from '../types';
import { automationDebugLogger } from '../../services/automationDebugLogger';
import { addAIAnalysisJob, addEmailNotificationJob } from '../automationQueues';
import { db } from '../../db';
import { analysisShareLinks, sharedAnalysisWorkflowSubmissions } from '../../../shared/schema';
import { eq } from 'drizzle-orm';

// Workflow phases and their steps
const WORKFLOW_PHASES = {
  foundation: {
    steps: [
      { number: 1, name: 'Personal Profile' },
      { number: 2, name: 'Business Core' }
    ],
    nextPhase: 'intelligence'
  },
  intelligence: {
    steps: [
      { number: 3, name: 'Operational Insights' }
    ],
    nextPhase: 'objectives'
  },
  objectives: {
    steps: [
      { number: 4, name: 'Role Objectives' },
      { number: 5, name: 'Key Tasks' }
    ],
    nextPhase: null // Final phase
  }
};

export const createWorkflowOrchestrationWorker = () => {
  const worker = new Worker<WorkflowOrchestrationJob>(
    QUEUE_NAMES.WORKFLOW_ORCHESTRATION,
    async (job: Job<WorkflowOrchestrationJob>) => {
      const startTime = Date.now();
      const { 
        meetingId, 
        transcriptContent, 
        participantEmails,
        currentPhase = 'foundation',
        completedSteps = []
      } = job.data;

      try {
        automationDebugLogger.logWorkflowStep(
          'WorkflowOrchestration',
          'orchestration_started',
          {
            meetingId,
            jobId: job.id,
            currentPhase,
            completedSteps
          }
        );

        // Get or create analysis record
        let [analysis] = await db
          .select()
          .from(analysisShareLinks)
          .where(eq(analysisShareLinks.meetingId, meetingId))
          .limit(1);

        if (!analysis) {
          // Create new analysis if it doesn't exist
          [analysis] = await db
            .insert(analysisShareLinks)
            .values({
              meetingId,
              shareToken: generateShareToken(),
              expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
              analysisStatus: 'processing',
              analysisStartedAt: new Date()
            })
            .returning();
        }

        const analysisId = analysis.id;
        
        // Collect all previous data for context
        const previousData: any = {};
        if (analysis.personalProfile) previousData.personalProfile = analysis.personalProfile;
        if (analysis.businessCore) previousData.businessCore = analysis.businessCore;
        if (analysis.operationalInsights) previousData.operationalInsights = analysis.operationalInsights;
        if (analysis.roleObjectives) previousData.roleObjectives = analysis.roleObjectives;
        if (analysis.keyTasks) previousData.keyTasks = analysis.keyTasks;

        // Process phases sequentially
        let processedSteps = 0;
        let currentProcessingPhase = currentPhase as keyof typeof WORKFLOW_PHASES;
        
        while (currentProcessingPhase) {
          const phase = WORKFLOW_PHASES[currentProcessingPhase];
          const phaseSteps = phase.steps;
          
          automationDebugLogger.logWorkflowStep(
            'WorkflowOrchestration',
            `processing_phase_${currentProcessingPhase}`,
            {
              meetingId,
              analysisId,
              phase: currentProcessingPhase,
              stepsToProcess: phaseSteps.length
            }
          );

          // Queue AI analysis jobs for this phase
          for (const step of phaseSteps) {
            if (!completedSteps.includes(step.number)) {
              await addAIAnalysisJob(
                meetingId,
                analysisId,
                currentProcessingPhase as any,
                step.number,
                step.name,
                transcriptContent,
                participantEmails,
                previousData
              );
              
              processedSteps++;
              
              // Add small delay between job submissions
              await new Promise(resolve => setTimeout(resolve, 1000));
            }
          }

          // Wait for phase completion (simplified - in production use proper job dependencies)
          await new Promise(resolve => setTimeout(resolve, 5000));
          
          // Check if all steps in phase are complete
          const [updatedAnalysis] = await db
            .select()
            .from(sharedAnalyses)
            .where(eq(sharedAnalyses.id, analysisId))
            .limit(1);
          
          const phaseComplete = phaseSteps.every(step => 
            updatedAnalysis?.completedSteps?.includes(step.number)
          );
          
          if (phaseComplete) {
            currentProcessingPhase = phase.nextPhase as keyof typeof WORKFLOW_PHASES;
            
            // Update analysis phase
            await db
              .update(sharedAnalyses)
              .set({
                currentPhase: currentProcessingPhase || 'completed',
                lastUpdatedAt: new Date()
              })
              .where(eq(sharedAnalyses.id, analysisId));
          } else {
            // Phase not complete, wait and retry
            break;
          }
        }

        // Check if workflow is complete
        const [finalAnalysis] = await db
          .select()
          .from(sharedAnalyses)
          .where(eq(sharedAnalyses.id, analysisId))
          .limit(1);

        if (finalAnalysis?.completedSteps?.length === 5) {
          // All steps complete - trigger notifications
          await db
            .update(sharedAnalyses)
            .set({
              status: 'completed',
              currentPhase: 'completed',
              automationCompletedAt: new Date(),
              lastUpdatedAt: new Date()
            })
            .where(eq(sharedAnalyses.id, analysisId));

          // Queue email notifications for participants
          const shareLink = `${process.env.VITE_BASE_URL || 'https://app.replit.com'}/shared-analysis/${meetingId}`;
          
          for (const email of participantEmails) {
            await addEmailNotificationJob(
              meetingId,
              analysisId,
              email,
              email.split('@')[0], // Extract name from email
              shareLink,
              'TradieVA Strategy Session Analysis',
              'completion'
            );
          }

          automationDebugLogger.logWorkflowStep(
            'WorkflowOrchestration',
            'workflow_completed',
            {
              meetingId,
              analysisId,
              totalStepsProcessed: 5,
              processingTime: Date.now() - startTime,
              shareLink
            }
          );

          return {
            success: true,
            completed: true,
            analysisId,
            shareLink,
            processingTime: Date.now() - startTime
          };
        }

        // Workflow partially complete
        return {
          success: true,
          completed: false,
          analysisId,
          processedSteps,
          currentPhase: currentProcessingPhase,
          processingTime: Date.now() - startTime
        };

      } catch (error) {
        automationDebugLogger.logError(
          'WorkflowOrchestration',
          'orchestration_failed',
          error as Error,
          {
            meetingId,
            jobId: job.id,
            currentPhase
          }
        );
        throw error;
      }
    },
    {
      connection: getWorkerConnection(),
      concurrency: 2, // Process up to 2 workflows simultaneously
      limiter: {
        max: 5,
        duration: 60000 // Max 5 workflows per minute
      }
    }
  );

  worker.on('completed', (job) => {
    console.log(`✅ Workflow orchestration completed: Meeting ${job.data.meetingId}`);
  });

  worker.on('failed', (job, err) => {
    console.error(`❌ Workflow orchestration failed: Meeting ${job?.data.meetingId}`, err.message);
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