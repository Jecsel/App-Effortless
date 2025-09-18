/**
 * Interactive V2 Type Definitions and Schemas
 * 
 * Complete type definitions for Interactive V2 workflow.
 * This file is completely independent from V1 and contains no imports from V1 files.
 * 
 * Features:
 * - Step 1: Personal Profile
 * - Step 2: Business Core
 * - Step 3: Operational Insights
 * - Workflow state management
 * - API request/response types
 * - Comprehensive validation with Zod
 */

import { z } from 'zod';

// =============================================================================
// COMMON ENUMS AND CONSTANTS
// =============================================================================

export const TECH_COMFORT_LEVELS = [
  'beginner',
  'basic',
  'intermediate', 
  'advanced',
  'expert'
] as const;

export const BUSINESS_RUNNING_LENGTH_OPTIONS = [
  'less-than-1-year',
  '1-3-years',
  '3-5-years',
  '5-10-years',
  '10-plus-years'
] as const;

export const TIME_ALLOCATION_CATEGORIES = [
  'adminWork',
  'clientWork', 
  'businessDevelopment',
  'other'
] as const;

export const TEAM_REMOTE_WORK_ARRANGEMENTS = [
  'remote',
  'hybrid', 
  'onsite',
  'flexible'
] as const;

export const IMPACT_LEVELS = [
  'low',
  'medium',
  'high'
] as const;

export const GOAL_CATEGORIES = [
  'growth',
  'efficiency',
  'technology',
  'team',
  'revenue',
  'customer',
  'operational'
] as const;

export const GOAL_PRIORITIES = [
  'low',
  'medium',
  'high'
] as const;

export const GOAL_TIMEFRAMES = [
  'Q1',
  'Q2',
  'Q3', 
  'Q4',
  'ongoing'
] as const;

// Industry types (independent from V1)
export const INDUSTRY_TYPES_V2 = [
  'Building - Residential',
  'Building - Commercial', 
  'Plumbing',
  'Roofer',
  'Solar',
  'Electrical',
  'Plastering',
  'Painting',
  'Tiling',
  'Concreting',
  'Allied Health',
  'NDIS',
  'HVAC',
  'Landscaping',
  'Cleaning Services',
  'IT Services',
  'Marketing',
  'Consulting',
  'Other'
] as const;

// =============================================================================
// STEP 1: PERSONAL PROFILE SCHEMAS
// =============================================================================

export const PersonalProfileSchemaV2 = z.object({
  // Core personal information
  fullName: z.string()
    .min(2, 'Full name must be at least 2 characters')
    .max(100, 'Full name must be less than 100 characters')
    .trim(),
  
  email: z.string()
    .email('Please enter a valid email address')
    .max(255, 'Email must be less than 255 characters')
    .toLowerCase()
    .trim(),
  
  mobile: z.string()
    .regex(/^(\+61|0)[2-9]\d{8}$/, 'Please enter a valid Australian mobile number')
    .optional()
    .or(z.literal('')),
  
  birthday: z.string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Birthday must be in YYYY-MM-DD format')
    .refine((date) => {
      const parsedDate = new Date(date);
      const now = new Date();
      const age = now.getFullYear() - parsedDate.getFullYear();
      return age >= 16 && age <= 100;
    }, 'Age must be between 16 and 100 years')
    .optional()
    .or(z.literal('')),
  
  // Personal characteristics
  passions: z.array(z.string().trim().min(1))
    .min(1, 'Please select at least one passion')
    .max(10, 'Please select no more than 10 passions')
    .default([]),
  
  personality: z.array(z.string().trim().min(1))
    .min(1, 'Please select at least one personality trait')
    .max(8, 'Please select no more than 8 personality traits')
    .default([]),
  
  techComfortLevel: z.enum(TECH_COMFORT_LEVELS, {
    errorMap: () => ({ message: 'Please select your technology comfort level' })
  }),
  
  freeTimeActivities: z.array(z.string().trim().min(1))
    .max(15, 'Please select no more than 15 activities')
    .default([]),
  
  currentReading: z.string()
    .max(500, 'Current reading must be less than 500 characters')
    .trim()
    .optional()
    .or(z.literal(''))
});

export type PersonalProfileV2 = z.infer<typeof PersonalProfileSchemaV2>;

// Default values for Step 1
export const DEFAULT_PERSONAL_PROFILE_V2: PersonalProfileV2 = {
  fullName: '',
  email: '',
  mobile: '',
  birthday: '',
  passions: [],
  personality: [],
  techComfortLevel: 'basic',
  freeTimeActivities: [],
  currentReading: ''
};

// =============================================================================
// STEP 2: BUSINESS CORE SCHEMAS
// =============================================================================

export const SocialPageSchemaV2 = z.object({
  platform: z.string().min(1, 'Platform name is required'),
  url: z.string()
    .url('Please enter a valid URL')
    .or(z.literal(''))
    .optional(),
  handle: z.string().trim().optional().or(z.literal(''))
});

export const BusinessCoreSchemaV2 = z.object({
  // Basic business information
  website: z.string()
    .url('Please enter a valid website URL')
    .optional()
    .or(z.literal('')),
  
  industryType: z.enum(INDUSTRY_TYPES_V2, {
    errorMap: () => ({ message: 'Please select an industry type' })
  }),
  
  businessDescription: z.string()
    .min(10, 'Business description must be at least 10 characters')
    .max(2000, 'Business description must be less than 2000 characters')
    .trim(),
  
  businessRunningLength: z.enum(BUSINESS_RUNNING_LENGTH_OPTIONS, {
    errorMap: () => ({ message: 'Please select how long your business has been running' })
  }),
  
  // Client and value information
  primaryClientTypes: z.array(z.string().trim().min(1))
    .min(1, 'Please select at least one client type')
    .max(10, 'Please select no more than 10 client types')
    .default([]),
  
  coreCompanyValues: z.array(z.string().trim().min(1))
    .min(1, 'Please select at least one company value')
    .max(12, 'Please select no more than 12 company values')
    .default([]),
  
  // Tools and systems
  currentSoftwareTools: z.array(z.string().trim().min(1))
    .max(20, 'Please select no more than 20 software tools')
    .default([]),
  
  // Social presence
  socialPages: z.array(SocialPageSchemaV2)
    .max(10, 'Please add no more than 10 social pages')
    .default([]),

  // Additional V1 Step 2 required fields
  revenueModel: z.string()
    .min(10, 'Revenue model must be at least 10 characters')
    .max(1000, 'Revenue model must be less than 1000 characters')
    .trim(),
  
  currentChallenges: z.array(z.string().trim().min(1))
    .min(1, 'Please select at least one current challenge')
    .max(15, 'Please select no more than 15 current challenges')
    .default([]),
  
  businessGoals: z.array(z.string().trim().min(1))
    .min(1, 'Please select at least one business goal')
    .max(15, 'Please select no more than 15 business goals')
    .default([]),
  
  successMetrics: z.array(z.string().trim().min(1))
    .min(1, 'Please select at least one success metric')
    .max(15, 'Please select no more than 15 success metrics')
    .default([]),
  
  valueProposition: z.string()
    .min(10, 'Value proposition must be at least 10 characters')
    .max(1000, 'Value proposition must be less than 1000 characters')
    .trim(),
  
  competitiveAdvantages: z.array(z.string().trim().min(1))
    .min(1, 'Please select at least one competitive advantage')
    .max(15, 'Please select no more than 15 competitive advantages')
    .default([])
});

export type SocialPageV2 = z.infer<typeof SocialPageSchemaV2>;
export type BusinessCoreV2 = z.infer<typeof BusinessCoreSchemaV2>;

// Default values for Step 2
export const DEFAULT_BUSINESS_CORE_V2: BusinessCoreV2 = {
  website: '',
  industryType: 'Other',
  businessDescription: '',
  businessRunningLength: '1-3-years',
  primaryClientTypes: [],
  coreCompanyValues: [],
  currentSoftwareTools: [],
  socialPages: [],
  revenueModel: '',
  currentChallenges: [],
  businessGoals: [],
  successMetrics: [],
  valueProposition: '',
  competitiveAdvantages: []
};

// =============================================================================
// STEP 3: OPERATIONAL INSIGHTS SCHEMAS
// =============================================================================

export const TimeAllocationSchemaV2 = z.object({
  adminWork: z.number()
    .min(0, 'Admin work percentage cannot be negative')
    .max(100, 'Admin work percentage cannot exceed 100')
    .default(0),
  
  clientWork: z.number()
    .min(0, 'Client work percentage cannot be negative')
    .max(100, 'Client work percentage cannot exceed 100')
    .default(0),
  
  businessDevelopment: z.number()
    .min(0, 'Business development percentage cannot be negative')
    .max(100, 'Business development percentage cannot exceed 100')
    .default(0),
  
  other: z.number()
    .min(0, 'Other work percentage cannot be negative')
    .max(100, 'Other work percentage cannot exceed 100')
    .default(0)
}).refine((data) => {
  const total = data.adminWork + data.clientWork + data.businessDevelopment + data.other;
  return total === 100;
}, {
  message: 'Time allocation percentages must add up to 100%'
});

export const TeamStructureSchemaV2 = z.object({
  totalEmployees: z.number()
    .min(1, 'Must have at least 1 employee')
    .max(1000, 'Maximum 1000 employees supported')
    .int('Number of employees must be a whole number')
    .default(1),
  
  roles: z.array(z.string().trim().min(1))
    .max(50, 'Please add no more than 50 different roles')
    .default([]),
  
  others: z.string()
    .max(1000, 'Other team details must be less than 1000 characters')
    .trim()
    .optional()
    .or(z.literal('')),
  
  organizationChart: z.string()
    .max(2000, 'Organization chart description must be less than 2000 characters')
    .trim()
    .optional()
    .or(z.literal('')),
  
  remoteWorkArrangement: z.enum(TEAM_REMOTE_WORK_ARRANGEMENTS, {
    errorMap: () => ({ message: 'Please select a remote work arrangement' })
  }).default('onsite')
});

export const QuoteResponseTimeSchemaV2 = z.object({
  current: z.string()
    .max(100, 'Current response time description must be less than 100 characters')
    .trim()
    .optional()
    .or(z.literal('')),
  
  desired: z.string()
    .max(100, 'Desired response time description must be less than 100 characters')
    .trim()
    .optional()
    .or(z.literal('')),
  
  impactLevel: z.enum(IMPACT_LEVELS, {
    errorMap: () => ({ message: 'Please select an impact level' })
  }).default('medium')
});

export const JobUpdateFrequencySchemaV2 = z.object({
  current: z.string()
    .max(100, 'Current update frequency description must be less than 100 characters')
    .trim()
    .optional()
    .or(z.literal('')),
  
  desired: z.string()
    .max(100, 'Desired update frequency description must be less than 100 characters')
    .trim()
    .optional()
    .or(z.literal('')),
  
  communicationMethod: z.string()
    .max(200, 'Communication method description must be less than 200 characters')
    .trim()
    .optional()
    .or(z.literal(''))
});

export const CustomerCommunicationSchemaV2 = z.object({
  current: z.string()
    .max(500, 'Current communication description must be less than 500 characters')
    .trim()
    .optional()
    .or(z.literal('')),
  
  challenges: z.array(z.string().trim().min(1))
    .max(20, 'Please select no more than 20 challenges')
    .default([]),
  
  preferredMethods: z.array(z.string().trim().min(1))
    .max(15, 'Please select no more than 15 preferred methods')
    .default([])
});

export const BusyImpactSchemaV2 = z.object({
  quoteResponseTimes: QuoteResponseTimeSchemaV2.optional(),
  jobUpdateFrequency: JobUpdateFrequencySchemaV2.optional(),
  customerCommunication: CustomerCommunicationSchemaV2.optional()
});

export const GoalSchemaV2 = z.object({
  goal: z.string()
    .min(5, 'Goal must be at least 5 characters')
    .max(500, 'Goal must be less than 500 characters')
    .trim(),
  
  category: z.enum(GOAL_CATEGORIES, {
    errorMap: () => ({ message: 'Please select a goal category' })
  }),
  
  priority: z.enum(GOAL_PRIORITIES, {
    errorMap: () => ({ message: 'Please select a goal priority' })
  }),
  
  timeframe: z.enum(GOAL_TIMEFRAMES, {
    errorMap: () => ({ message: 'Please select a goal timeframe' })
  }),
  
  source: z.enum(['transcript', 'industry', 'ai', 'user'], {
    errorMap: () => ({ message: 'Please specify the goal source' })
  }).default('user')
});

export const Goals12MonthsSchemaV2 = z.object({
  transcriptGoals: z.array(z.string().trim().min(1))
    .max(20, 'Please add no more than 20 transcript goals')
    .default([]),
  
  industryBenchmarkGoals: z.array(z.string().trim().min(1))
    .max(20, 'Please add no more than 20 industry benchmark goals')
    .default([]),
  
  suggestedGoals: z.array(GoalSchemaV2)
    .max(50, 'Please add no more than 50 suggested goals')
    .default([])
});

export const OperationalInsightsSchemaV2 = z.object({
  // Current business challenges
  currentChallenges: z.array(z.string().trim().min(1))
    .min(1, 'Please select at least one current challenge')
    .max(25, 'Please select no more than 25 current challenges')
    .default([]),
  
  // Current tools and systems
  currentTools: z.array(z.string().trim().min(1))
    .min(1, 'Please select at least one tool or system')
    .max(20, 'Please select no more than 20 tools and systems')
    .default([]),
  
  // Process improvements needed
  processImprovements: z.array(z.string().trim().min(1))
    .min(1, 'Please select at least one process improvement')
    .max(15, 'Please select no more than 15 process improvements')
    .default([]),
  
  // Efficiency metrics
  efficiencyMetrics: z.array(z.string().trim().min(1))
    .max(15, 'Please select no more than 15 efficiency metrics')
    .default([]),
  
  // Workflow optimization areas
  workflowOptimization: z.array(z.string().trim().min(1))
    .max(20, 'Please select no more than 20 workflow optimization areas')
    .default([]),
  
  // Technology gaps
  technologyGaps: z.array(z.string().trim().min(1))
    .max(15, 'Please select no more than 15 technology gaps')
    .default([]),
  
  // Resource constraints
  resourceConstraints: z.array(z.string().trim().min(1))
    .max(15, 'Please select no more than 15 resource constraints')
    .default([]),
  
  // Performance bottlenecks
  performanceBottlenecks: z.array(z.string().trim().min(1))
    .max(20, 'Please select no more than 20 performance bottlenecks')
    .default([]),
  
  // 12-month goals
  goals12Months: Goals12MonthsSchemaV2.default({
    transcriptGoals: [],
    industryBenchmarkGoals: [],
    suggestedGoals: []
  }),
  
  // Time allocation
  timeAllocation: TimeAllocationSchemaV2.default({
    adminWork: 25,
    clientWork: 50,
    businessDevelopment: 20,
    other: 5
  }),
  
  // Team structure
  teamStructure: TeamStructureSchemaV2.default({
    totalEmployees: 1,
    roles: [],
    others: '',
    organizationChart: '',
    remoteWorkArrangement: 'onsite'
  }),
  
  // Busy period impact
  busyImpact: BusyImpactSchemaV2.optional()
});

export type TimeAllocationV2 = z.infer<typeof TimeAllocationSchemaV2>;
export type TeamStructureV2 = z.infer<typeof TeamStructureSchemaV2>;
export type QuoteResponseTimeV2 = z.infer<typeof QuoteResponseTimeSchemaV2>;
export type JobUpdateFrequencyV2 = z.infer<typeof JobUpdateFrequencySchemaV2>;
export type CustomerCommunicationV2 = z.infer<typeof CustomerCommunicationSchemaV2>;
export type BusyImpactV2 = z.infer<typeof BusyImpactSchemaV2>;
export type GoalV2 = z.infer<typeof GoalSchemaV2>;
export type Goals12MonthsV2 = z.infer<typeof Goals12MonthsSchemaV2>;
export type OperationalInsightsV2 = z.infer<typeof OperationalInsightsSchemaV2>;

// Default values for Step 3
export const DEFAULT_OPERATIONAL_INSIGHTS_V2: OperationalInsightsV2 = {
  currentChallenges: [],
  currentTools: [],
  processImprovements: [],
  efficiencyMetrics: [],
  workflowOptimization: [],
  technologyGaps: [],
  resourceConstraints: [],
  performanceBottlenecks: [],
  goals12Months: {
    transcriptGoals: [],
    industryBenchmarkGoals: [],
    suggestedGoals: []
  },
  timeAllocation: {
    adminWork: 25,
    clientWork: 50,
    businessDevelopment: 20,
    other: 5
  },
  teamStructure: {
    totalEmployees: 1,
    roles: [],
    others: '',
    organizationChart: '',
    remoteWorkArrangement: 'onsite'
  },
  busyImpact: {
    quoteResponseTimes: {
      current: '',
      desired: '',
      impactLevel: 'medium'
    },
    jobUpdateFrequency: {
      current: '',
      desired: '',
      communicationMethod: ''
    },
    customerCommunication: {
      current: '',
      challenges: [],
      preferredMethods: []
    }
  }
};

// =============================================================================
// COMPLETE WORKFLOW SCHEMA
// =============================================================================

export const InteractiveV2WorkflowSchemaV2 = z.object({
  step1: PersonalProfileSchemaV2,
  step2: BusinessCoreSchemaV2,
  step3: OperationalInsightsSchemaV2
});

export type InteractiveV2WorkflowV2 = z.infer<typeof InteractiveV2WorkflowSchemaV2>;

// =============================================================================
// WORKFLOW STATE MANAGEMENT TYPES
// =============================================================================

export type WorkflowStepV2 = 'step1' | 'step2' | 'step3' | 'review' | 'complete';

export interface WorkflowStateV2 {
  currentStep: WorkflowStepV2;
  completedSteps: WorkflowStepV2[];
  isLoading: boolean;
  hasErrors: boolean;
  lastSaved: string | null;
  isDirty: boolean;
}

export interface WorkflowValidationResultV2 {
  isValid: boolean;
  step: WorkflowStepV2;
  errors: Record<string, string[]>;
  warnings: Record<string, string[]>;
}

export interface WorkflowNavigationV2 {
  canNavigateToStep: (step: WorkflowStepV2) => boolean;
  canNavigateNext: () => boolean;
  canNavigatePrevious: () => boolean;
  getNextStep: () => WorkflowStepV2 | null;
  getPreviousStep: () => WorkflowStepV2 | null;
}

export interface WorkflowProgressV2 {
  totalSteps: number;
  currentStepNumber: number;
  completionPercentage: number;
  estimatedTimeRemaining: number; // in minutes
  stepLabels: Record<WorkflowStepV2, string>;
}

// =============================================================================
// API REQUEST/RESPONSE TYPES
// =============================================================================

// Base API Response
export interface ApiResponseV2<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
  timestamp: string;
  requestId?: string;
}

// Workflow API Types
export interface CreateWorkflowRequestV2 {
  userId?: number;
  initialData?: Partial<InteractiveV2WorkflowV2>;
}

export interface CreateWorkflowResponseV2 {
  workflowId: string;
  workflow: InteractiveV2WorkflowV2;
  state: WorkflowStateV2;
}

export interface UpdateWorkflowStepRequestV2 {
  workflowId: string;
  step: WorkflowStepV2;
  data: PersonalProfileV2 | BusinessCoreV2 | OperationalInsightsV2;
  validate?: boolean;
}

export interface UpdateWorkflowStepResponseV2 {
  workflow: InteractiveV2WorkflowV2;
  state: WorkflowStateV2;
  validation: WorkflowValidationResultV2;
}

export interface GetWorkflowRequestV2 {
  workflowId: string;
}

export interface GetWorkflowResponseV2 {
  workflow: InteractiveV2WorkflowV2;
  state: WorkflowStateV2;
  progress: WorkflowProgressV2;
  lastModified: string;
}

export interface CompleteWorkflowRequestV2 {
  workflowId: string;
}

export interface CompleteWorkflowResponseV2 {
  workflow: InteractiveV2WorkflowV2;
  state: WorkflowStateV2;
  analysisId?: string;
  completedAt: string;
}

export interface ValidateWorkflowRequestV2 {
  workflowId?: string;
  data: InteractiveV2WorkflowV2;
  step?: WorkflowStepV2;
}

export interface ValidateWorkflowResponseV2 {
  validation: WorkflowValidationResultV2;
  suggestions?: {
    step: WorkflowStepV2;
    field: string;
    suggestion: string;
    confidence: number;
  }[];
}

// Auto-save API Types
export interface AutoSaveRequestV2 {
  workflowId: string;
  step: WorkflowStepV2;
  data: Partial<PersonalProfileV2 | BusinessCoreV2 | OperationalInsightsV2>;
  debounceMs?: number;
}

export interface AutoSaveResponseV2 {
  saved: boolean;
  timestamp: string;
  conflicts?: {
    field: string;
    serverValue: any;
    clientValue: any;
  }[];
}

// Analytics API Types
export interface WorkflowAnalyticsRequestV2 {
  workflowId: string;
  includeStepTiming?: boolean;
  includeFieldCompletion?: boolean;
}

export interface WorkflowAnalyticsResponseV2 {
  workflowId: string;
  totalTimeSpent: number; // in seconds
  stepTiming?: Record<WorkflowStepV2, number>;
  fieldCompletion?: Record<string, boolean>;
  abandonmentPoint?: WorkflowStepV2;
  completionRate: number;
  userExperience: {
    difficultFields: string[];
    quickFields: string[];
    skipPattern: WorkflowStepV2[];
  };
}

// =============================================================================
// UTILITY TYPES AND HELPERS
// =============================================================================

// Extract specific step data from workflow
export type ExtractStepDataV2<T extends WorkflowStepV2> = 
  T extends 'step1' ? PersonalProfileV2 :
  T extends 'step2' ? BusinessCoreV2 :
  T extends 'step3' ? OperationalInsightsV2 :
  never;

// Partial workflow for progressive updates
export type PartialWorkflowV2 = {
  [K in keyof InteractiveV2WorkflowV2]?: Partial<InteractiveV2WorkflowV2[K]>;
};

// Field validation errors
export type FieldErrorsV2<T> = {
  [K in keyof T]?: string[];
};

// Workflow step validation
export type StepValidationV2 = {
  [K in WorkflowStepV2]: FieldErrorsV2<ExtractStepDataV2<K>>;
};

// =============================================================================
// DEFAULT COMPLETE WORKFLOW
// =============================================================================

export const DEFAULT_WORKFLOW_V2: InteractiveV2WorkflowV2 = {
  step1: DEFAULT_PERSONAL_PROFILE_V2,
  step2: DEFAULT_BUSINESS_CORE_V2,
  step3: DEFAULT_OPERATIONAL_INSIGHTS_V2
};

export const DEFAULT_WORKFLOW_STATE_V2: WorkflowStateV2 = {
  currentStep: 'step1',
  completedSteps: [],
  isLoading: false,
  hasErrors: false,
  lastSaved: null,
  isDirty: false
};

// =============================================================================
// VALIDATION HELPERS
// =============================================================================

export function validateStepV2(
  step: WorkflowStepV2, 
  data: any
): WorkflowValidationResultV2 {
  try {
    let schema: z.ZodSchema;
    
    switch (step) {
      case 'step1':
        schema = PersonalProfileSchemaV2;
        break;
      case 'step2':
        schema = BusinessCoreSchemaV2;
        break;
      case 'step3':
        schema = OperationalInsightsSchemaV2;
        break;
      default:
        return {
          isValid: false,
          step,
          errors: { general: ['Invalid step'] },
          warnings: {}
        };
    }
    
    const result = schema.safeParse(data);
    
    if (result.success) {
      return {
        isValid: true,
        step,
        errors: {},
        warnings: {}
      };
    } else {
      const errors: Record<string, string[]> = {};
      result.error.errors.forEach((error) => {
        const field = error.path.join('.');
        if (!errors[field]) {
          errors[field] = [];
        }
        errors[field].push(error.message);
      });
      
      return {
        isValid: false,
        step,
        errors,
        warnings: {}
      };
    }
  } catch (error) {
    return {
      isValid: false,
      step,
      errors: { general: ['Validation error occurred'] },
      warnings: {}
    };
  }
}

export function validateCompleteWorkflowV2(
  data: InteractiveV2WorkflowV2
): WorkflowValidationResultV2 {
  const result = InteractiveV2WorkflowSchemaV2.safeParse(data);
  
  if (result.success) {
    return {
      isValid: true,
      step: 'complete',
      errors: {},
      warnings: {}
    };
  } else {
    const errors: Record<string, string[]> = {};
    result.error.errors.forEach((error) => {
      const field = error.path.join('.');
      if (!errors[field]) {
        errors[field] = [];
      }
      errors[field].push(error.message);
    });
    
    return {
      isValid: false,
      step: 'complete',
      errors,
      warnings: {}
    };
  }
}

// =============================================================================
// TYPE GUARDS AND UTILITIES
// =============================================================================

export function isValidWorkflowStepV2(step: string): step is WorkflowStepV2 {
  return ['step1', 'step2', 'step3', 'review', 'complete'].includes(step);
}

export function isPersonalProfileV2(data: any): data is PersonalProfileV2 {
  return PersonalProfileSchemaV2.safeParse(data).success;
}

export function isBusinessCoreV2(data: any): data is BusinessCoreV2 {
  return BusinessCoreSchemaV2.safeParse(data).success;
}

export function isOperationalInsightsV2(data: any): data is OperationalInsightsV2 {
  return OperationalInsightsSchemaV2.safeParse(data).success;
}

export function isCompleteWorkflowV2(data: any): data is InteractiveV2WorkflowV2 {
  return InteractiveV2WorkflowSchemaV2.safeParse(data).success;
}

