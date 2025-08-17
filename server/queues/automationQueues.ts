import { Queue, Worker, QueueEvents } from 'bullmq';
import { getQueueConnection, getWorkerConnection } from './redisConnection';
import { 
  QUEUE_NAMES, 
  DEFAULT_JOB_OPTIONS,
  TranscriptDetectionJob,
  AIAnalysisJob,
  EmailNotificationJob,
  SMSNotificationJob,
  WorkflowOrchestrationJob
} from './types';
import { automationDebugLogger } from '../services/automationDebugLogger';

// Queue instances
export const transcriptDetectionQueue = new Queue<TranscriptDetectionJob>(
  QUEUE_NAMES.TRANSCRIPT_DETECTION,
  {
    connection: getQueueConnection(),
    defaultJobOptions: DEFAULT_JOB_OPTIONS
  }
);

export const aiAnalysisQueue = new Queue<AIAnalysisJob>(
  QUEUE_NAMES.AI_ANALYSIS,
  {
    connection: getQueueConnection(),
    defaultJobOptions: {
      ...DEFAULT_JOB_OPTIONS,
      attempts: 5, // More retries for AI analysis
      backoff: {
        type: 'exponential',
        delay: 10000 // Longer delay between retries
      }
    }
  }
);

export const emailNotificationQueue = new Queue<EmailNotificationJob>(
  QUEUE_NAMES.EMAIL_NOTIFICATION,
  {
    connection: getQueueConnection(),
    defaultJobOptions: DEFAULT_JOB_OPTIONS
  }
);

export const smsNotificationQueue = new Queue<SMSNotificationJob>(
  QUEUE_NAMES.SMS_NOTIFICATION,
  {
    connection: getQueueConnection(),
    defaultJobOptions: DEFAULT_JOB_OPTIONS
  }
);

export const workflowOrchestrationQueue = new Queue<WorkflowOrchestrationJob>(
  QUEUE_NAMES.WORKFLOW_ORCHESTRATION,
  {
    connection: getQueueConnection(),
    defaultJobOptions: {
      ...DEFAULT_JOB_OPTIONS,
      priority: 1 // Higher priority for orchestration jobs
    }
  }
);

// Queue Events for monitoring
export const createQueueEvents = (queueName: string) => {
  const events = new QueueEvents(queueName, {
    connection: getQueueConnection()
  });

  events.on('completed', ({ jobId, returnvalue }) => {
    automationDebugLogger.logWorkflowStep('Queue', `${queueName}_completed`, {
      jobId,
      result: returnvalue
    });
  });

  events.on('failed', ({ jobId, failedReason }) => {
    automationDebugLogger.logError('Queue', `${queueName}_failed`, new Error(failedReason), {
      jobId
    });
  });

  events.on('progress', ({ jobId, data }) => {
    automationDebugLogger.logWorkflowStep('Queue', `${queueName}_progress`, {
      jobId,
      progress: data
    }, 'debug');
  });

  return events;
};

// Initialize queue events
export const initializeQueueEvents = () => {
  const queues = [
    QUEUE_NAMES.TRANSCRIPT_DETECTION,
    QUEUE_NAMES.AI_ANALYSIS,
    QUEUE_NAMES.EMAIL_NOTIFICATION,
    QUEUE_NAMES.SMS_NOTIFICATION,
    QUEUE_NAMES.WORKFLOW_ORCHESTRATION
  ];

  queues.forEach(queueName => {
    createQueueEvents(queueName);
  });

  console.log('✅ Queue events initialized for monitoring');
};

// Helper function to add a TradieVA transcript detection job
export const addTranscriptDetectionJob = async (
  meetingId: number,
  meetingTitle: string,
  transcriptContent: string,
  participantEmails: string[],
  zoomMeetingUuid: string
) => {
  const job = await transcriptDetectionQueue.add(
    'detect-tradieva-transcript',
    {
      meetingId,
      meetingTitle,
      participantEmails,
      transcriptContent,
      downloadedAt: new Date(),
      zoomMeetingUuid
    },
    {
      priority: meetingTitle.toLowerCase().includes('strategy session') ? 1 : 2
    }
  );

  automationDebugLogger.logWorkflowStep('AutomationQueue', 'transcript_job_added', {
    meetingId,
    jobId: job.id,
    meetingTitle,
    isTradieVA: meetingTitle.toLowerCase().includes('tradieva')
  });

  return job;
};

// Helper function to add an AI analysis job
export const addAIAnalysisJob = async (
  meetingId: number,
  analysisId: number,
  phase: 'foundation' | 'intelligence' | 'objectives',
  stepNumber: number,
  stepName: string,
  transcriptContent: string,
  participantEmails: string[],
  previousData?: any
) => {
  const job = await aiAnalysisQueue.add(
    `ai-analysis-step-${stepNumber}`,
    {
      meetingId,
      analysisId,
      phase,
      stepNumber,
      stepName,
      previousData,
      transcriptContent,
      participantEmails,
      retryCount: 0
    },
    {
      delay: stepNumber === 1 ? 0 : 2000, // Add delay between steps
      priority: 6 - stepNumber // Higher priority for earlier steps
    }
  );

  automationDebugLogger.logWorkflowStep('AutomationQueue', 'ai_analysis_job_added', {
    meetingId,
    analysisId,
    jobId: job.id,
    phase,
    stepNumber,
    stepName
  });

  return job;
};

// Helper function to add notification jobs
export const addEmailNotificationJob = async (
  meetingId: number,
  analysisId: number,
  recipientEmail: string,
  recipientName: string,
  shareLink: string,
  meetingTitle: string,
  notificationType: 'initial' | 'reminder' | 'completion' = 'completion'
) => {
  const job = await emailNotificationQueue.add(
    'send-email-notification',
    {
      meetingId,
      analysisId,
      recipientEmail,
      recipientName,
      shareLink,
      meetingTitle,
      analysisCompletedAt: new Date(),
      notificationType
    },
    {
      delay: notificationType === 'reminder' ? 24 * 60 * 60 * 1000 : 0 // 24 hour delay for reminders
    }
  );

  automationDebugLogger.logWorkflowStep('AutomationQueue', 'email_job_added', {
    meetingId,
    analysisId,
    jobId: job.id,
    recipientEmail,
    notificationType
  });

  return job;
};

// Get queue statistics
export const getQueueStats = async () => {
  const stats: Record<string, any> = {};
  
  const queues = [
    { name: QUEUE_NAMES.TRANSCRIPT_DETECTION, queue: transcriptDetectionQueue },
    { name: QUEUE_NAMES.AI_ANALYSIS, queue: aiAnalysisQueue },
    { name: QUEUE_NAMES.EMAIL_NOTIFICATION, queue: emailNotificationQueue },
    { name: QUEUE_NAMES.SMS_NOTIFICATION, queue: smsNotificationQueue },
    { name: QUEUE_NAMES.WORKFLOW_ORCHESTRATION, queue: workflowOrchestrationQueue }
  ];

  for (const { name, queue } of queues) {
    const [waiting, active, completed, failed, delayed] = await Promise.all([
      queue.getWaitingCount(),
      queue.getActiveCount(),
      queue.getCompletedCount(),
      queue.getFailedCount(),
      queue.getDelayedCount()
    ]);

    stats[name] = {
      waiting,
      active,
      completed,
      failed,
      delayed,
      total: waiting + active + completed + failed + delayed
    };
  }

  return stats;
};