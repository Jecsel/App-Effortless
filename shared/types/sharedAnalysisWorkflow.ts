// Types for the new 6-step shared analysis workflow
import { z } from 'zod';

// Step completion tracking
export interface StepProgress {
  stepNumber: number;
  isComplete: boolean;
  isValid: boolean;
  completedAt?: string;
  fieldsCount: number;
  requiredFieldsCount: number;
}

// Workflow state management
export interface WorkflowState {
  currentStep: number;
  totalSteps: number;
  canProceed: boolean;
  canGoBack: boolean;
  progress: StepProgress[];
  lastSavedAt?: string;
  sessionId: string;
}

// Step 1: Personal Profile Data
export const personalProfileSchema = z.object({
  fullName: z.string().min(2, "Full name is required"),
  email: z.string().email("Valid email is required"),
  mobile: z.string().min(10, "Valid mobile number is required"),
  birthday: z.string().min(1, "Birthday is required"),
  passions: z.string().min(1, "Passions are required"),
  personality: z.string().min(1, "Personality traits are required"),
  techComfortLevel: z.enum(['beginner', 'intermediate', 'advanced', 'expert'], {
    required_error: "Tech comfort level is required"
  }),
  freeTimeActivities: z.string().min(1, "Free time activities are required"),
  currentReading: z.string().min(1, "Current reading is required"),
});

export type PersonalProfile = z.infer<typeof personalProfileSchema>;

// Step 2: Business Core Fields
export const businessCoreSchema = z.object({
  website: z.union([z.string().url(), z.literal("")]).optional(),
  socialPages: z.array(z.string()).optional(),
  industryType: z.array(z.string()).optional(),
  businessDescription: z.string().nullable().optional(),
  primaryClientTypes: z.array(z.string()).optional(),
  coreCompanyValues: z.array(z.string()).optional(),
  businessRunningLength: z.string().nullable().optional(),
  currentSoftwareTools: z.array(z.string()).optional(),
});

export type BusinessCore = z.infer<typeof businessCoreSchema>;

// Contact data response from GHL integration
export interface ContactPrefillResponse {
  success: boolean;
  data?: {
    fullName?: string;
    email?: string;
    mobile?: string;
    companyName?: string;
    website?: string;
    industryType?: string[];
    businessDescription?: string;
    businessRunningLength?: string;
    source: 'ghl_linked' | 'ghl_auto_match' | 'none';
    confidence: number;
    analysisMetadata?: {
      ghlConfidence: number;
      aiConfidence: number;
      aiSource: string;
      combinedConfidence: number;
    };
  };
  message?: string;
}

// Step 3: Operational Insights
export const operationalInsightsSchema = z.object({
  currentChallenges: z.array(z.object({
    challenge: z.string(),
    impact: z.enum(['high', 'medium', 'low']).optional(),
    urgency: z.enum(['immediate', 'near-term', 'long-term']).optional(),
    category: z.enum(['operational', 'technology', 'customer', 'growth', 'financial']).optional(),
    source: z.enum(['transcript', 'sales-analysis', 'inferred']).optional(),
    specificExample: z.string().nullable().optional(),
    businessImpact: z.object({
      growth: z.string().nullable().optional(),
      profitability: z.string().nullable().optional(),
      personalLife: z.string().nullable().optional(),
    }).optional(),
    previousAttempts: z.string().nullable().optional(),
  })).optional(),
  top3PainPoints: z.array(z.string()).optional(),
  busyImpact: z.object({
    quoteResponseTimes: z.object({
      current: z.string().nullable().optional(),
      desired: z.string().nullable().optional(),
      impactLevel: z.enum(['high', 'medium', 'low']).optional(),
    }).optional(),
    jobUpdateFrequency: z.object({
      current: z.string().nullable().optional(),
      desired: z.string().nullable().optional(),
      communicationMethod: z.string().nullable().optional(),
    }).optional(),
    customerCommunication: z.object({
      current: z.string().nullable().optional(),
      challenges: z.array(z.string()).optional(),
      preferredMethods: z.array(z.string()).optional(),
    }).optional(),
    missedOpportunities: z.object({
      frequency: z.string().nullable().optional(),
      reasons: z.array(z.string()).optional(),
      estimatedRevenueLoss: z.string().nullable().optional(),
    }).optional(),
    overtimeWork: z.object({
      hoursPerWeek: z.number().nullable().optional(),
      frequency: z.enum(['daily', 'weekly', 'monthly', 'rarely']).optional(),
      impact: z.string().nullable().optional(),
    }).optional(),
  }).optional(),
  timeAllocation: z.object({
    adminWork: z.number().min(0).max(100).optional(),
    clientWork: z.number().min(0).max(100).optional(),
    businessDevelopment: z.number().min(0).max(100).optional(),
    other: z.number().min(0).max(100).optional(),
  }).optional(),
  teamStructure: z.object({
    totalEmployees: z.number().optional(),
    roles: z.array(z.string()).optional(),
    others: z.string().nullable().optional(), // New field for additional context
    organizationChart: z.string().nullable().optional(),
    remoteWorkArrangement: z.enum(['remote', 'hybrid', 'onsite', 'flexible']).optional(),
  }).optional(),
  goals12Months: z.object({
    transcriptGoals: z.array(z.string()).optional(),
    industryBenchmarkGoals: z.array(z.string()).optional(),
    suggestedGoals: z.array(z.object({
      goal: z.string(),
      category: z.enum(['growth', 'efficiency', 'technology', 'team', 'revenue']),
      priority: z.enum(['high', 'medium', 'low']),
      timeframe: z.enum(['Q1', 'Q2', 'Q3', 'Q4', 'ongoing']),
      source: z.enum(['transcript', 'industry', 'ai']).optional(),
    })).optional(),
  }).optional(),
  removedChallenges: z.array(z.string()).optional(), // Track manually removed challenges
});

export type OperationalInsights = z.infer<typeof operationalInsightsSchema>;

// Recruitment Analysis Document Structure (for document format output)
export interface RecruitmentAnalysisDocument {
  // Section 1: Why These Core Role Outcomes Were Suggested
  whyTheseSuggestions: {
    header: string;
    quotes: string[]; // Verbatim quotes from transcript
  };
  
  // Section 2: Recruitment Challenges
  recruitmentChallenges: {
    header: string;
    challenges: Array<{
      challenge: string;
      description: string;
    }>;
    summary?: string; // Overall recruitment difficulty summary
  };
  
  // Section 3: Should This Be Split or One Talent?
  splitRecommendation: {
    header: string;
    recommendation: string; // e.g., "START with ONE experienced VA, then..."
    rationale: string;
    factors?: string[]; // Business factors considered
  };
  
  // Section 4: Core Role Outcomes (objectives)
  coreOutcomes: Array<{
    title: string;
    successMetrics: string[]; // 4 specific metrics per outcome
  }>;
  
  // Section 5: Ideal Candidate Profile (optional)
  candidateProfile?: {
    mustHaves: string[];
    niceToHaves: string[];
  };
}

// Step 4: Core Role Objectives (Strategic Focus)
export const coreObjectivesSchema = z.object({
  coreObjectives: z.array(z.union([
    z.string(), // Support legacy string format
    z.object({
      objective: z.string(),
      metric: z.string(),
      timebound: z.string(),
      dependencies: z.array(z.string()).optional(),
      priority: z.enum(['high', 'medium', 'low']).optional(),
      category: z.enum(['operational', 'technical', 'communication', 'growth', 'efficiency']).optional(),
      source: z.enum(['transcript', 'sales-analysis', 'industry-template', 'ai-generated', 'combined']).optional(),
      confidence: z.number().optional(),
      priorityStructure: z.object({
        keyPriority: z.string(),
        coreResponsibilities: z.array(z.string()),
        successMetrics: z.array(z.string()),
      }).optional(),
    })
  ])).optional(),
  recruitmentIntelligence: z.custom<RecruitmentAnalysisDocument>().optional(), // Store full document
});

export type CoreObjectives = z.infer<typeof coreObjectivesSchema>;

// Task format validation - "Verb Noun Tool Frequency"
const TASK_FORMAT_PATTERN = /^[A-Z][a-z]+\s+[A-Z][a-zA-Z\s]*\s+(in|using|with|via|through)\s+[A-Z][a-zA-Z\s]*\s+(within|every|by|at)\s+[A-Za-z0-9\s]+$/;

// Single Core Role Outcome Schema
export const coreRoleOutcomeSchema = z.object({
  outcomeName: z.string().min(1, "Outcome name is required"),
  successExplanation: z.string().min(10, "Success explanation must be at least 10 characters"),
  tasks: z.array(z.string()).min(1, "Each outcome must have at least 1 task")
});

// Core Role Outcomes Schema - dynamic array of outcomes that matches objectives count
export const coreRoleOutcomesSchema = z.array(coreRoleOutcomeSchema).min(1, "At least one core outcome is required");

// Legacy individual task interface (for backward compatibility)
export const legacyKeyTaskSchema = z.object({
  title: z.string(),
  description: z.string(),
  // New delegation readiness fields - optional for backward compatibility
  impactRating: z.number().min(1).max(10).optional(), // How important for achieving objectives (1-10)
  effortRating: z.number().min(1).max(10).optional(), // How difficult to train someone (1-10)
  estimatedHours: z.number().optional(),
  // Legacy support - will be removed in future versions
  priority: z.enum(['high', 'medium', 'low']).optional(),
});

// Step 5: Key Tasks & Responsibilities (Operational Focus) - Updated for Dynamic Core Role Outcomes
export const keyTasksSchema = z.object({
  // Dynamic Core Role Outcomes format - matches objectives count
  coreOutcomes: coreRoleOutcomesSchema.optional(), // Array of outcomes matching objectives
  
  // Legacy format support (will be removed in future versions)
  keyTasks: z.array(legacyKeyTaskSchema).optional(),
  
  talentWorkHours: z.string().nullable().optional(), // e.g., "9 AM - 5 PM" or "40 hours/week"
  talentWorkTimezone: z.string().nullable().optional(), // e.g., "America/New_York"
}).refine(
  (data) => data.coreOutcomes || data.keyTasks,
  "Either coreOutcomes (new format) or keyTasks (legacy format) must be provided"
);

export type KeyTasks = z.infer<typeof keyTasksSchema>;

// Support for objective versioning
export const objectiveVersionSchema = z.object({
  text: z.string(),
  priorityStructure: z.object({
    keyPriority: z.string(),
    coreResponsibilities: z.array(z.string()),
    successMetrics: z.array(z.string()),
  }).optional(),
  confidence: z.number().optional(),
  source: z.enum(['transcript', 'sales-analysis', 'industry-template', 'ai-generated', 'combined', 're-analysis']).optional(),
});

// Legacy support - combined type for backward compatibility
export const roleObjectivesSchema = z.object({
  coreObjectives: z.array(z.union([
    z.string(),
    // Support the new structure with approval status and versioning
    z.object({
      text: z.string(),
      isApproved: z.boolean(),
      id: z.number().optional(),
      // Versioning support
      currentVersion: objectiveVersionSchema.optional(),
      alternativeVersion: objectiveVersionSchema.optional(),
      hasAlternative: z.boolean().optional(),
      versionHistory: z.array(objectiveVersionSchema).optional(),
    }),
    // Support the legacy complex structure
    z.object({
      objective: z.string(),
      metric: z.string(),
      timebound: z.string(),
      dependencies: z.array(z.string()).optional(),
      priority: z.enum(['high', 'medium', 'low']).optional(),
      category: z.enum(['operational', 'technical', 'communication', 'growth', 'efficiency']).optional(),
      source: z.enum(['transcript', 'sales-analysis', 'industry-template', 'ai-generated', 'combined']).optional(),
      confidence: z.number().optional(),
      priorityStructure: z.object({
        keyPriority: z.string(),
        coreResponsibilities: z.array(z.string()),
        successMetrics: z.array(z.string()),
      }).optional(),
    })
  ])).optional(),
  keyTasks: z.array(z.object({
    title: z.string(),
    description: z.string(),
    // New delegation readiness fields - optional for backward compatibility
    impactRating: z.number().min(1).max(10).optional(), // How important for achieving objectives (1-10)
    effortRating: z.number().min(1).max(10).optional(), // How difficult to train someone (1-10)
    estimatedHours: z.number().optional(),
    // Legacy support - will be removed in future versions
    priority: z.enum(['high', 'medium', 'low']).optional(),
  })).optional(),
  talentWorkHours: z.string().optional(),
  talentWorkTimezone: z.string().optional(),
});

export type RoleObjectives = z.infer<typeof roleObjectivesSchema>;

// Priority structure for the new format
export interface KeyPriorityStructure {
  keyPriority: string;
  coreResponsibilities: string[];
  successMetrics: string[];
}

// Enhanced objective structure for internal processing
export interface EnhancedObjective {
  objective: string;
  metric: string;
  timebound: string;
  dependencies?: string[];
  priority?: 'high' | 'medium' | 'low';
  category?: 'operational' | 'technical' | 'communication' | 'growth' | 'efficiency';
  source?: 'transcript' | 'sales-analysis' | 'industry-template' | 'ai-generated' | 'combined';
  confidence?: number;
  priorityStructure?: KeyPriorityStructure; // New structured format
  aiMetadata?: {
    analysisPrompt?: string;
    sourceQuotes?: Array<{
      quote: string;
      speaker?: string;
      timestamp?: string;
      reasoning?: string;
      confidence?: number;
    }>;
    aiModel?: string;
    aiProvider?: string;
    analysisTimestamp?: string;
    logicSummary?: string;
  };
}

// Complete workflow data - Updated for 6-step workflow
export const sharedAnalysisWorkflowSchema = z.object({
  step1: personalProfileSchema,
  step2: businessCoreSchema,
  step3: operationalInsightsSchema,
  step4: roleObjectivesSchema, // Fixed: Use roleObjectivesSchema to support versioning fields
  step5: keyTasksSchema,
  metadata: z.object({
    startedAt: z.string(),
    lastModifiedAt: z.string(),
    completedAt: z.string().nullable().optional(),
    aiConfidenceScores: z.custom<AIConfidenceScores>().optional(),
    userEditCounts: z.record(z.number()).optional(),
    totalCompletionTime: z.number().optional(), // milliseconds
  }),
});

export type SharedAnalysisWorkflowData = z.infer<typeof sharedAnalysisWorkflowSchema>;

// Goals12Months structure to match schema.ts
export interface Goals12Months {
  transcriptGoals?: string[];
  industryBenchmarkGoals?: string[];
  suggestedGoals?: Array<{
    goal: string;
    category: 'growth' | 'efficiency' | 'team' | 'revenue' | 'technology';
    priority: 'high' | 'medium' | 'low';
    timeframe: 'Q1' | 'Q2' | 'Q3' | 'Q4' | 'ongoing';
    source?: 'transcript' | 'industry' | 'ai';
  }>;
}

// Evidence quote structure for transcript analysis
export interface EvidenceQuote {
  quote: string;
  speaker: string;
  timestamp?: string;
  reason: string;
  confidence: number;
}

// Comprehensive AI analysis trace structure
export interface AnalysisTrace {
  analysisPrompt?: string;  // The exact prompt sent to AI
  sourceQuotes: EvidenceQuote[];  // Evidence quotes from transcript
  aiModel?: string;  // e.g., "claude-3-5-sonnet-20241022", "gpt-4"
  aiProvider?: string;  // e.g., "claude", "openai"
  logicSummary: string;  // Summary of the analysis logic/approach
  analysisTimestamp?: string;  // When the analysis was performed
  confidence?: number;  // Overall confidence score (0-1)
  summary?: string;  // Backward compatibility - summary of analysis
}

// AI Confidence Scores structure to match schema.ts
export interface AIConfidenceScores {
  prefilledFrom?: string;
  prefilledConfidence?: number;
  passionAnalysis?: AnalysisTrace;
  personalityAnalysis?: AnalysisTrace;
  analysisTimestamp?: string;
  confidence?: number;
  autoAnalyzed?: boolean;
  analysisStatus?: 'pending' | 'analyzing' | 'completed' | 'failed';
  analysisStartedAt?: string;
  // Additional analysis fields used in routes
  autoAnalyzedStep3?: boolean;
  analysisTimestampStep3?: string;
  confidenceStep3?: number;
  currentChallengesAnalysis?: AnalysisTrace;
  goals12MonthsAnalysis?: AnalysisTrace;
  teamStructureAnalysis?: AnalysisTrace;
  busyImpactAnalysis?: AnalysisTrace;
  sources?: any[];
  websiteAnalysis?: AnalysisTrace;
  industryAnalysis?: AnalysisTrace;
  businessDescriptionAnalysis?: AnalysisTrace;
  businessRunningLengthAnalysis?: AnalysisTrace;
  primaryClientTypesAnalysis?: AnalysisTrace;
  coreCompanyValuesAnalysis?: AnalysisTrace;
  currentSoftwareToolsAnalysis?: AnalysisTrace;
  techComfortAnalysis?: AnalysisTrace;
  freeTimeAnalysis?: AnalysisTrace;
  // Custom industry fields for Step 2
  customIndustries?: string[];
  industryDataLastUpdated?: string;
}

// AI Analysis context for each step
export interface AIAnalysisContext {
  meetingId: number;
  meetingTranscript: string;
  participantEmails: string[];
  meetingDuration: number;
  previousStepData?: any;
  confidenceThreshold: number;
}

// AI field extraction result
export interface AIFieldResult {
  field: string;
  value: any;
  confidence: number;
  source: 'transcript' | 'meeting_data' | 'inferred';
  reasoning?: string;
}

// Autosave configuration
export interface AutosaveConfig {
  enabled: boolean;
  debounceMs: number;
  maxRetries: number;
  conflictResolution: 'user_wins' | 'merge' | 'server_wins';
}

// Error types
export class WorkflowValidationError extends Error {
  constructor(
    public step: number,
    public field: string,
    public reason: string
  ) {
    super(`Step ${step} validation failed for field '${field}': ${reason}`);
    this.name = 'WorkflowValidationError';
  }
}

export class StepTransitionError extends Error {
  constructor(
    public fromStep: number,
    public toStep: number,
    public reason: string
  ) {
    super(StepTransitionError.createUserFriendlyMessage(fromStep, toStep, reason));
    this.name = 'StepTransitionError';
  }

  private static createUserFriendlyMessage(fromStep: number, toStep: number, reason: string): string {
    // Create user-friendly messages based on the step and reason
    const stepNames = {
      1: 'Personal Profile',
      2: 'Business Information', 
      3: 'Operational Insights',
      4: 'Core Role Objectives',
      5: 'Key Tasks & Responsibilities',
      6: 'Final Review'
    };

    const fromStepName = stepNames[fromStep as keyof typeof stepNames] || `Step ${fromStep}`;
    const toStepName = stepNames[toStep as keyof typeof stepNames] || `Step ${toStep}`;

    // Handle specific validation scenarios with actionable guidance
    if (reason.includes('Step 1 must be completed')) {
      return `Please complete your Personal Profile first. Make sure to fill in your name, email, and phone number before moving forward.`;
    }
    
    if (reason.includes('Step 2 must be completed')) {
      return `Please complete your Business Information first. Make sure to select your industry type before moving to ${toStepName}.`;
    }
    
    if (reason.includes('Step 3 must be completed')) {
      return `Please complete your Operational Insights first. Add at least one current challenge before moving to ${toStepName}.`;
    }
    
    if (reason.includes('Step 4 must be completed')) {
      return `Please complete your Core Role Objectives first. Add at least one core objective before moving to ${toStepName}.`;
    }
    
    if (reason.includes('Step 5 must be completed')) {
      return `Please complete your Key Tasks & Responsibilities first. Add at least one key task before moving to ${toStepName}.`;
    }

    // Generic fallback with actionable guidance
    if (reason.includes('must be completed')) {
      return `Please complete the ${fromStepName} section first by filling in all required fields, then you can continue to ${toStepName}.`;
    }

    // Default fallback
    return `Unable to navigate to ${toStepName}. Please ensure all required fields are completed in the previous sections.`;
  }
}