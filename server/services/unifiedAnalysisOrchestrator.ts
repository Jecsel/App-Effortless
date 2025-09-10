import { SharedAnalysisLogger } from '../utils/logger';
import { PassionAnalysisService } from './passionAnalysisService';
import { PersonalityAnalysisService } from './personalityAnalysisService';
import { TechComfortAnalysisService } from './techComfortAnalysisService';
import { FreeTimeAnalysisService } from './freeTimeAnalysisService';
import { CurrentReadingAnalysisService } from './currentReadingAnalysisService';
import { TeamStructureAnalysisService } from './teamStructureAnalysisService';
import { WorkHoursAnalysisService } from './workHoursAnalysisService';
import { WebsiteAnalysisService } from './websiteAnalysisService';
import { SocialMediaDiscoveryService } from './socialMediaDiscoveryService';
import { BusinessFieldsAnalysisService } from './businessFieldsAnalysisService';
import { OperationalInsightsAnalysisService } from './operationalInsightsAnalysisService';
import { ImprovedObjectivesService } from './improvedObjectivesService';
import { storage } from '../storage';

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
}

interface Phase2Results {
  // Business Core (context-aware)
  businessDescription?: string;
  primaryClientTypes?: string[];
  coreCompanyValues?: string[];
  
  // Operational Insights (context-aware)
  currentChallenges?: any[];
  goals12Months?: any;
  timeAllocation?: any;
  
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
}

export class UnifiedAnalysisOrchestrator {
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
    await UnifiedAnalysisOrchestrator.runPhase1Analysis(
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
    SharedAnalysisLogger.info('Phase 1 analysis completed', {
      meetingId,
      duration,
      overallConfidence,
      sourcesUsed
    });

    return {
      phase1: phase1Results,
      phase2: phase2Results,
      overallConfidence,
      analysisTimestamp: new Date().toISOString(),
      transcriptAvailable,
      sourcesUsed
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
        UnifiedAnalysisOrchestrator.extractPersonalInfo(transcriptText, participantEmails).then(result => {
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
            if (result?.passions) {
              phase1Results.passions = result.passions.split(',').map(p => p.trim());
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
            if (result?.personality) {
              phase1Results.personality = result.personality;
              phase1Results.confidence.personality = result.confidence || 0;
              phase1Results.evidence.personality = result.sourceQuotes;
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
      UnifiedAnalysisOrchestrator.detectIndustry(transcriptText).then(result => {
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
          if (result?.socialPages && result.socialPages.length > 0) {
            phase1Results.socialPages = result.socialPages.map(page => page.url);
            phase1Results.confidence.socialPages = result.confidence || 0;
            phase1Results.evidence.socialPages = result.searchKeywords || [];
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

    // Business Fields Analysis (uses industry context)
    if (transcriptAvailable || phase1Results.website) {
      phase2Promises.push(
        BusinessFieldsAnalysisService.analyzeBusinessFields(meetingId).then(result => {
          if (result) {
            if (result.businessDescription) {
              phase2Results.businessDescription = result.businessDescription;
              phase2Results.confidence.businessDescription = result.confidence || 0;
            }
            if ((result as any).primaryClientTypes) {
              phase2Results.primaryClientTypes = (result as any).primaryClientTypes;
              phase2Results.confidence.primaryClientTypes = result.confidence || 0;
            }
            if ((result as any).coreCompanyValues) {
              phase2Results.coreCompanyValues = (result as any).coreCompanyValues;
              phase2Results.confidence.coreCompanyValues = result.confidence || 0;
            }
            // Also get software tools from Phase 1 service
            if ((result as any).currentSoftwareTools) {
              phase1Results.currentSoftwareTools = (result as any).currentSoftwareTools;
              phase1Results.confidence.currentSoftwareTools = result.confidence || 0;
            }
            if (result.businessRunningLength) {
              phase1Results.businessRunningLength = result.businessRunningLength;
              phase1Results.confidence.businessRunningLength = result.confidence || 0;
            }
          }
        }).catch(err => SharedAnalysisLogger.error('Business fields analysis failed', err))
      );
    }

    // Operational Insights (uses business context)
    if (transcriptAvailable) {
      phase2Promises.push(
        OperationalInsightsAnalysisService.analyzeOperationalInsights(meetingId).then(result => {
          if (result) {
            if (result.currentChallenges) {
              phase2Results.currentChallenges = result.currentChallenges;
              phase2Results.confidence.currentChallenges = result.confidence || 0;
            }
            if (result.goals12Months) {
              phase2Results.goals12Months = result.goals12Months;
              phase2Results.confidence.goals12Months = result.confidence || 0;
            }
            if (result.timeAllocation) {
              phase2Results.timeAllocation = result.timeAllocation;
              phase2Results.confidence.timeAllocation = result.confidence || 0;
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
            .slice(0, 5)
            .map((obj: any, index: number) => {
              // Extract tasks from priorityStructure if available
              if (obj.priorityStructure && obj.priorityStructure.coreResponsibilities) {
                const responsibilities = obj.priorityStructure.coreResponsibilities.slice(0, 5);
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

    const results: UnifiedAnalysisResults = {
      phase1: phase1Results,
      phase2: phase2Results,
      overallConfidence,
      analysisTimestamp: new Date().toISOString(),
      transcriptAvailable,
      sourcesUsed: Array.from(new Set(sourcesUsed))
    };

    SharedAnalysisLogger.info('Unified comprehensive analysis completed', {
      meetingId,
      totalDuration: Date.now() - startTime,
      phase1Fields: Object.keys(phase1Results).filter(k => k !== 'confidence' && k !== 'evidence').length,
      phase2Fields: Object.keys(phase2Results).filter(k => k !== 'confidence' && k !== 'evidence').length,
      overallConfidence,
      sourcesUsed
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
        UnifiedAnalysisOrchestrator.extractPersonalInfo(transcriptText, participantEmails).then(result => {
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
            if (result?.personality) {
              phase1Results.personality = result.personality;
              phase1Results.confidence.personality = result.confidence || 0;
              phase1Results.evidence.personality = result.sourceQuotes;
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
            }
          } catch (err) {
            SharedAnalysisLogger.error('Current reading analysis failed', err);
          }
        })()
      );

      // Industry Detection
      phase1Promises.push(
        UnifiedAnalysisOrchestrator.detectIndustry(transcriptText).then(result => {
          if (result.industry) {
            phase1Results.industryType = result.industry;
            phase1Results.confidence.industryType = result.confidence;
            phase1Results.evidence.industryType = result.evidence;
            sourcesUsed.push('transcript');
          }
        })
      );

      // Team Structure
      phase1Promises.push(
        UnifiedAnalysisOrchestrator.analyzeTeamStructure(transcriptText).then(teamStructure => {
          if (teamStructure) {
            phase1Results.teamStructure = teamStructure;
            phase1Results.confidence.teamStructure = 0.7;
          }
        })
      );

      // Work Hours
      phase1Promises.push(
        UnifiedAnalysisOrchestrator.analyzeWorkHours(transcriptText).then(result => {
          if (result.workHours) {
            phase1Results.workHours = result.workHours;
            phase1Results.confidence.workHours = result.confidence;
          }
          if (result.workTimezone) {
            phase1Results.workTimezone = result.workTimezone;
            phase1Results.confidence.workTimezone = result.confidence;
          }
        })
      );
    }

    // Website Analysis (doesn't require transcript)
    if (participantEmails.length > 0) {
      phase1Promises.push(
        UnifiedAnalysisOrchestrator.analyzeWebsite(participantEmails).then(website => {
          if (website) {
            phase1Results.website = website;
            phase1Results.confidence.website = 0.9;
            sourcesUsed.push('website');
          }
        })
      );

      // Social Media Discovery
      phase1Promises.push(
        UnifiedAnalysisOrchestrator.discoverSocialMediaPages(participantEmails, phase1Results.website || null).then(socialPages => {
          if (socialPages && socialPages.length > 0) {
            phase1Results.socialPages = socialPages;
            phase1Results.confidence.socialPages = 0.7;
            sourcesUsed.push('social');
          }
        })
      );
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
   * Detect industry from transcript or website
   */
  private static async detectIndustry(transcript: string): Promise<{
    industry?: string;
    confidence: number;
    evidence?: string;
  }> {
    try {
      // Simple industry detection from transcript
      const industries = [
        'Accounting & Bookkeeping',
        'Air Conditioning & Heating',
        'Cleaning Services',
        'Electrical & Solar',
        'Plumbing',
        'Real Estate',
        'Marketing & Digital Services',
        'Healthcare',
        'Professional Services',
        'Technology',
        'Manufacturing',
        'Retail',
        'Hospitality',
        'Other'
      ];
      
      // Look for industry keywords in transcript
      const lowerTranscript = transcript.toLowerCase();
      for (const industry of industries) {
        const keywords = industry.toLowerCase().split(/[&\s]+/);
        if (keywords.some(keyword => lowerTranscript.includes(keyword))) {
          return {
            industry,
            confidence: 0.6,
            evidence: `Industry keywords detected in transcript`
          };
        }
      }
      
      return {
        industry: 'Other',
        confidence: 0.3,
        evidence: 'No specific industry keywords found'
      };
    } catch (err) {
      SharedAnalysisLogger.error('Industry detection failed', err);
      return { confidence: 0 };
    }
  }

  /**
   * Analyze team structure from transcript
   */
  private static async analyzeTeamStructure(transcript: string): Promise<any> {
    try {
      const teamStructureService = new TeamStructureAnalysisService(0, transcript);
      const result = await teamStructureService.analyzeTeamStructureAndImpact();
      return result?.teamStructure || null;
    } catch (err) {
      SharedAnalysisLogger.error('Team structure analysis failed', err);
      return null;
    }
  }

  /**
   * Analyze work hours from transcript
   */
  private static async analyzeWorkHours(transcript: string): Promise<{
    workHours?: string;
    workTimezone?: string;
    confidence: number;
  }> {
    try {
      // Simple work hours detection from transcript
      const hourPatterns = [
        /(\d{1,2}(?::\d{2})?\s*(?:am|pm|AM|PM))\s*(?:to|-)\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm|AM|PM))/gi,
        /start(?:ing)?\s+(?:at|around)\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm|AM|PM))/gi,
        /work(?:ing)?\s+(?:from|until)\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm|AM|PM))/gi
      ];

      for (const pattern of hourPatterns) {
        const match = transcript.match(pattern);
        if (match) {
          return {
            workHours: match[0],
            confidence: 0.6
          };
        }
      }

      // Check for timezone mentions
      const timezonePatterns = [
        /(?:EST|PST|CST|MST|EDT|PDT|CDT|MDT|GMT|UTC|AEST|AEDT)/gi,
        /(?:eastern|pacific|central|mountain)\s+(?:standard|daylight)?\s*time/gi
      ];

      let workTimezone: string | undefined;
      for (const pattern of timezonePatterns) {
        const match = transcript.match(pattern);
        if (match) {
          workTimezone = match[0];
          break;
        }
      }

      return {
        workHours: '9:00 AM - 5:00 PM',
        workTimezone: workTimezone || 'UTC',
        confidence: 0.3
      };
    } catch (err) {
      SharedAnalysisLogger.error('Work hours analysis failed', err);
      return { confidence: 0 };
    }
  }

  /**
   * Analyze website from participant emails
   */
  private static async analyzeWebsite(participantEmails: string[]): Promise<string | null> {
    try {
      if (participantEmails.length === 0) {
        return null;
      }

      // Extract domain from email
      const email = participantEmails[0];
      const domain = email.split('@')[1];
      
      // Skip common email domains
      const commonDomains = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'icloud.com'];
      if (commonDomains.includes(domain.toLowerCase())) {
        return null;
      }

      // Return the website URL
      return `https://${domain}`;
    } catch (err) {
      SharedAnalysisLogger.error('Website analysis failed', err);
      return null;
    }
  }

  /**
   * Discover social media pages
   */
  private static async discoverSocialMediaPages(participantEmails: string[], website: string | null): Promise<any[]> {
    try {
      // For now, return empty array - this would typically call an API to find social media pages
      return [];
    } catch (err) {
      SharedAnalysisLogger.error('Social media discovery failed', err);
      return [];
    }
  }
}