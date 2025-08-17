// BullMQ Job Types and Payloads

export interface TranscriptDetectionJob {
  meetingId: number;
  meetingTitle: string;
  participantEmails: string[];
  transcriptContent: string;
  downloadedAt: Date;
  zoomMeetingUuid: string;
}

export interface AIAnalysisJob {
  meetingId: number;
  analysisId: number;
  phase: 'foundation' | 'intelligence' | 'objectives';
  stepNumber: number;
  stepName: string;
  previousData?: any; // Data from previous steps
  transcriptContent: string;
  participantEmails: string[];
  retryCount?: number;
}

export interface EmailNotificationJob {
  meetingId: number;
  analysisId: number;
  recipientEmail: string;
  recipientName: string;
  shareLink: string;
  meetingTitle: string;
  analysisCompletedAt: Date;
  notificationType: 'initial' | 'reminder' | 'completion';
}

export interface SMSNotificationJob {
  meetingId: number;
  analysisId: number;
  recipientPhone: string;
  recipientName: string;
  shareLink: string;
  meetingTitle: string;
  notificationType: 'initial' | 'completion';
}

export interface WorkflowOrchestrationJob {
  meetingId: number;
  transcriptContent: string;
  participantEmails: string[];
  startedAt: Date;
  currentPhase?: 'foundation' | 'intelligence' | 'objectives';
  completedSteps?: number[];
}

// Job Result Types
export interface AIAnalysisResult {
  success: boolean;
  data?: any;
  confidence?: number;
  metadata?: any;
  error?: string;
  processingTime: number;
}

export interface NotificationResult {
  success: boolean;
  messageId?: string;
  error?: string;
  sentAt?: Date;
}

// Queue Names
export const QUEUE_NAMES = {
  TRANSCRIPT_DETECTION: 'transcript-detection',
  AI_ANALYSIS: 'ai-analysis',
  EMAIL_NOTIFICATION: 'email-notification',
  SMS_NOTIFICATION: 'sms-notification',
  WORKFLOW_ORCHESTRATION: 'workflow-orchestration'
} as const;

// Job Options
export const DEFAULT_JOB_OPTIONS = {
  attempts: 3,
  backoff: {
    type: 'exponential' as const,
    delay: 5000
  },
  removeOnComplete: {
    age: 24 * 3600, // Keep completed jobs for 24 hours
    count: 100 // Keep last 100 completed jobs
  },
  removeOnFail: {
    age: 7 * 24 * 3600, // Keep failed jobs for 7 days
    count: 1000 // Keep last 1000 failed jobs
  }
};

// Phase Dependencies
export const PHASE_DEPENDENCIES = {
  foundation: {
    steps: [1, 2], // Personal Profile, Business Core
    requiredFields: {
      1: ['personality', 'passions'],
      2: ['website', 'industryType', 'businessDescription']
    }
  },
  intelligence: {
    steps: [3], // Operational Insights
    dependencies: ['foundation'],
    requiredFields: {
      3: ['currentChallenges', 'goals12Months']
    }
  },
  objectives: {
    steps: [4, 5], // Role Objectives, Key Tasks
    dependencies: ['foundation', 'intelligence'],
    requiredFields: {
      4: ['objectives'],
      5: ['keyTasks']
    }
  }
};