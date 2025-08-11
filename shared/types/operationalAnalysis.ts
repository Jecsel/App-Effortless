// Types for team structure and busy impact analysis
import { z } from 'zod';

// Team Structure schema and types
export const teamStructureSchema = z.object({
  totalEmployees: z.number().min(0).optional(),
  numberOfContractors: z.number().min(0).optional(),
  otherTeamDetails: z.string().optional(),
  confidence: z.number().min(0).max(1).optional(),
  evidence: z.array(z.string()).optional(),
});

export type TeamStructure = z.infer<typeof teamStructureSchema>;

// Busy Impact Analysis schema and types
export const busyImpactAnalysisSchema = z.object({
  quoteResponseTime: z.string().optional(),
  jobUpdateFrequency: z.string().optional(),
  customerCommunicationQuality: z.string().optional(),
  customQuoteResponseTime: z.string().optional(),
  customJobUpdateFrequency: z.string().optional(),
  customCommunicationQuality: z.string().optional(),
  confidence: z.number().min(0).max(1).optional(),
  evidence: z.array(z.string()).optional(),
});

export type BusyImpactAnalysis = z.infer<typeof busyImpactAnalysisSchema>;

// Combined operational insights schema
export const operationalInsightsSchema = z.object({
  teamStructureData: teamStructureSchema.optional(),
  busyImpactData: busyImpactAnalysisSchema.optional(),
});

export type OperationalInsights = z.infer<typeof operationalInsightsSchema>;

// Predefined options for UI
export const QUOTE_RESPONSE_OPTIONS = [
  'Same day',
  '1-2 days', 
  '3-5 days',
  '1+ weeks'
] as const;

export const JOB_UPDATE_OPTIONS = [
  'Daily updates',
  'Weekly updates', 
  'At milestones',
  'When complete'
] as const;

export const COMMUNICATION_QUALITY_OPTIONS = [
  'Excellent',
  'Good',
  'Fair', 
  'Needs improvement'
] as const;

export type QuoteResponseOption = typeof QUOTE_RESPONSE_OPTIONS[number];
export type JobUpdateOption = typeof JOB_UPDATE_OPTIONS[number]; 
export type CommunicationQualityOption = typeof COMMUNICATION_QUALITY_OPTIONS[number];