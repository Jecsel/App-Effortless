/**
 * General Analysis Structure for Meeting Transcript Analysis
 * Combines all 3 steps with full metadata and traceability
 */

import { 
  StandardFieldStructure, 
  PersonalProfileFields,
  BusinessDetailsFields,
  OperationalInsightsFields,
  DataSource,
  FieldMetadata,
  AIModel,
  AIProvider
} from './analysisFieldStructure';

/**
 * Individual step in the analysis workflow
 */
export interface AnalysisStep {
  step: 1 | 2 | 3 | 4 | 5;
  fields: Partial<PersonalProfileFields> | Partial<BusinessDetailsFields> | Partial<OperationalInsightsFields> | any;
  isComplete: boolean;
  completedAt?: string;
  lastModified?: string;
  errors?: string[];
}

/**
 * Complete general analysis structure for meeting transcripts
 */
export interface GeneralAnalysisStructure {
  meetingId: number;
  transcript: string;
  participants: string[];
  recordingUrl?: string;
  duration?: number;
  analyzedAt: string;
  aiModel: AIModel;
  aiProvider: AIProvider;
  
  // Step-based analysis with full metadata
  steps: AnalysisStep[];
  
  // Raw AI analysis output combining all insights
  rawAnalysisOutput?: string;
  
  // Analysis metadata
  analysisMetadata?: {
    totalProcessingTime?: number;
    tokenUsage?: {
      input: number;
      output: number;
      total: number;
    };
    confidenceScore?: number;
    analysisVersion?: string;
    errors?: string[];
    warnings?: string[];
  };
}

/**
 * Helper to create a new general analysis structure
 */
export function createGeneralAnalysisStructure(
  meetingId: number,
  transcript: string,
  participants: string[],
  aiModel: AIModel,
  aiProvider: AIProvider
): GeneralAnalysisStructure {
  return {
    meetingId,
    transcript,
    participants,
    analyzedAt: new Date().toISOString(),
    aiModel,
    aiProvider,
    steps: [
      { step: 1, fields: {}, isComplete: false },
      { step: 2, fields: {}, isComplete: false },
      { step: 3, fields: {}, isComplete: false },
      { step: 4, fields: {}, isComplete: false },
      { step: 5, fields: {}, isComplete: false }
    ]
  };
}

/**
 * Helper to update a specific step in the analysis
 */
export function updateAnalysisStep(
  analysis: GeneralAnalysisStructure,
  stepNumber: 1 | 2 | 3 | 4 | 5,
  fields: any,
  isComplete: boolean = false
): GeneralAnalysisStructure {
  const stepIndex = analysis.steps.findIndex(s => s.step === stepNumber);
  
  if (stepIndex !== -1) {
    analysis.steps[stepIndex] = {
      ...analysis.steps[stepIndex],
      fields: { ...analysis.steps[stepIndex].fields, ...fields },
      isComplete,
      completedAt: isComplete ? new Date().toISOString() : analysis.steps[stepIndex].completedAt,
      lastModified: new Date().toISOString()
    };
  }
  
  return analysis;
}

/**
 * Helper to extract fields from a specific step
 */
export function getStepFields<T>(
  analysis: GeneralAnalysisStructure,
  stepNumber: 1 | 2 | 3 | 4 | 5
): T | undefined {
  const step = analysis.steps.find(s => s.step === stepNumber);
  return step?.fields as T;
}

/**
 * Helper to check if all required steps are complete
 */
export function isAnalysisComplete(
  analysis: GeneralAnalysisStructure,
  requiredSteps: number[] = [1, 2, 3]
): boolean {
  return requiredSteps.every(stepNum => {
    const step = analysis.steps.find(s => s.step === stepNum);
    return step?.isComplete === true;
  });
}

/**
 * Helper to get analysis completion percentage
 */
export function getAnalysisCompletionPercentage(
  analysis: GeneralAnalysisStructure,
  totalSteps: number = 3
): number {
  const completedSteps = analysis.steps.filter(s => s.isComplete && s.step <= totalSteps).length;
  return Math.round((completedSteps / totalSteps) * 100);
}

/**
 * Helper to merge partial analysis updates
 */
export function mergeAnalysisUpdate(
  existing: GeneralAnalysisStructure,
  update: Partial<GeneralAnalysisStructure>
): GeneralAnalysisStructure {
  return {
    ...existing,
    ...update,
    steps: update.steps || existing.steps,
    analysisMetadata: {
      ...existing.analysisMetadata,
      ...update.analysisMetadata
    }
  };
}