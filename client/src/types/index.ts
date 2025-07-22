// Re-export shared types for client use
export type {
  User,
  InsertUser,
  ZoomCredentials,
  InsertZoomCredentials,
  Meeting,
  InsertMeeting,
  Transcript,
  InsertTranscript,
  Analysis,
  InsertAnalysis
} from '@shared/schema';

// Additional client-specific types
export interface DashboardData {
  stats: {
    totalCalls: number;
    avgTalkRatio: number;
    avgSentiment: number;
    avgDuration: number;
  };
  recentMeetings: Meeting[];
  analyses: Analysis[];
}

export interface TranscriptContent {
  speaker: string;
  text: string;
  timestamp: string;
  duration?: number;
}