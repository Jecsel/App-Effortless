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
  // Original fields for backward compatibility
  quoteResponseTime: z.string().optional(),
  jobUpdateFrequency: z.string().optional(),
  customerCommunicationQuality: z.string().optional(),
  customQuoteResponseTime: z.string().optional(),
  customJobUpdateFrequency: z.string().optional(),
  customCommunicationQuality: z.string().optional(),
  
  // New rating scale fields (1-10)
  quoteResponseScore: z.number().min(1).max(10).optional(),
  jobUpdateScore: z.number().min(1).max(10).optional(),
  communicationScore: z.number().min(1).max(10).optional(),
  
  // Additional impact metrics (1-10 scale)
  projectCompletionScore: z.number().min(1).max(10).optional(),
  resourceUtilizationScore: z.number().min(1).max(10).optional(),
  customerSatisfactionScore: z.number().min(1).max(10).optional(),
  revenueImpactScore: z.number().min(1).max(10).optional(),
  teamStressScore: z.number().min(1).max(10).optional(),
  
  // Custom notes for each area
  quoteResponseNotes: z.string().optional(),
  jobUpdateNotes: z.string().optional(),
  communicationNotes: z.string().optional(),
  projectCompletionNotes: z.string().optional(),
  resourceUtilizationNotes: z.string().optional(),
  customerSatisfactionNotes: z.string().optional(),
  revenueImpactNotes: z.string().optional(),
  teamStressNotes: z.string().optional(),
  
  // Multi-select options for each category
  quoteResponseFactors: z.array(z.string()).optional(),
  jobUpdateFactors: z.array(z.string()).optional(),
  communicationFactors: z.array(z.string()).optional(),
  
  // User-added custom options for future use
  customQuoteResponseOptions: z.array(z.string()).optional(),
  customJobUpdateOptions: z.array(z.string()).optional(),
  customCommunicationOptions: z.array(z.string()).optional(),
  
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

// Additional factor options for multi-select
export const QUOTE_RESPONSE_FACTORS = [
  'High workload',
  'Resource availability',
  'Project complexity',
  'Supply chain delays',
  'Approval processes',
  'Weather conditions',
  'Client responsiveness',
  'Technical requirements'
] as const;

export const JOB_UPDATE_FACTORS = [
  'Project management system',
  'Client preferences',
  'Team availability',
  'Communication tools',
  'Reporting requirements',
  'Budget constraints',
  'Time zone differences',
  'Documentation needs'
] as const;

export const COMMUNICATION_FACTORS = [
  'Clear expectations',
  'Regular check-ins',
  'Written documentation',
  'Visual updates',
  'Proactive communication',
  'Issue escalation',
  'Feedback loops',
  'Language barriers'
] as const;

// Score level descriptions
export const SCORE_LEVELS = {
  terrible: { min: 1, max: 3, label: 'Terrible', color: 'text-red-600 dark:text-red-400', bgColor: 'bg-red-50 dark:bg-red-900/20' },
  poor: { min: 4, max: 5, label: 'Poor', color: 'text-orange-600 dark:text-orange-400', bgColor: 'bg-orange-50 dark:bg-orange-900/20' },
  average: { min: 6, max: 7, label: 'Average', color: 'text-yellow-600 dark:text-yellow-400', bgColor: 'bg-yellow-50 dark:bg-yellow-900/20' },
  good: { min: 8, max: 9, label: 'Good', color: 'text-green-600 dark:text-green-400', bgColor: 'bg-green-50 dark:bg-green-900/20' },
  excellent: { min: 10, max: 10, label: 'Excellent', color: 'text-emerald-600 dark:text-emerald-400', bgColor: 'bg-emerald-50 dark:bg-emerald-900/20' }
} as const;

export function getScoreLevel(score: number) {
  if (score >= 1 && score <= 3) return SCORE_LEVELS.terrible;
  if (score >= 4 && score <= 5) return SCORE_LEVELS.poor;
  if (score >= 6 && score <= 7) return SCORE_LEVELS.average;
  if (score >= 8 && score <= 9) return SCORE_LEVELS.good;
  if (score === 10) return SCORE_LEVELS.excellent;
  return SCORE_LEVELS.average;
}

export type QuoteResponseOption = typeof QUOTE_RESPONSE_OPTIONS[number];
export type JobUpdateOption = typeof JOB_UPDATE_OPTIONS[number]; 
export type CommunicationQualityOption = typeof COMMUNICATION_QUALITY_OPTIONS[number];
export type QuoteResponseFactor = typeof QUOTE_RESPONSE_FACTORS[number];
export type JobUpdateFactor = typeof JOB_UPDATE_FACTORS[number];
export type CommunicationFactor = typeof COMMUNICATION_FACTORS[number];