// AI-powered analysis service for 6-step shared analysis workflow
import Anthropic from '@anthropic-ai/sdk';
import { SharedAnalysisLogger, PerformanceMonitor } from '../utils/logger';
import { FeatureFlagManager, RateLimiter } from '../utils/featureFlags';
import { PassionAnalysisService } from './passionAnalysisService';
import { PersonalityAnalysisService } from './personalityAnalysisService';
import { TechComfortAnalysisService } from './techComfortAnalysisService';
import { FreeTimeAnalysisService } from './freeTimeAnalysisService';
import { CurrentReadingAnalysisService } from './currentReadingAnalysisService';
import { WorkHoursAnalysisService } from './workHoursAnalysisService';
import { TeamStructureAnalysisService } from './teamStructureAnalysisService';
import { 
  AIAnalysisContext, 
  AIFieldResult,
  PersonalProfile,
  BusinessCore,
  OperationalInsights,
  RoleObjectives,
  KeyTasks
} from '../../shared/types/sharedAnalysisWorkflow';
import { EnhancedRoleObjectivesService } from './enhancedRoleObjectivesService';
import { ImprovedObjectivesService } from './improvedObjectivesService';
import { automationDebugLogger } from './automationDebugLogger';

interface TranscriptSegment {
  speaker: string;
  text: string;
  timestamp: string;
}

export class AIWorkflowAnalyzer {
  private static readonly CONFIDENCE_THRESHOLD = 0.7;
  private static analysisCache = new Map<string, any>();

  // Step 1: Personal Profile AI Analysis
  static async analyzePersonalProfile(context: AIAnalysisContext): Promise<{
    data: Partial<PersonalProfile>;
    metadata?: any;
    overallConfidence: number;
  }> {
    const endTimer = automationDebugLogger.startTimer('AIWorkflowAnalyzer', 'analyzePersonalProfile');
    
    if (!RateLimiter.canMakeCall(context.participantEmails?.[0] || 'anonymous')) {
      const error = new Error('Rate limit exceeded for AI analysis');
      automationDebugLogger.logError('AIWorkflowAnalyzer', 'analyzePersonalProfile', error, {
        participant: context.participantEmails?.[0] || 'anonymous'
      });
      throw error;
    }

    return PerformanceMonitor.measure('ai_personal_profile_analysis', async () => {
      SharedAnalysisLogger.info('Starting enhanced personal profile AI analysis', { 
        participantCount: context.participantEmails.length,
        transcriptLength: context.meetingTranscript.length 
      });

      try {
        automationDebugLogger.logAIAnalysis('step1', 'personal_profile_started', {
          meetingId: context.meetingId,
          participantCount: context.participantEmails.length,
          transcriptLength: context.meetingTranscript.length
        });
        
        // Use enhanced AI analysis that includes passion analysis with source quotes
        const analysis = await this.extractPersonalProfileFromTranscript(context.meetingTranscript);
        
        SharedAnalysisLogger.aiAnalysis(1, Date.now(), analysis.overallConfidence, {
          fieldsExtracted: Object.keys(analysis.data).length,
          hasPassionAnalysis: !!analysis.metadata?.passionAnalysis,
          passionQuotesFound: analysis.metadata?.passionAnalysis?.sourceQuotes?.length || 0
        });

        endTimer();
        automationDebugLogger.logAIAnalysis('step1', 'personal_profile_completed', {
          meetingId: context.meetingId,
          fieldsExtracted: Object.keys(analysis.data).length,
          confidence: analysis.overallConfidence,
          hasPassionAnalysis: !!analysis.metadata?.passionAnalysis
        });

        return {
          data: analysis.data,
          metadata: analysis.metadata,
          overallConfidence: analysis.overallConfidence
        };
      } catch (error) {
        endTimer();
        SharedAnalysisLogger.error('Enhanced personal profile AI analysis failed', error);
        automationDebugLogger.logError('AIWorkflowAnalyzer', 'analyzePersonalProfile', error as Error, {
          meetingId: context.meetingId,
          participantEmails: context.participantEmails
        });
        throw error;
      }
    });
  }

  // Step 2: Business Core AI Analysis  
  static async analyzeBusinessCore(
    context: AIAnalysisContext,
    personalProfile?: Partial<PersonalProfile>
  ): Promise<{
    data: Partial<BusinessCore>;
    metadata?: any;
    overallConfidence: number;
  }> {
    const endTimer = automationDebugLogger.startTimer('AIWorkflowAnalyzer', 'analyzeBusinessCore');
    
    if (!RateLimiter.canMakeCall(context.participantEmails?.[0] || 'anonymous')) {
      const error = new Error('Rate limit exceeded for AI analysis');
      automationDebugLogger.logError('AIWorkflowAnalyzer', 'analyzeBusinessCore', error, {
        participant: context.participantEmails?.[0] || 'anonymous'
      });
      throw error;
    }

    return PerformanceMonitor.measure('ai_business_core_analysis', async () => {
      SharedAnalysisLogger.info('Starting comprehensive business core AI analysis with orchestrator', { 
        hasPersonalProfile: !!personalProfile,
        transcriptLength: context.meetingTranscript.length,
        meetingId: context.meetingId
      });

      automationDebugLogger.logAIAnalysis('step2', 'business_core_started', {
        meetingId: context.meetingId,
        hasPersonalProfile: !!personalProfile,
        transcriptLength: context.meetingTranscript.length
      });

      // Use the comprehensive Business Overview Orchestrator for multi-source analysis
      const { BusinessOverviewOrchestrator } = await import('./businessOverviewOrchestrator');
      
      try {
        const orchestratorResult = await BusinessOverviewOrchestrator.analyzeBusinessOverview(context.meetingId);
        
        // Convert orchestrator result to AIWorkflowAnalyzer format
        const data: Partial<BusinessCore> = {
          website: orchestratorResult.website,
          industryType: orchestratorResult.industryType,
          businessDescription: orchestratorResult.businessDescription,
          primaryClientTypes: orchestratorResult.primaryClientTypes,
          coreCompanyValues: orchestratorResult.coreCompanyValues,
          businessRunningLength: orchestratorResult.businessRunningLength,
          currentSoftwareTools: orchestratorResult.currentSoftwareTools,
          socialPages: orchestratorResult.socialPages
        };
        
        SharedAnalysisLogger.aiAnalysis(2, Date.now(), orchestratorResult.analysisMetadata.combinedConfidence, {
          fieldsExtracted: Object.keys(data).filter(key => data[key as keyof BusinessCore]).length,
          sources: orchestratorResult.analysisMetadata.sources.length,
          ghlConfidence: orchestratorResult.analysisMetadata.ghlConfidence,
          transcriptConfidence: orchestratorResult.analysisMetadata.transcriptConfidence,
          websiteConfidence: orchestratorResult.analysisMetadata.websiteConfidence,
          socialConfidence: orchestratorResult.analysisMetadata.socialConfidence
        });

        endTimer();
        automationDebugLogger.logAIAnalysis('step2', 'business_core_completed', {
          meetingId: context.meetingId,
          fieldsExtracted: Object.keys(data).filter(key => data[key as keyof BusinessCore]).length,
          confidence: orchestratorResult.analysisMetadata.combinedConfidence,
          sources: orchestratorResult.analysisMetadata.sources.length
        });

        return {
          data,
          metadata: orchestratorResult.analysisMetadata,
          overallConfidence: orchestratorResult.analysisMetadata.combinedConfidence
        };
        
      } catch (error) {
        endTimer();
        automationDebugLogger.logError('AIWorkflowAnalyzer', 'analyzeBusinessCore', error as Error, {
          meetingId: context.meetingId,
          hasPersonalProfile: !!personalProfile
        });
        SharedAnalysisLogger.error('Comprehensive business analysis failed, falling back to transcript-only', error);
        
        // Fallback to transcript-only analysis if orchestrator fails
        const analysis = await this.extractBusinessCoreFromTranscript(context.meetingTranscript);
        
        SharedAnalysisLogger.aiAnalysis(2, Date.now(), analysis.overallConfidence, {
          fieldsExtracted: Object.keys(analysis.data).length,
          fallback: true
        });

        return {
          data: analysis.data,
          overallConfidence: analysis.overallConfidence
        };
      }
    });
  }

  // Step 3: Operational Insights AI Analysis
  static async analyzeOperationalInsights(
    context: AIAnalysisContext,
    previousData?: { personalProfile?: Partial<PersonalProfile>, businessCore?: Partial<BusinessCore> },
    salesAnalysisData?: any
  ): Promise<{
    data: Partial<OperationalInsights>;
    metadata?: any;
    overallConfidence: number;
  }> {
    if (!RateLimiter.canMakeCall(context.participantEmails?.[0] || 'anonymous')) {
      throw new Error('Rate limit exceeded for AI analysis');
    }

    return PerformanceMonitor.measure('ai_operational_insights_analysis', async () => {
      SharedAnalysisLogger.info('Starting enhanced operational insights AI analysis', { 
        hasPreviousData: !!previousData,
        hasSalesAnalysis: !!salesAnalysisData,
        transcriptLength: context.meetingTranscript.length,
        salesChallengesCount: salesAnalysisData?.currentChallenges?.length || 0
      });

      const enhancedPreviousData = {
        ...previousData,
        salesAnalysis: salesAnalysisData
      };

      const prompt = this.buildOperationalInsightsPrompt(context, enhancedPreviousData);
      const analysis = await this.extractOperationalInsightsFromTranscript(context.meetingTranscript, prompt);
      
      // Enhance the current challenges with Sales Analysis data if available
      if (salesAnalysisData?.currentChallenges && Array.isArray(salesAnalysisData.currentChallenges)) {
        const salesChallenges = salesAnalysisData.currentChallenges.map((challenge: string, index: number) => ({
          challenge: challenge,
          impact: "high",
          urgency: "immediate",
          category: this.categorizeChallengeFromText(challenge),
          source: "sales_analysis"
        }));

        // Ensure we include ALL sales analysis challenges
        const existingChallenges = analysis.data.currentChallenges || [];
        const combinedChallenges = [...salesChallenges, ...existingChallenges];
        
        analysis.data.currentChallenges = combinedChallenges;
        
        SharedAnalysisLogger.info('Enhanced current challenges with sales analysis data', {
          salesChallengesAdded: salesChallenges.length,
          totalChallenges: combinedChallenges.length
        });
      }
      
      SharedAnalysisLogger.aiAnalysis(3, Date.now(), analysis.overallConfidence, {
        fieldsExtracted: Object.keys(analysis.data).length,
        enhancedWithSalesAnalysis: !!salesAnalysisData,
        totalChallenges: analysis.data.currentChallenges?.length || 0
      });

      return {
        data: analysis.data,
        overallConfidence: analysis.overallConfidence,
        metadata: {
          salesAnalysisIntegrated: !!salesAnalysisData,
          salesChallengesIncluded: salesAnalysisData?.currentChallenges?.length || 0,
          ...analysis.metadata // Include team structure and busy impact analysis metadata
        }
      };
    });
  }

  // Helper method to categorize challenges based on content
  private static categorizeChallengeFromText(challengeText: string): string {
    const lowerText = challengeText.toLowerCase();
    
    if (lowerText.includes('time') || lowerText.includes('pricing') || lowerText.includes('estimating') || lowerText.includes('administrative')) {
      return 'operational';
    }
    if (lowerText.includes('technology') || lowerText.includes('software') || lowerText.includes('digital') || lowerText.includes('system')) {
      return 'technology';
    }
    if (lowerText.includes('customer') || lowerText.includes('client') || lowerText.includes('communication')) {
      return 'customer';
    }
    if (lowerText.includes('growth') || lowerText.includes('expansion') || lowerText.includes('market')) {
      return 'growth';
    }
    if (lowerText.includes('cost') || lowerText.includes('financial') || lowerText.includes('budget') || lowerText.includes('revenue')) {
      return 'financial';
    }
    
    return 'operational'; // Default category
  }

  // Step 4: Enhanced Role Objectives AI Analysis
  static async analyzeRoleObjectives(
    context: AIAnalysisContext,
    allPreviousData?: {
      personalProfile?: Partial<PersonalProfile>;
      businessCore?: Partial<BusinessCore>;
      operationalInsights?: Partial<OperationalInsights>;
      salesAnalysis?: any; // Include sales analysis data
    }
  ): Promise<{
    data: Partial<RoleObjectives>;
    metadata?: any;
    overallConfidence: number;
  }> {
    if (!RateLimiter.canMakeCall(context.participantEmails?.[0] || 'anonymous')) {
      throw new Error('Rate limit exceeded for AI analysis');
    }

    return PerformanceMonitor.measure('ai_role_objectives_analysis', async () => {
      SharedAnalysisLogger.info('Starting enhanced role objectives AI analysis', { 
        hasAllPreviousData: !!allPreviousData,
        transcriptLength: context.meetingTranscript.length,
        hasSalesAnalysis: !!allPreviousData?.salesAnalysis
      });

      try {
        // Use the improved objectives service for comprehensive analysis
        const improvedResult = await ImprovedObjectivesService.generateImprovedObjectives(
          context.meetingTranscript,
          allPreviousData?.personalProfile,
          allPreviousData?.businessCore,
          allPreviousData?.operationalInsights,
          allPreviousData?.salesAnalysis,
          context.meetingId
        );

        // Convert to the enhanced format for UI display
        const coreObjectives = improvedResult.objectives.map(obj => ({
          objective: obj.objective,
          metric: obj.metric,
          timebound: obj.timebound,
          dependencies: obj.dependencies || [],
          priority: obj.priority || 'medium',
          category: obj.category || 'operational'
        }));

        // Also create key tasks from objectives with impact/effort ratings
        const keyTasks = improvedResult.objectives
          .filter(obj => obj.category === 'operational' || obj.category === 'technical')
          .slice(0, 3)
          .map((obj, index) => {
            // Convert priority to impact/effort ratings for delegation scoring
            const priority = obj.priority || 'medium';
            const impactRating = priority === 'high' ? 8 : priority === 'medium' ? 6 : 4;
            const effortRating = 3; // Default low effort for delegation readiness
            
            return {
              title: `Implement: ${obj.objective.substring(0, 50)}...`,
              description: `${obj.metric}. Target: ${obj.timebound}`,
              impactRating,
              effortRating,
              estimatedHours: 20,
              // Keep legacy priority for backward compatibility
              priority: priority
            };
          });

        // Analyze work hours from transcript
        let workHoursData: Partial<RoleObjectives> = {};
        let workHoursMetadata: any = {};
        
        try {
          const workHoursService = new WorkHoursAnalysisService();
          const workHoursResult = await workHoursService.analyzeWorkHours(context.meetingTranscript);
          
          if (workHoursResult.confidence > 0.3 && workHoursResult.workHours) {
            workHoursData = {
              talentWorkHours: workHoursResult.workHours,
              talentWorkTimezone: workHoursResult.workTimezone
            };
            workHoursMetadata = {
              workHoursAnalysis: {
                confidence: workHoursResult.confidence,
                sourceQuotes: workHoursResult.sourceQuotes,
                summary: workHoursResult.summary
              }
            };
            
            SharedAnalysisLogger.info('Work hours analysis completed', {
              confidence: workHoursResult.confidence,
              workHoursFound: !!workHoursResult.workHours,
              timezoneFound: !!workHoursResult.workTimezone
            });
          }
        } catch (error) {
          SharedAnalysisLogger.error('Work hours analysis failed', error);
        }

        SharedAnalysisLogger.aiAnalysis(4, Date.now(), improvedResult.confidence, {
          fieldsExtracted: 2 + (workHoursData.talentWorkHours ? 1 : 0),
          totalObjectives: improvedResult.objectives.length,
          improvedAnalysis: true,
          hasWorkHours: !!workHoursData.talentWorkHours
        });

        return {
          data: {
            coreObjectives,
            keyTasks,
            ...workHoursData
          },
          metadata: {
            ...improvedResult.metadata,
            ...workHoursMetadata,
            enhancedObjectives: improvedResult.objectives,
            source: 'Improved Multi-Context Analysis',
            rawObjectives: improvedResult.objectives // For UI display
          },
          overallConfidence: improvedResult.confidence
        };
      } catch (error) {
        SharedAnalysisLogger.error('Enhanced role objectives analysis failed, falling back to basic analysis', error);
        
        // Fallback to original analysis
        const fallbackAnalysis = await this.extractRoleObjectivesFromTranscript(
          context.meetingTranscript, 
          allPreviousData
        );
        
        return {
          data: fallbackAnalysis.data,
          metadata: { source: 'Fallback Analysis', fallbackUsed: true },
          overallConfidence: fallbackAnalysis.overallConfidence
        };
      }
    });
  }

  // Step 5: Key Tasks AI Analysis
  static async analyzeKeyTasks(
    context: AIAnalysisContext,
    allPreviousData?: {
      personalProfile?: Partial<PersonalProfile>;
      businessCore?: Partial<BusinessCore>;
      operationalInsights?: Partial<OperationalInsights>;
      roleObjectives?: Partial<RoleObjectives>;
    }
  ): Promise<{
    data: Partial<KeyTasks>;
    metadata?: any;
    overallConfidence: number;
  }> {
    if (!RateLimiter.canMakeCall(context.participantEmails?.[0] || 'anonymous')) {
      throw new Error('Rate limit exceeded for AI analysis');
    }

    return PerformanceMonitor.measure('ai_key_tasks_analysis', async () => {
      SharedAnalysisLogger.info('Starting AI key tasks analysis', { 
        hasAllPreviousData: !!allPreviousData,
        transcriptLength: context.meetingTranscript.length,
        hasRoleObjectives: !!allPreviousData?.roleObjectives
      });

      try {
        // Build context-aware prompt for task analysis
        const prompt = this.buildKeyTasksPrompt(context, allPreviousData);
        
        // Analyze transcript to extract key tasks organized by outcomes
        const analysis = await this.extractKeyTasksFromTranscript(context.meetingTranscript, prompt);
        
        // Transform the outcome-based structure into enhanced tasks with all necessary fields
        let allTasks: any[] = [];
        const coreOutcomes = analysis.coreOutcomes || [];
        
        // Process each outcome and its tasks
        coreOutcomes.forEach((outcome: any, outcomeIndex: number) => {
          const tasks = outcome.tasks || [];
          tasks.forEach((taskTitle: string, taskIndex: number) => {
            // Parse the task title to extract components
            // Format: "Verb Noun Tool Frequency" e.g., "Respond to Leads in Facebook Messenger Within 5 Minutes"
            const task = {
              title: taskTitle,
              description: `Part of outcome: ${outcome.outcomeName}. ${outcome.successExplanation}`,
              outcome: outcome.outcomeName,
              outcomeExplanation: outcome.successExplanation,
              // Assign impact based on outcome priority (first outcome = highest priority)
              impactRating: Math.max(10 - outcomeIndex * 2, 5),
              // Effort rating based on task complexity (inferred from frequency)
              effortRating: taskTitle.includes('Within 5 Minutes') || taskTitle.includes('Real-time') ? 6 : 
                           taskTitle.includes('Daily') ? 4 : 
                           taskTitle.includes('Weekly') ? 3 : 5,
              // Estimated hours based on frequency
              estimatedHours: taskTitle.includes('Daily') || taskTitle.includes('Twice Daily') ? 10 :
                             taskTitle.includes('Weekly') ? 3 :
                             taskTitle.includes('Real-time') || taskTitle.includes('Within') ? 15 : 5,
              frequency: this.extractFrequency(taskTitle),
              tool: this.extractTool(taskTitle)
            };
            
            // Calculate delegation score
            task['delegationScore'] = task.impactRating - task.effortRating;
            
            allTasks.push(task);
          });
        });

        // Sort by delegation readiness (highest score first)
        allTasks.sort((a: any, b: any) => b.delegationScore - a.delegationScore);
        
        SharedAnalysisLogger.aiAnalysis(5, Date.now(), analysis.overallConfidence || 0.8, {
          outcomesIdentified: coreOutcomes.length,
          totalTasksExtracted: allTasks.length,
          averageImpact: allTasks.length > 0 ? allTasks.reduce((sum: number, t: any) => sum + t.impactRating, 0) / allTasks.length : 0,
          averageEffort: allTasks.length > 0 ? allTasks.reduce((sum: number, t: any) => sum + t.effortRating, 0) / allTasks.length : 0
        });

        return {
          data: {
            keyTasks: allTasks,
            coreOutcomes: coreOutcomes, // Include the full outcome structure for reference
            talentWorkHours: analysis.workHours,
            talentWorkTimezone: analysis.workTimezone
          },
          metadata: {
            source: 'AI Outcome-Based Task Analysis',
            outcomesIdentified: coreOutcomes.length,
            tasksFound: allTasks.length,
            delegationReadiness: allTasks.filter((t: any) => t.delegationScore > 3).length,
            contextSources: allPreviousData ? Object.keys(allPreviousData).length : 0
          },
          overallConfidence: analysis.overallConfidence || 0.8
        };
      } catch (error) {
        SharedAnalysisLogger.error('AI key tasks analysis failed', { 
          error: error instanceof Error ? error.message : String(error) 
        });
        throw error;
      }
    });
  }

  // NEW: Generate Core Role Outcomes with exactly 4 categories (replaces the above method)
  static async analyzeKeyTasksWithCoreOutcomes(
    context: AIAnalysisContext,
    allPreviousData?: any
  ): Promise<{
    data: Partial<KeyTasks>;
    metadata?: any;
    overallConfidence: number;
  }> {
    if (!RateLimiter.canMakeCall(context.participantEmails?.[0] || 'anonymous')) {
      throw new Error('Rate limit exceeded for AI analysis');
    }

    return PerformanceMonitor.measure('ai_core_outcomes_analysis', async () => {
      SharedAnalysisLogger.info('Starting Core Role Outcomes AI analysis with 4-category format', { 
        hasAllPreviousData: !!allPreviousData,
        transcriptLength: context.meetingTranscript.length 
      });

      try {
        // Generate Core Role Outcomes with exactly 4 categories
        const coreOutcomesAnalysis = await this.generateCoreRoleOutcomes(context.meetingTranscript, allPreviousData);
        
        // Also generate legacy key tasks for backward compatibility
        const legacyAnalysis = await this.extractKeyTasksFromTranscript(context.meetingTranscript, allPreviousData);
        
        const data = {
          coreOutcomes: coreOutcomesAnalysis.coreOutcomes,
          keyTasks: legacyAnalysis.data?.keyTasks || [], // Keep for backward compatibility
          talentWorkHours: legacyAnalysis.data?.talentWorkHours,
          talentWorkTimezone: legacyAnalysis.data?.talentWorkTimezone
        };
        
        const overallConfidence = Math.max(coreOutcomesAnalysis.confidence, legacyAnalysis.overallConfidence || 0.5);
        
        SharedAnalysisLogger.aiAnalysis(5, Date.now(), overallConfidence, {
          format: 'Core Role Outcomes',
          categoriesGenerated: Object.keys(coreOutcomesAnalysis.coreOutcomes || {}).length,
          tasksPerCategory: Object.values(coreOutcomesAnalysis.coreOutcomes || {}).map((cat: any) => cat.tasks?.length || 0),
          verbNounFrequencyCompliant: coreOutcomesAnalysis.formatCompliance?.validTasksPercentage || 0
        });

        return {
          data,
          metadata: {
            format: 'Core Role Outcomes',
            categoriesGenerated: Object.keys(coreOutcomesAnalysis.coreOutcomes || {}).length,
            formatCompliance: coreOutcomesAnalysis.formatCompliance,
            source: 'AI Core Role Outcomes Analysis'
          },
          overallConfidence
        };
      } catch (error) {
        SharedAnalysisLogger.error('Core Role Outcomes AI analysis failed, falling back to legacy format', error);
        
        // Fallback to legacy format
        const fallbackAnalysis = await this.extractKeyTasksFromTranscript(context.meetingTranscript, allPreviousData);
        return {
          data: fallbackAnalysis.data || {},
          metadata: { source: 'Legacy Fallback', fallbackUsed: true },
          overallConfidence: fallbackAnalysis.overallConfidence || 0.5
        };
      }
    });
  }

  // Generate Core Role Outcomes with exactly 4 categories
  private static async generateCoreRoleOutcomes(
    transcript: string, 
    allPreviousData?: any
  ): Promise<{
    coreOutcomes: any;
    confidence: number;
    formatCompliance: any;
  }> {
    const prompt = this.buildCoreRoleOutcomesPrompt(transcript, allPreviousData);
    
    try {
      const anthropic = new Anthropic({
        apiKey: process.env.ANTHROPIC_API_KEY
      });

      const response = await anthropic.messages.create({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 4000,
        temperature: 0.2,
        messages: [{
          role: 'user',
          content: prompt
        }]
      });

      const content = (response.content[0] as any)?.text || '';
      const parsedResponse = this.parseCoreRoleOutcomesResponse(content);
      
      SharedAnalysisLogger.info('Core Role Outcomes AI response parsed', {
        categoriesFound: Object.keys(parsedResponse.coreOutcomes || {}).length,
        formatCompliance: parsedResponse.formatCompliance?.validTasksPercentage || 0
      });
      
      return parsedResponse;
    } catch (error) {
      SharedAnalysisLogger.error('Core Role Outcomes AI generation failed', error);
      return {
        coreOutcomes: this.createDefaultCoreOutcomes(),
        confidence: 0.3,
        formatCompliance: { validTasksPercentage: 0, errors: ['AI generation failed'] }
      };
    }
  }

  // Build prompt for Core Role Outcomes generation
  private static buildCoreRoleOutcomesPrompt(transcript: string, allPreviousData?: any): string {
    const contextInfo = allPreviousData ? `
PREVIOUS ANALYSIS CONTEXT:
- Business Industry: ${allPreviousData.industryType?.join(', ') || 'Not specified'}
- Key Challenges: ${allPreviousData.currentChallenges?.map((c: any) => c.challenge || c).join('; ') || 'Not specified'}
- Core Objectives: ${allPreviousData.coreObjectives?.map((obj: any) => obj.objective || obj.text || obj).join('; ') || 'Not specified'}
- Business Description: ${allPreviousData.businessDescription || 'Not specified'}
` : '';

    return `You are a Virtual Assistant Role Outcomes Specialist. Analyze the conversation to identify critical tasks organized by core role outcomes.

${contextInfo}

TRANSCRIPT TO ANALYZE:
${transcript.substring(0, 2500)}...

STEP-BY-STEP INSTRUCTIONS:
Step 1: Identify exactly 3 core role outcomes from the conversation
Step 2: For each outcome, determine 2-3 tasks that directly contribute to achieving it
Step 3: Write a brief explanation of how these tasks overcome challenges and ensure success
Step 4: Format each task in "Verb Noun Tool Frequency" structure
Step 5: Organize everything under clear headings following the template

INSTRUCTION:
Analyze the conversation to identify critical tasks organized by core role outcomes (exactly 3 main outcomes). For each outcome, explain how the listed tasks will ensure success and address key challenges.

TASK FORMAT REQUIREMENTS:
- Start with action verb (Respond, Update, Create, Process, Monitor, etc.)
- Include specific noun/object (Leads, Invoices, Appointments, etc.)
- Specify tool/platform when applicable (in/using/via/through + Tool Name)
- End with frequency/timing (Within X time, Every X, By X, At X, etc.)

TASK FORMAT EXAMPLES:
- "Respond to Leads in Facebook Messenger Within 5 Minutes"
- "Update Job Status in Spreadsheet Daily"
- "Schedule Appointments in Calendar System Real-time"
- "Generate Invoices in QuickBooks After Job Completion"
- "Post Content on Social Media Weekly"

FOCUS ON TASKS THAT:
- Have direct causal relationships to the outcome
- Are specific and measurable
- Include the tool/system used when applicable
- Specify timing or frequency
- Would guarantee success if done consistently

CRITICAL RULE: Group related tasks under their corresponding outcome rather than listing all tasks together.

OUTPUT STRUCTURE:
For each Core Role Outcome:
1. State the outcome as a clear heading
2. Provide a brief explanation (1-2 sentences) of how the tasks below will achieve this outcome and overcome typical challenges
3. List specific tasks in "Verb Noun Tool Frequency" format

JSON RESPONSE FORMAT:
{
  "[Outcome 1 Name]": {
    "outcomeName": "[Clear outcome name based on business needs]",
    "successExplanation": "How these tasks ensure success: [Brief explanation of how consistent execution of these tasks achieves the outcome and addresses challenges]",
    "tasks": [
      "[Task 1 in Verb Noun Tool Frequency format]",
      "[Task 2 in Verb Noun Tool Frequency format]",
      "[Task 3 in Verb Noun Tool Frequency format]"
    ]
  },
  "[Outcome 2 Name]": {
    "outcomeName": "[Clear outcome name]",
    "successExplanation": "How these tasks ensure success: [Explanation]",
    "tasks": [
      "[Tasks in proper format]"
    ]
  },
  "[Outcome 3 Name]": {
    "outcomeName": "[Clear outcome name]",
    "successExplanation": "How these tasks ensure success: [Explanation]",
    "tasks": [
      "[Tasks in proper format]"
    ]
  }
}

VALIDATION CHECKLIST:
✓ Identified EXACTLY 3 core role outcomes from the conversation
✓ Each outcome has EXACTLY 2-3 specific tasks (no more, no less)
✓ All tasks follow "Verb Noun Tool Frequency" format exactly
✓ Success explanations start with "How these tasks ensure success:"
✓ Tasks are grouped under their corresponding outcome
✓ Tasks have direct causal relationship to the outcome
✓ Tasks are specific to the business context from transcript
✓ Total task count is between 6-9 tasks

Return ONLY the JSON response with EXACTLY 3 outcomes, no additional text.`;
  }

  // Parse AI response for Core Role Outcomes
  private static parseCoreRoleOutcomesResponse(content: string): {
    coreOutcomes: any;
    confidence: number;
    formatCompliance: any;
  } {
    try {
      // Clean and extract JSON
      const cleanedContent = content.replace(/```json\s*|\s*```/g, '').trim();
      const parsed = JSON.parse(cleanedContent);
      
      // ENFORCE LIMITS: Exactly 3 outcomes with 2-3 tasks each
      const outcomeKeys = Object.keys(parsed);
      const enforcedOutcomes: any = {};
      
      // Take only first 3 outcomes
      const outcomesToProcess = outcomeKeys.slice(0, 3);
      
      for (const key of outcomesToProcess) {
        const outcome = parsed[key];
        enforcedOutcomes[key] = {
          outcomeName: outcome.outcomeName || key,
          // Limit to 1-2 sentences (approx 150 chars)
          successExplanation: outcome.successExplanation ? 
            (outcome.successExplanation.length > 150 ? 
              outcome.successExplanation.substring(0, 150).split('.').slice(0, 2).join('.') + '.' :
              outcome.successExplanation) : 
            'How these tasks ensure success: Tasks directly support this outcome.',
          // Enforce 2-3 tasks only
          tasks: Array.isArray(outcome.tasks) ? 
            outcome.tasks.slice(0, 3).filter((t: any) => t && t.length > 0) : 
            []
        };
        
        // Ensure minimum 2 tasks
        if (enforcedOutcomes[key].tasks.length < 2) {
          enforcedOutcomes[key].tasks.push('Review progress reports Weekly');
          if (enforcedOutcomes[key].tasks.length < 2) {
            enforcedOutcomes[key].tasks.push('Update tracking systems Daily');
          }
        }
      }
      
      // Pad to exactly 3 outcomes if needed
      while (Object.keys(enforcedOutcomes).length < 3) {
        const idx = Object.keys(enforcedOutcomes).length + 1;
        enforcedOutcomes[`outcome${idx}`] = {
          outcomeName: `Core Outcome ${idx}`,
          successExplanation: 'How these tasks ensure success: Tasks support business operations.',
          tasks: ['Monitor key metrics Daily', 'Report status updates Weekly']
        };
      }
      
      // Validate format compliance with enforced outcomes
      const formatCompliance = this.validateCoreRoleOutcomesFormat(enforcedOutcomes);
      
      const confidence = formatCompliance.validTasksPercentage > 80 ? 0.9 : 0.7;

      return {
        coreOutcomes: enforcedOutcomes,
        confidence,
        formatCompliance
      };
    } catch (error) {
      SharedAnalysisLogger.error('Failed to parse Core Role Outcomes response', error);
      return {
        coreOutcomes: this.createDefaultCoreOutcomes(),
        confidence: 0.3,
        formatCompliance: { validTasksPercentage: 0, errors: ['JSON parsing failed'] }
      };
    }
  }

  // Validate Core Role Outcomes format compliance
  private static validateCoreRoleOutcomesFormat(outcomes: any): any {
    // More flexible pattern that allows for variations in task format
    const TASK_FORMAT_PATTERN = /^[A-Z][a-zA-Z]+(\s+[A-Za-z]+)*(\s+(in|using|with|via|through|on|to)\s+[A-Za-z][A-Za-z\s/]*)?(\s+(Within|Every|Daily|Weekly|Monthly|After|Before|At|By|Real-time)[A-Za-z0-9\s-]*)$/;
    
    const errors: string[] = [];
    let totalTasks = 0;
    let validTasks = 0;
    
    // Flexible validation for any outcome names (not fixed categories)
    const outcomeKeys = Object.keys(outcomes);
    
    // Check we have exactly 3 outcomes
    if (outcomeKeys.length !== 3) {
      errors.push(`Expected exactly 3 outcomes, got ${outcomeKeys.length}`);
    }
    
    for (const outcomeKey of outcomeKeys) {
      const outcomeData = outcomes[outcomeKey];
      
      // Check structure
      if (!outcomeData.outcomeName || typeof outcomeData.outcomeName !== 'string') {
        errors.push(`Missing or invalid outcomeName for ${outcomeKey}`);
      }
      
      // Check success explanation starts with required text
      if (!outcomeData.successExplanation || 
          !outcomeData.successExplanation.startsWith('How these tasks ensure success:')) {
        errors.push(`Success explanation for ${outcomeKey} must start with "How these tasks ensure success:"`);
      }
      
      if (!Array.isArray(outcomeData.tasks) || outcomeData.tasks.length < 2 || outcomeData.tasks.length > 3) {
        errors.push(`${outcomeKey} must have exactly 2-3 tasks, got ${outcomeData.tasks?.length || 0}`);
        continue;
      }
      
      // Validate each task format
      for (const task of outcomeData.tasks) {
        totalTasks++;
        if (typeof task === 'string' && task.length > 10) {
          // Check if task follows the general pattern
          const hasVerb = /^[A-Z][a-zA-Z]+\s/.test(task);
          const hasFrequency = /(Within|Every|Daily|Weekly|Monthly|After|Before|At|By|Real-time)/i.test(task);
          
          if (hasVerb && hasFrequency) {
            validTasks++;
          } else {
            errors.push(`Task format issue in ${outcomeKey}: "${task}" - must start with verb and include frequency`);
          }
        } else {
          errors.push(`Invalid task in ${outcomeKey}: "${task}"`);
        }
      }
    }
    
    const validTasksPercentage = totalTasks > 0 ? Math.round((validTasks / totalTasks) * 100) : 0;
    
    return {
      validTasksPercentage,
      totalTasks,
      validTasks,
      errors,
      outcomeCount: outcomeKeys.length,
      isValid: errors.length === 0 && validTasksPercentage >= 80
    };
  }

  // Create default Core Role Outcomes structure
  private static createDefaultCoreOutcomes(): any {
    return {
      'Streamline Client Communication': {
        outcomeName: 'Streamline Client Communication',
        successExplanation: 'How these tasks ensure success: By maintaining consistent and timely communication with clients and prospects, the business builds trust, reduces misunderstandings, and captures opportunities before they are lost to competitors.',
        tasks: [
          'Respond to Client Inquiries via Email Within 4 Hours',
          'Follow up with Prospects using CRM System Weekly',
          'Update Client Records in Database After Each Interaction'
        ]
      },
      'Optimize Sales Process': {
        outcomeName: 'Optimize Sales Process',
        successExplanation: 'How these tasks ensure success: Systematic lead management and quote generation ensures no opportunities are missed, speeds up the sales cycle, and maintains professional credibility with prospects.',
        tasks: [
          'Update Quote Status in Spreadsheet Daily',
          'Generate Invoices in QuickBooks After Job Completion',
          'Document Client Communications in CRM System Real-time'
        ]
      },
      'Maintain Business Operations': {
        outcomeName: 'Maintain Business Operations',
        successExplanation: 'How these tasks ensure success: Regular monitoring and documentation of business processes prevents operational bottlenecks, ensures quality standards, and enables smooth scaling of the business.',
        tasks: [
          'Monitor Project Progress using Management Tool Daily',
          'Process Paperwork through System Within 24 Hours',
          'Update Compliance Documents in Cloud Storage Monthly'
        ]
      }
    };
  }

  // Cache management
  static getCachedAnalysis(cacheKey: string): any | null {
    return this.analysisCache.get(cacheKey) || null;
  }

  static setCachedAnalysis(cacheKey: string, data: any): void {
    // Keep cache size manageable
    if (this.analysisCache.size > 100) {
      const firstKey = this.analysisCache.keys().next().value;
      if (firstKey) {
        this.analysisCache.delete(firstKey);
      }
    }
    this.analysisCache.set(cacheKey, data);
  }

  static generateCacheKey(transcript: string, step: number, context?: any): string {
    const transcriptHash = this.simpleHash(transcript);
    const contextHash = context ? this.simpleHash(JSON.stringify(context)) : '';
    return `step_${step}_${transcriptHash}_${contextHash}`;
  }

  // Private helper methods for AI prompt building
  private static buildPersonalProfilePrompt(context: AIAnalysisContext): string {
    return `
      Analyze the following meeting transcript to extract personal profile information about the main client/prospect:
      
      Meeting Duration: ${context.meetingDuration} minutes
      Participants: ${context.participantEmails.join(', ')}
      
      Extract the following if mentioned or clearly inferable:
      - Passions and interests
      - Personality traits (communication style, decision-making approach)
      - Technology comfort level (beginner/intermediate/advanced/expert)
      - Free time activities and hobbies
      - Current reading or learning interests
      
      Transcript:
      ${context.meetingTranscript}
      
      Respond with JSON containing extracted fields and confidence scores.
    `;
  }

  private static buildBusinessCorePrompt(
    context: AIAnalysisContext, 
    personalProfile?: Partial<PersonalProfile>
  ): string {
    const profileContext = personalProfile ? `
      Known personal profile:
      ${JSON.stringify(personalProfile, null, 2)}
    ` : '';

    return `
      Analyze the following meeting transcript to extract business core information:
      
      ${profileContext}
      
      Extract the following business information:
      - Industry type and business category
      - Business description/brief overview
      - Primary client types and target market
      - Core company values and culture
      - How long the business has been running
      - Current software tools and systems mentioned
      - Social media presence indicators
      
      Transcript:
      ${context.meetingTranscript}
      
      Respond with JSON containing extracted fields and confidence scores.
    `;
  }

  private static buildKeyTasksPrompt(
    context: AIAnalysisContext,
    previousData?: any
  ): string {
    const personalContext = previousData?.personalProfile ? `
      PERSONAL PROFILE CONTEXT:
      - Tech Comfort: ${previousData.personalProfile.techComfortLevel || 'Not specified'}
      - Personality: ${previousData.personalProfile.personality || 'Not specified'}
    ` : '';

    const businessContext = previousData?.businessCore ? `
      BUSINESS CONTEXT:
      - Industry: ${previousData.businessCore.industryType || 'Not specified'}
      - Business Description: ${previousData.businessCore.businessDescription || 'Not specified'}
      - Current Tools: ${previousData.businessCore.currentSoftwareTools?.join(', ') || 'Not specified'}
    ` : '';

    const challengesContext = previousData?.operationalInsights?.currentChallenges ? `
      IDENTIFIED CHALLENGES:
      ${previousData.operationalInsights.currentChallenges.map((challenge: any, index: number) => 
        `${index + 1}. ${typeof challenge === 'string' ? challenge : challenge.challenge}`
      ).join('\n      ')}
    ` : '';

    const objectivesContext = previousData?.roleObjectives?.coreObjectives ? `
      ROLE OBJECTIVES:
      ${previousData.roleObjectives.coreObjectives.map((obj: any, index: number) => 
        `${index + 1}. ${obj.objective}`
      ).join('\n      ')}
    ` : '';

    return `
      You are analyzing a business consultation transcript to identify critical tasks organized by core role outcomes.

      ${personalContext}
      ${businessContext}
      ${challengesContext}
      ${objectivesContext}

      TRANSCRIPT TO ANALYZE:
      ${context.meetingTranscript}

      ## STEP-BY-STEP INSTRUCTIONS:
      
      Step 1: Identify the 3-4 core role outcomes from the conversation
      Step 2: For each outcome, determine which tasks directly contribute to achieving it
      Step 3: Write a brief explanation of how these tasks overcome challenges and ensure success
      Step 4: Format each task in "Verb Noun Tool Frequency" structure
      Step 5: Organize everything under clear headings following the template

      ## INSTRUCTION:
      Analyze the conversation to identify ONLY tasks that will GUARANTEE business success.
      
      Focus on extracting:
      1. The 3-4 most critical business outcomes they need to achieve
      2. The specific, actionable tasks that DIRECTLY cause each outcome
      3. Tasks that if done consistently, would solve their actual problems
      
      IMPORTANT: Only include tasks that have a clear cause-and-effect relationship with success.
      Each task must be something a virtual assistant could execute TODAY with the right tools.

      ## VALIDATION BEFORE INCLUDING ANY TASK:
      Before adding any task, ask these questions:
      ✓ Does this task DIRECTLY contribute to the outcome? (Not just "nice to have")
      ✓ Can a virtual assistant execute this task with clear instructions?
      ✓ Does it include a specific tool/system that exists or can be implemented?
      ✓ Will doing this task repeatedly lead to measurable business improvement?
      ✓ Is the timing/frequency realistic and actionable?
      
      If ANY answer is "no", do not include the task.

      ## STRUCTURE THE OUTPUT AS FOLLOWS:

      For each Core Role Outcome:
      - State the outcome as a clear, measurable business goal
      - Provide a brief explanation (1-2 sentences) of how the tasks below will achieve this outcome and overcome typical challenges
      - List 4-6 specific tasks that TOGETHER guarantee achieving this outcome

      ## TASK FORMAT REQUIREMENTS:
      Each task MUST follow "Verb Noun Tool Frequency" format exactly.
      
      Valid Examples (MUST follow this pattern):
      - "Respond to Leads in Facebook Messenger Within 5 Minutes"
      - "Update Job Status in Spreadsheet Daily"
      - "Schedule Appointments in Calendar System Real-time"
      - "Generate Invoices in QuickBooks After Job Completion"
      - "Post Content on Social Media Weekly"

      ## CRITICAL TASK REQUIREMENTS:
      Every task MUST meet ALL of these criteria:
      
      1. **Direct Causal Relationship**: Each task must directly cause or prevent the outcome.
         Ask yourself: "If I do this task consistently, will it directly achieve the outcome?"
         
      2. **Specific & Measurable**: Tasks must be concrete actions, not vague intentions.
         ❌ Bad: "Improve communication"
         ✅ Good: "Send Progress Updates to Clients via Email Weekly"
      
      3. **Includes Tool/System**: Every task MUST specify the exact tool or system.
         ❌ Bad: "Track project timelines"
         ✅ Good: "Track Project Timelines in Monday.com Daily"
      
      4. **Specifies Timing/Frequency**: Every task MUST have clear timing.
         Options: "Daily", "Weekly", "Within [X] Minutes/Hours", "Real-time", "After [Event]"
      
      5. **Guarantees Success**: If done consistently, this task MUST contribute to success.
         Test: "If I do this task exactly as specified, will it solve a real problem?"
      
      6. **Grouped by Outcome**: Tasks MUST be listed under their specific outcome.
         Each outcome should have 4-6 tasks that together ensure that outcome is achieved.

      ## TEMPLATE:

      Core Role Outcomes & Critical Tasks

      [Outcome 1 Name]
      How these tasks ensure success: [Brief explanation of how consistent execution of these tasks achieves the outcome and addresses challenges]
      [Task 1 in Verb Noun Tool Frequency format]
      [Task 2 in Verb Noun Tool Frequency format]
      [Task 3 in Verb Noun Tool Frequency format]

      ## OUTPUT STRUCTURE (JSON):
      Return ONLY the following JSON structure with exactly 3-4 core outcomes.
      Each outcome MUST have these exact property names:
      - outcomeName: string (the outcome title)
      - successExplanation: string (1-2 sentences explaining how tasks ensure success)
      - tasks: string[] (array of 4-6 tasks, each MUST follow "Verb Noun Tool Frequency" format)

      {
        "coreOutcomes": [
          {
            "outcomeName": "Increase Sales Conversion Rate",
            "successExplanation": "These tasks will ensure timely customer engagement and systematic follow-up, addressing the challenge of lost opportunities due to slow response times and lack of consistent communication.",
            "tasks": [
              "Respond to Leads in Facebook Messenger Within 5 Minutes",
              "Update Quote Status in Simpro Daily",
              "Send Follow-up Emails in CRM System Within 24 Hours",
              "Schedule Sales Appointments in Calendar System Real-time",
              "Generate Personalized Quotes in Simpro Within 2 Hours"
            ]
          },
          {
            "outcomeName": "Improve Operational Efficiency",
            "successExplanation": "Consistent execution of these administrative tasks will free up 15+ hours weekly for strategic work, solving the current challenge of business owner burnout and reactive management.",
            "tasks": [
              "Process Invoices in QuickBooks Daily",
              "Update Project Status in Spreadsheet Every Morning",
              "Organize Documents in Google Drive Weekly",
              "Manage Email Inbox in Outlook Twice Daily",
              "Create Reports in Excel Weekly"
            ]
          },
          {
            "outcomeName": "Enhance Customer Satisfaction",
            "successExplanation": "These customer-focused tasks ensure proactive communication and timely support, directly addressing complaints about poor responsiveness and lack of updates.",
            "tasks": [
              "Send Job Updates via SMS After Each Milestone",
              "Monitor Reviews on Google Business Every Morning",
              "Respond to Support Tickets in Zendesk Within 2 Hours",
              "Schedule Check-in Calls in Calendar System Weekly",
              "Update Customer Portal in CRM System Daily"
            ]
          }
        ],
        "totalTaskCount": 15,
        "workHours": "Preferred work hours if mentioned",
        "workTimezone": "Timezone if mentioned",
        "overallConfidence": 0.8
      }

      ## CRITICAL REQUIREMENTS:
      1. Identify EXACTLY 3-4 core role outcomes based on the conversation
      2. Each outcome MUST have 4-6 tasks (total of 12-18 tasks across all outcomes)
      3. Every task MUST follow "Verb Noun Tool Frequency" format
      4. Success explanations must reference specific challenges from the conversation
      5. Group related tasks under their corresponding outcome
      6. Ensure tasks have direct causal relationships to their outcome
      7. Include timing/frequency for EVERY task (Within X Minutes/Hours, Daily, Weekly, Real-time, etc.)
      8. Base outcomes and tasks on transcript content, supplemented with industry standards if needed
    `;
  }

  private static buildOperationalInsightsPrompt(
    context: AIAnalysisContext,
    previousData?: any
  ): string {
    const personalContext = previousData?.personalProfile ? `
      PERSONAL PROFILE CONTEXT:
      - Name: ${previousData.personalProfile.fullName || 'Not specified'}
      - Tech Comfort: ${previousData.personalProfile.techComfortLevel || 'Not specified'}
      - Personality: ${previousData.personalProfile.personality || 'Not specified'}
    ` : '';

    const businessContext = previousData?.businessCore ? `
      BUSINESS CONTEXT:
      - Industry: ${previousData.businessCore.industryType || 'Not specified'}
      - Business Description: ${previousData.businessCore.businessDescription || 'Not specified'}
      - Running Since: ${previousData.businessCore.businessRunningLength || 'Not specified'}
      - Current Tools: ${previousData.businessCore.currentSoftwareTools?.join(', ') || 'Not specified'}
      - Company Values: ${previousData.businessCore.coreCompanyValues?.join(', ') || 'Not specified'}
    ` : '';

    // Include Sales Analysis Modal data as PRIMARY source for challenges
    const salesAnalysisContext = previousData?.salesAnalysis ? `
      🎯 SALES ANALYSIS MODAL DATA (PRIMARY SOURCE - USE THESE FIRST):
      Current Challenges from Sales Analysis:
      ${previousData.salesAnalysis.currentChallenges?.map((challenge: string, index: number) => 
        `${index + 1}. ${challenge} [Source: Sales Analysis Modal - HIGH PRIORITY]`
      ).join('\n      ') || 'None identified'}
      
      Company Values: ${previousData.salesAnalysis.companyValues?.join(', ') || 'Not specified'}
      Role Specifications: ${previousData.salesAnalysis.roleSpecifications ? JSON.stringify(previousData.salesAnalysis.roleSpecifications, null, 2) : 'Not specified'}
      
      ⭐ CRITICAL: Include ALL Sales Analysis challenges in your response with source="sales_analysis"
      ⭐ Transform each Sales Analysis challenge into proper structured format with:
         - challenge: [challenge text]
         - impact: "high" (assume high impact for all sales analysis challenges)
         - urgency: "immediate" (assume immediate for all sales analysis challenges)
         - category: [determine from challenge content]
         - source: "sales_analysis"
    ` : '';

    const industryType = previousData?.businessCore?.industryType || '';
    const industrySpecificPrompt = this.getIndustrySpecificPrompt(industryType);

    return `
      You are an expert business analyst specializing in operational intelligence extraction. 
      Analyze the meeting transcript to extract comprehensive operational insights.

      ${personalContext}
      ${businessContext}
      ${salesAnalysisContext}

      ANALYSIS REQUIREMENTS:

      1. CURRENT CHALLENGES (MANDATORY INCLUSION OF SALES ANALYSIS DATA):
         ⭐ CRITICAL REQUIREMENT: If Sales Analysis Modal data exists above, you MUST include ALL challenges exactly as listed
         ⭐ For Sales Analysis challenges, use this EXACT format:
         {
           "challenge": "[EXACT challenge text from Sales Analysis]",
           "impact": "high",
           "urgency": "immediate", 
           "category": "[determine appropriate category]",
           "source": "sales_analysis",
           "specificExample": "[extract any specific example or anecdote if available]",
           "businessImpact": "[describe impact on growth/profitability/personal life]",
           "previousAttempts": "[any mentioned attempts to solve this]"
         }
         
         ⭐ SUPPLEMENT with additional challenges from transcript:
         - Operational challenges (process inefficiencies, workflow issues)
         - Technology challenges (software limitations, integration issues)
         - Customer service challenges (communication, response times)
         - Growth challenges (scaling, capacity, resource constraints)
         - Financial challenges (cash flow, pricing, cost management)
         
         For each challenge, determine:
         - Impact level: high/medium/low
         - Urgency: immediate/near-term/long-term
         - Category: operational/technology/customer/growth/financial
         - Source: transcript (with supporting quotes)
         
         ⭐ ENHANCED ANALYSIS REQUIREMENTS:
         - TOP 3 PAIN POINTS: Identify and prioritize the top 3 most critical pain points mentioned
         - SPECIFIC EXAMPLES: Extract specific examples, anecdotes, or stories that illustrate each challenge
         - BUSINESS IMPACT: Analyze how each challenge affects:
           • Business growth (lost opportunities, scaling limitations)
           • Profitability (cost overruns, revenue losses, inefficiencies)
           • Personal life (work-life balance, stress, family time)
         - PREVIOUS ATTEMPTS: Document any mentioned attempts to address challenges:
           • What solutions were tried
           • Why they didn't work
           • Lessons learned

      2. BUSY IMPACT ANALYSIS:
         - Quote response times (current vs desired)
         - Job update frequency and communication methods
         - Customer communication challenges and preferred methods
         - Impact level assessment for each area

      3. 12-MONTH GOALS (PRIORITIZE TRANSCRIPT DATA):
         
         **PRIMARY SOURCE - TRANSCRIPT GOALS (HIGHEST PRIORITY):**
         ⭐ Extract ALL explicit goals, targets, aspirations mentioned in the transcript
         ⭐ Look for phrases: "want to", "plan to", "hoping to", "next year", "goal is", "aiming for", "by the end of"
         ⭐ Include revenue targets, growth plans, expansion ideas, improvement objectives
         ⭐ Capture both specific numbers/targets and qualitative objectives
         ⭐ Mark all transcript goals with priority="high" and source="transcript"
         
         **SECONDARY SOURCE - INDUSTRY BENCHMARKS:**
         - Generate 3-5 industry-appropriate goals for ${industryType} businesses
         - Base on common opportunities and best practices for this industry
         - Ensure they complement (don't duplicate) transcript goals
         - Mark with priority="medium" and source="industry_benchmark"
         
         **CATEGORIZATION FOR ALL GOALS:**
         - Category: growth/efficiency/technology/team/revenue/operational
         - Priority: "high" for transcript goals, "medium" for industry benchmarks, "low" for inferred
         - Timeframe: Q1/Q2/Q3/Q4/ongoing (based on context clues)
         - Source: "transcript"/"industry_benchmark"/"inferred"

      4. TEAM STRUCTURE & ORGANIZATION:
         - Current team size and roles
         - Organizational structure insights
         - Remote/hybrid work arrangements
         - Contractor vs employee breakdown
         - Additional context (others field)

      ${industrySpecificPrompt}

      ⭐ RESPONSE FORMAT: Return ONLY valid JSON with this exact structure:
      {
        "currentChallenges": [
          {
            "challenge": "exact challenge description",
            "impact": "high|medium|low",
            "urgency": "immediate|near-term|long-term",
            "category": "operational|technology|customer|growth|financial",
            "source": "sales_analysis|transcript|inferred",
            "specificExample": "specific anecdote or example that illustrates this challenge",
            "businessImpact": {
              "growth": "how it affects business growth",
              "profitability": "impact on revenue or costs",
              "personalLife": "impact on work-life balance or personal wellbeing"
            },
            "previousAttempts": "description of any previous attempts to solve this and why they failed"
          }
        ],
        "top3PainPoints": [
          "First most critical pain point",
          "Second most critical pain point",
          "Third most critical pain point"
        ],
        "busyImpact": {
          "quoteResponseTimes": {
            "current": "current response time mentioned",
            "desired": "desired response time if mentioned",
            "impactLevel": "high|medium|low"
          },
          "jobUpdateFrequency": {
            "current": "current update frequency mentioned",
            "desired": "desired frequency if mentioned",
            "communicationMethod": "method mentioned"
          },
          "customerCommunication": {
            "current": "current communication approach",
            "challenges": ["challenge1", "challenge2"],
            "preferredMethods": ["method1", "method2"]
          }
        },
        "goals12Months": {
          "transcriptGoals": ["goal1", "goal2"],
          "industryBenchmarkGoals": ["industry-specific goal1", "industry-specific goal2"],
          "suggestedGoals": [
            {
              "goal": "goal description",
              "category": "growth|efficiency|technology|team|revenue",
              "priority": "high|medium|low",
              "timeframe": "Q1|Q2|Q3|Q4|ongoing",
              "source": "transcript|industry|ai_suggested"
            }
          ]
        },
        "teamStructure": {
          "totalEmployees": number,
          "roles": ["role1", "role2"],
          "contractors": number,
          "others": "additional team information",
          "remoteWorkArrangement": "remote|hybrid|onsite|flexible"
        },
        "confidence": number_between_0_and_1
      }
      
      TRANSCRIPT TO ANALYZE:
      ${context.meetingTranscript}
    `;
  }

  private static getIndustrySpecificPrompt(industryType: string): string {
    const industry = industryType.toLowerCase();
    
    if (industry.includes('infrastructure') || industry.includes('water') || industry.includes('construction')) {
      return `
        INDUSTRY-SPECIFIC FOCUS (Infrastructure/Water Treatment):
        - Safety and compliance challenges (regulatory requirements, certifications)
        - Project management and coordination issues
        - Equipment and material procurement challenges
        - Seasonal work variations and capacity planning
        - Government contract acquisition and management
        - Specialized workforce training and retention
        
        Common 12-month goals for this industry:
        - Obtain additional safety certifications and compliance approvals
        - Expand service offerings (new treatment technologies or service areas)
        - Increase government and municipal contract portfolio
        - Invest in specialized equipment upgrades for efficiency
        - Develop long-term maintenance contracts with recurring revenue
        - Improve project completion times and reduce overruns
        - Build strategic partnerships with engineering firms
      `;
    } else if (industry.includes('technology') || industry.includes('software') || industry.includes('it')) {
      return `
        INDUSTRY-SPECIFIC FOCUS (Technology/Software):
        - Technical debt and scalability challenges
        - Client onboarding and support efficiency
        - Product development and feature prioritization
        - Security and compliance requirements
        - Talent acquisition and retention
        - Integration and API management challenges
        
        Common 12-month goals for this industry:
        - Implement automated testing and CI/CD pipelines
        - Expand product feature set and API capabilities
        - Improve customer support response times and self-service options
        - Enhance security infrastructure and compliance (SOC2, GDPR)
        - Scale development team with specialized roles
        - Increase monthly recurring revenue by 25-50%
        - Launch new product lines or market segments
      `;
    } else if (industry.includes('consulting') || industry.includes('professional services')) {
      return `
        INDUSTRY-SPECIFIC FOCUS (Consulting/Professional Services):
        - Client acquisition and retention challenges
        - Project scope and timeline management
        - Knowledge management and documentation
        - Resource allocation and utilization
        - Proposal and pricing optimization
        - Client communication and expectation management
        
        Common 12-month goals for this industry:
        - Develop standardized service offerings and pricing models
        - Implement comprehensive client relationship management system
        - Expand into new market segments or geographic regions
        - Improve project delivery efficiency and reduce scope creep
        - Build thought leadership through content marketing and speaking
        - Increase average project value by 20-30%
        - Develop passive income streams and recurring revenue models
      `;
    } else {
      return `
        GENERAL BUSINESS FOCUS:
        - Operational efficiency and process optimization
        - Customer acquisition and retention strategies
        - Technology adoption and digital transformation
        - Team development and organizational growth
        - Financial management and profitability improvement
        - Market expansion and competitive positioning
        
        Common 12-month goals for general businesses:
        - Increase revenue by 25-50% through growth initiatives
        - Improve operational efficiency and reduce costs by 15-20%
        - Implement new technology solutions for automation
        - Expand team with key hires in critical areas
        - Develop new products or service offerings
        - Improve customer satisfaction and retention rates
        - Establish stronger market presence and brand recognition
      `;
    }
  }

  private static buildRoleObjectivesPrompt(
    context: AIAnalysisContext,
    allPreviousData?: any
  ): string {
    const fullContext = allPreviousData ? `
      Complete analysis context:
      ${JSON.stringify(allPreviousData, null, 2)}
    ` : '';

    return `
      Based on the complete analysis context and meeting transcript, generate role objectives and tasks:
      
      ${fullContext}
      
      Generate:
      - Core role objectives that would address the identified challenges
      - Specific key tasks with priorities and estimated hours
      - Tasks should be actionable and directly related to solving the business challenges
      
      Transcript:
      ${context.meetingTranscript}
      
      Respond with JSON containing core objectives and key tasks array.
    `;
  }

  // Enhanced AI extraction methods using real AI services
  private static async extractPersonalProfileFromTranscript(transcript: string): Promise<{
    data: Partial<PersonalProfile>;
    overallConfidence: number;
    metadata?: {
      passionAnalysis?: {
        sourceQuotes: Array<{
          quote: string;
          speaker: string;
          timestamp?: string;
          reason: string;
          confidence: number;
        }>;
        summary: string;
      };
      personalityAnalysis?: {
        sourceQuotes: Array<{
          quote: string;
          speaker: string;
          timestamp?: string;
          reason: string;
          confidence: number;
        }>;
        summary: string;
      };
      techComfortAnalysis?: {
        sourceQuotes: Array<{
          quote: string;
          speaker: string;
          timestamp?: string;
          reason: string;
          confidence: number;
        }>;
        summary: string;
      };
      freeTimeAnalysis?: {
        sourceQuotes: Array<{
          quote: string;
          speaker: string;
          timestamp?: string;
          reason: string;
          confidence: number;
        }>;
        summary: string;
      };
      currentReadingAnalysis?: {
        sourceQuotes: Array<{
          quote: string;
          speaker: string;
          timestamp?: string;
          reason: string;
          confidence: number;
        }>;
        summary: string;
      };
    };
  }> {
    const data: Partial<PersonalProfile> = {};
    let confidenceSum = 0;
    let fieldCount = 0;
    const metadata: any = {};

    try {
      // Use enhanced AI passion analysis
      const passionAnalysisService = new PassionAnalysisService();
      const passionResult = await passionAnalysisService.analyzePassionsAndInterests(transcript);
      
      if (passionResult.confidence > 0.3) {
        data.passions = passionResult.passions;
        metadata.passionAnalysis = {
          sourceQuotes: passionResult.sourceQuotes,
          summary: passionResult.summary
        };
        confidenceSum += passionResult.confidence;
        fieldCount++;
        
        SharedAnalysisLogger.info('Enhanced passion analysis completed', {
          confidence: passionResult.confidence,
          quotesFound: passionResult.sourceQuotes.length
        });
      }
    } catch (error) {
      SharedAnalysisLogger.error('Enhanced passion analysis failed, falling back to basic', error);
      
      // Fallback to basic keyword analysis for passions
      const passionKeywords = ['love', 'enjoy', 'passionate', 'hobby', 'interest', 'like to'];
      if (passionKeywords.some(keyword => transcript.toLowerCase().includes(keyword))) {
        data.passions = this.extractSentencesWithKeywords(transcript, passionKeywords).join('. ');
        confidenceSum += 0.5;
        fieldCount++;
      }
    }

    try {
      // Use enhanced AI personality analysis
      const personalityAnalysisService = new PersonalityAnalysisService();
      const personalityResult = await personalityAnalysisService.analyzePersonalityAndCommunication(transcript);
      
      if (personalityResult.confidence > 0.3) {
        data.personality = personalityResult.personality;
        metadata.personalityAnalysis = {
          sourceQuotes: personalityResult.sourceQuotes,
          summary: personalityResult.summary
        };
        confidenceSum += personalityResult.confidence;
        fieldCount++;
        
        SharedAnalysisLogger.info('Enhanced personality analysis completed', {
          confidence: personalityResult.confidence,
          quotesFound: personalityResult.sourceQuotes.length
        });
      }
    } catch (error) {
      SharedAnalysisLogger.error('Enhanced personality analysis failed, falling back to basic', error);
      
      // Fallback to basic keyword analysis for personality traits
      const personalityKeywords = ['personality', 'approach', 'style', 'prefer', 'usually', 'always'];
      if (personalityKeywords.some(keyword => transcript.toLowerCase().includes(keyword))) {
        data.personality = this.extractSentencesWithKeywords(transcript, personalityKeywords).join('. ');
        confidenceSum += 0.7;
        fieldCount++;
      }
    }

    try {
      // Use enhanced AI tech comfort analysis
      const techComfortAnalysisService = new TechComfortAnalysisService();
      const techComfortResult = await techComfortAnalysisService.analyzeTechComfort(transcript);
      
      if (techComfortResult.confidence > 0.3) {
        data.techComfortLevel = techComfortResult.techComfortLevel as "beginner" | "intermediate" | "advanced" | "expert";
        metadata.techComfortAnalysis = {
          sourceQuotes: techComfortResult.sourceQuotes,
          summary: techComfortResult.summary
        };
        confidenceSum += techComfortResult.confidence;
        fieldCount++;
        
        SharedAnalysisLogger.info('Enhanced tech comfort analysis completed', {
          confidence: techComfortResult.confidence,
          quotesFound: techComfortResult.sourceQuotes.length,
          techLevel: techComfortResult.techComfortLevel
        });
      }
    } catch (error) {
      SharedAnalysisLogger.error('Enhanced tech comfort analysis failed, falling back to basic', error);
      
      // Fallback to basic keyword analysis for tech comfort
      const techKeywords = ['technology', 'software', 'computer', 'digital', 'app', 'online'];
      if (techKeywords.some(keyword => transcript.toLowerCase().includes(keyword))) {
        data.techComfortLevel = this.inferTechComfortLevel(transcript);
        confidenceSum += 0.6;
        fieldCount++;
      }
    }

    try {
      // Use enhanced AI free time analysis
      const freeTimeAnalysisService = new FreeTimeAnalysisService();
      const freeTimeResult = await freeTimeAnalysisService.analyzeFreeTimeActivities(transcript);
      
      if (freeTimeResult.confidence > 0.2) {
        data.freeTimeActivities = freeTimeResult.freeTimeActivities;
        metadata.freeTimeAnalysis = {
          sourceQuotes: freeTimeResult.sourceQuotes,
          summary: freeTimeResult.summary
        };
        confidenceSum += freeTimeResult.confidence;
        fieldCount++;
        
        SharedAnalysisLogger.info('Enhanced free time analysis completed', {
          confidence: freeTimeResult.confidence,
          quotesFound: freeTimeResult.sourceQuotes.length
        });
      }
    } catch (error) {
      SharedAnalysisLogger.error('Enhanced free time analysis failed', error);
    }

    try {
      // Use enhanced AI current reading analysis
      const currentReadingAnalysisService = new CurrentReadingAnalysisService();
      const currentReadingResult = await currentReadingAnalysisService.analyzeCurrentReading(transcript);
      
      if (currentReadingResult.confidence > 0.3) {
        data.currentReading = currentReadingResult.currentReading;
        metadata.currentReadingAnalysis = {
          sourceQuotes: currentReadingResult.sourceQuotes,
          summary: currentReadingResult.summary
        };
        confidenceSum += currentReadingResult.confidence;
        fieldCount++;
        
        SharedAnalysisLogger.info('Enhanced current reading analysis completed', {
          confidence: currentReadingResult.confidence,
          quotesFound: currentReadingResult.sourceQuotes.length
        });
      }
    } catch (error) {
      SharedAnalysisLogger.error('Enhanced current reading analysis failed', error);
    }

    return {
      data,
      overallConfidence: fieldCount > 0 ? confidenceSum / fieldCount : 0,
      metadata: Object.keys(metadata).length > 0 ? metadata : undefined
    };
  }

  private static async extractBusinessCoreFromTranscript(transcript: string): Promise<{
    data: Partial<BusinessCore>;
    overallConfidence: number;
  }> {
    const data: Partial<BusinessCore> = {};
    let confidenceSum = 0;
    let fieldCount = 0;

    // Extract industry type
    const industryKeywords = ['industry', 'business', 'company', 'service', 'construction', 'plumbing', 'electrical'];
    if (industryKeywords.some(keyword => transcript.toLowerCase().includes(keyword))) {
      data.industryType = this.inferIndustryFromTranscript(transcript);
      confidenceSum += 0.9;
      fieldCount++;
    }

    // Extract business description
    const businessKeywords = ['we do', 'business is', 'company provides', 'we offer', 'services include'];
    if (businessKeywords.some(keyword => transcript.toLowerCase().includes(keyword))) {
      data.businessDescription = this.extractSentencesWithKeywords(transcript, businessKeywords).join('. ');
      confidenceSum += 0.8;
      fieldCount++;
    }

    // Extract current challenges
    const challengeKeywords = ['challenge', 'problem', 'struggle', 'difficult', 'issue', 'hard to'];
    if (challengeKeywords.some(keyword => transcript.toLowerCase().includes(keyword))) {
      data.primaryClientTypes = this.extractSentencesWithKeywords(transcript, ['client', 'customer']).slice(0, 3);
      confidenceSum += 0.7;
      fieldCount++;
    }

    return {
      data,
      overallConfidence: fieldCount > 0 ? confidenceSum / fieldCount : 0
    };
  }

  private static async extractOperationalInsightsFromTranscript(transcript: string, customPrompt?: string): Promise<{
    data: Partial<OperationalInsights>;
    overallConfidence: number;
    metadata?: any;
  }> {
    try {
      // First, run specialized team structure analysis
      let teamStructureData: any = {};
      let busyImpactData: any = {};
      let teamStructureMetadata: any = {};
      let timeAllocationData: any = null;
      
      try {
        SharedAnalysisLogger.info('Running specialized team structure and busy impact analysis');
        const teamAnalysisService = new TeamStructureAnalysisService(0, transcript);
        const teamAnalysisResult = await teamAnalysisService.analyzeTeamStructureAndImpact();
        
        if (teamAnalysisResult.teamStructure.confidence > 0.3) {
          teamStructureData = {
            totalEmployees: teamAnalysisResult.teamStructure.totalEmployees,
            contractors: teamAnalysisResult.teamStructure.numberOfContractors,
            others: teamAnalysisResult.teamStructure.otherTeamDetails,
            remoteWorkArrangement: 'flexible' // Default fallback
          };
          
          teamStructureMetadata.teamStructureAnalysis = {
            confidence: teamAnalysisResult.teamStructure.confidence,
            evidence: teamAnalysisResult.teamStructure.evidence
          };
          
          SharedAnalysisLogger.info('Team structure analysis successful', {
            confidence: teamAnalysisResult.teamStructure.confidence,
            totalEmployees: teamAnalysisResult.teamStructure.totalEmployees,
            contractors: teamAnalysisResult.teamStructure.numberOfContractors
          });
        }
        
        if (teamAnalysisResult.busyImpact.confidence > 0.3) {
          busyImpactData = {
            quoteResponseTimes: {
              current: teamAnalysisResult.busyImpact.quoteResponseTime,
              desired: teamAnalysisResult.busyImpact.quoteResponseTime // Use same as current for now
            },
            jobUpdateFrequency: {
              current: teamAnalysisResult.busyImpact.jobUpdateFrequency,
              communicationMethod: 'email' // Default fallback
            },
            customerCommunication: {
              current: teamAnalysisResult.busyImpact.customerCommunicationQuality,
              challenges: []
            }
          };
          
          // Extract time allocation from busy impact data
          timeAllocationData = {
            adminWork: teamAnalysisResult.busyImpact.adminTimePercentage || 30,
            clientWork: teamAnalysisResult.busyImpact.clientTimePercentage || 40,
            businessDevelopment: teamAnalysisResult.busyImpact.businessDevPercentage || 20,
            other: teamAnalysisResult.busyImpact.otherTimePercentage || 10,
            confidence: teamAnalysisResult.busyImpact.confidence || 0.5,
            evidence: teamAnalysisResult.busyImpact.evidence || []
          };
          
          teamStructureMetadata.busyImpactAnalysis = {
            confidence: teamAnalysisResult.busyImpact.confidence,
            evidence: teamAnalysisResult.busyImpact.evidence
          };
          
          SharedAnalysisLogger.info('Busy impact analysis successful', {
            confidence: teamAnalysisResult.busyImpact.confidence,
            quoteResponse: teamAnalysisResult.busyImpact.quoteResponseTime,
            communicationQuality: teamAnalysisResult.busyImpact.customerCommunicationQuality
          });
        }
      } catch (teamAnalysisError) {
        SharedAnalysisLogger.error('Specialized team structure analysis failed, falling back to generic AI', teamAnalysisError);
      }

      // Use the enhanced AI analysis through Anthropic API for other operational insights
      const aiResponse = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': process.env.ANTHROPIC_API_KEY!,
          'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify({
          model: 'claude-3-5-sonnet-20241022',
          max_tokens: 4000,
          temperature: 0.1,
          messages: [{
            role: 'user',
            content: customPrompt || `Analyze this meeting transcript to extract operational insights. Return ONLY valid JSON with this exact structure:

{
  "currentChallenges": [
    {
      "challenge": "description of challenge",
      "impact": "high|medium|low",
      "urgency": "immediate|near-term|long-term",
      "category": "operational|technology|customer|growth|financial",
      "source": "transcript|sales_analysis|inferred"
    }
  ],
  "goals12Months": {
    "transcriptGoals": ["goal1", "goal2"],
    "suggestedGoals": [
      {
        "goal": "goal description",
        "category": "growth|efficiency|technology|team|revenue",
        "priority": "high|medium|low",
        "timeframe": "Q1|Q2|Q3|Q4|ongoing"
      }
    ]
  },
  "confidence": number_between_0_and_1
}

Focus on challenges and goals. Team structure and busy impact analysis will be handled separately.

Transcript: ${transcript}`
          }]
        })
      });

      if (!aiResponse.ok) {
        throw new Error(`AI API error: ${aiResponse.status}`);
      }

      const result = await aiResponse.json();
      const aiContent = result.content[0].text;
      
      // Parse the AI response
      const analysisData = JSON.parse(aiContent);
      
      return {
        data: {
          currentChallenges: analysisData.currentChallenges || [],
          top3PainPoints: analysisData.top3PainPoints || [],
          busyImpact: Object.keys(busyImpactData).length > 0 ? busyImpactData : (analysisData.busyImpact || {}),
          goals12Months: analysisData.goals12Months || {},
          teamStructure: Object.keys(teamStructureData).length > 0 ? teamStructureData : (analysisData.teamStructure || {}),
          timeAllocation: timeAllocationData
        },
        overallConfidence: analysisData.confidence || 0.7,
        metadata: {
          ...teamStructureMetadata,
          timeAllocationAnalysis: timeAllocationData ? {
            confidence: timeAllocationData.confidence,
            evidence: timeAllocationData.evidence
          } : undefined
        }
      };

    } catch (error) {
      SharedAnalysisLogger.error('AI operational insights analysis failed, falling back to keyword extraction', error);
      
      // Fallback to enhanced keyword extraction
      const data: Partial<OperationalInsights> = {};
      let confidenceSum = 0;
      let fieldCount = 0;

      // Extract current challenges with enhanced structure
      const challengeKeywords = ['challenge', 'problem', 'struggle', 'difficult', 'issue', 'pain point'];
      if (challengeKeywords.some(keyword => transcript.toLowerCase().includes(keyword))) {
        const challengeTexts = this.extractSentencesWithKeywords(transcript, challengeKeywords).slice(0, 5);
        data.currentChallenges = challengeTexts.map((challenge: string) => ({
          challenge: challenge,
          impact: 'medium' as const,
          urgency: 'near-term' as const,
          category: 'operational' as const,
          source: 'transcript' as const,
          specificExample: '',
          businessImpact: {
            growth: '',
            profitability: '',
            personalLife: ''
          },
          previousAttempts: ''
        }));
        
        // Extract top 3 pain points from challenges
        data.top3PainPoints = challengeTexts.slice(0, 3);
        
        confidenceSum += 0.6;
        fieldCount++;
      }

      // Extract goals with enhanced structure
      const goalKeywords = ['goal', 'want to', 'plan to', 'hoping to', 'next year', 'future'];
      if (goalKeywords.some(keyword => transcript.toLowerCase().includes(keyword))) {
        const goalTexts = this.extractSentencesWithKeywords(transcript, goalKeywords).slice(0, 3);
        data.goals12Months = {
          transcriptGoals: goalTexts,
          industryBenchmarkGoals: [],
          suggestedGoals: goalTexts.map((goal: string) => ({
            goal: goal,
            category: 'growth' as const,
            priority: 'medium' as const,
            timeframe: 'ongoing' as const,
            source: 'transcript' as const
          }))
        };
        confidenceSum += 0.5;
        fieldCount++;
      }

      return {
        data,
        overallConfidence: fieldCount > 0 ? confidenceSum / fieldCount : 0.3
      };
    }
  }

  private static async extractKeyTasksFromTranscript(
    transcript: string,
    prompt: string
  ): Promise<{
    keyTasks?: any[];
    coreOutcomes?: any[];
    workHours: string;
    workTimezone: string;
    overallConfidence: number;
  }> {
    try {
      const anthropic = new Anthropic({
        apiKey: process.env.ANTHROPIC_API_KEY,
      });

      const response = await anthropic.messages.create({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 3000,
        temperature: 0.1,
        messages: [{
          role: 'user',
          content: prompt
        }]
      });

      const responseText = response.content[0].type === 'text' ? response.content[0].text : '';
      
      // Use console.error to ensure it shows up in logs
      console.error('[AI TASK EXTRACTION] Raw AI Response:', {
        length: responseText.length,
        first1000: responseText.substring(0, 1000),
        last500: responseText.substring(Math.max(0, responseText.length - 500))
      });
      
      // More robust JSON extraction - handle various formats
      let cleanedText = responseText;
      
      // Remove markdown code blocks
      cleanedText = cleanedText.replace(/```json\s*/gi, '').replace(/```\s*/g, '');
      
      // Extract JSON if it's embedded in text - find first { to last }
      const firstBraceIndex = cleanedText.indexOf('{');
      if (firstBraceIndex !== -1) {
        // Find the matching closing brace by counting braces
        let braceCount = 0;
        let lastBraceIndex = -1;
        
        for (let i = firstBraceIndex; i < cleanedText.length; i++) {
          if (cleanedText[i] === '{') braceCount++;
          if (cleanedText[i] === '}') {
            braceCount--;
            if (braceCount === 0) {
              lastBraceIndex = i;
              break;
            }
          }
        }
        
        if (lastBraceIndex !== -1) {
          cleanedText = cleanedText.substring(firstBraceIndex, lastBraceIndex + 1);
          console.log('[AI TASK EXTRACTION] Extracted JSON from mixed content, length:', cleanedText.length);
        }
      }
      
      // Parse the JSON
      let parsed;
      try {
        parsed = JSON.parse(cleanedText);
      } catch (parseError) {
        // Log the full response for debugging
        SharedAnalysisLogger.error('JSON parsing failed, full response:', {
          error: parseError instanceof Error ? parseError.message : String(parseError),
          responseLength: cleanedText.length,
          first500Chars: cleanedText.substring(0, 500),
          last500Chars: cleanedText.substring(Math.max(0, cleanedText.length - 500)),
          hasOpenBrace: cleanedText.includes('{'),
          hasCloseBrace: cleanedText.includes('}'),
          positionOfError: 1602,
          charAtError: cleanedText.charAt(1602),
          contextAroundError: cleanedText.substring(1590, 1620)
        });
        
        // Try to fix common JSON issues
        cleanedText = cleanedText
          .replace(/,\s*}/g, '}') // Remove trailing commas
          .replace(/,\s*]/g, ']') // Remove trailing commas in arrays
          .replace(/'/g, '"'); // Replace single quotes with double quotes
          
        // Try again after fixes
        try {
          parsed = JSON.parse(cleanedText);
        } catch (secondError) {
          // If still failing, try to extract just the JSON object
          const jsonStartIndex = cleanedText.indexOf('{');
          const jsonEndIndex = cleanedText.lastIndexOf('}');
          
          if (jsonStartIndex !== -1 && jsonEndIndex !== -1 && jsonEndIndex > jsonStartIndex) {
            const jsonOnly = cleanedText.substring(jsonStartIndex, jsonEndIndex + 1);
            SharedAnalysisLogger.error('Attempting to extract JSON portion only', {
              extractedLength: jsonOnly.length,
              extractedPreview: jsonOnly.substring(0, 200)
            });
            parsed = JSON.parse(jsonOnly);
          } else {
            throw secondError;
          }
        }
      }
      
      // Process the coreOutcomes structure from AI response
      const coreOutcomes = parsed.coreOutcomes || [];
      
      // Also support legacy keyTasks format for backward compatibility
      const legacyKeyTasks = parsed.keyTasks || [];
      
      // If we have coreOutcomes, use them; otherwise fall back to legacy format
      if (coreOutcomes.length > 0) {
        return {
          coreOutcomes: coreOutcomes.map((outcome: any) => ({
            outcomeName: outcome.outcomeName || 'Unnamed Outcome',
            successExplanation: outcome.successExplanation || 'This outcome will improve business operations.',
            tasks: outcome.tasks || []
          })),
          workHours: parsed.workHours || '',
          workTimezone: parsed.workTimezone || '',
          overallConfidence: Math.min(Math.max(parsed.overallConfidence || 0.7, 0), 1)
        };
      } else {
        // Legacy fallback - convert flat keyTasks to coreOutcomes structure
        const keyTasks = legacyKeyTasks.map((task: any) => ({
          title: task.title || 'Untitled Task',
          description: task.description || 'Task description not provided. This task involves managing and coordinating various business activities to ensure smooth operations. Specific responsibilities and deliverables will be defined based on business requirements.',
          impactRating: Math.min(Math.max(task.impactRating || 5, 1), 10),
          effortRating: Math.min(Math.max(task.effortRating || 5, 1), 10),
          estimatedHours: Math.max(task.estimatedHours || 5, 1)
        }));

        return {
          keyTasks,
          coreOutcomes: [{
            outcomeName: 'General Business Tasks',
            successExplanation: 'These tasks will help improve overall business operations and efficiency.',
            tasks: keyTasks.map((task: any) => task.title)
          }],
          workHours: parsed.workHours || '',
          workTimezone: parsed.workTimezone || '',
          overallConfidence: Math.min(Math.max(parsed.overallConfidence || 0.7, 0), 1)
        };
      }
    } catch (error) {
      SharedAnalysisLogger.error('Failed to extract key tasks from transcript', {
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        hasApiKey: !!process.env.ANTHROPIC_API_KEY
      });
      
      // Return fallback with empty tasks
      return {
        keyTasks: [],
        workHours: '',
        workTimezone: '',
        overallConfidence: 0.3
      };
    }
  }

  private static async extractRoleObjectivesFromTranscript(
    transcript: string,
    previousData?: any
  ): Promise<{
    data: Partial<RoleObjectives>;
    overallConfidence: number;
  }> {
    const data: Partial<RoleObjectives> = {};
    let overallConfidence = 0.3;
    
    // Generate objectives based on challenges identified
    const challenges = previousData?.operationalInsights?.currentChallenges || [];
    if (challenges.length > 0) {
      data.coreObjectives = challenges.map((challengeObj: any) => {
        const challengeText = typeof challengeObj === 'string' ? challengeObj : challengeObj.challenge;
        return `Address ${challengeText.toLowerCase().replace(/[.!?]$/, '')}`;
      }).slice(0, 3);

      data.keyTasks = challenges.map((challengeObj: any) => {
        const challengeText = typeof challengeObj === 'string' ? challengeObj : challengeObj.challenge;
        return {
          title: `Resolve: ${challengeText.substring(0, 50)}...`,
          description: `Develop and implement solution for: ${challengeText}`,
          priority: 'high' as const,
          estimatedHours: 20
        };
      }).slice(0, 3);
      
      overallConfidence = 0.8;
    }

    // Try to extract work hours from transcript
    try {
      const workHoursService = new WorkHoursAnalysisService();
      const workHoursResult = await workHoursService.analyzeWorkHours(transcript);
      
      if (workHoursResult.confidence > 0.3 && workHoursResult.workHours) {
        data.talentWorkHours = workHoursResult.workHours;
        data.talentWorkTimezone = workHoursResult.workTimezone;
        
        SharedAnalysisLogger.info('Fallback: Work hours extracted', {
          confidence: workHoursResult.confidence,
          workHours: workHoursResult.workHours
        });
      }
    } catch (error) {
      SharedAnalysisLogger.warn('Fallback: Work hours extraction failed', { 
        error: error instanceof Error ? error.message : String(error) 
      });
    }

    return {
      data,
      overallConfidence
    };
  }

  // Utility methods
  private static extractFrequency(taskTitle: string): string {
    // Extract frequency from task title
    // Examples: "Within 5 Minutes", "Daily", "Weekly", "Real-time", "After Job Completion"
    const frequencyPatterns = [
      /Within \d+ (Minutes?|Hours?|Days?)/i,
      /Daily/i,
      /Weekly/i,
      /Monthly/i,
      /Real-time/i,
      /Immediately/i,
      /Every (Morning|Evening|Day|Week|Month)/i,
      /Twice (Daily|Weekly|Monthly)/i,
      /After (Each|Every) \w+/i
    ];
    
    for (const pattern of frequencyPatterns) {
      const match = taskTitle.match(pattern);
      if (match) {
        return match[0];
      }
    }
    
    return 'As Needed';
  }
  
  private static extractTool(taskTitle: string): string {
    // Extract tool/system from task title
    // Examples: "in Facebook Messenger", "in Spreadsheet", "in QuickBooks", "on Social Media"
    const toolPatterns = [
      /in ([A-Z]\w+(?:\s+\w+)*)/g,  // "in Simpro", "in Google Drive"
      /via ([A-Z]\w+(?:\s+\w+)*)/g, // "via SMS", "via Email"
      /on ([A-Z]\w+(?:\s+\w+)*)/g,  // "on Social Media", "on Google Business"
      /using ([A-Z]\w+(?:\s+\w+)*)/g // "using CRM System"
    ];
    
    for (const pattern of toolPatterns) {
      const matches = taskTitle.matchAll(pattern);
      for (const match of matches) {
        if (match[1]) {
          return match[1];
        }
      }
    }
    
    // Look for common tool names even without prepositions
    const commonTools = [
      'Facebook Messenger', 'WhatsApp', 'SMS', 'Email',
      'Spreadsheet', 'Excel', 'Google Sheets',
      'QuickBooks', 'Xero', 'MYOB',
      'CRM System', 'HubSpot', 'Salesforce', 'Pipedrive',
      'Calendar System', 'Google Calendar', 'Outlook',
      'Social Media', 'Instagram', 'Facebook', 'LinkedIn',
      'Google Drive', 'Dropbox', 'OneDrive',
      'Simpro', 'ServiceM8', 'Tradify',
      'Zendesk', 'Freshdesk', 'Help Scout'
    ];
    
    for (const tool of commonTools) {
      if (taskTitle.includes(tool)) {
        return tool;
      }
    }
    
    return 'Business System';
  }
  
  private static extractSentencesWithKeywords(text: string, keywords: string[]): string[] {
    const sentences = text.split(/[.!?]+/);
    return sentences
      .filter(sentence => 
        keywords.some(keyword => 
          sentence.toLowerCase().includes(keyword.toLowerCase())
        )
      )
      .map(s => s.trim())
      .filter(s => s.length > 10)
      .slice(0, 3);
  }

  private static inferTechComfortLevel(transcript: string): 'beginner' | 'intermediate' | 'advanced' | 'expert' {
    const text = transcript.toLowerCase();
    if (text.includes('not good with') || text.includes('struggle with technology')) return 'beginner';
    if (text.includes('pretty comfortable') || text.includes('use most apps')) return 'intermediate';
    if (text.includes('tech savvy') || text.includes('love technology')) return 'advanced';
    return 'intermediate'; // default
  }

  private static inferIndustryFromTranscript(transcript: string): string {
    const text = transcript.toLowerCase();
    if (text.includes('construct') || text.includes('build')) return 'Construction';
    if (text.includes('plumb') || text.includes('pipe')) return 'Plumbing';
    if (text.includes('electric') || text.includes('wire')) return 'Electrical Services';
    if (text.includes('market') || text.includes('advertis')) return 'Marketing';
    return 'General Business';
  }

  private static simpleHash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return hash.toString(36);
  }
}