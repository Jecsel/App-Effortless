// Standardized analysis field structure for consistent data representation across all steps

export type FieldValueType = 'text' | 'array' | 'object' | 'number' | 'boolean';
export type DataSource = 'transcript' | 'GHL' | 'AI' | 'inferred' | 'user' | 'default';

/**
 * Standardized field structure for all analysis fields
 * Provides complete metadata including confidence, source, and evidence
 */
export interface StandardizedField {
  field: string;                    // Field name (e.g., "fullName", "primaryClientTypes")
  value_type: FieldValueType;       // Type of the value for proper handling
  value: any;                        // The actual value
  confidence: number;                // Confidence score (0-1)
  source: DataSource;                // Where the data came from
  evidence: string[];                // Supporting evidence/quotes
  additional_info?: string;          // Additional context or metadata
}

/**
 * Step-level container for standardized fields
 */
export interface StandardizedStep {
  step: number;                      // Step number (1, 2, 3, etc.)
  stepName: string;                  // Human-readable step name
  fields: StandardizedField[];       // All fields for this step
  overallConfidence?: number;        // Average confidence for the step
  analysisTimestamp?: string;        // When this was analyzed
}

/**
 * Complete standardized analysis result
 */
export interface StandardizedAnalysisResult {
  steps: StandardizedStep[];
  overallConfidence: number;
  analysisTimestamp: string;
  transcriptAvailable: boolean;
  sourcesUsed: DataSource[];
  meetingId?: number;
  metadata?: {
    aiProvider?: string;
    aiModel?: string;
    processingTime?: number;
  };
}

/**
 * Utility function to create a standardized field
 */
export function createStandardizedField(
  field: string,
  value: any,
  valueType: FieldValueType,
  confidence: number = 0.5,
  source: DataSource = 'inferred',
  evidence: string[] = [],
  additionalInfo?: string
): StandardizedField {
  return {
    field,
    value_type: valueType,
    value,
    confidence: Math.min(1, Math.max(0, confidence)), // Ensure 0-1 range
    source,
    evidence,
    additional_info: additionalInfo
  };
}

/**
 * Helper to determine value type from value
 */
export function inferValueType(value: any): FieldValueType {
  if (Array.isArray(value)) return 'array';
  if (typeof value === 'object' && value !== null) return 'object';
  if (typeof value === 'number') return 'number';
  if (typeof value === 'boolean') return 'boolean';
  return 'text';
}

/**
 * Field mapping for Step 1 (Personal Profile)
 */
export const STEP1_FIELD_MAPPING = {
  fullName: 'Full Name',
  email: 'Email Address',
  mobile: 'Mobile Number',
  birthday: 'Birthday',
  passions: 'Passions & Interests',
  personality: 'Personality Traits',
  techComfortLevel: 'Technology Comfort Level',
  freeTimeActivities: 'Free Time Activities',
  currentReading: 'Current Reading'
};

/**
 * Field mapping for Step 2 (Business Core)
 */
export const STEP2_FIELD_MAPPING = {
  website: 'Website',
  industryType: 'Industry Type',
  businessDescription: 'Business Description',
  businessRunningLength: 'Years in Business',
  primaryClientTypes: 'Primary Client Types',
  coreCompanyValues: 'Core Company Values',
  currentSoftwareTools: 'Current Software Tools',
  revenueModel: 'Revenue Model',
  currentChallenges: 'Current Challenges',
  businessGoals: 'Business Goals',
  successMetrics: 'Success Metrics',
  valueProposition: 'Value Proposition',
  competitiveAdvantages: 'Competitive Advantages'
};

/**
 * Field mapping for Step 3 (Operational Insights)
 */
export const STEP3_FIELD_MAPPING = {
  currentChallenges: 'Current Challenges',
  currentTools: 'Current Tools & Systems',
  processImprovements: 'Process Improvements Needed',
  efficiencyMetrics: 'Efficiency Metrics',
  workflowOptimization: 'Workflow Optimization Areas',
  technologyGaps: 'Technology Gaps',
  resourceConstraints: 'Resource Constraints',
  performanceBottlenecks: 'Performance Bottlenecks',
  goals12Months: '12-Month Goals',
  timeAllocation: 'Time Allocation',
  teamStructure: 'Team Structure',
  busyImpact: 'Busy Impact Analysis'
};