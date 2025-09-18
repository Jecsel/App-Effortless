// Shared TypeScript types for the application

export interface CoreOutcome {
  outcomeName: string;
  successExplanation: string;
  tasks: string[];
}

export interface SalesAnalysisResult {
  currentChallenges: {
    challenges: string[];
    confidenceScore: number;
    keyQuotes: string[];
  };
  companyValues: {
    values: string[];
    confidenceScore: number;
    keyQuotes: string[];
  };
  roleSpecifications: {
    coreOutcomes: string[];
    kpis: string[];
    reportingStructure: string;
    communicationCadence: string;
    growthPath: string;
    confidenceScore: number;
    keyQuotes: string[];
  };
  jobDescription: {
    positionTitle: string;
    companyContext: string;
    primaryResponsibilities: string[];
    requiredQualifications: string[];
    preferredQualifications: string[];
    performanceExpectations: string[];
    confidenceScore: number;
    keyQuotes: string[];
  };
  talentProfile: {
    technicalSkills: Array<{skill: string; proficiencyLevel: string}>;
    industryExperience: string[];
    personalityTraits: string[];
    workStylePreferences: string[];
    learningAgilityRequirements: string[];
    confidenceScore: number;
    keyQuotes: string[];
  };
  coreRoleObjectives: {
    objectives: Array<{
      objective: string;
      measurableMetric: string;
      timeline: string;
      dependencies: string[];
    }>;
    confidenceScore: number;
    keyQuotes: string[];
  };
  // Step 3 Operational Insights fields
  timeAllocation?: {
    adminWork?: number;
    clientWork?: number;
    businessDevelopment?: number;
    other?: number;
  };
  teamStructure?: {
    totalEmployees?: number;
    roles?: string[];
    others?: string;
    organizationChart?: string;
    remoteWorkArrangement?: 'remote' | 'hybrid' | 'onsite' | 'flexible';
  };
  busyImpact?: {
    quoteResponseTimes?: {
      current?: string | null;
      desired?: string | null;
      impactLevel?: 'high' | 'medium' | 'low';
    };
    jobUpdateFrequency?: {
      current?: string | null;
      desired?: string | null;
      communicationMethod?: string | null;
    };
    customerCommunication?: {
      current?: string | null;
      challenges?: string[];
      preferredMethods?: string[];
    };
  };
  goals12Months?: {
    transcriptGoals?: string[];
    industryBenchmarkGoals?: string[];
    suggestedGoals?: Array<{
      goal: string;
      category: 'growth' | 'efficiency' | 'technology' | 'team' | 'revenue';
      priority: 'high' | 'medium' | 'low';
      timeframe: 'Q1' | 'Q2' | 'Q3' | 'Q4' | 'ongoing';
      source?: 'transcript' | 'industry' | 'ai';
    }>;
  };
  overallConfidence: number;
  missingInformation: string[];
}

export interface AnalysisData {
  meetingId: number;
  meetingTitle: string;
  meetingDate: string;
  analysisId: number;
  overallConfidence: number;
  analysisData: SalesAnalysisResult;
}