import { Worker, Job } from 'bullmq';
import { getWorkerConnection } from '../redisConnection';
import { AIAnalysisJob, AIAnalysisResult } from '../types';
import { QUEUE_NAMES, PHASE_DEPENDENCIES } from '../types';
import { automationDebugLogger } from '../../services/automationDebugLogger';
import { AIWorkflowAnalyzer } from '../../services/aiWorkflowAnalyzer';
import { db } from '../../db';
import { analysisShareLinks, sharedAnalysisWorkflowSubmissions } from '../../../shared/schema';
import { eq } from 'drizzle-orm';

// Step configurations
const STEP_CONFIGS = {
  1: { name: 'Personal Profile', field: 'personalProfile' },
  2: { name: 'Business Core', field: 'businessCore' },
  3: { name: 'Operational Insights', field: 'operationalInsights' },
  4: { name: 'Role Objectives', field: 'roleObjectives' },
  5: { name: 'Key Tasks', field: 'keyTasks' }
};

export const createAIAnalysisWorker = () => {
  const worker = new Worker<AIAnalysisJob, AIAnalysisResult>(
    QUEUE_NAMES.AI_ANALYSIS,
    async (job: Job<AIAnalysisJob>) => {
      const startTime = Date.now();
      const { 
        meetingId, 
        analysisId, 
        phase, 
        stepNumber, 
        stepName,
        transcriptContent,
        participantEmails,
        previousData,
        retryCount = 0
      } = job.data;

      try {
        // Update job progress
        await job.updateProgress({
          phase,
          step: stepNumber,
          status: 'processing'
        });

        automationDebugLogger.logAIAnalysis(
          `step${stepNumber}`,
          `${stepName}_started`,
          {
            meetingId,
            analysisId,
            phase,
            retryCount
          }
        );

        // Prepare AI context
        const aiContext = {
          meetingId,
          meetingTranscript: transcriptContent,
          participantEmails,
          previousAnalysis: previousData,
          meetingDuration: 60, // Default 60 minutes for TradieVA sessions
          confidenceThreshold: 0.7 // Default confidence threshold
        };

        // Execute appropriate AI analysis based on step
        let result: any;
        let confidence = 0;
        let metadata: any = {};

        switch (stepNumber) {
          case 1: // Personal Profile
            const profileResult = await AIWorkflowAnalyzer.analyzePersonalProfile(aiContext);
            result = profileResult.data;
            confidence = profileResult.overallConfidence;
            metadata = profileResult.metadata;
            break;

          case 2: // Business Core
            const businessResult = await AIWorkflowAnalyzer.analyzeBusinessCore(
              aiContext,
              previousData?.personalProfile
            );
            result = businessResult.data;
            confidence = businessResult.overallConfidence;
            metadata = businessResult.metadata;
            break;

          case 3: // Operational Insights
            const insightsResult = await AIWorkflowAnalyzer.analyzeOperationalInsights(
              aiContext,
              previousData?.personalProfile,
              previousData?.businessCore
            );
            result = insightsResult.data;
            confidence = insightsResult.overallConfidence;
            metadata = insightsResult.metadata;
            break;

          case 4: // Role Objectives
            const objectivesResult = await AIWorkflowAnalyzer.analyzeRoleObjectives(
              aiContext,
              previousData?.personalProfile,
              previousData?.businessCore,
              previousData?.operationalInsights
            );
            result = objectivesResult.data;
            confidence = objectivesResult.overallConfidence;
            metadata = objectivesResult.metadata;
            break;

          case 5: // Key Tasks
            const tasksResult = await AIWorkflowAnalyzer.analyzeKeyTasks(
              aiContext,
              previousData?.roleObjectives
            );
            result = tasksResult.data;
            confidence = tasksResult.overallConfidence;
            metadata = tasksResult.metadata;
            break;

          default:
            throw new Error(`Unknown analysis step: ${stepNumber}`);
        }

        // Update shared analysis record with results
        const fieldName = STEP_CONFIGS[stepNumber as keyof typeof STEP_CONFIGS].field;
        const updateData: any = {
          [fieldName]: result,
          lastUpdatedAt: new Date(),
          status: 'in_progress'
        };

        // Update completed steps
        const [currentAnalysis] = await db
          .select()
          .from(sharedAnalyses)
          .where(eq(sharedAnalyses.id, analysisId))
          .limit(1);

        if (currentAnalysis) {
          const completedSteps = currentAnalysis.completedSteps || [];
          if (!completedSteps.includes(stepNumber)) {
            completedSteps.push(stepNumber);
            updateData.completedSteps = completedSteps;
          }

          // Check if phase is complete
          const phaseSteps = PHASE_DEPENDENCIES[phase].steps;
          const phaseComplete = phaseSteps.every(step => completedSteps.includes(step));
          
          if (phaseComplete) {
            // Determine next phase
            if (phase === 'foundation') {
              updateData.currentPhase = 'intelligence';
            } else if (phase === 'intelligence') {
              updateData.currentPhase = 'objectives';
            } else if (phase === 'objectives' && stepNumber === 5) {
              updateData.currentPhase = 'completed';
              updateData.status = 'completed';
              updateData.automationCompletedAt = new Date();
            }
          }

          // Save to database
          await db
            .update(sharedAnalyses)
            .set(updateData)
            .where(eq(sharedAnalyses.id, analysisId));
        }

        const processingTime = Date.now() - startTime;

        // Update job progress
        await job.updateProgress({
          phase,
          step: stepNumber,
          status: 'completed',
          confidence,
          processingTime
        });

        automationDebugLogger.logAIAnalysis(
          `step${stepNumber}`,
          `${stepName}_completed`,
          {
            meetingId,
            analysisId,
            phase,
            confidence,
            processingTime,
            fieldsExtracted: Object.keys(result).length
          },
          processingTime
        );

        return {
          success: true,
          data: result,
          confidence,
          metadata,
          processingTime
        };

      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        
        automationDebugLogger.logAIAnalysisError(
          `step${stepNumber}`,
          error as Error,
          {
            meetingId,
            analysisId,
            phase,
            retryCount,
            jobId: job.id
          }
        );

        // Update job progress with error
        await job.updateProgress({
          phase,
          step: stepNumber,
          status: 'failed',
          error: errorMessage
        });

        // Check if we should retry with different parameters
        if (retryCount < 2 && errorMessage.includes('rate limit')) {
          // Add exponential backoff for rate limit errors
          await new Promise(resolve => setTimeout(resolve, Math.pow(2, retryCount) * 10000));
          
          // Update retry count in job data
          await job.updateData({
            ...job.data,
            retryCount: retryCount + 1
          });
          
          throw new Error(`Rate limited - will retry (attempt ${retryCount + 1}/3)`);
        }

        return {
          success: false,
          error: errorMessage,
          processingTime: Date.now() - startTime
        };
      }
    },
    {
      connection: getWorkerConnection(),
      concurrency: 3, // Process up to 3 AI analyses simultaneously
      limiter: {
        max: 5,
        duration: 60000 // Max 5 AI calls per minute to avoid rate limits
      }
    }
  );

  worker.on('completed', (job) => {
    console.log(`✅ AI Analysis completed: Step ${job.data.stepNumber} for meeting ${job.data.meetingId}`);
  });

  worker.on('failed', (job, err) => {
    console.error(`❌ AI Analysis failed: Step ${job?.data.stepNumber}`, err.message);
  });

  worker.on('progress', (job, progress) => {
    console.log(`📊 AI Analysis progress: ${JSON.stringify(progress)}`);
  });

  return worker;
};