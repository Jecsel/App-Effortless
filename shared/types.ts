// Shared TypeScript types for the application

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