/**
 * Standardized field structure for analysis data across Steps 1-3
 * All fields must follow this structure for consistency
 */

export type DataSource = 'ghl_crm' | 'ai_analysis' | 'form_input' | 'imported' | 'prefilled';
export type AIModel = 'claude-3-5-sonnet' | 'gpt-4o';
export type AIProvider = 'anthropic' | 'openai';
export type ChangeReason = 'Manual edit' | 'AI re-analysis' | 'GHL sync' | 'Import' | 'System update';

/**
 * Source quote from transcript with attribution
 */
export interface SourceQuote {
  quote: string;
  timestamp: string;
  speaker: string;
  confidence: number;
  reason: string;
}

/**
 * GoHighLevel CRM data tracking
 */
export interface GHLData {
  contactId: string;
  fieldId: string;
  syncedAt: string;
  originalValue: any;
}

/**
 * Modification tracking for audit trail
 */
export interface LastModified {
  timestamp: string;
  modifiedBy: string | 'system';
  changeReason: ChangeReason;
}

/**
 * Metadata for field values
 */
export interface FieldMetadata {
  analysisPrompt?: string;
  sourceQuotes?: SourceQuote[];
  aiModel?: AIModel;
  aiProvider?: AIProvider;
  analysisTimestamp?: string;
  ghlData?: GHLData;
  lastModified?: LastModified;
}

/**
 * Base structure for any field value
 */
export interface StandardFieldStructure<T = any> {
  value: T;
  dataSource: DataSource;
  confidence: number; // 0-100
  summary: string;
  metadata: FieldMetadata;
}

/**
 * Step 1: Personal Profile field types
 */
export interface PersonalProfileFields {
  fullName: StandardFieldStructure<string>;
  email: StandardFieldStructure<string>;
  mobile: StandardFieldStructure<string>;
  birthday: StandardFieldStructure<string>;
  personality: StandardFieldStructure<string>;
  passions: StandardFieldStructure<string | string[]>;
  techComfortLevel: StandardFieldStructure<'beginner' | 'intermediate' | 'advanced' | 'expert'>;
  freeTimeActivities: StandardFieldStructure<string | string[]>;
  currentReading: StandardFieldStructure<string>;
}

/**
 * Step 2: Business Details field types
 */
export interface BusinessDetailsFields {
  website: StandardFieldStructure<string>;
  socialPages: StandardFieldStructure<string[]>;
  industryType: StandardFieldStructure<string>;
  businessDescription: StandardFieldStructure<string>;
  primaryClientTypes: StandardFieldStructure<string[]>;
  coreCompanyValues: StandardFieldStructure<string[]>;
  businessRunningLength: StandardFieldStructure<string>;
  currentSoftwareTools: StandardFieldStructure<string[]>;
}

/**
 * Step 3: Operational Insights field types
 */
export interface OperationalInsightsFields {
  currentChallenges: StandardFieldStructure<string[]>;
  goals12Months: StandardFieldStructure<{
    transcriptGoals?: string[];
    industryBenchmarkGoals?: string[];
    suggestedGoals?: Array<{
      goal: string;
      category: 'growth' | 'efficiency' | 'team' | 'revenue' | 'technology';
      priority: 'high' | 'medium' | 'low';
      timeframe: 'Q1' | 'Q2' | 'Q3' | 'Q4' | 'ongoing';
      source?: 'transcript' | 'industry' | 'ai';
    }>;
  }>;
  timeAllocationData: StandardFieldStructure<{
    adminWork?: number;
    clientWork?: number;
    businessDevelopment?: number;
    other?: number;
  }>;
  teamStructureData: StandardFieldStructure<{
    totalEmployees?: number;
    otherTeamDetails?: string;
    confidence?: number;
    evidence?: string[];
  }>;
  busyImpactData: StandardFieldStructure<{
    quoteResponseScore?: number;
    jobUpdateScore?: number;
    communicationScore?: number;
    projectCompletionScore?: number;
    resourceUtilizationScore?: number;
    customerSatisfactionScore?: number;
    revenueImpactScore?: number;
    teamStressScore?: number;
    quoteResponseNotes?: string;
    jobUpdateNotes?: string;
    communicationNotes?: string;
    projectCompletionNotes?: string;
    resourceUtilizationNotes?: string;
    customerSatisfactionNotes?: string;
    revenueImpactNotes?: string;
    teamStressNotes?: string;
  }>;
  currentTools: StandardFieldStructure<string[]>;
  processImprovements: StandardFieldStructure<string[]>;
  efficiencyMetrics: StandardFieldStructure<string[]>;
  workflowOptimization: StandardFieldStructure<string[]>;
  technologyGaps: StandardFieldStructure<string[]>;
  resourceConstraints: StandardFieldStructure<string[]>;
  performanceBottlenecks: StandardFieldStructure<string[]>;
}

/**
 * Complete analysis submission structure
 */
export interface AnalysisSubmissionData {
  generalAnalysis?: string; // Can be plain text or JSON
  personalDetails: PersonalProfileFields;
  businessDetails: BusinessDetailsFields;
  operationDetails: OperationalInsightsFields;
  coreRoleObjectives?: string; // Step 4 - can be plain text or JSON
  keyTasks?: string; // Step 5 - can be plain text or JSON
}

/**
 * Helper function to create a standard field structure
 */
export function createStandardField<T>(
  value: T,
  dataSource: DataSource,
  options?: {
    confidence?: number;
    summary?: string;
    metadata?: Partial<FieldMetadata>;
  }
): StandardFieldStructure<T> {
  return {
    value,
    dataSource,
    confidence: options?.confidence ?? 100,
    summary: options?.summary ?? '',
    metadata: {
      ...options?.metadata,
      lastModified: options?.metadata?.lastModified ?? {
        timestamp: new Date().toISOString(),
        modifiedBy: 'system',
        changeReason: 'System update'
      }
    }
  };
}

/**
 * Helper function to validate field structure
 */
export function isValidFieldStructure(field: any): field is StandardFieldStructure {
  return (
    field &&
    typeof field === 'object' &&
    'value' in field &&
    'dataSource' in field &&
    'confidence' in field &&
    typeof field.confidence === 'number' &&
    field.confidence >= 0 &&
    field.confidence <= 100 &&
    'summary' in field &&
    'metadata' in field
  );
}

/**
 * Extract plain value from field structure
 */
export function extractFieldValue<T>(field: StandardFieldStructure<T> | T): T {
  if (isValidFieldStructure(field)) {
    return field.value;
  }
  return field;
}