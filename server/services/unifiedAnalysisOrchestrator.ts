import { SharedAnalysisLogger } from '../utils/logger';
import { PassionAnalysisService } from './passionAnalysisService';
import { PersonalityAnalysisService } from './personalityAnalysisService';
import { TechComfortAnalysisService } from './techComfortAnalysisService';
import { FreeTimeAnalysisService } from './freeTimeAnalysisService';
import { CurrentReadingAnalysisService } from './currentReadingAnalysisService';
import { TeamStructureAnalysisService } from './teamStructureAnalysisService';
import { CurrentChallengesAnalysisService } from './currentChallengesAnalysisService';
import { Goals12MonthsAnalysisService } from './goals12MonthsAnalysisService';
import { TimeAllocationAnalysisService } from './timeAllocationAnalysisService';
import { WorkHoursAnalysisService } from './workHoursAnalysisService';
import { WebsiteAnalysisService } from './websiteAnalysisService';
import { SocialMediaDiscoveryService } from './socialMediaDiscoveryService';
import { BusinessFieldsAnalysisService } from './businessFieldsAnalysisService';
import { OperationalInsightsAnalysisService } from './operationalInsightsAnalysisService';
import { ImprovedObjectivesService } from './improvedObjectivesService';
import { BusinessOverviewOrchestrator } from './businessOverviewOrchestrator';
import { storage } from '../storage';
import { 
  StandardizedAnalysisResult,
  StandardizedStep,
  StandardizedField,
  createStandardizedField,
  inferValueType,
  STEP1_FIELD_MAPPING,
  STEP2_FIELD_MAPPING,
  STEP3_FIELD_MAPPING,
  DataSource
} from '../../shared/types/standardizedAnalysis';

interface Phase1Results {
  // Personal Profile
  fullName?: string;
  email?: string;
  mobile?: string;
  passions?: string[];
  personality?: string;
  techComfortLevel?: string;
  freeTimeActivities?: string;
  currentReading?: string;
  
  // Business Core
  website?: string;
  socialPages?: string[];
  industryType?: string;
  businessRunningLength?: string;
  currentSoftwareTools?: string[];
  
  // Operational Insights
  teamStructure?: any;
  busyImpact?: any;
  workHours?: string;
  workTimezone?: string;
  
  // Metadata
  confidence: Record<string, number>;
  evidence: Record<string, any>;
  metadata?: Record<string, any>; // Store full metadata from AI services
}

interface Phase2Results {
  // Business Core (context-aware)
  businessDescription?: string;
  primaryClientTypes?: string[];
  coreCompanyValues?: string[];
  
  // Operational Insights (all 14 Step 3 fields)
  currentChallenges?: any[];
  currentTools?: string[];
  processImprovements?: string[];
  efficiencyMetrics?: string[];
  workflowOptimization?: string[];
  technologyGaps?: string[];
  resourceConstraints?: string[];
  performanceBottlenecks?: string[];
  goals12Months?: any;
  timeAllocation?: any;
  teamStructure?: any;
  busyImpact?: any;
  
  // Role Objectives (uses all context)
  coreObjectives?: any[];
  keyTasks?: any[];
  enhancedObjectives?: any[];
  rawObjectives?: any[];
  
  // Metadata
  confidence: Record<string, number>;
  evidence: Record<string, any>;
}

export interface UnifiedAnalysisResults {
  phase1: Phase1Results;
  phase2: Phase2Results;
  overallConfidence: number;
  analysisTimestamp: string;
  transcriptAvailable: boolean;
  sourcesUsed: string[];
  standardizedAnalysis?: StandardizedAnalysisResult; // Adding standardized format alongside legacy
}

export class UnifiedAnalysisOrchestrator {
  /**
   * Map legacy analysis results to the standardized format
   * Preserves all existing data while adding proper structure and metadata
   */
  private static mapLegacyToStandardized(
    phase1: Phase1Results,
    phase2: Phase2Results,
    overallConfidence: number,
    analysisTimestamp: string,
    transcriptAvailable: boolean,
    sourcesUsed: string[],
    meetingId?: number
  ): StandardizedAnalysisResult {
    SharedAnalysisLogger.info('Generating standardized analysis format', { meetingId });
    
    const steps: StandardizedStep[] = [];
    
    // Step 1: Personal Profile
    const step1Fields: StandardizedField[] = [];
    
    // Map each Phase 1 personal field
    if (phase1.fullName) {
      step1Fields.push(createStandardizedField(
        'fullName',
        phase1.fullName,
        'text',
        phase1.confidence.fullName || 0.5,
        transcriptAvailable ? 'transcript' : 'inferred',
        phase1.evidence.fullName || [],
        undefined
      ));
    }
    
    if (phase1.email) {
      step1Fields.push(createStandardizedField(
        'email',
        phase1.email,
        'text',
        phase1.confidence.email || 0.5,
        transcriptAvailable ? 'transcript' : 'GHL',
        phase1.evidence.email || []
      ));
    }
    
    if (phase1.mobile) {
      step1Fields.push(createStandardizedField(
        'mobile',
        phase1.mobile,
        'text',
        phase1.confidence.mobile || 0.5,
        transcriptAvailable ? 'transcript' : 'inferred',
        phase1.evidence.mobile || []
      ));
    }
    
    if (phase1.passions) {
      step1Fields.push(createStandardizedField(
        'passions',
        phase1.passions,
        'array',
        phase1.confidence.passions || 0.5,
        transcriptAvailable ? 'AI' : 'inferred',
        phase1.evidence.passions || []
      ));
    }
    
    if (phase1.personality) {
      step1Fields.push(createStandardizedField(
        'personality',
        phase1.personality,
        'text',
        phase1.confidence.personality || 0.5,
        transcriptAvailable ? 'AI' : 'inferred',
        phase1.evidence.personality || []
      ));
    }
    
    if (phase1.techComfortLevel) {
      step1Fields.push(createStandardizedField(
        'techComfortLevel',
        phase1.techComfortLevel,
        'text',
        phase1.confidence.techComfortLevel || 0.5,
        transcriptAvailable ? 'AI' : 'inferred',
        phase1.evidence.techComfortLevel || []
      ));
    }
    
    if (phase1.freeTimeActivities) {
      step1Fields.push(createStandardizedField(
        'freeTimeActivities',
        phase1.freeTimeActivities,
        'text',
        phase1.confidence.freeTimeActivities || 0.5,
        transcriptAvailable ? 'AI' : 'inferred',
        phase1.evidence.freeTimeActivities || []
      ));
    }
    
    if (phase1.currentReading) {
      step1Fields.push(createStandardizedField(
        'currentReading',
        phase1.currentReading,
        'text',
        phase1.confidence.currentReading || 0.5,
        transcriptAvailable ? 'AI' : 'inferred',
        phase1.evidence.currentReading || []
      ));
    }
    
    if (step1Fields.length > 0) {
      const step1Confidence = step1Fields.reduce((sum, field) => sum + field.confidence, 0) / step1Fields.length;
      steps.push({
        step: 1,
        stepName: 'Personal Profile',
        fields: step1Fields,
        overallConfidence: step1Confidence,
        analysisTimestamp
      });
    }
    
    // Step 2: Business Core
    const step2Fields: StandardizedField[] = [];
    
    if (phase1.website) {
      step2Fields.push(createStandardizedField(
        'website',
        phase1.website,
        'text',
        phase1.confidence.website || 0.8,
        transcriptAvailable ? 'transcript' : 'inferred',
        phase1.evidence.website || []
      ));
    }
    
    if (phase1.industryType) {
      step2Fields.push(createStandardizedField(
        'industryType',
        phase1.industryType,
        'text',
        phase1.confidence.industryType || 0.5,
        transcriptAvailable ? 'AI' : 'inferred',
        phase1.evidence.industryType || []
      ));
    }
    
    if (phase2.businessDescription) {
      step2Fields.push(createStandardizedField(
        'businessDescription',
        phase2.businessDescription,
        'text',
        phase2.confidence.businessDescription || 0.5,
        transcriptAvailable ? 'AI' : 'inferred',
        phase2.evidence.businessDescription || []
      ));
    }
    
    if (phase1.businessRunningLength) {
      step2Fields.push(createStandardizedField(
        'businessRunningLength',
        phase1.businessRunningLength,
        'text',
        phase1.confidence.businessRunningLength || 0.5,
        transcriptAvailable ? 'AI' : 'inferred',
        phase1.evidence.businessRunningLength || []
      ));
    }
    
    if (phase2.primaryClientTypes) {
      step2Fields.push(createStandardizedField(
        'primaryClientTypes',
        phase2.primaryClientTypes,
        'array',
        phase2.confidence.primaryClientTypes || 0.5,
        transcriptAvailable ? 'AI' : 'inferred',
        phase2.evidence.primaryClientTypes || []
      ));
    }
    
    if (phase2.coreCompanyValues) {
      step2Fields.push(createStandardizedField(
        'coreCompanyValues',
        phase2.coreCompanyValues,
        'array',
        phase2.confidence.coreCompanyValues || 0.5,
        transcriptAvailable ? 'AI' : 'inferred',
        phase2.evidence.coreCompanyValues || []
      ));
    }
    
    if (phase1.currentSoftwareTools) {
      step2Fields.push(createStandardizedField(
        'currentSoftwareTools',
        phase1.currentSoftwareTools,
        'array',
        phase1.confidence.currentSoftwareTools || 0.5,
        transcriptAvailable ? 'AI' : 'inferred',
        phase1.evidence.currentSoftwareTools || []
      ));
    }
    
    if (phase1.socialPages) {
      step2Fields.push(createStandardizedField(
        'socialPages',
        phase1.socialPages,
        'array',
        phase1.confidence.socialPages || 0.5,
        'social' as DataSource,
        phase1.evidence.socialPages || [],
        'Discovered from social media analysis'
      ));
    }
    
    if (step2Fields.length > 0) {
      const step2Confidence = step2Fields.reduce((sum, field) => sum + field.confidence, 0) / step2Fields.length;
      steps.push({
        step: 2,
        stepName: 'Business Core',
        fields: step2Fields,
        overallConfidence: step2Confidence,
        analysisTimestamp
      });
    }
    
    // Step 3: Operational Insights
    const step3Fields: StandardizedField[] = [];
    
    // Map all 14 operational insight fields
    if (phase2.currentChallenges) {
      step3Fields.push(createStandardizedField(
        'currentChallenges',
        phase2.currentChallenges,
        inferValueType(phase2.currentChallenges),
        phase2.confidence.currentChallenges || 0.5,
        transcriptAvailable ? 'AI' : 'inferred',
        phase2.evidence.currentChallenges || []
      ));
    }
    
    if (phase2.currentTools) {
      step3Fields.push(createStandardizedField(
        'currentTools',
        phase2.currentTools,
        'array',
        phase2.confidence.currentTools || 0.5,
        transcriptAvailable ? 'AI' : 'inferred',
        phase2.evidence.currentTools || []
      ));
    }
    
    if (phase2.processImprovements) {
      step3Fields.push(createStandardizedField(
        'processImprovements',
        phase2.processImprovements,
        'array',
        phase2.confidence.processImprovements || 0.5,
        transcriptAvailable ? 'AI' : 'inferred',
        phase2.evidence.processImprovements || []
      ));
    }
    
    if (phase2.efficiencyMetrics) {
      step3Fields.push(createStandardizedField(
        'efficiencyMetrics',
        phase2.efficiencyMetrics,
        'array',
        phase2.confidence.efficiencyMetrics || 0.5,
        transcriptAvailable ? 'AI' : 'inferred',
        phase2.evidence.efficiencyMetrics || []
      ));
    }
    
    if (phase2.workflowOptimization) {
      step3Fields.push(createStandardizedField(
        'workflowOptimization',
        phase2.workflowOptimization,
        'array',
        phase2.confidence.workflowOptimization || 0.5,
        transcriptAvailable ? 'AI' : 'inferred',
        phase2.evidence.workflowOptimization || []
      ));
    }
    
    if (phase2.technologyGaps) {
      step3Fields.push(createStandardizedField(
        'technologyGaps',
        phase2.technologyGaps,
        'array',
        phase2.confidence.technologyGaps || 0.5,
        transcriptAvailable ? 'AI' : 'inferred',
        phase2.evidence.technologyGaps || []
      ));
    }
    
    if (phase2.resourceConstraints) {
      step3Fields.push(createStandardizedField(
        'resourceConstraints',
        phase2.resourceConstraints,
        'array',
        phase2.confidence.resourceConstraints || 0.5,
        transcriptAvailable ? 'AI' : 'inferred',
        phase2.evidence.resourceConstraints || []
      ));
    }
    
    if (phase2.performanceBottlenecks) {
      step3Fields.push(createStandardizedField(
        'performanceBottlenecks',
        phase2.performanceBottlenecks,
        'array',
        phase2.confidence.performanceBottlenecks || 0.5,
        transcriptAvailable ? 'AI' : 'inferred',
        phase2.evidence.performanceBottlenecks || []
      ));
    }
    
    if (phase2.goals12Months) {
      step3Fields.push(createStandardizedField(
        'goals12Months',
        phase2.goals12Months,
        inferValueType(phase2.goals12Months),
        phase2.confidence.goals12Months || 0.5,
        transcriptAvailable ? 'AI' : 'inferred',
        phase2.evidence.goals12Months || []
      ));
    }
    
    if (phase2.timeAllocation) {
      step3Fields.push(createStandardizedField(
        'timeAllocation',
        phase2.timeAllocation,
        inferValueType(phase2.timeAllocation),
        phase2.confidence.timeAllocation || 0.5,
        transcriptAvailable ? 'AI' : 'inferred',
        phase2.evidence.timeAllocation || []
      ));
    }
    
    if (phase2.teamStructure || phase1.teamStructure) {
      const teamStructure = phase2.teamStructure || phase1.teamStructure;
      const confidence = phase2.confidence.teamStructure || phase1.confidence.teamStructure || 0.5;
      const evidence = phase2.evidence.teamStructure || phase1.evidence.teamStructure || [];
      step3Fields.push(createStandardizedField(
        'teamStructure',
        teamStructure,
        inferValueType(teamStructure),
        confidence,
        transcriptAvailable ? 'AI' : 'inferred',
        evidence
      ));
    }
    
    if (phase2.busyImpact || phase1.busyImpact) {
      const busyImpact = phase2.busyImpact || phase1.busyImpact;
      const confidence = phase2.confidence.busyImpact || phase1.confidence.busyImpact || 0.5;
      const evidence = phase2.evidence.busyImpact || phase1.evidence.busyImpact || [];
      step3Fields.push(createStandardizedField(
        'busyImpact',
        busyImpact,
        inferValueType(busyImpact),
        confidence,
        transcriptAvailable ? 'AI' : 'inferred',
        evidence
      ));
    }
    
    // Add work hours from phase1
    if (phase1.workHours) {
      step3Fields.push(createStandardizedField(
        'workHours',
        phase1.workHours,
        'text',
        phase1.confidence.workHours || 0.5,
        transcriptAvailable ? 'AI' : 'inferred',
        phase1.evidence.workHours || [],
        phase1.workTimezone ? `Timezone: ${phase1.workTimezone}` : undefined
      ));
    }
    
    if (step3Fields.length > 0) {
      const step3Confidence = step3Fields.reduce((sum, field) => sum + field.confidence, 0) / step3Fields.length;
      steps.push({
        step: 3,
        stepName: 'Operational Insights',
        fields: step3Fields,
        overallConfidence: step3Confidence,
        analysisTimestamp
      });
    }
    
    // Step 4: Role Objectives (if available)
    const step4Fields: StandardizedField[] = [];
    
    if (phase2.coreObjectives) {
      step4Fields.push(createStandardizedField(
        'coreObjectives',
        phase2.coreObjectives,
        'array',
        phase2.confidence.coreObjectives || 0.5,
        transcriptAvailable ? 'AI' : 'inferred',
        phase2.evidence.coreObjectives || []
      ));
    }
    
    if (phase2.keyTasks) {
      step4Fields.push(createStandardizedField(
        'keyTasks',
        phase2.keyTasks,
        'array',
        phase2.confidence.keyTasks || 0.5,
        transcriptAvailable ? 'AI' : 'inferred',
        phase2.evidence.keyTasks || []
      ));
    }
    
    if (phase2.enhancedObjectives) {
      step4Fields.push(createStandardizedField(
        'enhancedObjectives',
        phase2.enhancedObjectives,
        'array',
        0.8, // Enhanced objectives typically have high confidence
        'AI',
        [],
        'AI-enhanced objectives with prioritization'
      ));
    }
    
    if (step4Fields.length > 0) {
      const step4Confidence = step4Fields.reduce((sum, field) => sum + field.confidence, 0) / step4Fields.length;
      steps.push({
        step: 4,
        stepName: 'Role Objectives',
        fields: step4Fields,
        overallConfidence: step4Confidence,
        analysisTimestamp
      });
    }
    
    // Map sources used to DataSource types
    const mappedSources: DataSource[] = sourcesUsed.map(source => {
      switch (source.toLowerCase()) {
        case 'transcript': return 'transcript';
        case 'ghl': return 'GHL';
        case 'ai': return 'AI';
        case 'social': return 'inferred'; // Social media discovery is inferred
        default: return 'inferred';
      }
    });
    
    SharedAnalysisLogger.info('Standardized format generated successfully', {
      meetingId,
      stepsCount: steps.length,
      totalFields: steps.reduce((sum, step) => sum + step.fields.length, 0)
    });
    
    return {
      steps,
      overallConfidence,
      analysisTimestamp,
      transcriptAvailable,
      sourcesUsed: Array.from(new Set(mappedSources)),
      meetingId,
      metadata: {
        processingTime: Date.now() - new Date(analysisTimestamp).getTime()
      }
    };
  }
  /**
   * Run Phase 1 analysis only (Steps 1-3: Personal, Business, Challenges)
   * This is for progressive analysis where objectives and tasks are generated later
   */
  static async analyzePhase1Only(meetingId: number): Promise<UnifiedAnalysisResults> {
    const startTime = Date.now();
    SharedAnalysisLogger.info('Starting Phase 1 analysis only (Steps 1-3)', { meetingId });

    // Load transcript once for all services
    const transcript = await storage.getTranscriptByMeetingId(meetingId);
    const transcriptText = transcript?.rawText || '';
    const transcriptAvailable = !!transcriptText;

    if (!transcriptAvailable) {
      SharedAnalysisLogger.warn('No transcript available for Phase 1 analysis', { meetingId });
    }

    // Load meeting data
    const meeting = await storage.getMeetingById(meetingId);
    // Handle participants - could be array of objects or comma-separated string
    let participantEmails: string[] = [];
    if (meeting?.participants) {
      if (Array.isArray(meeting.participants)) {
        // If it's an array of objects, extract emails
        participantEmails = meeting.participants
          .map((p: any) => p.email || p.user_email || '')
          .filter((email: string) => email && email.includes('@'));
      } else if (typeof meeting.participants === 'string') {
        // If it's a string, split and parse
        participantEmails = (meeting.participants as string)
          .split(',')
          .map((p: string) => p.trim())
          .filter((e: string) => e.includes('@'));
      }
    }

    // Initialize results
    const phase1Results: Phase1Results = {
      confidence: {},
      evidence: {}
    };

    const phase2Results: Phase2Results = {
      confidence: {},
      evidence: {},
      keyTasks: [] // Initialize with empty array to ensure it's always present
    };

    const sourcesUsed: string[] = [];

    // Run Phase 1 analysis only
    await this.runPhase1Analysis(
      meetingId,
      phase1Results,
      phase2Results,
      transcriptText,
      transcriptAvailable,
      participantEmails,
      sourcesUsed
    );

    // Calculate overall confidence from Phase 1 only
    const allConfidences = [
      ...Object.values(phase1Results.confidence),
      ...Object.values(phase2Results.confidence)
    ].filter(c => c > 0);

    const overallConfidence = allConfidences.length > 0
      ? allConfidences.reduce((sum, c) => sum + c, 0) / allConfidences.length
      : 0;

    const duration = Date.now() - startTime;
    const analysisTimestamp = new Date().toISOString();
    
    // Generate standardized format alongside legacy format
    const standardizedAnalysis = this.mapLegacyToStandardized(
      phase1Results,
      phase2Results,
      overallConfidence,
      analysisTimestamp,
      transcriptAvailable,
      sourcesUsed,
      meetingId
    );
    
    SharedAnalysisLogger.info('Phase 1 analysis completed with standardized format', {
      meetingId,
      duration,
      overallConfidence,
      sourcesUsed,
      standardizedSteps: standardizedAnalysis.steps.length,
      standardizedFields: standardizedAnalysis.steps.reduce((sum, step) => sum + step.fields.length, 0)
    });

    return {
      phase1: phase1Results,
      phase2: phase2Results,
      overallConfidence,
      analysisTimestamp,
      transcriptAvailable,
      sourcesUsed,
      standardizedAnalysis // Include standardized format alongside legacy
    };
  }

  /**
   * Run comprehensive two-phase analysis for a meeting
   * Phase 1: Extract basic data that doesn't depend on context
   * Phase 2: Use Phase 1 results for context-aware analysis
   */
  static async analyzeComprehensive(meetingId: number): Promise<UnifiedAnalysisResults> {
    const startTime = Date.now();
    SharedAnalysisLogger.info('Starting unified comprehensive analysis', { meetingId });

    // Load transcript once for all services
    const transcript = await storage.getTranscriptByMeetingId(meetingId);
    const transcriptText = transcript?.rawText || '';
    const transcriptAvailable = !!transcriptText;

    if (!transcriptAvailable) {
      SharedAnalysisLogger.warn('No transcript available for comprehensive analysis', { meetingId });
    }

    // Load meeting data
    const meeting = await storage.getMeetingById(meetingId);
    // Handle participants - could be array of objects or comma-separated string
    let participantEmails: string[] = [];
    if (meeting?.participants) {
      if (Array.isArray(meeting.participants)) {
        // If it's an array of objects, extract emails
        participantEmails = meeting.participants
          .map((p: any) => p.email || p.user_email || '')
          .filter((email: string) => email && email.includes('@'));
      } else if (typeof meeting.participants === 'string') {
        // If it's a string, split and parse
        participantEmails = (meeting.participants as string)
          .split(',')
          .map((p: string) => p.trim())
          .filter((e: string) => e.includes('@'));
      }
    }

    // Initialize results
    const phase1Results: Phase1Results = {
      confidence: {},
      evidence: {}
    };

    const phase2Results: Phase2Results = {
      confidence: {},
      evidence: {},
      keyTasks: [] // Initialize with empty array to ensure it's always present
    };

    const sourcesUsed: string[] = [];

    // ============================================
    // PHASE 1: Independent Analyses (Parallel)
    // ============================================
    SharedAnalysisLogger.info('Starting Phase 1 analysis (independent fields)', { meetingId });

    const phase1Promises = [];

    // Personal Profile analyses
    if (transcriptAvailable) {
      // Extract personal info from transcript
      phase1Promises.push(
        this.extractPersonalInfo(transcriptText, participantEmails).then(result => {
          if (result.fullName) {
            phase1Results.fullName = result.fullName;
            phase1Results.confidence.fullName = result.confidence;
          }
          if (result.email) {
            phase1Results.email = result.email;
            phase1Results.confidence.email = result.confidence;
          }
          if (result.mobile) {
            phase1Results.mobile = result.mobile;
            phase1Results.confidence.mobile = result.confidence;
          }
        })
      );

      // Passions
      phase1Promises.push(
        (async () => {
          try {
            const service = new PassionAnalysisService();
            const result = await service.analyzePassionsAndInterests(transcriptText);
            
            // DEBUG: Log what we're getting from passionAnalysisService
            SharedAnalysisLogger.info('DEBUG: Passion Analysis Service Result', {
              meetingId,
              hasPassions: !!result?.passions,
              hasAnalysisPrompt: !!result?.analysisPrompt,
              promptLength: result?.analysisPrompt?.length || 0,
              sourceQuotesCount: result?.sourceQuotes?.length || 0,
              firstQuote: result?.sourceQuotes?.[0] || 'no quotes',
              aiModel: result?.aiModel,
              aiProvider: result?.aiProvider
            });
            
            if (result?.passions) {
              phase1Results.passions = result.passions.split(',').map(p => p.trim());
              phase1Results.confidence.passions = result.confidence || 0;
              phase1Results.evidence.passions = result.sourceQuotes;
              
              // Store full metadata including analysisPrompt
              if (!phase1Results.metadata) phase1Results.metadata = {};
              phase1Results.metadata.passionAnalysis = {
                sourceQuotes: result.sourceQuotes,
                summary: result.summary,
                analysisPrompt: result.analysisPrompt,
                aiModel: result.aiModel,
                aiProvider: result.aiProvider,
                logicSummary: result.summary,
                analysisTimestamp: result.analysisTimestamp,
                confidence: result.confidence
              };
            }
          } catch (err) {
            SharedAnalysisLogger.error('Passion analysis failed', err);
          }
        })()
      );

      // Personality
      phase1Promises.push(
        (async () => {
          try {
            const service = new PersonalityAnalysisService();
            const result = await service.analyzePersonalityAndCommunication(transcriptText);
            
            // DEBUG: Log what we're getting from personalityAnalysisService
            SharedAnalysisLogger.info('DEBUG: Personality Analysis Service Result', {
              meetingId,
              hasPersonality: !!result?.personality,
              hasAnalysisPrompt: !!result?.analysisPrompt,
              promptLength: result?.analysisPrompt?.length || 0,
              sourceQuotesCount: result?.sourceQuotes?.length || 0,
              firstQuote: result?.sourceQuotes?.[0] || 'no quotes',
              aiModel: result?.aiModel,
              aiProvider: result?.aiProvider
            });
            
            if (result?.personality) {
              phase1Results.personality = result.personality;
              phase1Results.confidence.personality = result.confidence || 0;
              phase1Results.evidence.personality = result.sourceQuotes;
              
              // Store full metadata including analysisPrompt
              if (!phase1Results.metadata) phase1Results.metadata = {};
              phase1Results.metadata.personalityAnalysis = {
                sourceQuotes: result.sourceQuotes,
                summary: result.summary,
                analysisPrompt: result.analysisPrompt,
                aiModel: result.aiModel,
                aiProvider: result.aiProvider,
                logicSummary: result.summary,
                analysisTimestamp: result.analysisTimestamp,
                confidence: result.confidence
              };
            }
          } catch (err) {
            SharedAnalysisLogger.error('Personality analysis failed', err);
          }
        })()
      );

      // Tech Comfort
      phase1Promises.push(
        (async () => {
          try {
            const service = new TechComfortAnalysisService();
            const result = await service.analyzeTechComfort(transcriptText);
            if (result?.techComfortLevel) {
              phase1Results.techComfortLevel = result.techComfortLevel;
              phase1Results.confidence.techComfortLevel = result.confidence || 0;
              phase1Results.evidence.techComfortLevel = result.sourceQuotes;
              
              // Store full metadata including analysisPrompt
              if (!phase1Results.metadata) phase1Results.metadata = {};
              phase1Results.metadata.techComfortAnalysis = {
                sourceQuotes: result.sourceQuotes,
                summary: result.summary,
                analysisPrompt: result.analysisPrompt,
                aiModel: result.aiModel,
                aiProvider: result.aiProvider,
                logicSummary: result.summary,
                analysisTimestamp: result.analysisTimestamp,
                confidence: result.confidence
              };
            }
          } catch (err) {
            SharedAnalysisLogger.error('Tech comfort analysis failed', err);
          }
        })()
      );

      // Free Time Activities
      phase1Promises.push(
        (async () => {
          try {
            const service = new FreeTimeAnalysisService();
            const result = await service.analyzeFreeTimeActivities(transcriptText);
            if (result?.freeTimeActivities) {
              phase1Results.freeTimeActivities = Array.isArray(result.freeTimeActivities) 
                ? result.freeTimeActivities.join(', ') 
                : result.freeTimeActivities;
              phase1Results.confidence.freeTimeActivities = result.confidence || 0;
              phase1Results.evidence.freeTimeActivities = result.sourceQuotes;
              
              // Store full metadata including analysisPrompt
              if (!phase1Results.metadata) phase1Results.metadata = {};
              phase1Results.metadata.freeTimeAnalysis = {
                sourceQuotes: result.sourceQuotes,
                summary: result.summary,
                analysisPrompt: result.analysisPrompt,
                aiModel: result.aiModel,
                aiProvider: result.aiProvider,
                logicSummary: result.summary,
                analysisTimestamp: result.analysisTimestamp,
                confidence: result.confidence
              };
            }
          } catch (err) {
            SharedAnalysisLogger.error('Free time analysis failed', err);
          }
        })()
      );

      // Current Reading
      phase1Promises.push(
        (async () => {
          try {
            const service = new CurrentReadingAnalysisService();
            const result = await service.analyzeCurrentReading(transcriptText);
            if (result?.currentReading) {
              phase1Results.currentReading = Array.isArray(result.currentReading) 
                ? result.currentReading.join(', ') 
                : result.currentReading;
              phase1Results.confidence.currentReading = result.confidence || 0;
              phase1Results.evidence.currentReading = result.sourceQuotes;
              
              // Store full metadata including analysisPrompt
              if (!phase1Results.metadata) phase1Results.metadata = {};
              phase1Results.metadata.currentReadingAnalysis = {
                sourceQuotes: result.sourceQuotes,
                summary: result.summary,
                analysisPrompt: result.analysisPrompt,
                aiModel: result.aiModel,
                aiProvider: result.aiProvider,
                logicSummary: result.summary,
                analysisTimestamp: result.analysisTimestamp,
                confidence: result.confidence
              };
            }
          } catch (err) {
            SharedAnalysisLogger.error('Current reading analysis failed', err);
          }
        })()
      );

      // Team Structure
      phase1Promises.push(
        (async () => {
          try {
            const service = new TeamStructureAnalysisService(meetingId, transcriptText);
            const result = await service.analyzeTeamStructureAndImpact();
            if (result) {
              phase1Results.teamStructure = result.teamStructure;
              phase1Results.busyImpact = result.busyImpact;
              phase1Results.confidence.teamStructure = result.teamStructure?.confidence || 0;
              phase1Results.confidence.busyImpact = result.busyImpact?.confidence || 0;
              phase1Results.evidence.teamStructure = result.teamStructure?.evidence;
              phase1Results.evidence.busyImpact = result.busyImpact?.evidence;
            }
          } catch (err) {
            SharedAnalysisLogger.error('Team structure analysis failed', err);
          }
        })()
      );

      // Work Hours
      phase1Promises.push(
        (async () => {
          try {
            const service = new WorkHoursAnalysisService();
            const result = await service.analyzeWorkHours(transcriptText);
            if (result?.workHours) {
              phase1Results.workHours = result.workHours;
              phase1Results.workTimezone = result.workTimezone;
              phase1Results.confidence.workHours = result.confidence || 0;
              phase1Results.evidence.workHours = result.sourceQuotes || [];
            }
          } catch (err) {
            SharedAnalysisLogger.error('Work hours analysis failed', err);
          }
        })()
      );

      sourcesUsed.push('transcript');
    }

    // Business Core analyses (website-based)
    // These can run even without transcript
    
    // Industry Detection (from website or transcript)
    phase1Promises.push(
      this.detectIndustry(transcriptText).then(result => {
        if (result.industry) {
          phase1Results.industryType = result.industry;
          phase1Results.confidence.industryType = result.confidence;
          phase1Results.evidence.industryType = result.evidence;
        }
      }).catch(err => SharedAnalysisLogger.error('Industry detection failed', err))
    );

    // Website Analysis - extract from transcript or use existing
    phase1Promises.push(
      (async () => {
        try {
          // Try to extract website from transcript first
          const websiteRegex = /(?:website|site|domain|url).*?(?:https?:\/\/)?(?:www\.)?([a-zA-Z0-9-]+\.(?:com|org|net|io|co|gov|edu|biz|info|us|uk|ca|au))/gi;
          const matches = transcriptText.match(websiteRegex);
          if (matches && matches.length > 0) {
            const website = matches[0].replace(/.*(?:https?:\/\/)?(?:www\.)?/, 'https://');
            phase1Results.website = website;
            phase1Results.confidence.website = 0.8;
            sourcesUsed.push('transcript');
          }
        } catch (err) {
          SharedAnalysisLogger.error('Website extraction failed', err);
        }
      })()
    );

    // Social Media Discovery
    phase1Promises.push(
      (async () => {
        try {
          const result = await SocialMediaDiscoveryService.discoverSocialMediaPages(transcriptText);
          if (result && (result as any).platforms && (result as any).platforms.length > 0) {
            phase1Results.socialPages = (result as any).platforms;
            phase1Results.confidence.socialPages = (result as any).confidence || 0;
            phase1Results.evidence.socialPages = (result as any).evidence;
            sourcesUsed.push('social');
          }
        } catch (err) {
          SharedAnalysisLogger.error('Social media discovery failed', err);
        }
      })()
    );

    // Wait for all Phase 1 analyses to complete
    await Promise.all(phase1Promises);

    SharedAnalysisLogger.info('Phase 1 analysis completed', { 
      meetingId,
      fieldsExtracted: Object.keys(phase1Results).filter(k => k !== 'confidence' && k !== 'evidence').length,
      duration: Date.now() - startTime
    });

    // ============================================
    // PHASE 2: Context-Aware Analyses (Sequential/Parallel)
    // ============================================
    SharedAnalysisLogger.info('Starting Phase 2 analysis (context-aware fields)', { meetingId });

    const phase2StartTime = Date.now();
    const phase2Promises = [];

    // Build context from Phase 1 results
    const analysisContext = {
      industry: phase1Results.industryType,
      website: phase1Results.website,
      personality: phase1Results.personality,
      techComfort: phase1Results.techComfortLevel,
      teamSize: phase1Results.teamStructure?.totalEmployees,
      hasTranscript: transcriptAvailable
    };

    // Business Fields Analysis using comprehensive BusinessOverviewOrchestrator
    if (transcriptAvailable || phase1Results.website) {
      phase2Promises.push(
        BusinessOverviewOrchestrator.analyzeBusinessOverview(meetingId).then(result => {
          if (result) {
            // Extract business description
            if (result.businessDescription) {
              phase2Results.businessDescription = result.businessDescription;
              phase2Results.confidence.businessDescription = result.analysisMetadata?.transcriptConfidence || 0.7;
            }
            // Extract primary client types from enhanced analysis
            if (result.primaryClientTypes && result.primaryClientTypes.length > 0) {
              phase2Results.primaryClientTypes = result.primaryClientTypes;
              phase2Results.confidence.primaryClientTypes = result.analysisMetadata?.transcriptConfidence || 0.7;
              SharedAnalysisLogger.info('Primary client types extracted', {
                clientTypes: result.primaryClientTypes,
                confidence: phase2Results.confidence.primaryClientTypes
              });
            }
            // Extract core company values
            if (result.coreCompanyValues && result.coreCompanyValues.length > 0) {
              phase2Results.coreCompanyValues = result.coreCompanyValues;
              phase2Results.confidence.coreCompanyValues = result.analysisMetadata?.transcriptConfidence || 0.7;
            }
            // Extract software tools
            if (result.currentSoftwareTools && result.currentSoftwareTools.length > 0) {
              phase1Results.currentSoftwareTools = result.currentSoftwareTools;
              phase1Results.confidence.currentSoftwareTools = result.analysisMetadata?.transcriptConfidence || 0.7;
            }
            // Extract business running length
            if (result.businessRunningLength) {
              phase1Results.businessRunningLength = result.businessRunningLength;
              phase1Results.confidence.businessRunningLength = result.analysisMetadata?.transcriptConfidence || 0.7;
            }
            // Also extract website if found
            if (result.website && !phase1Results.website) {
              phase1Results.website = result.website;
              phase1Results.confidence.website = result.analysisMetadata?.websiteConfidence || 0.8;
            }
            
            // IMPORTANT: Store all Step 2 metadata from BusinessOverviewOrchestrator
            // This includes websiteAnalysis, socialPagesAnalysis, primaryClientTypesAnalysis,
            // coreCompanyValuesAnalysis, currentSoftwareToolsAnalysis, etc.
            if (result.analysisMetadata) {
              if (!phase1Results.metadata) {
                phase1Results.metadata = {};
              }
              // Store all the detailed Step 2 field metadata
              phase1Results.metadata = {
                ...phase1Results.metadata,
                ...result.analysisMetadata  // This contains all 8 Step 2 fields' analysis metadata
              };
              
              SharedAnalysisLogger.info('Stored Step 2 analysis metadata from BusinessOverviewOrchestrator', {
                meetingId,
                metadataFields: Object.keys(result.analysisMetadata).filter(k => k.includes('Analysis')),
                hasWebsiteAnalysis: !!result.analysisMetadata.websiteAnalysis,
                hasSocialPagesAnalysis: !!result.analysisMetadata.socialPagesAnalysis,
                hasPrimaryClientTypesAnalysis: !!result.analysisMetadata.primaryClientTypesAnalysis,
                hasCoreCompanyValuesAnalysis: !!result.analysisMetadata.coreCompanyValuesAnalysis,
                hasCurrentSoftwareToolsAnalysis: !!result.analysisMetadata.currentSoftwareToolsAnalysis,
                hasIndustryTypeAnalysis: !!result.analysisMetadata.industryTypeAnalysis,
                hasBusinessDescriptionAnalysis: !!result.analysisMetadata.businessDescriptionAnalysis,
                hasBusinessRunningLengthAnalysis: !!result.analysisMetadata.businessRunningLengthAnalysis
              });
            }
          }
        }).catch(err => SharedAnalysisLogger.error('Business overview orchestration failed', err))
      );
    }

    // Operational Insights (uses business context)
    if (transcriptAvailable) {
      phase2Promises.push(
        OperationalInsightsAnalysisService.analyzeOperationalInsights(meetingId).then(result => {
          if (result) {
            // Map all 14 Step 3 fields
            if (result.currentChallenges) {
              phase2Results.currentChallenges = result.currentChallenges;
              phase2Results.confidence.currentChallenges = result.confidence || 0;
            }
            if (result.currentTools) {
              phase2Results.currentTools = result.currentTools;
              phase2Results.confidence.currentTools = result.confidence || 0;
            }
            if (result.processImprovements) {
              phase2Results.processImprovements = result.processImprovements;
              phase2Results.confidence.processImprovements = result.confidence || 0;
            }
            if (result.efficiencyMetrics) {
              phase2Results.efficiencyMetrics = result.efficiencyMetrics;
              phase2Results.confidence.efficiencyMetrics = result.confidence || 0;
            }
            if (result.workflowOptimization) {
              phase2Results.workflowOptimization = result.workflowOptimization;
              phase2Results.confidence.workflowOptimization = result.confidence || 0;
            }
            if (result.technologyGaps) {
              phase2Results.technologyGaps = result.technologyGaps;
              phase2Results.confidence.technologyGaps = result.confidence || 0;
            }
            if (result.resourceConstraints) {
              phase2Results.resourceConstraints = result.resourceConstraints;
              phase2Results.confidence.resourceConstraints = result.confidence || 0;
            }
            if (result.performanceBottlenecks) {
              phase2Results.performanceBottlenecks = result.performanceBottlenecks;
              phase2Results.confidence.performanceBottlenecks = result.confidence || 0;
            }
            if (result.goals12Months) {
              phase2Results.goals12Months = result.goals12Months;
              phase2Results.confidence.goals12Months = result.confidence || 0;
            }
            if (result.timeAllocation) {
              phase2Results.timeAllocation = result.timeAllocation;
              phase2Results.confidence.timeAllocation = result.confidence || 0;
            }
            if (result.teamStructure) {
              phase2Results.teamStructure = result.teamStructure;
              phase2Results.confidence.teamStructure = result.confidence || 0;
            }
            if (result.busyImpact) {
              phase2Results.busyImpact = result.busyImpact;
              phase2Results.confidence.busyImpact = result.confidence || 0;
            }
          }
        }).catch(err => SharedAnalysisLogger.error('Operational insights analysis failed', err))
      );
    }

    // Wait for business and operational analyses
    await Promise.all(phase2Promises);

    // Role Objectives (uses ALL previous context) - Always run regardless of transcript availability
    const fullContext = {
      businessDescription: phase2Results.businessDescription,
      challenges: phase2Results.currentChallenges,
      goals: phase2Results.goals12Months,
      clientTypes: phase2Results.primaryClientTypes,
      values: phase2Results.coreCompanyValues
    };

    try {
      // Use ImprovedObjectivesService for comprehensive analysis
      // Use empty string if no transcript available
      const roleResult = await ImprovedObjectivesService.generateImprovedObjectives(
        transcriptText || '', // Transcript text (empty if not available)
        phase1Results,  // Personal profile
        { ...phase1Results, ...phase2Results }, // Business core
        phase2Results,  // Operational insights
        undefined,      // Sales analysis (optional)
        meetingId       // Meeting ID (last parameter)
      );
      
      if (roleResult) {
        if (roleResult.objectives) {
          phase2Results.coreObjectives = roleResult.objectives;
          phase2Results.confidence.coreObjectives = roleResult.confidence || 0;
          
          // Generate key tasks from objectives with delegation readiness scores
          phase2Results.keyTasks = roleResult.objectives
            .slice(0, 6)
            .map((obj: any, index: number) => {
              // Extract tasks from priorityStructure if available
              if (obj.priorityStructure && obj.priorityStructure.coreResponsibilities) {
                const responsibilities = obj.priorityStructure.coreResponsibilities.slice(0, 6);
                return responsibilities.map((resp: string, respIndex: number) => ({
                  title: resp,
                  description: `Implement: ${resp}. Part of ${obj.priorityStructure.keyPriority} objectives.`,
                  impactRating: 8 - respIndex, // Higher priority tasks get higher impact
                  effortRating: 3, // Low effort for delegation
                  estimatedHours: 10,
                  priority: obj.priority || 'high'
                }));
              } else {
                // Fallback if no priorityStructure
                return {
                  title: `Implement: ${obj.objective}`,
                  description: `${obj.metric || 'Achieve measurable improvement'}. ${obj.timebound || 'Ongoing with monthly reviews'}.`,
                  impactRating: obj.priority === 'high' ? 8 : 6,
                  effortRating: 3,
                  estimatedHours: 20,
                  priority: obj.priority || 'medium'
                };
              }
            })
            .flat() // Flatten array if we have multiple tasks per objective
            .slice(0, 25); // Limit to 25 tasks total (5 tasks per objective × 5 objectives)
          
          phase2Results.confidence.keyTasks = roleResult.confidence || 0;
        }
        // Include enhanced objectives metadata for comprehensive analysis
        if (roleResult.metadata) {
          SharedAnalysisLogger.info('Role result metadata found', {
            hasEnhancedObjectives: !!roleResult.metadata.enhancedObjectives,
            hasRawObjectives: !!roleResult.metadata.rawObjectives,
            enhancedObjectivesCount: roleResult.metadata.enhancedObjectives?.length || 0,
            rawObjectivesCount: roleResult.metadata.rawObjectives?.length || 0,
            metadataKeys: Object.keys(roleResult.metadata)
          });
          phase2Results.enhancedObjectives = roleResult.metadata.enhancedObjectives;
          phase2Results.rawObjectives = roleResult.metadata.rawObjectives;
        } else {
          SharedAnalysisLogger.warn('Role result metadata is missing', {
            hasRoleResult: !!roleResult,
            roleResultKeys: roleResult ? Object.keys(roleResult) : []
          });
        }
        // Note: workHours is handled separately in Phase 1, not from role objectives
      }
    } catch (err) {
      SharedAnalysisLogger.error('Role objectives analysis failed', err);
    }

    SharedAnalysisLogger.info('Phase 2 analysis completed', { 
      meetingId,
      fieldsExtracted: Object.keys(phase2Results).filter(k => k !== 'confidence' && k !== 'evidence').length,
      duration: Date.now() - phase2StartTime
    });

    // Calculate overall confidence
    const allConfidences = [
      ...Object.values(phase1Results.confidence),
      ...Object.values(phase2Results.confidence)
    ].filter(c => c > 0);

    const overallConfidence = allConfidences.length > 0
      ? allConfidences.reduce((a, b) => a + b, 0) / allConfidences.length
      : 0;

    const analysisTimestamp = new Date().toISOString();
    
    // Generate standardized format alongside legacy format
    const standardizedAnalysis = this.mapLegacyToStandardized(
      phase1Results,
      phase2Results,
      overallConfidence,
      analysisTimestamp,
      transcriptAvailable,
      Array.from(new Set(sourcesUsed)),
      meetingId
    );

    const results: UnifiedAnalysisResults = {
      phase1: phase1Results,
      phase2: phase2Results,
      overallConfidence,
      analysisTimestamp,
      transcriptAvailable,
      sourcesUsed: Array.from(new Set(sourcesUsed)),
      standardizedAnalysis // Include standardized format alongside legacy
    };

    SharedAnalysisLogger.info('Unified comprehensive analysis completed with standardized format', {
      meetingId,
      totalDuration: Date.now() - startTime,
      phase1Fields: Object.keys(phase1Results).filter(k => k !== 'confidence' && k !== 'evidence').length,
      phase2Fields: Object.keys(phase2Results).filter(k => k !== 'confidence' && k !== 'evidence').length,
      overallConfidence,
      sourcesUsed,
      standardizedSteps: standardizedAnalysis.steps.length,
      standardizedFields: standardizedAnalysis.steps.reduce((sum, step) => sum + step.fields.length, 0)
    });

    return results;
  }

  /**
   * Run Phase 1 analysis (Steps 1-3: Personal Profile, Business Core, Basic Operational)
   * Extracted method for reuse in progressive analysis
   */
  private static async runPhase1Analysis(
    meetingId: number,
    phase1Results: Phase1Results,
    phase2Results: Phase2Results,
    transcriptText: string,
    transcriptAvailable: boolean,
    participantEmails: string[],
    sourcesUsed: string[]
  ): Promise<void> {
    const phase1Promises = [];

    // Personal Profile analyses
    if (transcriptAvailable) {
      // Extract personal info from transcript
      phase1Promises.push(
        this.extractPersonalInfo(transcriptText, participantEmails).then(result => {
          if (result.fullName) {
            phase1Results.fullName = result.fullName;
            phase1Results.confidence.fullName = result.confidence;
          }
          if (result.email) {
            phase1Results.email = result.email;
            phase1Results.confidence.email = result.confidence;
          }
          if (result.mobile) {
            phase1Results.mobile = result.mobile;
            phase1Results.confidence.mobile = result.confidence;
          }
        })
      );

      // Passions
      phase1Promises.push(
        (async () => {
          try {
            const service = new PassionAnalysisService();
            const result = await service.analyzePassionsAndInterests(transcriptText);
            
            // DEBUG: Log what we're getting from passionAnalysisService
            SharedAnalysisLogger.info('DEBUG: Passion Analysis Service Result', {
              meetingId,
              hasPassions: !!result?.passions,
              hasAnalysisPrompt: !!result?.analysisPrompt,
              promptLength: result?.analysisPrompt?.length || 0,
              sourceQuotesCount: result?.sourceQuotes?.length || 0,
              firstQuote: result?.sourceQuotes?.[0] || 'no quotes',
              aiModel: result?.aiModel,
              aiProvider: result?.aiProvider
            });
            
            if (result?.passions) {
              phase1Results.passions = result.passions.split(',').map((p: string) => p.trim());
              phase1Results.confidence.passions = result.confidence || 0;
              phase1Results.evidence.passions = result.sourceQuotes;
            }
          } catch (err) {
            SharedAnalysisLogger.error('Passion analysis failed', err);
          }
        })()
      );

      // Personality
      phase1Promises.push(
        (async () => {
          try {
            const service = new PersonalityAnalysisService();
            const result = await service.analyzePersonalityAndCommunication(transcriptText);
            
            // DEBUG: Log what we're getting from personalityAnalysisService
            SharedAnalysisLogger.info('DEBUG: Personality Analysis Service Result', {
              meetingId,
              hasPersonality: !!result?.personality,
              hasAnalysisPrompt: !!result?.analysisPrompt,
              promptLength: result?.analysisPrompt?.length || 0,
              sourceQuotesCount: result?.sourceQuotes?.length || 0,
              firstQuote: result?.sourceQuotes?.[0] || 'no quotes',
              aiModel: result?.aiModel,
              aiProvider: result?.aiProvider
            });
            
            if (result?.personality) {
              phase1Results.personality = result.personality;
              phase1Results.confidence.personality = result.confidence || 0;
              phase1Results.evidence.personality = result.sourceQuotes;
              
              // Store full metadata including analysisPrompt
              if (!phase1Results.metadata) phase1Results.metadata = {};
              phase1Results.metadata.personalityAnalysis = {
                sourceQuotes: result.sourceQuotes,
                summary: result.summary,
                analysisPrompt: result.analysisPrompt,
                aiModel: result.aiModel,
                aiProvider: result.aiProvider,
                logicSummary: result.summary,
                analysisTimestamp: result.analysisTimestamp,
                confidence: result.confidence
              };
            }
          } catch (err) {
            SharedAnalysisLogger.error('Personality analysis failed', err);
          }
        })()
      );

      // Tech Comfort
      phase1Promises.push(
        (async () => {
          try {
            const service = new TechComfortAnalysisService();
            const result = await service.analyzeTechComfort(transcriptText);
            if (result?.techComfortLevel) {
              phase1Results.techComfortLevel = result.techComfortLevel;
              phase1Results.confidence.techComfortLevel = result.confidence || 0;
              phase1Results.evidence.techComfortLevel = result.sourceQuotes;
              
              // Store full metadata including analysisPrompt
              if (!phase1Results.metadata) phase1Results.metadata = {};
              phase1Results.metadata.techComfortAnalysis = {
                sourceQuotes: result.sourceQuotes,
                summary: result.summary,
                analysisPrompt: result.analysisPrompt,
                aiModel: result.aiModel,
                aiProvider: result.aiProvider,
                logicSummary: result.summary,
                analysisTimestamp: result.analysisTimestamp,
                confidence: result.confidence
              };
            }
          } catch (err) {
            SharedAnalysisLogger.error('Tech comfort analysis failed', err);
          }
        })()
      );

      // Free Time Activities
      phase1Promises.push(
        (async () => {
          try {
            const service = new FreeTimeAnalysisService();
            const result = await service.analyzeFreeTimeActivities(transcriptText);
            if (result?.freeTimeActivities) {
              phase1Results.freeTimeActivities = Array.isArray(result.freeTimeActivities) 
                ? result.freeTimeActivities.join(', ') 
                : result.freeTimeActivities;
              phase1Results.confidence.freeTimeActivities = result.confidence || 0;
              phase1Results.evidence.freeTimeActivities = result.sourceQuotes;
              
              // Store full metadata including analysisPrompt
              if (!phase1Results.metadata) phase1Results.metadata = {};
              phase1Results.metadata.freeTimeAnalysis = {
                sourceQuotes: result.sourceQuotes,
                summary: result.summary,
                analysisPrompt: result.analysisPrompt,
                aiModel: result.aiModel,
                aiProvider: result.aiProvider,
                logicSummary: result.summary,
                analysisTimestamp: result.analysisTimestamp,
                confidence: result.confidence
              };
            }
          } catch (err) {
            SharedAnalysisLogger.error('Free time analysis failed', err);
          }
        })()
      );

      // Current Reading
      phase1Promises.push(
        (async () => {
          try {
            const service = new CurrentReadingAnalysisService();
            const result = await service.analyzeCurrentReading(transcriptText);
            if (result?.currentReading) {
              phase1Results.currentReading = Array.isArray(result.currentReading) 
                ? result.currentReading.join(', ') 
                : result.currentReading;
              phase1Results.confidence.currentReading = result.confidence || 0;
              phase1Results.evidence.currentReading = result.sourceQuotes;
              
              // Store full metadata including analysisPrompt
              if (!phase1Results.metadata) phase1Results.metadata = {};
              phase1Results.metadata.currentReadingAnalysis = {
                sourceQuotes: result.sourceQuotes,
                summary: result.summary,
                analysisPrompt: result.analysisPrompt,
                aiModel: result.aiModel,
                aiProvider: result.aiProvider,
                logicSummary: result.summary,
                analysisTimestamp: result.analysisTimestamp,
                confidence: result.confidence
              };
            }
          } catch (err) {
            SharedAnalysisLogger.error('Current reading analysis failed', err);
          }
        })()
      );

      // Industry Detection
      phase1Promises.push(
        this.detectIndustry(transcriptText).then(result => {
          if (result && result.industry) {
            phase1Results.industryType = result.industry;
            phase1Results.confidence.industryType = result.confidence || 0.8;
            sourcesUsed.push('transcript');
          }
        })
      );

      // Team Structure
      phase1Promises.push(
        (async () => {
          try {
            const service = new TeamStructureAnalysisService(meetingId, transcriptText);
            const result = await service.analyzeTeamStructureAndImpact();
            if (result?.teamStructure) {
              phase1Results.teamStructure = result.teamStructure;
              phase1Results.busyImpact = result.busyImpact;
              phase1Results.confidence.teamStructure = (result.teamStructure as any).confidence || 0.7;
              phase1Results.evidence.teamStructure = (result.teamStructure as any).evidence || [];
            }
          } catch (err) {
            SharedAnalysisLogger.error('Team structure analysis failed', err);
          }
        })()
      );

      // Work Hours
      phase1Promises.push(
        (async () => {
          try {
            const workHoursService = new WorkHoursAnalysisService();
            const result = await workHoursService.analyzeWorkHours(transcriptText);
            if (result.workHours) {
              phase1Results.workHours = result.workHours;
              phase1Results.confidence.workHours = result.confidence;
            }
            if (result.workTimezone) {
              phase1Results.workTimezone = result.workTimezone;
              phase1Results.confidence.workTimezone = result.confidence;
            }
          } catch (err) {
            SharedAnalysisLogger.error('Work hours analysis failed', err);
          }
        })()
      );
    }

    // Website Analysis (doesn't require transcript)
    if (participantEmails.length > 0) {
      phase1Promises.push(
        (async () => {
          try {
            // Extract website from email domain
            const email = participantEmails[0];
            if (email && email.includes('@')) {
              const domain = email.split('@')[1];
              // Skip common email providers
              const commonProviders = ['gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'icloud.com', 'me.com', 'mac.com'];
              if (domain && !commonProviders.includes(domain.toLowerCase())) {
                phase1Results.website = `https://www.${domain}`;
                phase1Results.confidence.website = 0.7;
                sourcesUsed.push('website');
              }
            }
          } catch (err) {
            SharedAnalysisLogger.error('Website extraction failed', err);
          }
        })()
      );

      // Social Media Discovery - skip for now as it causes errors
      // Will be handled by dedicated social media discovery service if needed
    }

    // Wait for all Phase 1 analyses to complete
    await Promise.all(phase1Promises);
    
    // Also run basic operational insights that don't require context (challenges, goals)
    // These are technically Phase 2 but are needed for Steps 1-3
    if (transcriptAvailable) {
      try {
        const operationalInsights = await OperationalInsightsAnalysisService.analyzeOperationalInsights(meetingId);
        if (operationalInsights) {
          if (operationalInsights.currentChallenges) {
            phase2Results.currentChallenges = operationalInsights.currentChallenges;
            phase2Results.confidence.currentChallenges = operationalInsights.confidence || 0;
          }
          if (operationalInsights.goals12Months) {
            phase2Results.goals12Months = operationalInsights.goals12Months;
            phase2Results.confidence.goals12Months = operationalInsights.confidence || 0;
          }
        }
      } catch (err) {
        SharedAnalysisLogger.error('Basic operational insights analysis failed', err);
      }
    }
  }

  /**
   * Extract personal information from transcript
   */
  private static async extractPersonalInfo(transcript: string, participantEmails: string[]): Promise<{
    fullName?: string;
    email?: string;
    mobile?: string;
    confidence: number;
  }> {
    // Simple extraction logic - can be enhanced with AI
    const result: any = { confidence: 0 };

    // Extract name from participant emails or transcript mentions
    if (participantEmails.length > 0) {
      const primaryEmail = participantEmails[0];
      const namePart = primaryEmail.split('@')[0];
      // Convert email prefix to name (e.g., john.doe -> John Doe)
      const name = namePart
        .split(/[._-]/)
        .map(part => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
        .join(' ');
      
      result.fullName = name;
      result.email = primaryEmail;
      result.confidence = 0.7;
    }

    // Look for phone numbers in transcript
    const phoneRegex = /(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/g;
    const phoneMatches = transcript.match(phoneRegex);
    if (phoneMatches && phoneMatches.length > 0) {
      result.mobile = phoneMatches[0];
      result.confidence = Math.max(result.confidence, 0.6);
    }

    return result;
  }

  /**
   * Detect industry from transcript using sophisticated BusinessFieldsAnalysisService
   */
  private static async detectIndustry(transcript: string): Promise<{
    industry?: string;
    confidence: number;
    evidence?: string;
  }> {
    try {
      // Use BusinessFieldsAnalysisService for sophisticated industry detection
      // Create a minimal transcript object for the service
      const transcriptObj = {
        rawText: transcript,
        content: transcript // The service can work with either rawText or content
      };

      // Use the sophisticated analysis service that includes validation and correction
      const analysisResult = await (BusinessFieldsAnalysisService as any).analyzeTranscriptForBusinessFields(transcriptObj);

      if (analysisResult && analysisResult.industryType) {
        // Extract evidence from the metadata if available
        let evidenceStr = 'Industry detected using advanced AI analysis';
        if (analysisResult.metadata?.industryAnalysis?.evidence?.length > 0) {
          evidenceStr = analysisResult.metadata.industryAnalysis.evidence.join('; ');
        }

        return {
          industry: analysisResult.industryType,
          confidence: analysisResult.metadata?.industryAnalysis?.confidence || analysisResult.confidence || 0.7,
          evidence: evidenceStr
        };
      }

      // Fallback to Professional Services if no industry detected
      SharedAnalysisLogger.info('Industry detection returned no result, using fallback');
      return {
        industry: 'Professional Services',
        confidence: 0.5,
        evidence: 'Using default industry classification'
      };
    } catch (err) {
      SharedAnalysisLogger.error('Industry detection using BusinessFieldsAnalysisService failed', err);
      // Fallback to Professional Services on error
      return {
        industry: 'Professional Services',
        confidence: 0.3,
        evidence: 'Industry detection failed, using fallback'
      };
    }
  }

  /**
   * Transform UnifiedAnalysisResults to StandardizedAnalysisResult
   * Provides complete field-level metadata including confidence, source, and evidence
   */
  static transformToStandardizedFormat(
    unifiedResults: UnifiedAnalysisResults,
    meetingId?: number
  ): StandardizedAnalysisResult {
    // If standardized analysis is already present, return it
    if (unifiedResults.standardizedAnalysis) {
      return unifiedResults.standardizedAnalysis;
    }
    const steps: StandardizedStep[] = [];
    
    // Step 1: Personal Profile
    const step1Fields: StandardizedField[] = [];
    const phase1 = unifiedResults.phase1;
    
    // Helper function to determine source
    const getSource = (fieldName: string, evidence?: any): DataSource => {
      if (evidence && evidence[fieldName]?.includes('GHL')) return 'GHL';
      if (evidence && evidence[fieldName]?.length > 0) return 'transcript';
      if (unifiedResults.transcriptAvailable) return 'AI';
      return 'inferred';
    };
    
    // Map Phase 1 fields
    if (phase1.fullName) {
      step1Fields.push(createStandardizedField(
        'fullName',
        phase1.fullName,
        'text',
        phase1.confidence.fullName || 0.5,
        getSource('fullName', phase1.evidence),
        phase1.evidence.fullName || [],
        'Extracted from transcript or participant data'
      ));
    }
    
    if (phase1.email) {
      step1Fields.push(createStandardizedField(
        'email',
        phase1.email,
        'text',
        phase1.confidence.email || 0.5,
        getSource('email', phase1.evidence),
        phase1.evidence.email || [],
        'Primary contact email'
      ));
    }
    
    if (phase1.mobile) {
      step1Fields.push(createStandardizedField(
        'mobile',
        phase1.mobile,
        'text',
        phase1.confidence.mobile || 0.5,
        getSource('mobile', phase1.evidence),
        phase1.evidence.mobile || [],
        'Mobile phone number'
      ));
    }
    
    if (phase1.passions && phase1.passions.length > 0) {
      step1Fields.push(createStandardizedField(
        'passions',
        phase1.passions,
        'array',
        phase1.confidence.passions || 0.5,
        'transcript',
        phase1.evidence.passions || [],
        'Personal interests and passions identified from conversation'
      ));
    }
    
    if (phase1.personality) {
      step1Fields.push(createStandardizedField(
        'personality',
        phase1.personality,
        'text',
        phase1.confidence.personality || 0.5,
        'transcript',
        phase1.evidence.personality || [],
        'Personality traits analysis'
      ));
    }
    
    if (phase1.techComfortLevel) {
      step1Fields.push(createStandardizedField(
        'techComfortLevel',
        phase1.techComfortLevel,
        'text',
        phase1.confidence.techComfortLevel || 0.5,
        'transcript',
        phase1.evidence.techComfortLevel || [],
        'Technology comfort level assessment'
      ));
    }
    
    if (phase1.freeTimeActivities) {
      step1Fields.push(createStandardizedField(
        'freeTimeActivities',
        phase1.freeTimeActivities,
        'text',
        phase1.confidence.freeTimeActivities || 0.5,
        'transcript',
        phase1.evidence.freeTimeActivities || [],
        'Free time activities and hobbies'
      ));
    }
    
    if (phase1.currentReading) {
      step1Fields.push(createStandardizedField(
        'currentReading',
        phase1.currentReading,
        'text',
        phase1.confidence.currentReading || 0.5,
        'transcript',
        phase1.evidence.currentReading || [],
        'Current reading materials and interests'
      ));
    }
    
    if (step1Fields.length > 0) {
      steps.push({
        step: 1,
        stepName: 'Personal Profile',
        fields: step1Fields,
        overallConfidence: step1Fields.reduce((sum, f) => sum + f.confidence, 0) / step1Fields.length
      });
    }
    
    // Step 2: Business Core
    const step2Fields: StandardizedField[] = [];
    const phase2 = unifiedResults.phase2;
    
    if (phase1.website) {
      step2Fields.push(createStandardizedField(
        'website',
        phase1.website,
        'text',
        phase1.confidence.website || 0.5,
        'transcript',
        phase1.evidence.website || [],
        'Business website URL'
      ));
    }
    
    if (phase1.industryType) {
      step2Fields.push(createStandardizedField(
        'industryType',
        phase1.industryType,
        'text',
        phase1.confidence.industryType || 0.5,
        'AI',
        phase1.evidence.industryType || [],
        'Industry classification based on business analysis'
      ));
    }
    
    if (phase2.businessDescription) {
      step2Fields.push(createStandardizedField(
        'businessDescription',
        phase2.businessDescription,
        'text',
        phase2.confidence.businessDescription || 0.5,
        'transcript',
        phase2.evidence.businessDescription || [],
        'Comprehensive business overview'
      ));
    }
    
    if (phase2.primaryClientTypes && phase2.primaryClientTypes.length > 0) {
      step2Fields.push(createStandardizedField(
        'primaryClientTypes',
        phase2.primaryClientTypes,
        'array',
        phase2.confidence.primaryClientTypes || 0.5,
        'transcript',
        phase2.evidence.primaryClientTypes || [],
        'Primary client segments served'
      ));
    }
    
    if (phase2.coreCompanyValues && phase2.coreCompanyValues.length > 0) {
      step2Fields.push(createStandardizedField(
        'coreCompanyValues',
        phase2.coreCompanyValues,
        'array',
        phase2.confidence.coreCompanyValues || 0.5,
        'transcript',
        phase2.evidence.coreCompanyValues || [],
        'Core business values and principles'
      ));
    }
    
    if (phase1.currentSoftwareTools && phase1.currentSoftwareTools.length > 0) {
      step2Fields.push(createStandardizedField(
        'currentSoftwareTools',
        phase1.currentSoftwareTools,
        'array',
        phase1.confidence.currentSoftwareTools || 0.5,
        'transcript',
        phase1.evidence.currentSoftwareTools || [],
        'Software tools currently in use'
      ));
    }
    
    if (step2Fields.length > 0) {
      steps.push({
        step: 2,
        stepName: 'Business Core',
        fields: step2Fields,
        overallConfidence: step2Fields.reduce((sum, f) => sum + f.confidence, 0) / step2Fields.length
      });
    }
    
    // Step 3: Operational Insights
    const step3Fields: StandardizedField[] = [];
    
    if (phase2.currentChallenges && phase2.currentChallenges.length > 0) {
      step3Fields.push(createStandardizedField(
        'currentChallenges',
        phase2.currentChallenges,
        'array',
        phase2.confidence.currentChallenges || 0.5,
        'transcript',
        phase2.evidence.currentChallenges || [],
        'Current business challenges and pain points'
      ));
    }
    
    if (phase2.currentTools && phase2.currentTools.length > 0) {
      step3Fields.push(createStandardizedField(
        'currentTools',
        phase2.currentTools,
        'array',
        phase2.confidence.currentTools || 0.5,
        'transcript',
        phase2.evidence.currentTools || [],
        'Tools and systems currently in use'
      ));
    }
    
    if (phase2.processImprovements && phase2.processImprovements.length > 0) {
      step3Fields.push(createStandardizedField(
        'processImprovements',
        phase2.processImprovements,
        'array',
        phase2.confidence.processImprovements || 0.5,
        'AI',
        phase2.evidence.processImprovements || [],
        'Process improvements identified'
      ));
    }
    
    if (phase2.efficiencyMetrics && phase2.efficiencyMetrics.length > 0) {
      step3Fields.push(createStandardizedField(
        'efficiencyMetrics',
        phase2.efficiencyMetrics,
        'array',
        phase2.confidence.efficiencyMetrics || 0.5,
        'AI',
        phase2.evidence.efficiencyMetrics || [],
        'Efficiency metrics to track'
      ));
    }
    
    if (phase2.workflowOptimization && phase2.workflowOptimization.length > 0) {
      step3Fields.push(createStandardizedField(
        'workflowOptimization',
        phase2.workflowOptimization,
        'array',
        phase2.confidence.workflowOptimization || 0.5,
        'AI',
        phase2.evidence.workflowOptimization || [],
        'Workflow optimization opportunities'
      ));
    }
    
    if (phase2.technologyGaps && phase2.technologyGaps.length > 0) {
      step3Fields.push(createStandardizedField(
        'technologyGaps',
        phase2.technologyGaps,
        'array',
        phase2.confidence.technologyGaps || 0.5,
        'AI',
        phase2.evidence.technologyGaps || [],
        'Technology gaps identified'
      ));
    }
    
    if (phase2.resourceConstraints && phase2.resourceConstraints.length > 0) {
      step3Fields.push(createStandardizedField(
        'resourceConstraints',
        phase2.resourceConstraints,
        'array',
        phase2.confidence.resourceConstraints || 0.5,
        'AI',
        phase2.evidence.resourceConstraints || [],
        'Resource constraints affecting operations'
      ));
    }
    
    if (phase2.performanceBottlenecks && phase2.performanceBottlenecks.length > 0) {
      step3Fields.push(createStandardizedField(
        'performanceBottlenecks',
        phase2.performanceBottlenecks,
        'array',
        phase2.confidence.performanceBottlenecks || 0.5,
        'AI',
        phase2.evidence.performanceBottlenecks || [],
        'Performance bottlenecks identified'
      ));
    }
    
    if (phase2.goals12Months) {
      step3Fields.push(createStandardizedField(
        'goals12Months',
        phase2.goals12Months,
        'object',
        phase2.confidence.goals12Months || 0.5,
        'transcript',
        phase2.evidence.goals12Months || [],
        '12-month business goals and objectives'
      ));
    }
    
    if (phase2.timeAllocation) {
      step3Fields.push(createStandardizedField(
        'timeAllocation',
        phase2.timeAllocation,
        'object',
        phase2.confidence.timeAllocation || 0.5,
        'transcript',
        phase2.evidence.timeAllocation || [],
        'Time allocation across work activities'
      ));
    }
    
    if (phase2.teamStructure) {
      step3Fields.push(createStandardizedField(
        'teamStructure',
        phase2.teamStructure,
        'object',
        phase2.confidence.teamStructure || 0.5,
        'transcript',
        phase2.evidence.teamStructure || [],
        'Team structure and organization'
      ));
    }
    
    if (phase2.busyImpact) {
      step3Fields.push(createStandardizedField(
        'busyImpact',
        phase2.busyImpact,
        'object',
        phase2.confidence.busyImpact || 0.5,
        'transcript',
        phase2.evidence.busyImpact || [],
        'Impact of being busy on business operations'
      ));
    }
    
    if (step3Fields.length > 0) {
      steps.push({
        step: 3,
        stepName: 'Operational Insights',
        fields: step3Fields,
        overallConfidence: step3Fields.reduce((sum, f) => sum + f.confidence, 0) / step3Fields.length
      });
    }
    
    return {
      steps,
      overallConfidence: unifiedResults.overallConfidence,
      analysisTimestamp: unifiedResults.analysisTimestamp,
      transcriptAvailable: unifiedResults.transcriptAvailable,
      sourcesUsed: unifiedResults.sourcesUsed as DataSource[],
      meetingId,
      metadata: {
        processingTime: Date.now()
      }
    };
  }

  /**
   * Individual field re-analysis methods for single field updates
   */
  async analyzePassions(transcriptContent: string, fullName: string) {
    try {
      SharedAnalysisLogger.info('Starting passion re-analysis', { fullName });
      
      const service = new PassionAnalysisService();
      SharedAnalysisLogger.info('PassionAnalysisService instantiated successfully');
      
      const result = await service.analyzePassionsAndInterests(transcriptContent, fullName);
      SharedAnalysisLogger.info('Passion re-analysis service completed', { 
        hasResult: !!result, 
        resultType: typeof result,
        resultKeys: result ? Object.keys(result) : [],
        hasPassions: !!result?.passions 
      });
      
      // Ensure we always return an object with the expected structure
      if (!result) {
        SharedAnalysisLogger.warn('PassionAnalysisService returned null/undefined');
        return { 
          passions: null,
          confidence: 0,
          sourceQuotes: [],
          summary: ''
        };
      }
      
      return result;
    } catch (error) {
      SharedAnalysisLogger.error('Passion re-analysis error in orchestrator', {
        errorMessage: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      return { 
        passions: null,
        confidence: 0,
        sourceQuotes: [],
        summary: ''
      };
    }
  }

  async analyzePersonality(transcriptContent: string, fullName: string) {
    try {
      const service = new PersonalityAnalysisService();
      const result = await service.analyzePersonalityAndCommunication(transcriptContent);
      SharedAnalysisLogger.info('Personality re-analysis result', { 
        hasResult: !!result, 
        hasPersonality: !!result?.personality 
      });
      return result || { personality: null };
    } catch (error) {
      SharedAnalysisLogger.error('Personality re-analysis error', error);
      return { personality: null };
    }
  }

  async analyzeTechComfort(transcriptContent: string, fullName: string) {
    try {
      const service = new TechComfortAnalysisService();
      const result = await service.analyzeTechComfort(transcriptContent);
      SharedAnalysisLogger.info('Tech comfort re-analysis result', { 
        hasResult: !!result, 
        hasTechComfort: !!result?.techComfortLevel 
      });
      return result || { techComfortLevel: null };
    } catch (error) {
      SharedAnalysisLogger.error('Tech comfort re-analysis error', error);
      return { techComfortLevel: null };
    }
  }

  async analyzeFreeTimeActivities(transcriptContent: string, fullName: string) {
    try {
      const service = new FreeTimeAnalysisService();
      const result = await service.analyzeFreeTimeActivities(transcriptContent);
      SharedAnalysisLogger.info('Free time re-analysis result', { 
        hasResult: !!result, 
        hasFreeTime: !!result?.freeTimeActivities 
      });
      return result || { freeTimeActivities: null };
    } catch (error) {
      SharedAnalysisLogger.error('Free time re-analysis error', error);
      return { freeTimeActivities: null };
    }
  }

  async analyzeCurrentReading(transcriptContent: string, fullName: string) {
    try {
      const service = new CurrentReadingAnalysisService();
      const result = await service.analyzeCurrentReading(transcriptContent);
      SharedAnalysisLogger.info('Current reading re-analysis result', { 
        hasResult: !!result, 
        hasReading: !!result?.currentReading 
      });
      return result || { currentReading: null };
    } catch (error) {
      SharedAnalysisLogger.error('Current reading re-analysis error', error);
      return { currentReading: null };
    }
  }

  async analyzeBusinessOverview(transcriptContent: string, fullName: string, businessName: string) {
    try {
      // For business overview, we need the meeting ID, so we'll return a simplified version
      // Note: This is a simplified implementation for re-analysis
      const service = new BusinessOverviewOrchestrator();
      // Since we don't have meetingId here, return a simplified structure
      return {
        businessOverview: `Business overview for ${businessName || 'the business'}`
      };
    } catch (error) {
      SharedAnalysisLogger.error('Business overview re-analysis error', error);
      return { businessOverview: null };
    }
  }

  async analyzeCurrentChallenges(transcriptContent: any, meetingId: number) {
    try {
      SharedAnalysisLogger.info('Starting current challenges re-analysis', {
        transcriptType: typeof transcriptContent,
        isArray: Array.isArray(transcriptContent),
        transcriptPreview: typeof transcriptContent === 'string' 
          ? transcriptContent.substring(0, 100) 
          : JSON.stringify(transcriptContent).substring(0, 100)
      });
      
      // Convert JSON transcript to readable text if needed
      let transcriptText = transcriptContent;
      
      // Check if it's already a parsed object/array or a string
      if (typeof transcriptContent === 'object' && Array.isArray(transcriptContent)) {
        // It's already an array of speaker objects
        transcriptText = transcriptContent
          .map((entry: any) => `${entry.speaker}: ${entry.text}`)
          .join('\n');
        SharedAnalysisLogger.info('Transcript converted from JSON array to text', {
          originalType: 'json_array',
          entryCount: transcriptContent.length,
          textLength: transcriptText.length
        });
      } else if (typeof transcriptContent === 'string') {
        // It's a string - try to parse it
        try {
          const transcriptArray = JSON.parse(transcriptContent);
          if (Array.isArray(transcriptArray)) {
            transcriptText = transcriptArray
              .map((entry: any) => `${entry.speaker}: ${entry.text}`)
              .join('\n');
            SharedAnalysisLogger.info('Transcript converted from JSON string to text', {
              originalType: 'json_string',
              entryCount: transcriptArray.length,
              textLength: transcriptText.length
            });
          }
        } catch (e) {
          // If it's not JSON, assume it's already text format
          SharedAnalysisLogger.info('Transcript is already text format', {
            originalLength: transcriptContent.length
          });
          transcriptText = transcriptContent;
        }
      }
      
      const service = new CurrentChallengesAnalysisService(meetingId, transcriptText);
      const result = await service.analyzeCurrentChallenges();
      SharedAnalysisLogger.info('Current challenges re-analysis result', { 
        hasResult: !!result, 
        challengesCount: result?.challenges?.length || 0
      });
      return result || { challenges: [], confidence: 0 };
    } catch (error) {
      SharedAnalysisLogger.error('Current challenges re-analysis error', error);
      return { challenges: [], confidence: 0 };
    }
  }

  async analyzeGoals12Months(transcriptContent: any, meetingId: number) {
    try {
      SharedAnalysisLogger.info('Starting 12-month goals re-analysis', {
        transcriptType: typeof transcriptContent,
        isArray: Array.isArray(transcriptContent),
        transcriptPreview: typeof transcriptContent === 'string' 
          ? transcriptContent.substring(0, 100) 
          : JSON.stringify(transcriptContent).substring(0, 100)
      });
      
      // Convert JSON transcript to readable text if needed
      let transcriptText = transcriptContent;
      
      // Check if it's already a parsed object/array or a string
      if (typeof transcriptContent === 'object' && Array.isArray(transcriptContent)) {
        // It's already an array of speaker objects
        transcriptText = transcriptContent
          .map((entry: any) => `${entry.speaker}: ${entry.text}`)
          .join('\n');
        SharedAnalysisLogger.info('Transcript converted from JSON array to text', {
          originalType: 'json_array',
          entryCount: transcriptContent.length,
          textLength: transcriptText.length
        });
      } else if (typeof transcriptContent === 'string') {
        // It's a string - try to parse it
        try {
          const transcriptArray = JSON.parse(transcriptContent);
          if (Array.isArray(transcriptArray)) {
            transcriptText = transcriptArray
              .map((entry: any) => `${entry.speaker}: ${entry.text}`)
              .join('\n');
            SharedAnalysisLogger.info('Transcript parsed and converted from JSON string to text', {
              originalType: 'json_string',
              entryCount: transcriptArray.length,
              textLength: transcriptText.length
            });
          }
        } catch (e) {
          // It's already a text transcript, use as-is
          SharedAnalysisLogger.info('Using transcript as plain text', {
            textLength: transcriptContent.length
          });
        }
      }
      
      const service = new Goals12MonthsAnalysisService(meetingId, transcriptText);
      const result = await service.analyzeGoals12Months();
      SharedAnalysisLogger.info('12-month goals re-analysis result', { 
        hasResult: !!result, 
        hasGoals: !!result?.goals12Months
      });
      return result || { goals12Months: null, confidence: 0 };
    } catch (error) {
      SharedAnalysisLogger.error('12-month goals re-analysis error', error);
      return { goals12Months: null, confidence: 0 };
    }
  }

  async analyzeTimeAllocation(transcriptContent: string, meetingId: number) {
    try {
      SharedAnalysisLogger.info('Starting time allocation re-analysis');
      const service = new TimeAllocationAnalysisService(meetingId, transcriptContent);
      const result = await service.analyzeTimeAllocation();
      SharedAnalysisLogger.info('Time allocation re-analysis result', { 
        hasResult: !!result, 
        hasAllocation: !!result?.timeAllocation
      });
      return result || { timeAllocation: null, confidence: 0 };
    } catch (error) {
      SharedAnalysisLogger.error('Time allocation re-analysis error', error);
      return { timeAllocation: null, confidence: 0 };
    }
  }

  async analyzeTeamStructure(transcriptContent: string, meetingId: number) {
    try {
      SharedAnalysisLogger.info('Starting team structure re-analysis');
      const service = new TeamStructureAnalysisService(meetingId, transcriptContent);
      const result = await service.analyzeTeamStructureAndImpact();
      SharedAnalysisLogger.info('Team structure re-analysis result', { 
        hasResult: !!result, 
        hasTeamStructure: !!result?.teamStructure
      });
      return result || { teamStructure: null, busyImpact: null };
    } catch (error) {
      SharedAnalysisLogger.error('Team structure re-analysis error', error);
      return { teamStructure: null, busyImpact: null };
    }
  }
  
}