import { pgTable, text, serial, integer, boolean, timestamp, json, real, varchar } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  role: text("role").notNull().default("manager"), // 'admin' or 'manager'
});

export const zoomCredentials = pgTable("zoom_credentials", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  // OAuth fields
  zoomUserId: text("zoom_user_id"), // Zoom user ID from OAuth
  zoomAccountId: text("zoom_account_id"), // Account ID from OAuth response
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  tokenExpiry: timestamp("token_expiry"),
  scope: text("scope"), // Granted scopes
  // Legacy Server-to-Server fields (for backward compatibility)
  accountId: text("account_id"),
  clientId: text("client_id"),
  clientSecret: text("client_secret"),
  authType: text("auth_type").notNull().default("oauth"), // 'oauth' or 'server_to_server' or 'account'
  isAccountAdmin: boolean("is_account_admin").default(false), // Track if this is account-level access
  createdAt: timestamp("created_at").defaultNow(),
});

// New table to track all users in a Zoom account
export const zoomAccountUsers = pgTable("zoom_account_users", {
  id: serial("id").primaryKey(),
  zoomAccountId: text("zoom_account_id").notNull(), // Which account they belong to
  zoomUserId: text("zoom_user_id").notNull(), // Individual Zoom user ID
  email: text("email").notNull(),
  firstName: text("first_name"),
  lastName: text("last_name"),
  displayName: text("display_name"),
  userType: text("user_type"), // 'basic', 'licensed', 'on_prem'
  status: text("status"), // 'active', 'inactive', 'pending'
  department: text("department"),
  lastSyncedAt: timestamp("last_synced_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const meetings = pgTable("meetings", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(), // Our app user who owns the credential
  zoomUserId: text("zoom_user_id"), // Which Zoom user hosted the meeting
  zoomAccountId: text("zoom_account_id"), // Which Zoom account the meeting belongs to
  zoomMeetingId: text("zoom_meeting_id").unique(), // Made nullable for manual meetings
  title: text("title").notNull(),
  startTime: timestamp("start_time").notNull(),
  duration: integer("duration").notNull(), // in seconds
  participants: json("participants").$type<Array<{name: string, email?: string}>>().notNull(),
  status: text("status").notNull(), // 'analyzing', 'completed', 'failed'
  source: text("source").notNull().default("zoom"), // 'zoom' or 'manual'
  transcriptId: integer("transcript_id"), // Link to uploaded_transcripts for manual meetings
  ghlContactId: integer("ghl_contact_id").references(() => ghlContacts.id), // Link to matched GHL contact
  // Meeting lifecycle tracking
  validationStatus: text("validation_status").default("active"), // 'active', 'expired', 'archived', 'rate_limited'
  lastValidationAttempt: timestamp("last_validation_attempt"),
  validationErrorCount: integer("validation_error_count").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

export const transcripts = pgTable("transcripts", {
  id: serial("id").primaryKey(),
  meetingId: integer("meeting_id").notNull(),
  content: json("content").$type<Array<{
    speaker: string;
    text: string;
    timestamp: string;
    duration?: number;
  }>>().notNull(),
  rawText: text("raw_text").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Magic links for sharing analysis with caching support
export const analysisShareLinks = pgTable("analysis_share_links", {
  id: serial("id").primaryKey(),
  meetingId: integer("meeting_id").notNull(),
  shareToken: text("share_token").notNull().unique(),
  expiresAt: timestamp("expires_at"),
  accessCount: integer("access_count").default(0),
  lastAccessedAt: timestamp("last_accessed_at"),
  isAccepted: boolean("is_accepted").default(false),
  acceptedAt: timestamp("accepted_at"),
  createdAt: timestamp("created_at").defaultNow(),
  
  // Analysis caching fields
  analysisStatus: text("analysis_status").default("pending"), // 'pending', 'processing', 'complete', 'failed'
  analysisStartedAt: timestamp("analysis_started_at"),
  analysisCompletedAt: timestamp("analysis_completed_at"),
  aiModel: text("ai_model"), // Which AI model was used for analysis (e.g., 'gpt-4o', 'claude-3-5-sonnet')
  aiProvider: text("ai_provider"), // Which provider was used (e.g., 'openai', 'claude')
  cachedAnalysisData: json("cached_analysis_data").$type<{
    passions?: { value: string; confidence: number; sourceQuotes: any[]; summary: string };
    personality?: { value: string; confidence: number; sourceQuotes: any[]; summary: string };
    techComfort?: { value: string; confidence: number; sourceQuotes: any[]; summary: string };
    freeTime?: { value: string; confidence: number; sourceQuotes: any[]; summary: string };
    currentReading?: { value: string; confidence: number; sourceQuotes: any[]; summary: string };
    analysisVersion?: string;
    processedAt?: string;
  }>(),
  analysisVersion: text("analysis_version").default("v3.3.2"), // Track analysis algorithm versions
  cacheUpdatedAt: timestamp("cache_updated_at"),
});

// Analysis feedback for improving future analyses
export const analysisFeedback = pgTable("analysis_feedback", {
  id: serial("id").primaryKey(),
  meetingId: integer("meeting_id").notNull(),
  analysisVersion: integer("analysis_version").notNull().default(1),
  sectionType: text("section_type").notNull(), // 'currentChallenges', 'companyValues', etc.
  feedbackText: text("feedback_text").notNull(),
  feedbackType: text("feedback_type").notNull(), // 'improvement', 'correction', 'addition'
  isResolved: boolean("is_resolved").default(false),
  submittedAt: timestamp("submitted_at").defaultNow(),
  sessionId: text("session_id"), // Optional session tracking
});

// Analysis prompts configuration for customizable AI prompts
export const analysisPrompts = pgTable("analysis_prompts", {
  id: serial("id").primaryKey(),
  promptKey: text("prompt_key").notNull().unique(), // Unique identifier like 'general_analysis', 'step1_passions', 'core_objectives', etc.
  category: text("category").notNull(), // 'general', 'step1', 'step2', 'step3', 'objectives', 'tasks'
  fieldName: text("field_name"), // Human-readable field name like 'Passions', 'Tech Comfort Level', etc.
  description: text("description"), // Description of what this prompt does
  subtitle: text("subtitle"), // Subtitle text displayed below field name in UI
  promptQuestion: text("prompt_question"), // The actual question displayed to users in the UI
  promptTemplate: text("prompt_template").notNull(), // The actual prompt template with placeholders
  variables: json("variables").$type<string[]>(), // List of available variables like ['transcript', 'industry', 'name']
  examples: text("examples"), // Example usage or sample outputs
  isActive: boolean("is_active").default(true),
  version: integer("version").default(1),
  fieldOrder: integer("field_order"), // Order of the field within its category (e.g., 1, 2, 3 for Step 1 fields)
  fieldConfig: json("field_config").$type<{
    step: number;
    fieldName: string;
    label: string;
    type: 'text' | 'email' | 'tel' | 'date' | 'url' | 'textarea' | 'select' | 'list' | 'allocation' | 'impact' | 'multiSelect' | 'impactScores';
    placeholder?: string;
    helper?: string;
    options?: string[];
    validation?: {
      required?: boolean;
      minLength?: number;
      maxLength?: number;
      pattern?: string;
      message?: string;
    };
  }>(), // Field configuration for progressive forms
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  updatedBy: integer("updated_by"), // User ID who last updated
});

// History of prompt changes for versioning and rollback
export const analysisPromptHistory = pgTable("analysis_prompt_history", {
  id: serial("id").primaryKey(),
  promptId: integer("prompt_id").notNull(), // Reference to analysisPrompts.id
  promptKey: text("prompt_key").notNull(),
  category: text("category").notNull(),
  fieldName: text("field_name"),
  description: text("description"),
  subtitle: text("subtitle"), // Track subtitle changes in history
  promptQuestion: text("prompt_question"), // Track question changes in history
  promptTemplate: text("prompt_template").notNull(), // The prompt template at this version
  variables: json("variables").$type<string[]>(),
  examples: text("examples"),
  fieldConfig: json("field_config").$type<{
    step: number;
    fieldName: string;
    label: string;
    type: 'text' | 'email' | 'tel' | 'date' | 'url' | 'textarea' | 'select' | 'list' | 'allocation' | 'impact' | 'multiSelect' | 'impactScores';
    placeholder?: string;
    helper?: string;
    options?: string[];
    validation?: {
      required?: boolean;
      minLength?: number;
      maxLength?: number;
      pattern?: string;
      message?: string;
    };
  }>(), // Field configuration for progressive forms
  version: integer("version").notNull(),
  changeReason: text("change_reason"), // Why this change was made
  createdAt: timestamp("created_at").defaultNow(),
  createdBy: integer("created_by"), // User ID who made this change
});

// New 6-step shared analysis workflow submissions
export const sharedAnalysisWorkflowSubmissions = pgTable("shared_analysis_workflow_submissions", {
  id: serial("id").primaryKey(),
  shareToken: text("share_token").notNull(), // Links to analysis_share_links
  meetingId: integer("meeting_id").notNull(),
  currentStep: integer("current_step").notNull().default(1),
  
  // Step 1: Personal Profile
  fullName: text("full_name"),
  email: text("email"),
  mobile: text("mobile"),
  birthday: text("birthday"),
  passions: text("passions"),
  personality: text("personality"),
  techComfortLevel: text("tech_comfort_level"), // 'beginner', 'intermediate', 'advanced', 'expert'
  freeTimeActivities: text("free_time_activities"),
  currentReading: text("current_reading"),
  
  // Step 2: Business Core
  website: text("website"),
  socialPages: json("social_pages").$type<string[]>(),
  industryType: text("industry_type"),
  businessDescription: text("business_description"),
  primaryClientTypes: json("primary_client_types").$type<string[]>(),
  coreCompanyValues: json("core_company_values").$type<string[]>(),
  businessRunningLength: text("business_running_length"),
  currentSoftwareTools: json("current_software_tools").$type<string[]>(),
  
  // Step 3: Operational Insights
  currentChallenges: json("current_challenges").$type<string[]>(),
  busyImpactData: json("busy_impact_data").$type<{
    // Legacy fields for backward compatibility
    quoteResponseTime?: string;
    jobUpdateFrequency?: string;
    customerCommunicationQuality?: string;
    customQuoteResponseTime?: string;
    customJobUpdateFrequency?: string;
    customCommunicationQuality?: string;
    
    // Rating scale fields (1-10)
    quoteResponseScore?: number;
    jobUpdateScore?: number;
    communicationScore?: number;
    projectCompletionScore?: number;
    resourceUtilizationScore?: number;
    customerSatisfactionScore?: number;
    revenueImpactScore?: number;
    teamStressScore?: number;
    
    // Notes for each area
    quoteResponseNotes?: string;
    jobUpdateNotes?: string;
    communicationNotes?: string;
    projectCompletionNotes?: string;
    resourceUtilizationNotes?: string;
    customerSatisfactionNotes?: string;
    revenueImpactNotes?: string;
    teamStressNotes?: string;
    
    // AI analysis fields
    confidence?: number;
    evidence?: string[];
  }>(),
  timeAllocationData: json("time_allocation_data").$type<{
    adminWork?: number;
    clientWork?: number;
    businessDevelopment?: number;
    other?: number;
  }>(),
  teamStructureData: json("team_structure_data").$type<{
    totalEmployees?: number; // Including the person themselves
    otherTeamDetails?: string; // Text area for roles, specializations, remote work arrangements, etc.
    confidence?: number; // AI confidence score 0-1
    evidence?: string[]; // Supporting quotes from transcript
  }>(),
  goals12Months: json("goals_12_months").$type<{
    transcriptGoals?: string[];
    industryBenchmarkGoals?: string[];
    suggestedGoals?: Array<{
      goal: string;
      category: 'growth' | 'efficiency' | 'team' | 'revenue' | 'technology';
      priority: 'high' | 'medium' | 'low';
      timeframe: 'Q1' | 'Q2' | 'Q3' | 'Q4' | 'ongoing';
      source?: 'transcript' | 'industry' | 'ai';
    }>;
  }>(),
  removedChallenges: json("removed_challenges").$type<string[]>(), // Track manually removed challenges
  currentTools: json("current_tools").$type<string[]>(), // Tools and technologies currently in use
  processImprovements: json("process_improvements").$type<string[]>(), // Suggested process improvements
  efficiencyMetrics: json("efficiency_metrics").$type<string[]>(), // Efficiency metrics and KPIs
  workflowOptimization: json("workflow_optimization").$type<string[]>(), // Workflow optimization suggestions
  technologyGaps: json("technology_gaps").$type<string[]>(), // Technology gaps identified
  resourceConstraints: json("resource_constraints").$type<string[]>(), // Resource constraint issues
  performanceBottlenecks: json("performance_bottlenecks").$type<string[]>(), // Performance bottleneck areas
  
  // Step 4: Role Objectives & Tasks
  coreObjectives: json("core_objectives").$type<Array<{
    text: string;
    isApproved: boolean;
    id?: number;
    keyPriority?: string;
    title?: string;
    coreResponsibilities?: string[];
    successMetrics?: string[];
    fullObjective?: any;
  }> | string[]>(), // Support both new structure and legacy string array
  recruitmentIntelligence: json("recruitment_intelligence").$type<{
    reasoningQuotes?: string[];
    recruitmentChallenges?: Array<{
      challenge: string;
      description: string;
    }>;
    splitRecommendation?: string;
    candidateProfile?: {
      mustHaves: string[];
      niceToHaves: string[];
    };
  }>(), // Comprehensive recruitment analysis data
  objectiveApprovals: json("objective_approvals").$type<any[]>().default([]), // Legacy field for backward compatibility
  keyTasks: json("key_tasks").$type<Array<{
    title: string;
    description: string;
    impactRating: number; // 1-10: How important for business success
    effortRating: number; // 1-10: How difficult to train someone
    estimatedHours?: number;
    // Legacy support - will be removed in future versions
    priority?: 'high' | 'medium' | 'low';
  }>>(),
  talentWorkHours: text("talent_work_hours"), // e.g., "9 AM - 5 PM" or "40 hours/week"
  talentWorkTimezone: text("talent_work_timezone"), // e.g., "America/New_York"
  
  // TaskSync tracking
  taskSyncStatus: json("task_sync_status").$type<{
    success: boolean;
    taskCount: number;
    itemsAdded: number;
    error: string | null;
  }>(),
  taskSyncedAt: timestamp("task_synced_at"),
  
  // Workflow metadata
  stepCompletionStatus: json("step_completion_status").$type<{
    step1: boolean;
    step2: boolean;
    step3: boolean;
    step4: boolean;
    step5: boolean;
    step6: boolean;
  }>().default({
    step1: false,
    step2: false,
    step3: false,
    step4: false,
    step5: false,
    step6: false,
  }),
  stepAnalysisTimestamps: json("step_analysis_timestamps").$type<{
    step1?: string; // ISO timestamp of last analysis/content change
    step2?: string;
    step3?: string;
    step4?: string;
    step5?: string;
    step6?: string;
  }>().default({}),
  aiModel: text("ai_model"), // Which AI model was used (e.g., 'gpt-4o', 'claude-3-5-sonnet')
  aiProvider: text("ai_provider"), // Which provider was used (e.g., 'openai', 'claude')
  aiConfidenceScores: json("ai_confidence_scores").$type<{
    prefilledFrom?: string;
    prefilledConfidence?: number;
    passionAnalysis?: {
      analysisPrompt?: string;
      sourceQuotes: Array<{
        quote: string;
        speaker: string;
        timestamp: string;
        reason: string;
        confidence: number;
      }>;
      aiModel?: string;
      aiProvider?: string;
      logicSummary: string;
      analysisTimestamp?: string;
      confidence?: number;
      summary: string;
    };
    personalityAnalysis?: {
      analysisPrompt?: string;
      sourceQuotes: Array<{
        quote: string;
        speaker: string;
        timestamp: string;
        reason: string;
        confidence: number;
      }>;
      aiModel?: string;
      aiProvider?: string;
      logicSummary: string;
      analysisTimestamp?: string;
      confidence?: number;
      summary: string;
    };
    analysisTimestamp?: string;
    confidence?: number;
    autoAnalyzed?: boolean;
    analysisStatus?: string;
    analysisStartedAt?: string;
    // Additional analysis fields used in routes
    autoAnalyzedStep3?: boolean;
    analysisTimestampStep3?: string;
    confidenceStep3?: number;
    currentChallengesAnalysis?: any;
    goals12MonthsAnalysis?: any;
    teamStructureAnalysis?: any;
    busyImpactAnalysis?: any;
    sources?: any[];
    websiteAnalysis?: {
      analysisPrompt?: string;
      sourceQuotes: Array<{
        quote: string;
        speaker: string;
        timestamp: string;
        reason: string;
        confidence: number;
      }>;
      aiModel?: string;
      aiProvider?: string;
      logicSummary: string;
      analysisTimestamp?: string;
      confidence?: number;
      summary: string;
    };
    socialPagesAnalysis?: {
      analysisPrompt?: string;
      sourceQuotes: Array<{
        quote: string;
        speaker: string;
        timestamp: string;
        reason: string;
        confidence: number;
      }>;
      aiModel?: string;
      aiProvider?: string;
      logicSummary: string;
      analysisTimestamp?: string;
      confidence?: number;
      summary: string;
    };
    industryAnalysis?: {
      analysisPrompt?: string;
      sourceQuotes: Array<{
        quote: string;
        speaker: string;
        timestamp: string;
        reason: string;
        confidence: number;
      }>;
      aiModel?: string;
      aiProvider?: string;
      logicSummary: string;
      analysisTimestamp?: string;
      confidence?: number;
      summary: string;
    };
    businessDescriptionAnalysis?: {
      analysisPrompt?: string;
      sourceQuotes: Array<{
        quote: string;
        speaker: string;
        timestamp: string;
        reason: string;
        confidence: number;
      }>;
      aiModel?: string;
      aiProvider?: string;
      logicSummary: string;
      analysisTimestamp?: string;
      confidence?: number;
      summary: string;
    };
    businessRunningLengthAnalysis?: {
      analysisPrompt?: string;
      sourceQuotes: Array<{
        quote: string;
        speaker: string;
        timestamp: string;
        reason: string;
        confidence: number;
      }>;
      aiModel?: string;
      aiProvider?: string;
      logicSummary: string;
      analysisTimestamp?: string;
      confidence?: number;
      summary: string;
    };
    primaryClientTypesAnalysis?: {
      analysisPrompt?: string;
      sourceQuotes: Array<{
        quote: string;
        speaker: string;
        timestamp: string;
        reason: string;
        confidence: number;
      }>;
      aiModel?: string;
      aiProvider?: string;
      logicSummary: string;
      analysisTimestamp?: string;
      confidence?: number;
      summary: string;
    };
    coreCompanyValuesAnalysis?: {
      analysisPrompt?: string;
      sourceQuotes: Array<{
        quote: string;
        speaker: string;
        timestamp: string;
        reason: string;
        confidence: number;
      }>;
      aiModel?: string;
      aiProvider?: string;
      logicSummary: string;
      analysisTimestamp?: string;
      confidence?: number;
      summary: string;
    };
    currentSoftwareToolsAnalysis?: {
      analysisPrompt?: string;
      sourceQuotes: Array<{
        quote: string;
        speaker: string;
        timestamp: string;
        reason: string;
        confidence: number;
      }>;
      aiModel?: string;
      aiProvider?: string;
      logicSummary: string;
      analysisTimestamp?: string;
      confidence?: number;
      summary: string;
    };
    techComfortAnalysis?: {
      analysisPrompt?: string;
      sourceQuotes: Array<{
        quote: string;
        speaker: string;
        timestamp: string;
        reason: string;
        confidence: number;
      }>;
      aiModel?: string;
      aiProvider?: string;
      logicSummary: string;
      analysisTimestamp?: string;
      confidence?: number;
      summary: string;
    };
    enhancedObjectives?: any;
    source?: string;
    freeTimeAnalysis?: {
      analysisPrompt?: string;
      sourceQuotes: Array<{
        quote: string;
        speaker: string;
        timestamp: string;
        reason: string;
        confidence: number;
      }>;
      aiModel?: string;
      aiProvider?: string;
      logicSummary: string;
      analysisTimestamp?: string;
      confidence?: number;
      summary: string;
    };
    currentReadingAnalysis?: {
      analysisPrompt?: string;
      sourceQuotes: Array<{
        quote: string;
        speaker: string;
        timestamp: string;
        reason: string;
        confidence: number;
      }>;
      aiModel?: string;
      aiProvider?: string;
      logicSummary: string;
      analysisTimestamp?: string;
      confidence?: number;
      summary: string;
    };
    analysisError?: string;
    // Custom industry fields for Step 2
    customIndustries?: string[];
    industryDataLastUpdated?: string;
  }>(),
  userEditCounts: json("user_edit_counts").$type<Record<string, number>>(),
  totalCompletionTimeMs: integer("total_completion_time_ms"),
  updatedAt: timestamp("updated_at"),
  
  // Timestamps
  startedAt: timestamp("started_at").defaultNow(),
  lastModifiedAt: timestamp("last_modified_at").defaultNow(),
  completedAt: timestamp("completed_at"),
  isCompleted: boolean("is_completed").default(false),
  sessionId: text("session_id"), // For tracking user sessions
});

// Analysis versions tracking - for managing multiple versions of analyses
export const analysisVersions = pgTable("analysis_versions", {
  id: serial("id").primaryKey(),
  meetingId: integer("meeting_id").notNull(),
  analysisId: integer("analysis_id").notNull(), // Reference to sales_analyses.id
  versionNumber: integer("version_number").notNull(),
  versionLabel: text("version_label"), // "Initial", "After Review", "Final", etc.
  
  // Version metadata
  createdBy: integer("created_by").notNull(), // User who created this version
  createdAt: timestamp("created_at").defaultNow(),
  changeSummary: text("change_summary"), // What changed from previous version
  changeReason: text("change_reason"), // Why new version was created
  parentVersionId: integer("parent_version_id"), // Track lineage
  
  // Version status
  isCurrent: boolean("is_current").default(false), // Mark active version
  isLocked: boolean("is_locked").default(false), // Prevent edits
  
  // Analysis metadata
  aiModel: text("ai_model"), // "claude-sonnet-4-20250514", "gpt-4o", etc.
  aiProvider: text("ai_provider"), // "anthropic", "openai", etc.
  completionStatus: text("completion_status"), // "draft", "partial", "complete"
  completionPercentage: integer("completion_percentage").default(0),
  
  // Version metrics
  confidenceScore: real("confidence_score"), // Overall confidence at creation
  fieldsModified: integer("fields_modified").default(0),
  sourceType: text("source_type"), // "manual", "ai_analysis", "user_edit", "auto_save"
  
  // Archive status
  isArchived: boolean("is_archived").default(false),
  archivedAt: timestamp("archived_at"),
});

export const salesAnalyses = pgTable("sales_analyses", {
  id: serial("id").primaryKey(),
  meetingId: integer("meeting_id").notNull(),
  version: integer("version").notNull().default(1),
  currentChallenges: json("current_challenges").$type<{
    challenges: string[];
    confidenceScore: number;
    keyQuotes: string[];
  }>().notNull(),
  companyValues: json("company_values").$type<{
    values: string[];
    confidenceScore: number;
    keyQuotes: string[];
  }>().notNull(),
  roleSpecifications: json("role_specifications").$type<{
    coreOutcomes: string[];
    kpis: string[];
    reportingStructure: string;
    communicationCadence: string;
    growthPath: string;
    confidenceScore: number;
    keyQuotes: string[];
  }>().notNull(),
  jobDescription: json("job_description").$type<{
    positionTitle: string;
    companyContext: string;
    primaryResponsibilities: string[];
    requiredQualifications: string[];
    preferredQualifications: string[];
    performanceExpectations: string[];
    confidenceScore: number;
    keyQuotes: string[];
  }>().notNull(),
  talentProfile: json("talent_profile").$type<{
    technicalSkills: Array<{skill: string; proficiencyLevel: string}>;
    industryExperience: string[];
    personalityTraits: string[];
    workStylePreferences: string[];
    learningAgilityRequirements: string[];
    confidenceScore: number;
    keyQuotes: string[];
  }>().notNull(),
  coreRoleObjectives: json("core_role_objectives").$type<{
    objectives: Array<{
      objective: string;
      measurableMetric: string;
      timeline: string;
      dependencies: string[];
    }>;
    confidenceScore: number;
    keyQuotes: string[];
  }>(),
  taskList: json("task_list").$type<{
    tasks: string[];
    confidenceScore: number;
  }>(),
  tools: json("tools").$type<{
    recommendations: string[];
    confidenceScore: number;
  }>(),
  overallConfidence: real("overall_confidence").notNull(),
  missingInformation: json("missing_information").$type<string[]>().notNull(),
  analyzedAt: timestamp("analyzed_at").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Field-level version control - track every individual field change
export const fieldVersions = pgTable("field_versions", {
  id: serial("id").primaryKey(),
  meetingId: integer("meeting_id").notNull(),
  shareToken: text("share_token"), // For shared workflow analysis
  
  // Field identification
  fieldPath: text("field_path").notNull(), // e.g., 'personalProfile.passions', 'businessCore.industryType'
  stepNumber: integer("step_number").notNull(), // 1-4 for workflow steps
  fieldName: text("field_name").notNull(), // Human-readable field name
  
  // Version tracking
  versionNumber: integer("version_number").notNull(), // Incremental per field
  globalVersionNumber: integer("global_version_number").notNull(), // Global sequence across all fields
  
  // Field data
  fieldValue: json("field_value").$type<any>(), // The actual field content
  previousValue: json("previous_value").$type<any>(), // Previous value for comparison
  
  // Change metadata
  changeType: text("change_type").notNull(), // 'initial', 'ai-generated', 'user-edited', 'rollback', 'auto-corrected'
  changeSource: text("change_source").notNull(), // 'ai-analysis', 'user-input', 'auto-save', 'rollback', 'import'
  changeDescription: text("change_description"), // Human-readable change description
  
  // AI analysis metadata (if applicable)
  aiConfidence: real("ai_confidence"), // 0.0-1.0 confidence score
  aiModel: text("ai_model"), // Which AI model generated this
  aiPromptVersion: text("ai_prompt_version"), // Version of prompt used
  aiSourceQuotes: json("ai_source_quotes").$type<Array<{
    quote: string;
    speaker: string;
    timestamp?: string;
    relevance: number;
  }>>(), // Supporting evidence from transcript
  aiProcessingTime: integer("ai_processing_time"), // Processing time in ms
  
  // Quality metrics
  userFeedback: text("user_feedback"), // 'approved', 'rejected', 'modified', null
  qualityScore: real("quality_score"), // 0.0-1.0 overall quality assessment
  evidenceStrength: real("evidence_strength"), // 0.0-1.0 how well-supported by evidence
  
  // Workflow state
  isActive: boolean("is_active").default(true), // Current active version of this field
  isLocked: boolean("is_locked").default(false), // Prevent further changes
  requiresReview: boolean("requires_review").default(false), // Flagged for human review
  
  // Timestamps and attribution
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  createdBy: integer("created_by"), // User who made the change
  reviewedBy: integer("reviewed_by"), // User who reviewed/approved
  reviewedAt: timestamp("reviewed_at"), // When it was reviewed
});

// Field-level rollback operations - track which fields were rolled back together
export const fieldRollbackSessions = pgTable("field_rollback_sessions", {
  id: serial("id").primaryKey(),
  meetingId: integer("meeting_id").notNull(),
  shareToken: text("share_token"),
  
  // Rollback metadata
  sessionId: text("session_id").notNull().unique(), // UUID for grouping related rollbacks
  rollbackDescription: text("rollback_description"), // Why this rollback was performed
  rollbackType: text("rollback_type").notNull(), // 'single-field', 'step-rollback', 'bulk-rollback', 'time-based'
  
  // Rollback scope
  affectedFields: json("affected_fields").$type<Array<{
    fieldPath: string;
    fromVersionId: number;
    toVersionId: number;
    fieldName: string;
  }>>().notNull(),
  
  // Impact assessment
  totalFieldsAffected: integer("total_fields_affected").notNull(),
  confidenceImpact: real("confidence_impact"), // Overall confidence change (-1.0 to 1.0)
  dataLossRisk: text("data_loss_risk"), // 'none', 'low', 'medium', 'high'
  
  // User confirmation
  userConfirmed: boolean("user_confirmed").default(false),
  confirmationMessage: text("confirmation_message"),
  
  createdAt: timestamp("created_at").defaultNow(),
  executedBy: integer("executed_by"),
});

// Field comparison views - for UI display of field-level changes
export const fieldComparisons = pgTable("field_comparisons", {
  id: serial("id").primaryKey(),
  fromFieldVersionId: integer("from_field_version_id").notNull(),
  toFieldVersionId: integer("to_field_version_id").notNull(),
  
  // Field context
  fieldPath: text("field_path").notNull(),
  fieldName: text("field_name").notNull(),
  
  // Comparison results
  changeType: text("change_type").notNull(), // 'content', 'confidence', 'evidence', 'metadata'
  changeIntensity: text("change_intensity").notNull(), // 'minor', 'moderate', 'major', 'critical'
  
  // Value differences
  oldValue: json("old_value").$type<any>(),
  newValue: json("new_value").$type<any>(),
  valueDifference: text("value_difference"), // Human-readable description of the change
  
  // Confidence and quality changes
  confidenceChange: real("confidence_change"), // -1.0 to 1.0
  qualityChange: real("quality_change"), // -1.0 to 1.0
  evidenceChange: integer("evidence_change"), // Change in number of supporting quotes
  
  // Impact assessment
  impactScore: real("impact_score"), // 0.0-1.0 how impactful this change is
  riskLevel: text("risk_level"), // 'none', 'low', 'medium', 'high' for rollback risk
  
  createdAt: timestamp("created_at").defaultNow(),
});

// Field dependencies - track which fields depend on or influence others
export const fieldDependencies = pgTable("field_dependencies", {
  id: serial("id").primaryKey(),
  sourceFieldPath: text("source_field_path").notNull(), // Field that influences another
  dependentFieldPath: text("dependent_field_path").notNull(), // Field that is influenced
  
  // Dependency metadata
  dependencyType: text("dependency_type").notNull(), // 'validation', 'auto-fill', 'consistency-check', 'workflow-gate'
  dependencyStrength: real("dependency_strength").notNull(), // 0.0-1.0 how strong the dependency is
  
  // Validation rules
  validationRule: text("validation_rule"), // Rule expression or description
  autoUpdateEnabled: boolean("auto_update_enabled").default(false), // Should changes auto-propagate
  
  createdAt: timestamp("created_at").defaultNow(),
});

export const analyses = pgTable("analyses", {
  id: serial("id").primaryKey(),
  meetingId: integer("meeting_id").notNull(),
  talkTimeRatio: real("talk_time_ratio").notNull(), // percentage of customer talk time
  sentimentScore: real("sentiment_score").notNull(), // 1-10 scale
  sentimentBreakdown: json("sentiment_breakdown").$type<{
    positive: number;
    neutral: number;
    negative: number;
  }>().notNull(),
  keywords: json("keywords").$type<Array<{
    word: string;
    count: number;
    relevance: number;
  }>>().notNull(),
  actionItems: json("action_items").$type<Array<{
    item: string;
    priority: 'high' | 'medium' | 'low';
    context: string;
  }>>().notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Field version control schemas
export const insertFieldVersionSchema = createInsertSchema(fieldVersions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  isActive: true,
});

export const insertFieldRollbackSessionSchema = createInsertSchema(fieldRollbackSessions).omit({
  id: true,
  createdAt: true,
});

export const insertFieldComparisonSchema = createInsertSchema(fieldComparisons).omit({
  id: true,
  createdAt: true,
});

export const insertFieldDependencySchema = createInsertSchema(fieldDependencies).omit({
  id: true,
  createdAt: true,
});

export const insertAnalysisVersionSchema = createInsertSchema(analysisVersions).omit({
  id: true,
  createdAt: true,
  archivedAt: true,
});

// Foreign key relationships for data integrity
export const fieldVersionsRelations = relations(fieldVersions, ({ one }) => ({
  meeting: one(meetings, {
    fields: [fieldVersions.meetingId],
    references: [meetings.id],
  }),
  shareLink: one(analysisShareLinks, {
    fields: [fieldVersions.shareToken],
    references: [analysisShareLinks.shareToken],
  }),
}));

export const fieldRollbackSessionsRelations = relations(fieldRollbackSessions, ({ one }) => ({
  meeting: one(meetings, {
    fields: [fieldRollbackSessions.meetingId],
    references: [meetings.id],
  }),
  shareLink: one(analysisShareLinks, {
    fields: [fieldRollbackSessions.shareToken],
    references: [analysisShareLinks.shareToken],
  }),
}));

export const analysisVersionsRelations = relations(analysisVersions, ({ one }) => ({
  meeting: one(meetings, {
    fields: [analysisVersions.meetingId],
    references: [meetings.id],
  }),
  analysis: one(salesAnalyses, {
    fields: [analysisVersions.analysisId],
    references: [salesAnalyses.id],
  }),
  createdByUser: one(users, {
    fields: [analysisVersions.createdBy],
    references: [users.id],
  }),
  parentVersion: one(analysisVersions, {
    fields: [analysisVersions.parentVersionId],
    references: [analysisVersions.id],
  }),
}));

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export const insertZoomCredentialsSchema = createInsertSchema(zoomCredentials).pick({
  userId: true,
  zoomUserId: true,
  zoomAccountId: true,
  accessToken: true,
  refreshToken: true,
  tokenExpiry: true,
  scope: true,
  accountId: true,
  clientId: true,
  clientSecret: true,
  authType: true,
});

// Separate schemas for different auth types
export const insertOAuthCredentialsSchema = createInsertSchema(zoomCredentials).pick({
  userId: true,
  zoomUserId: true,
  zoomAccountId: true,
  accessToken: true,
  refreshToken: true,
  tokenExpiry: true,
  scope: true,
  authType: true,
});

export const insertServerToServerCredentialsSchema = createInsertSchema(zoomCredentials).pick({
  userId: true,
  accountId: true,
  clientId: true,
  clientSecret: true,
  authType: true,
  isAccountAdmin: true,
});

export const insertZoomAccountUsersSchema = createInsertSchema(zoomAccountUsers).pick({
  zoomAccountId: true,
  zoomUserId: true,
  email: true,
  firstName: true,
  lastName: true,
  displayName: true,
  userType: true,
  status: true,
  department: true,
});

export const insertMeetingSchema = createInsertSchema(meetings).pick({
  userId: true,
  zoomUserId: true,
  zoomAccountId: true,
  source: true,
  transcriptId: true,
  zoomMeetingId: true,
  title: true,
  startTime: true,
  duration: true,
  participants: true,
  status: true,
});

export const insertTranscriptSchema = createInsertSchema(transcripts).pick({
  meetingId: true,
  content: true,
  rawText: true,
});

export const insertAnalysisSchema = createInsertSchema(analyses).pick({
  meetingId: true,
  talkTimeRatio: true,
  sentimentScore: true,
  sentimentBreakdown: true,
  keywords: true,
  actionItems: true,
});

export const insertSalesAnalysisSchema = createInsertSchema(salesAnalyses).pick({
  meetingId: true,
  version: true,
  currentChallenges: true,
  companyValues: true,
  roleSpecifications: true,
  jobDescription: true,
  talentProfile: true,
  taskList: true,
  tools: true,
  overallConfidence: true,
  missingInformation: true,
});

// Insert schema for shared analysis workflow submissions
export const insertSharedAnalysisWorkflowSubmissionSchema = createInsertSchema(sharedAnalysisWorkflowSubmissions).pick({
  shareToken: true,
  meetingId: true,
  currentStep: true,
  fullName: true,
  email: true,
  mobile: true,
  birthday: true,
  passions: true,
  personality: true,
  techComfortLevel: true,
  freeTimeActivities: true,
  currentReading: true,
  website: true,
  socialPages: true,
  industryType: true, // Now text field, not json
  businessDescription: true,
  primaryClientTypes: true,
  coreCompanyValues: true,
  businessRunningLength: true,
  currentSoftwareTools: true,
  currentChallenges: true,
  busyImpactData: true,
  timeAllocationData: true,
  teamStructureData: true,
  goals12Months: true,
  removedChallenges: true,
  currentTools: true,
  processImprovements: true,
  efficiencyMetrics: true,
  workflowOptimization: true,
  technologyGaps: true,
  resourceConstraints: true,
  performanceBottlenecks: true,
  coreObjectives: true,
  recruitmentIntelligence: true,
  keyTasks: true,
  objectiveApprovals: true, // Legacy field
  talentWorkHours: true,
  talentWorkTimezone: true,
  stepCompletionStatus: true,
  aiConfidenceScores: true,
  userEditCounts: true,
  totalCompletionTimeMs: true,
  sessionId: true,
});


export type InsertSharedAnalysisWorkflowSubmission = typeof sharedAnalysisWorkflowSubmissions.$inferInsert;
export type SelectSharedAnalysisWorkflowSubmission = typeof sharedAnalysisWorkflowSubmissions.$inferSelect;

// Contact Form Submissions Table
export const contactFormSubmissions = pgTable('contact_form_submissions', {
  id: serial('id').primaryKey(),
  meetingId: integer('meeting_id').notNull(),
  userId: integer('user_id').notNull(),
  ghlContactId: text('ghl_contact_id'), // Link to GHL contact if available
  
  // Tier One Data
  fullName: text('full_name').notNull(),
  email: text('email').notNull(),
  mobile: text('mobile'),
  website: text('website'),
  industry: text('industry'),
  
  // Tier Two Data (AI extracted fields)
  businessBrief: text('business_brief'),
  clientTypes: text('client_types'),
  businessChallenges: text('business_challenges'),
  teamDetails: text('team_details'),
  timeManagement: text('time_management'),
  overwhelmStress: text('overwhelm_stress'),
  
  // About You fields
  birthday: text('birthday'),
  passions: text('passions'),
  personality: text('personality'),
  techSavviness: text('tech_savviness'),
  freeTimeActivities: text('free_time_activities'),
  currentBook: text('current_book'),
  
  // Metadata
  appliedSuggestions: json('applied_suggestions').$type<string[]>().notNull().default([]),
  extractionSummary: json('extraction_summary').$type<{
    totalFields: number;
    autoFilled: number;
    suggested: number;
    manual: number;
    confidenceScore: number;
  }>(),
  completionTime: integer('completion_time'), // Time taken to complete form in seconds
  
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// Uploaded Transcripts for Customers
export const uploadedTranscripts = pgTable('uploaded_transcripts', {
  id: serial('id').primaryKey(),
  ghlContactId: integer('ghl_contact_id').references(() => ghlContacts.id).notNull(),
  title: text('title').notNull(),
  filePath: text('file_path').notNull(), // Object storage path
  fileType: text('file_type').notNull(), // 'txt', 'vtt', 'srt', 'docx', etc.
  originalFileName: text('original_file_name').notNull(),
  fileSize: integer('file_size'), // in bytes
  uploadedBy: integer('uploaded_by').references(() => users.id).notNull(),
  analysisStatus: text('analysis_status').notNull().default('pending'), // 'pending', 'processing', 'completed', 'failed'
  
  // Meeting metadata (user-provided)
  meetingDate: timestamp('meeting_date'),
  meetingParticipants: json('meeting_participants').$type<string[]>(),
  meetingNotes: text('meeting_notes'),
  
  // Analysis results (when processed)
  extractedContent: json('extracted_content').$type<Array<{
    speaker: string;
    text: string;
    timestamp?: string;
  }>>(),
  rawText: text('raw_text'),
  
  // Analysis linking
  linkedAnalysisId: integer('linked_analysis_id'), // Links to analyses table
  linkedSalesAnalysisId: integer('linked_sales_analysis_id'), // Links to salesAnalyses table
  
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const insertUploadedTranscriptSchema = createInsertSchema(uploadedTranscripts).pick({
  ghlContactId: true,
  title: true,
  filePath: true,
  fileType: true,
  originalFileName: true,
  fileSize: true,
  uploadedBy: true,
  meetingDate: true,
  meetingParticipants: true,
  meetingNotes: true,
});

export type InsertUploadedTranscript = typeof uploadedTranscripts.$inferInsert;
export type SelectUploadedTranscript = typeof uploadedTranscripts.$inferSelect;
export type UploadedTranscript = SelectUploadedTranscript;

// Job Invites Table
export const jobInvites = pgTable("job_invites", {
  id: serial("id").primaryKey(),
  shareToken: text("share_token").notNull(), // Links to analysis workflow
  meetingId: integer("meeting_id").notNull(),
  
  // Company Overview (AI-generated)
  companySummary: text("company_summary"),
  companyDescription: text("company_description"), 
  companySize: text("company_size"),
  companyChallenges: json("company_challenges").$type<string[]>(),
  
  // Job Description (AI-generated)
  jobTitle: text("job_title"),
  candidateFacingDescription: text("candidate_facing_description"),
  responsibilities: json("responsibilities").$type<string[]>(),
  requirements: json("requirements").$type<string[]>(),
  roleScope: text("role_scope"),
  workingHours: text("working_hours"),
  timezone: text("timezone"),
  additionalExpectations: json("additional_expectations").$type<string[]>(),
  
  // User customizations
  customizations: json("customizations").$type<{
    companyOverview?: {
      addedItems?: string[];
      updatedItems?: { originalIndex: number; newText: string }[];
      deletedItems?: number[];
    };
    jobDescription?: {
      addedItems?: string[];
      updatedItems?: { originalIndex: number; newText: string }[];
      deletedItems?: number[];
    };
  }>(),
  
  // AI Analysis metadata
  aiConfidenceScore: real("ai_confidence_score"),
  generatedAt: timestamp("generated_at").defaultNow(),
  
  status: text("status").default("draft"), // draft, published, archived
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertJobInviteSchema = createInsertSchema(jobInvites).pick({
  shareToken: true,
  meetingId: true,
  companySummary: true,
  companyDescription: true,
  companySize: true,
  companyChallenges: true,
  jobTitle: true,
  candidateFacingDescription: true,
  responsibilities: true,
  requirements: true,
  roleScope: true,
  workingHours: true,
  timezone: true,
  additionalExpectations: true,
  customizations: true,
  aiConfidenceScore: true,
  status: true,
});

export type InsertJobInvite = typeof jobInvites.$inferInsert;
export type SelectJobInvite = typeof jobInvites.$inferSelect;
export type JobInvite = SelectJobInvite;

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  zoomCredentials: many(zoomCredentials),
  meetings: many(meetings),
  contactForms: many(contactFormSubmissions),
  uploadedTranscripts: many(uploadedTranscripts),
}));

export const zoomCredentialsRelations = relations(zoomCredentials, ({ one }) => ({
  user: one(users, {
    fields: [zoomCredentials.userId],
    references: [users.id],
  }),
}));

export const meetingsRelations = relations(meetings, ({ one, many }) => ({
  user: one(users, {
    fields: [meetings.userId],
    references: [users.id],
  }),
  transcript: one(transcripts),
  analysis: one(analyses),
  contactForms: many(contactFormSubmissions),
}));

export const contactFormSubmissionsRelations = relations(contactFormSubmissions, ({ one }) => ({
  meeting: one(meetings, {
    fields: [contactFormSubmissions.meetingId],
    references: [meetings.id],
  }),
  user: one(users, {
    fields: [contactFormSubmissions.userId],
    references: [users.id],
  }),
  ghlContact: one(ghlContacts, {
    fields: [contactFormSubmissions.ghlContactId],
    references: [ghlContacts.ghlContactId],
  }),
}));

export const uploadedTranscriptsRelations = relations(uploadedTranscripts, ({ one }) => ({
  ghlContact: one(ghlContacts, {
    fields: [uploadedTranscripts.ghlContactId],
    references: [ghlContacts.id],
  }),
  uploadedBy: one(users, {
    fields: [uploadedTranscripts.uploadedBy],
    references: [users.id],
  }),
  linkedAnalysis: one(analyses, {
    fields: [uploadedTranscripts.linkedAnalysisId],
    references: [analyses.id],
  }),
  linkedSalesAnalysis: one(salesAnalyses, {
    fields: [uploadedTranscripts.linkedSalesAnalysisId],
    references: [salesAnalyses.id],
  }),
}));

export const jobInvitesRelations = relations(jobInvites, ({ one }) => ({
  meeting: one(meetings, {
    fields: [jobInvites.meetingId],
    references: [meetings.id],
  }),
  shareLink: one(analysisShareLinks, {
    fields: [jobInvites.shareToken],
    references: [analysisShareLinks.shareToken],
  }),
}));

// Relations for shared analysis workflow submissions
export const sharedAnalysisWorkflowSubmissionsRelations = relations(sharedAnalysisWorkflowSubmissions, ({ one }) => ({
  meeting: one(meetings, {
    fields: [sharedAnalysisWorkflowSubmissions.meetingId],
    references: [meetings.id],
  }),
  shareLink: one(analysisShareLinks, {
    fields: [sharedAnalysisWorkflowSubmissions.shareToken],
    references: [analysisShareLinks.shareToken],
  }),
}));

export const transcriptsRelations = relations(transcripts, ({ one }) => ({
  meeting: one(meetings, {
    fields: [transcripts.meetingId],
    references: [meetings.id],
  }),
}));

export const analysesRelations = relations(analyses, ({ one }) => ({
  meeting: one(meetings, {
    fields: [analyses.meetingId],
    references: [meetings.id],
  }),
}));

// GHL Integration Tables
export const ghlContacts = pgTable('ghl_contacts', {
  id: serial('id').primaryKey(),
  ghlContactId: text('ghl_contact_id').unique().notNull(),
  email: text('email').unique(),
  phone: text('phone'),
  firstName: text('first_name'),
  lastName: text('last_name'),
  companyName: text('company_name'),
  source: text('source'),
  tags: text('tags').array(),
  customFields: json('custom_fields'),
  locationId: text('location_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const ghlOpportunities = pgTable('ghl_opportunities', {
  id: serial('id').primaryKey(),
  ghlOpportunityId: text('ghl_opportunity_id').unique().notNull(),
  contactId: integer('contact_id').references(() => ghlContacts.id),
  pipelineId: text('pipeline_id'),
  pipelineStageId: text('pipeline_stage_id'),
  name: text('name').notNull(),
  monetaryValue: integer('monetary_value'), // in cents
  status: text('status'),
  source: text('source'),
  assignedTo: text('assigned_to'),
  expectedCloseDate: timestamp('expected_close_date'),
  customFields: json('custom_fields'),
  locationId: text('location_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const meetingClientLinks = pgTable('meeting_client_links', {
  id: serial('id').primaryKey(),
  meetingId: integer('meeting_id').references(() => meetings.id).notNull(),
  ghlContactId: integer('ghl_contact_id').references(() => ghlContacts.id).notNull(),
  ghlContactIdString: varchar('ghl_contact_id_string', { length: 255 }), // Actual GHL Contact ID
  relationshipType: text('relationship_type').notNull(), // 'primary', 'participant', 'decision_maker'
  confidenceScore: integer('confidence_score').notNull(), // 0-100
  matchMethod: text('match_method').notNull(), // 'email', 'phone', 'name', 'title_calendar', 'manual'
  verifiedByUser: boolean('verified_by_user').default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Opportunity Mappings with Manual Override Support
export const opportunityMappings = pgTable('opportunity_mappings', {
  id: serial('id').primaryKey(),
  meetingId: integer('meeting_id').references(() => meetings.id).notNull(),
  opportunityId: text('opportunity_id'),
  pipelineStage: text('pipeline_stage').notNull(),
  confidence: integer('confidence').notNull(),
  mappingMethod: text('mapping_method').notNull(), // 'pipeline_mapping', 'calendar_link', 'contact_date', 'manual_override'
  impactType: text('impact_type').notNull(), // 'positive', 'neutral', 'negative'
  outcomeNotes: text('outcome_notes'),
  isManualOverride: boolean('is_manual_override').default(false).notNull(),
  overriddenBy: integer('overridden_by').references(() => users.id),
  overrideReason: text('override_reason'),
  originalMappingId: integer('original_mapping_id'), // Reference to the original mapping this overrides
  isActive: boolean('is_active').default(true).notNull(), // For soft deletion when overridden
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull()
});

// Manual Override History for Audit Trail
export const mappingOverrideHistory = pgTable('mapping_override_history', {
  id: serial('id').primaryKey(),
  meetingId: integer('meeting_id').references(() => meetings.id).notNull(),
  originalMappingId: integer('original_mapping_id').references(() => opportunityMappings.id),
  newMappingId: integer('new_mapping_id').references(() => opportunityMappings.id),
  overriddenBy: integer('overridden_by').references(() => users.id).notNull(),
  overrideReason: text('override_reason').notNull(),
  previousStage: text('previous_stage'),
  newStage: text('new_stage'),
  actionType: text('action_type').notNull(), // 'override', 'correct', 'reject', 'approve'
  metadata: json('metadata'), // Additional context
  createdAt: timestamp('created_at').defaultNow().notNull()
});

// Insert schemas for new tables (defined after table definitions)
export const insertOpportunityMappingSchema = createInsertSchema(opportunityMappings).pick({
  meetingId: true,
  opportunityId: true,
  pipelineStage: true,
  confidence: true,
  mappingMethod: true,
  impactType: true,
  outcomeNotes: true,
  isManualOverride: true,
  overriddenBy: true,
  overrideReason: true,
  originalMappingId: true,
});

export const insertMappingOverrideHistorySchema = createInsertSchema(mappingOverrideHistory).pick({
  meetingId: true,
  originalMappingId: true,
  newMappingId: true,
  overriddenBy: true,
  overrideReason: true,
  previousStage: true,
  newStage: true,
  actionType: true,
  metadata: true,
});

export const insertContactFormSubmissionSchema = createInsertSchema(contactFormSubmissions).pick({
  meetingId: true,
  userId: true,
  ghlContactId: true,
  fullName: true,
  email: true,
  mobile: true,
  website: true,
  industry: true,
  businessBrief: true,
  clientTypes: true,
  businessChallenges: true,
  teamDetails: true,
  timeManagement: true,
  overwhelmStress: true,
  birthday: true,
  passions: true,
  personality: true,
  techSavviness: true,
  freeTimeActivities: true,
  currentBook: true,
  appliedSuggestions: true,
  extractionSummary: true,
  completionTime: true,
});

// Export the types
export type ContactFormSubmission = typeof contactFormSubmissions.$inferSelect;
export type InsertContactFormSubmission = z.infer<typeof insertContactFormSubmissionSchema>;

export const meetingOpportunityLinks = pgTable('meeting_opportunity_links', {
  id: serial('id').primaryKey(),
  meetingId: integer('meeting_id').references(() => meetings.id).notNull(),
  ghlOpportunityId: integer('ghl_opportunity_id').references(() => ghlOpportunities.id).notNull(),
  meetingStage: text('meeting_stage').notNull(), // 'discovery', 'demo', 'negotiation', 'closing', 'follow_up'
  confidence: integer('confidence'), // 1-100
  matchMethod: text('match_method'), // 'pipeline_mapping', 'calendar_link', 'contact_date'
  impactType: text('impact_type'), // 'positive', 'neutral', 'negative'
  outcomeNotes: text('outcome_notes'),
  nextSteps: text('next_steps'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Pipeline mapping configuration for automatic opportunity linking
export const pipelineMappings = pgTable('pipeline_mappings', {
  id: serial('id').primaryKey(),
  meetingTitlePattern: text('meeting_title_pattern').notNull(), // regex pattern
  pipelineStage: text('pipeline_stage').notNull(),
  opportunityStatus: text('opportunity_status'),
  confidence: integer('confidence').notNull(),
  isActive: boolean('is_active').default(true),
  createdAt: timestamp('created_at').defaultNow().notNull()
});

// Create insert schemas for GHL tables
export const insertGhlContactSchema = createInsertSchema(ghlContacts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertGhlOpportunitySchema = createInsertSchema(ghlOpportunities).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertMeetingClientLinkSchema = createInsertSchema(meetingClientLinks).omit({
  id: true,
  createdAt: true,
});

export const insertMeetingOpportunityLinkSchema = createInsertSchema(meetingOpportunityLinks).omit({
  id: true,
  createdAt: true,
});

export const insertPipelineMappingSchema = createInsertSchema(pipelineMappings).omit({
  id: true,
  createdAt: true,
});

// GHL Relations
export const ghlContactsRelations = relations(ghlContacts, ({ many }) => ({
  opportunities: many(ghlOpportunities),
  meetingLinks: many(meetingClientLinks),
}));

export const ghlOpportunitiesRelations = relations(ghlOpportunities, ({ one, many }) => ({
  contact: one(ghlContacts, {
    fields: [ghlOpportunities.contactId],
    references: [ghlContacts.id],
  }),
  meetingLinks: many(meetingOpportunityLinks),
}));

export const meetingClientLinksRelations = relations(meetingClientLinks, ({ one }) => ({
  meeting: one(meetings, {
    fields: [meetingClientLinks.meetingId],
    references: [meetings.id],
  }),
  contact: one(ghlContacts, {
    fields: [meetingClientLinks.ghlContactId],
    references: [ghlContacts.id],
  }),
}));

export const meetingOpportunityLinksRelations = relations(meetingOpportunityLinks, ({ one }) => ({
  meeting: one(meetings, {
    fields: [meetingOpportunityLinks.meetingId],
    references: [meetings.id],
  }),
  opportunity: one(ghlOpportunities, {
    fields: [meetingOpportunityLinks.ghlOpportunityId],
    references: [ghlOpportunities.id],
  }),
}));

// Type definitions
export type GhlContact = typeof ghlContacts.$inferSelect;
export type GhlOpportunity = typeof ghlOpportunities.$inferSelect;
export type MeetingClientLink = typeof meetingClientLinks.$inferSelect;
export type MeetingOpportunityLink = typeof meetingOpportunityLinks.$inferSelect;
export type PipelineMapping = typeof pipelineMappings.$inferSelect;

export type InsertGhlContact = z.infer<typeof insertGhlContactSchema>;
export type InsertGhlOpportunity = z.infer<typeof insertGhlOpportunitySchema>;
export type InsertMeetingClientLink = z.infer<typeof insertMeetingClientLinkSchema>;
export type InsertMeetingOpportunityLink = z.infer<typeof insertMeetingOpportunityLinkSchema>;
export type InsertPipelineMapping = z.infer<typeof insertPipelineMappingSchema>;

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type InsertZoomCredentials = z.infer<typeof insertZoomCredentialsSchema>;
export type ZoomCredentials = typeof zoomCredentials.$inferSelect;
export type InsertZoomAccountUsers = z.infer<typeof insertZoomAccountUsersSchema>;
export type ZoomAccountUsers = typeof zoomAccountUsers.$inferSelect;
export type InsertMeeting = z.infer<typeof insertMeetingSchema>;
export type Meeting = typeof meetings.$inferSelect;
export type InsertTranscript = z.infer<typeof insertTranscriptSchema>;
export type Transcript = typeof transcripts.$inferSelect;
export type InsertAnalysis = z.infer<typeof insertAnalysisSchema>;
export type Analysis = typeof analyses.$inferSelect;

// Analysis share link schemas
export const insertAnalysisShareLinkSchema = createInsertSchema(analysisShareLinks).pick({
  meetingId: true,
  shareToken: true,
  expiresAt: true,
});

export type InsertAnalysisShareLink = z.infer<typeof insertAnalysisShareLinkSchema>;
export type AnalysisShareLink = typeof analysisShareLinks.$inferSelect;

// Analysis feedback schemas
export const insertAnalysisFeedbackSchema = createInsertSchema(analysisFeedback).pick({
  meetingId: true,
  analysisVersion: true,
  sectionType: true,
  feedbackText: true,
  feedbackType: true,
  sessionId: true,
});

export type InsertAnalysisFeedback = z.infer<typeof insertAnalysisFeedbackSchema>;
export type AnalysisFeedback = typeof analysisFeedback.$inferSelect;

export type InsertSalesAnalysis = z.infer<typeof insertSalesAnalysisSchema>;
export type SalesAnalysis = typeof salesAnalyses.$inferSelect;

// Analysis versions types
export type InsertAnalysisVersion = z.infer<typeof insertAnalysisVersionSchema>;
export type AnalysisVersion = typeof analysisVersions.$inferSelect;

// Alias for backward compatibility
export type TradieVAAnalysis = SalesAnalysis;

// Sync Management Tables
export const syncHistory = pgTable('sync_history', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id).notNull(),
  syncType: text('sync_type').notNull(), // 'zoom', 'ghl'
  status: text('status').notNull(), // 'running', 'completed', 'failed'
  itemsProcessed: integer('items_processed').default(0),
  itemsAdded: integer('items_added').default(0),
  itemsUpdated: integer('items_updated').default(0),
  itemsSkipped: integer('items_skipped').default(0),
  errorMessage: text('error_message'),
  startedAt: timestamp('started_at').defaultNow().notNull(),
  completedAt: timestamp('completed_at'),
  duration: integer('duration'), // in seconds
  triggerType: text('trigger_type').notNull(), // 'manual', 'scheduled', 'startup'
});

export const syncSchedule = pgTable('sync_schedule', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id).notNull(),
  syncType: text('sync_type').notNull(), // 'zoom', 'ghl'
  intervalMinutes: integer('interval_minutes').notNull(),
  isActive: boolean('is_active').default(true),
  lastRunAt: timestamp('last_run_at'),
  nextRunAt: timestamp('next_run_at'),
  lastSyncTimestamp: timestamp('last_sync_timestamp'), // Track last successful sync for incremental updates
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Insert schemas for sync tables
export const insertSyncHistorySchema = createInsertSchema(syncHistory).pick({
  userId: true,
  syncType: true,
  status: true,
  itemsProcessed: true,
  itemsAdded: true,
  itemsUpdated: true,
  itemsSkipped: true,
  errorMessage: true,
  completedAt: true,
  duration: true,
  triggerType: true,
});

export const insertSyncScheduleSchema = createInsertSchema(syncSchedule).pick({
  userId: true,
  syncType: true,
  intervalMinutes: true,
  isActive: true,
  lastRunAt: true,
  nextRunAt: true,
  lastSyncTimestamp: true,
});

// Sync table types
export type SyncHistory = typeof syncHistory.$inferSelect;
export type InsertSyncHistory = z.infer<typeof insertSyncHistorySchema>;
export type SyncSchedule = typeof syncSchedule.$inferSelect;
export type InsertSyncSchedule = z.infer<typeof insertSyncScheduleSchema>;

// Analysis prompts insert schemas and types
export const insertAnalysisPromptSchema = createInsertSchema(analysisPrompts).omit({
  id: true,
  version: true,
  createdAt: true,
  updatedAt: true,
});

export const insertAnalysisPromptHistorySchema = createInsertSchema(analysisPromptHistory).omit({
  id: true,
  createdAt: true,
});

export type AnalysisPrompt = typeof analysisPrompts.$inferSelect;
export type InsertAnalysisPrompt = z.infer<typeof insertAnalysisPromptSchema>;
export type AnalysisPromptHistory = typeof analysisPromptHistory.$inferSelect;
export type InsertAnalysisPromptHistory = z.infer<typeof insertAnalysisPromptHistorySchema>;

// API Key Management Tables
export const apiKeys = pgTable('api_keys', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(), // Descriptive name for the key
  key_hash: text('key_hash').notNull().unique(), // Hashed API key for security
  key_prefix: text('key_prefix').notNull(), // First few characters for identification (eva_live_...)
  permissions: json('permissions').$type<string[]>().notNull().default([]), // Array of permission strings
  created_by: integer('created_by').references(() => users.id).notNull(),
  is_active: boolean('is_active').default(true),
  expires_at: timestamp('expires_at'), // Null for permanent keys
  last_used_at: timestamp('last_used_at'),
  request_count: integer('request_count').default(0),
  description: text('description'), // Optional description
  ip_whitelist: json('ip_whitelist').$type<string[]>(), // Optional IP restrictions
  rate_limit: integer('rate_limit'), // Requests per minute (optional)
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

export const apiKeyUsage = pgTable('api_key_usage', {
  id: serial('id').primaryKey(),
  api_key_id: integer('api_key_id').references(() => apiKeys.id).notNull(),
  endpoint: text('endpoint').notNull(), // The API endpoint accessed
  method: text('method').notNull(), // HTTP method (GET, POST, etc.)
  user_agent: text('user_agent'),
  ip_address: text('ip_address'),
  response_status: integer('response_status').notNull(), // HTTP status code
  response_time: integer('response_time'), // Response time in milliseconds
  request_size: integer('request_size'), // Request body size in bytes
  response_size: integer('response_size'), // Response body size in bytes
  error_message: text('error_message'), // If there was an error
  metadata: json('metadata').$type<Record<string, any>>(), // Additional context
  created_at: timestamp('created_at').defaultNow().notNull(),
});

// Insert schemas for API key tables
export const insertApiKeySchema = createInsertSchema(apiKeys).omit({
  id: true,
  key_hash: true,
  key_prefix: true,
  request_count: true,
  last_used_at: true,
  created_at: true,
  updated_at: true,
});

export const insertApiKeyUsageSchema = createInsertSchema(apiKeyUsage).omit({
  id: true,
  created_at: true,
});

// API Key relations
export const apiKeysRelations = relations(apiKeys, ({ one, many }) => ({
  creator: one(users, {
    fields: [apiKeys.created_by],
    references: [users.id],
  }),
  usage: many(apiKeyUsage),
}));

export const apiKeyUsageRelations = relations(apiKeyUsage, ({ one }) => ({
  apiKey: one(apiKeys, {
    fields: [apiKeyUsage.api_key_id],
    references: [apiKeys.id],
  }),
}));

// API Key types
export type ApiKey = typeof apiKeys.$inferSelect;
export type InsertApiKey = z.infer<typeof insertApiKeySchema>;
export type ApiKeyUsage = typeof apiKeyUsage.$inferSelect;
export type InsertApiKeyUsage = z.infer<typeof insertApiKeyUsageSchema>;

// Analysis Submissions Table - stores completed analysis data
export const analysisSubmissions = pgTable('analysis_submissions', {
  id: serial('id').primaryKey(),
  meetingId: integer('meeting_id').references(() => meetings.id),
  shareToken: text('share_token').unique(), // Unique token for secure public sharing like "tf_1581517439a7a5dbbc5a4b7f2cc16f401fe2c3e7f8d8d83807d300b1274921ec"
  generalAnalysis: text('general_analysis'), // General analysis/overview text
  personalDetails: json('personal_details').$type<{
    fullName?: string;
    email?: string;
    mobile?: string;
    birthday?: string;
    passions?: string;
    personality?: string;
    techComfortLevel?: string;
    freeTimeActivities?: string;
    currentReading?: string;
  }>(), // Step 1: Personal Profile data
  businessDetails: json('business_details').$type<{
    website?: string;
    socialPages?: string[];
    industryType?: string;
    businessDescription?: string;
    primaryClientTypes?: string[];
    coreCompanyValues?: string[];
    businessRunningLength?: string;
    currentSoftwareTools?: string[];
  }>(), // Step 2: Business Profile data
  operationDetails: json('operation_details').$type<{
    currentChallenges?: string[];
    busyImpactData?: any;
    timeAllocationData?: {
      adminWork?: number;
      clientWork?: number;
      businessDevelopment?: number;
      other?: number;
    };
    teamStructureData?: {
      totalEmployees?: number;
      otherTeamDetails?: string;
      confidence?: number;
      evidence?: string[];
    };
    goals12Months?: any;
    removedChallenges?: string[];
    currentTools?: string[];
    processImprovements?: string[];
    efficiencyMetrics?: string[];
    workflowOptimization?: string[];
    technologyGaps?: string[];
    resourceConstraints?: string[];
    performanceBottlenecks?: string[];
  }>(), // Step 3: Operational Insights data
  coreRoleObjectives: json('core_role_objectives').$type<Array<{
    text: string;
    isApproved: boolean;
    id?: number;
  }> | string[]>(), // Step 4: Core Role Objectives
  keyTasks: json('key_tasks').$type<Array<{
    title: string;
    description: string;
    impactRating: number;
    effortRating: number;
    estimatedHours?: number;
    priority?: 'high' | 'medium' | 'low';
  }>>(), // Step 5: Key Tasks data
  submittedBy: integer('submitted_by').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const insertAnalysisSubmissionSchema = createInsertSchema(analysisSubmissions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type AnalysisSubmission = typeof analysisSubmissions.$inferSelect;
export type InsertAnalysisSubmission = z.infer<typeof insertAnalysisSubmissionSchema>;

// Webhook Logs Table - tracks webhook sends and responses
export const webhookLogs = pgTable('webhook_logs', {
  id: serial('id').primaryKey(),
  meetingId: integer('meeting_id').notNull().references(() => meetings.id),
  webhookUrl: text('webhook_url').notNull(),
  
  // Request payload fields (matching webhook API documentation)
  requestPayload: json('request_payload').$type<{
    clientName: string;
    clientEmail: string;
    clientMobile: string;
    clientGhlContactId?: string;
    clientMeetingId?: string;
    clientMeetingTitle?: string;
    clientMeetingDate?: string;
    clientMeetingParticipants?: string;
    zoomTranscript: string;
  }>().notNull(),
  
  // Response data from webhook
  responseData: json('response_data').$type<{
    success: boolean;
    conversationId?: string;
    chatUrl?: string;
    message?: string;
    error?: string;
  }>(),
  
  // Status tracking
  status: text('status').notNull(), // 'pending', 'success', 'failed', 'retrying'
  statusCode: integer('status_code'), // HTTP response code
  errorMessage: text('error_message'),
  retryCount: integer('retry_count').default(0),
  
  // Timestamps
  sentAt: timestamp('sent_at'),
  responseReceivedAt: timestamp('response_received_at'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const insertWebhookLogSchema = createInsertSchema(webhookLogs).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type WebhookLog = typeof webhookLogs.$inferSelect;
export type InsertWebhookLog = z.infer<typeof insertWebhookLogSchema>;

// Application Configuration Table
export const appConfig = pgTable('app_config', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  value: text('value').notNull(),
  description: text('description'),
  dataType: text('data_type').notNull().default('string'), // 'string', 'boolean', 'number', 'json'
  category: text('category').notNull().default('general'), // 'general', 'analysis', 'ui', 'api'
  isEditable: boolean('is_editable').default(true),
  lastModifiedBy: integer('last_modified_by').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const insertAppConfigSchema = createInsertSchema(appConfig).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type AppConfig = typeof appConfig.$inferSelect;
export type InsertAppConfig = z.infer<typeof insertAppConfigSchema>;
