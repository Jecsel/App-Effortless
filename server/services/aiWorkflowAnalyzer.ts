// AI-powered analysis service for 6-step shared analysis workflow
import Anthropic from "@anthropic-ai/sdk";
import { SharedAnalysisLogger, PerformanceMonitor } from "../utils/logger";
import { FeatureFlagManager, RateLimiter } from "../utils/featureFlags";
import { PassionAnalysisService } from "./passionAnalysisService";
import { PersonalityAnalysisService } from "./personalityAnalysisService";
import { TechComfortAnalysisService } from "./techComfortAnalysisService";
import { FreeTimeAnalysisService } from "./freeTimeAnalysisService";
import { CurrentReadingAnalysisService } from "./currentReadingAnalysisService";
import { WorkHoursAnalysisService } from "./workHoursAnalysisService";
import { TeamStructureAnalysisService } from "./teamStructureAnalysisService";
import {
  AIAnalysisContext,
  PersonalProfile,
  BusinessCore,
  OperationalInsights,
  RoleObjectives,
  KeyTasks,
} from "../../shared/types/sharedAnalysisWorkflow";
import { ImprovedObjectivesService } from "./improvedObjectivesService";
import { automationDebugLogger } from "./automationDebugLogger";

// Field-level metadata structure for UI display
interface FieldMetadata {
  aiModel: string;
  aiProvider: string;
  analysisPrompt: string;
  confidence: number;
  logicSummary: string;
  sourceQuotes: Array<{
    quote: string;
    timestamp?: string;
    reason: string;
  }>;
  analysisTimestamp: string;
}

interface StepMetadata {
  [fieldName: string]: FieldMetadata;
}

export class AIWorkflowAnalyzer {
  private static analysisCache = new Map<string, any>();

  // Helper function to create comprehensive field-level metadata
  private static extractComprehensiveMetadata(
    fieldName: string,
    confidence: number,
    sourceQuotes: Array<{
      quote: string;
      timestamp?: string;
      reason: string;
    }> = [],
    analysisPrompt?: string,
    aiModel: string = "claude-3-5-sonnet-20241022",
    aiProvider: string = "anthropic",
    logicSummary?: string,
  ): FieldMetadata {
    return {
      aiModel,
      aiProvider,
      analysisPrompt:
        analysisPrompt ||
        `Extract ${fieldName} information from the transcript using contextual analysis and keyword matching.`,
      confidence: Math.min(Math.max(confidence, 0), 1),
      logicSummary:
        logicSummary ||
        `Analyzed transcript to identify ${fieldName} through keyword extraction, context analysis, and AI-powered understanding of the conversation.`,
      sourceQuotes,
      analysisTimestamp: new Date().toISOString(),
    };
  }

  // Step 1: Personal Profile AI Analysis
  static async analyzePersonalProfile(context: AIAnalysisContext): Promise<{
      data: Partial<PersonalProfile>;
      metadata?: {
        step1: StepMetadata;
      };
      overallConfidence: number;
    }> 
  {
    const endTimer = automationDebugLogger.startTimer(
      "AIWorkflowAnalyzer",
      "analyzePersonalProfile",
    );

    if (
      !RateLimiter.canMakeCall(context.participantEmails?.[0] || "anonymous")
    ) {
      const error = new Error("Rate limit exceeded for AI analysis");
      automationDebugLogger.logError(
        "AIWorkflowAnalyzer",
        "analyzePersonalProfile",
        error,
        {
          participant: context.participantEmails?.[0] || "anonymous",
        },
      );
      throw error;
    }

    return PerformanceMonitor.measure(
      "ai_personal_profile_analysis",
      async () => {
        SharedAnalysisLogger.info(
          "Starting enhanced personal profile AI analysis",
          {
            participantCount: context.participantEmails.length,
            transcriptLength: context.meetingTranscript.length,
          },
        );

        try {
          automationDebugLogger.logAIAnalysis(
            "step1",
            "personal_profile_started",
            {
              meetingId: context.meetingId,
              participantCount: context.participantEmails.length,
              transcriptLength: context.meetingTranscript.length,
            },
          );

          // Use enhanced AI analysis that includes passion analysis with source quotes
          const analysis = await this.extractPersonalProfileFromTranscript(
            context.meetingTranscript,
          );

          SharedAnalysisLogger.aiAnalysis(
            1,
            Date.now(),
            analysis.overallConfidence,
            {
              fieldsExtracted: Object.keys(analysis.data).length,
              hasPassionAnalysis: !!analysis.metadata?.passionAnalysis,
              passionQuotesFound:
                analysis.metadata?.passionAnalysis?.sourceQuotes?.length || 0,
            },
          );

          endTimer();
          automationDebugLogger.logAIAnalysis(
            "step1",
            "personal_profile_completed",
            {
              meetingId: context.meetingId,
              fieldsExtracted: Object.keys(analysis.data).length,
              confidence: analysis.overallConfidence,
              hasPassionAnalysis: !!analysis.metadata?.passionAnalysis,
            },
          );

          return {
            data: analysis.data,
            metadata: {
              step1: analysis.metadata || {},
            },
            overallConfidence: analysis.overallConfidence,
          };
        } catch (error) {
          endTimer();
          SharedAnalysisLogger.error(
            "Enhanced personal profile AI analysis failed",
            error,
          );
          automationDebugLogger.logError(
            "AIWorkflowAnalyzer",
            "analyzePersonalProfile",
            error as Error,
            {
              meetingId: context.meetingId,
              participantEmails: context.participantEmails,
            },
          );
          throw error;
        }
      },
    );
  }

  // Step 2: Business Core AI Analysis
  static async analyzeBusinessCore(
    context: AIAnalysisContext,
    personalProfile?: Partial<PersonalProfile>,
  ): Promise<{
    data: Partial<BusinessCore>;
    metadata?: {
      step2: StepMetadata;
    };
    overallConfidence: number;
  }> {
    const endTimer = automationDebugLogger.startTimer(
      "AIWorkflowAnalyzer",
      "analyzeBusinessCore",
    );

    if (
      !RateLimiter.canMakeCall(context.participantEmails?.[0] || "anonymous")
    ) {
      const error = new Error("Rate limit exceeded for AI analysis");
      automationDebugLogger.logError(
        "AIWorkflowAnalyzer",
        "analyzeBusinessCore",
        error,
        {
          participant: context.participantEmails?.[0] || "anonymous",
        },
      );
      throw error;
    }

    return PerformanceMonitor.measure("ai_business_core_analysis", async () => {
      SharedAnalysisLogger.info(
        "Starting comprehensive business core AI analysis with orchestrator",
        {
          hasPersonalProfile: !!personalProfile,
          transcriptLength: context.meetingTranscript.length,
          meetingId: context.meetingId,
        },
      );

      automationDebugLogger.logAIAnalysis("step2", "business_core_started", {
        meetingId: context.meetingId,
        hasPersonalProfile: !!personalProfile,
        transcriptLength: context.meetingTranscript.length,
      });

      // Use the comprehensive Business Overview Orchestrator for multi-source analysis
      const { BusinessOverviewOrchestrator } = await import(
        "./businessOverviewOrchestrator"
      );

      try {
        const orchestratorResult =
          await BusinessOverviewOrchestrator.analyzeBusinessOverview(
            context.meetingId,
          );

        // Convert orchestrator result to AIWorkflowAnalyzer format
        const data: Partial<BusinessCore> = {
          website: orchestratorResult.website,
          industryType: orchestratorResult.industryType
            ? [orchestratorResult.industryType]
            : undefined,
          businessDescription: orchestratorResult.businessDescription,
          primaryClientTypes: orchestratorResult.primaryClientTypes,
          coreCompanyValues: orchestratorResult.coreCompanyValues,
          businessRunningLength: orchestratorResult.businessRunningLength,
          currentSoftwareTools: orchestratorResult.currentSoftwareTools,
          socialPages: orchestratorResult.socialPages,
        };

        SharedAnalysisLogger.aiAnalysis(
          2,
          Date.now(),
          orchestratorResult.analysisMetadata.combinedConfidence,
          {
            fieldsExtracted: Object.keys(data).filter(
              (key) => data[key as keyof BusinessCore],
            ).length,
            sources: orchestratorResult.analysisMetadata.sources.length,
            ghlConfidence: orchestratorResult.analysisMetadata.ghlConfidence,
            transcriptConfidence:
              orchestratorResult.analysisMetadata.transcriptConfidence,
            websiteConfidence:
              orchestratorResult.analysisMetadata.websiteConfidence,
            socialConfidence:
              orchestratorResult.analysisMetadata.socialConfidence,
          },
        );

        endTimer();
        automationDebugLogger.logAIAnalysis(
          "step2",
          "business_core_completed",
          {
            meetingId: context.meetingId,
            fieldsExtracted: Object.keys(data).filter(
              (key) => data[key as keyof BusinessCore],
            ).length,
            confidence: orchestratorResult.analysisMetadata.combinedConfidence,
            sources: orchestratorResult.analysisMetadata.sources.length,
          },
        );

        // Enhanced metadata with source quotes for ALL fields
        const step2Metadata: StepMetadata = {};

        if (data.website) {
          step2Metadata.website = this.extractComprehensiveMetadata(
            "website",
            data.website,
            orchestratorResult.analysisMetadata.websiteConfidence || 0.8,
            orchestratorResult.analysisMetadata.sources
              .filter((s) => s.includes("website"))
              .map((source) => ({
                quote: data.website || "",
                timestamp: new Date().toISOString(),
                reason: `Website identified from ${source}`,
              })),
            "Extract website URL from business information sources including transcript, GHL data, and web presence",
            "claude-3-5-sonnet-20241022",
            "anthropic",
            "Identified website through multiple sources including transcript analysis, business records, and web verification",
          );
        }

        if (data.industryType) {
          step2Metadata.industryType = this.extractComprehensiveMetadata(
            "industryType",
            data.industryType,
            orchestratorResult.analysisMetadata.combinedConfidence,
            orchestratorResult.analysisMetadata.sources
              .filter((s) => s.includes("transcript") || s.includes("ghl"))
              .map((source) => ({
                quote: Array.isArray(data.industryType)
                  ? data.industryType.join(", ")
                  : data.industryType || "",
                timestamp: new Date().toISOString(),
                reason: `Industry classification derived from ${source}`,
              })),
            "Determine the industry type and business sector from conversation context and business data",
            "claude-3-5-sonnet-20241022",
            "anthropic",
            "Analyzed business context, services mentioned, and client types to identify industry classification",
          );
        }

        if (data.businessDescription) {
          step2Metadata.businessDescription = this.extractComprehensiveMetadata(
            "businessDescription",
            data.businessDescription,
            orchestratorResult.analysisMetadata.transcriptConfidence || 0.8,
            [
              {
                quote:
                  data.businessDescription.substring(0, 200) +
                  (data.businessDescription.length > 200 ? "..." : ""),
                timestamp: new Date().toISOString(),
                reason:
                  "Business description synthesized from transcript analysis and business overview data",
              },
            ],
            "Generate comprehensive business description from transcript, website content, and business records",
            "claude-3-5-sonnet-20241022",
            "anthropic",
            "Synthesized business information from multiple sources to create comprehensive description",
          );
        }

        if (data.primaryClientTypes) {
          step2Metadata.primaryClientTypes = this.extractComprehensiveMetadata(
            "primaryClientTypes",
            data.primaryClientTypes,
            orchestratorResult.analysisMetadata.combinedConfidence,
            data.primaryClientTypes.slice(0, 3).map((clientType) => ({
              quote: clientType,
              timestamp: new Date().toISOString(),
              reason: "Client type identified from business analysis",
            })),
            "Extract primary client types and target market segments from conversation",
            "claude-3-5-sonnet-20241022",
            "anthropic",
            "Identified client segments from discussion of services, projects, and customer relationships",
          );
        }

        if (data.coreCompanyValues) {
          step2Metadata.coreCompanyValues = this.extractComprehensiveMetadata(
            "coreCompanyValues",
            data.coreCompanyValues,
            orchestratorResult.analysisMetadata.combinedConfidence,
            data.coreCompanyValues.slice(0, 3).map((value) => ({
              quote: value,
              timestamp: new Date().toISOString(),
              reason:
                "Company value identified from business philosophy discussion",
            })),
            "Extract core company values and cultural principles from conversation",
            "claude-3-5-sonnet-20241022",
            "anthropic",
            "Identified company values from discussion of business principles, priorities, and cultural elements",
          );
        }

        if (data.businessRunningLength) {
          step2Metadata.businessRunningLength =
            this.extractComprehensiveMetadata(
              "businessRunningLength",
              data.businessRunningLength,
              orchestratorResult.analysisMetadata.combinedConfidence,
              [
                {
                  quote: data.businessRunningLength,
                  timestamp: new Date().toISOString(),
                  reason:
                    "Business duration mentioned in conversation or inferred from context",
                },
              ],
              "Determine how long the business has been operating",
              "claude-3-5-sonnet-20241022",
              "anthropic",
              "Extracted business duration from mentions of founding year, years of experience, or business history",
            );
        }

        if (data.currentSoftwareTools) {
          step2Metadata.currentSoftwareTools =
            this.extractComprehensiveMetadata(
              "currentSoftwareTools",
              data.currentSoftwareTools,
              orchestratorResult.analysisMetadata.combinedConfidence,
              data.currentSoftwareTools.slice(0, 5).map((tool) => ({
                quote: tool,
                timestamp: new Date().toISOString(),
                reason: "Software tool mentioned as part of current tech stack",
              })),
              "Identify current software tools and technology stack used by the business",
              "claude-3-5-sonnet-20241022",
              "anthropic",
              "Extracted software tools from discussion of current systems, workflows, and technology challenges",
            );
        }

        return {
          data,
          metadata: {
            step2: step2Metadata,
          },
          overallConfidence:
            orchestratorResult.analysisMetadata.combinedConfidence,
        };
      } catch (error) {
        endTimer();
        automationDebugLogger.logError(
          "AIWorkflowAnalyzer",
          "analyzeBusinessCore",
          error as Error,
          {
            meetingId: context.meetingId,
            hasPersonalProfile: !!personalProfile,
          },
        );
        SharedAnalysisLogger.error(
          "Comprehensive business analysis failed, falling back to transcript-only",
          error,
        );

        // Fallback to transcript-only analysis if orchestrator fails
        const analysis = await this.extractBusinessCoreFromTranscript(
          context.meetingTranscript,
        );

        SharedAnalysisLogger.aiAnalysis(
          2,
          Date.now(),
          analysis.overallConfidence,
          {
            fieldsExtracted: Object.keys(analysis.data).length,
            fallback: true,
          },
        );

        return {
          data: analysis.data,
          metadata: {
            step2: analysis.metadata || {},
          },
          overallConfidence: analysis.overallConfidence,
        };
      }
    });
  }

  // Step 3: Operational Insights AI Analysis
  static async analyzeOperationalInsights(
    context: AIAnalysisContext,
    previousData?: {
      personalProfile?: Partial<PersonalProfile>;
      businessCore?: Partial<BusinessCore>;
    },
    salesAnalysisData?: any,
  ): Promise<{
    data: Partial<OperationalInsights>;
    metadata?: {
      step3: StepMetadata;
    };
    overallConfidence: number;
  }> {
    if (
      !RateLimiter.canMakeCall(context.participantEmails?.[0] || "anonymous")
    ) {
      throw new Error("Rate limit exceeded for AI analysis");
    }

    return PerformanceMonitor.measure(
      "ai_operational_insights_analysis",
      async () => {
        SharedAnalysisLogger.info(
          "Starting enhanced operational insights AI analysis",
          {
            hasPreviousData: !!previousData,
            hasSalesAnalysis: !!salesAnalysisData,
            transcriptLength: context.meetingTranscript.length,
            salesChallengesCount:
              salesAnalysisData?.currentChallenges?.length || 0,
          },
        );

        const enhancedPreviousData = {
          ...previousData,
          salesAnalysis: salesAnalysisData,
        };

        const prompt = this.buildOperationalInsightsPrompt(
          context,
          enhancedPreviousData,
        );
        const analysis = await this.extractOperationalInsightsFromTranscript(
          context.meetingTranscript,
          prompt,
        );

        // Enhance the current challenges with Sales Analysis data if available
        if (
          salesAnalysisData?.currentChallenges &&
          Array.isArray(salesAnalysisData.currentChallenges)
        ) {
          const salesChallenges = salesAnalysisData.currentChallenges.map(
            (challenge: string, index: number) => ({
              challenge: challenge,
              impact: "high",
              urgency: "immediate",
              category: this.categorizeChallengeFromText(challenge),
              source: "sales_analysis",
            }),
          );

          // Ensure we include ALL sales analysis challenges
          const existingChallenges = analysis.data.currentChallenges || [];
          const combinedChallenges = [
            ...salesChallenges,
            ...existingChallenges,
          ];

          analysis.data.currentChallenges = combinedChallenges;

          SharedAnalysisLogger.info(
            "Enhanced current challenges with sales analysis data",
            {
              salesChallengesAdded: salesChallenges.length,
              totalChallenges: combinedChallenges.length,
            },
          );
        }

        SharedAnalysisLogger.aiAnalysis(
          3,
          Date.now(),
          analysis.overallConfidence,
          {
            fieldsExtracted: Object.keys(analysis.data).length,
            enhancedWithSalesAnalysis: !!salesAnalysisData,
            totalChallenges: analysis.data.currentChallenges?.length || 0,
          },
        );

        // Build step3 field-level metadata
        const step3Metadata: StepMetadata = {};

        if (analysis.data.currentChallenges) {
          step3Metadata.currentChallenges = this.extractComprehensiveMetadata(
            "currentChallenges",
            analysis.data.currentChallenges,
            analysis.overallConfidence,
            analysis.metadata?.challengeQuotes || [],
            "Identify and categorize current business challenges and pain points",
            "claude-3-5-sonnet-20241022",
            "anthropic",
            "Extracted challenges from transcript and sales analysis data with impact and urgency ratings",
          );
        }

        if (analysis.data.goals12Months) {
          step3Metadata.goals12Months = this.extractComprehensiveMetadata(
            "goals12Months",
            analysis.data.goals12Months,
            analysis.overallConfidence,
            analysis.metadata?.goalsQuotes || [],
            "Extract 12-month business goals and objectives",
            "claude-3-5-sonnet-20241022",
            "anthropic",
            "Identified goals from transcript, industry benchmarks, and AI suggestions",
          );
        }

        if (analysis.data.teamStructure) {
          step3Metadata.teamStructure = this.extractComprehensiveMetadata(
            "teamStructure",
            analysis.data.teamStructure,
            analysis.metadata?.teamStructureAnalysis?.confidence || 0.7,
            analysis.metadata?.teamStructureAnalysis?.evidence || [],
            "Analyze team structure and organization",
            "claude-3-5-sonnet-20241022",
            "anthropic",
            "Determined team composition and remote work arrangements from conversation context",
          );
        }

        return {
          data: analysis.data,
          overallConfidence: analysis.overallConfidence,
          metadata: {
            step3: step3Metadata,
          },
        };
      },
    );
  }

  // Helper method to categorize challenges based on content
  private static categorizeChallengeFromText(challengeText: string): string {
    const lowerText = challengeText.toLowerCase();

    if (
      lowerText.includes("time") ||
      lowerText.includes("pricing") ||
      lowerText.includes("estimating") ||
      lowerText.includes("administrative")
    ) {
      return "operational";
    }
    if (
      lowerText.includes("technology") ||
      lowerText.includes("software") ||
      lowerText.includes("digital") ||
      lowerText.includes("system")
    ) {
      return "technology";
    }
    if (
      lowerText.includes("customer") ||
      lowerText.includes("client") ||
      lowerText.includes("communication")
    ) {
      return "customer";
    }
    if (
      lowerText.includes("growth") ||
      lowerText.includes("expansion") ||
      lowerText.includes("market")
    ) {
      return "growth";
    }
    if (
      lowerText.includes("cost") ||
      lowerText.includes("financial") ||
      lowerText.includes("budget") ||
      lowerText.includes("revenue")
    ) {
      return "financial";
    }

    return "operational"; // Default category
  }

  // Step 4: Enhanced Role Objectives AI Analysis
  static async analyzeRoleObjectives(
    context: AIAnalysisContext,
    allPreviousData?: {
      personalProfile?: Partial<PersonalProfile>;
      businessCore?: Partial<BusinessCore>;
      operationalInsights?: Partial<OperationalInsights>;
      salesAnalysis?: any; // Include sales analysis data
    },
  ): Promise<{
    data: Partial<RoleObjectives>;
    metadata?: {
      step4: StepMetadata;
    };
    overallConfidence: number;
  }> {
    if (
      !RateLimiter.canMakeCall(context.participantEmails?.[0] || "anonymous")
    ) {
      throw new Error("Rate limit exceeded for AI analysis");
    }

    return PerformanceMonitor.measure(
      "ai_role_objectives_analysis",
      async () => {
        SharedAnalysisLogger.info(
          "Starting enhanced role objectives AI analysis",
          {
            hasAllPreviousData: !!allPreviousData,
            transcriptLength: context.meetingTranscript.length,
            hasSalesAnalysis: !!allPreviousData?.salesAnalysis,
          },
        );

        try {
          // Use the improved objectives service for comprehensive analysis
          const improvedResult =
            await ImprovedObjectivesService.generateImprovedObjectives(
              context.meetingTranscript,
              allPreviousData?.personalProfile,
              allPreviousData?.businessCore,
              allPreviousData?.operationalInsights,
              allPreviousData?.salesAnalysis,
              context.meetingId,
            );

          // Convert to the enhanced format for UI display
          const coreObjectives = improvedResult.objectives.map((obj) => ({
            objective: obj.objective,
            metric: obj.metric,
            timebound: obj.timebound,
            dependencies: obj.dependencies || [],
            priority: obj.priority || "medium",
            category: obj.category || "operational",
          }));

          // Also create key tasks from objectives with impact/effort ratings
          const keyTasks = improvedResult.objectives
            .filter(
              (obj) =>
                obj.category === "operational" || obj.category === "technical",
            )
            // Removed .slice(0, 3) to allow all operational/technical objectives through
            .map((obj, index) => {
              // Convert priority to impact/effort ratings for delegation scoring
              const priority = obj.priority || "medium";
              const impactRating =
                priority === "high" ? 8 : priority === "medium" ? 6 : 4;
              const effortRating = 3; // Default low effort for delegation readiness

              return {
                title: `Implement: ${obj.objective.substring(0, 50)}...`,
                description: `${obj.metric}. Target: ${obj.timebound}`,
                impactRating,
                effortRating,
                estimatedHours: 20,
                // Keep legacy priority for backward compatibility
                priority: priority,
              };
            });

          // Analyze work hours from transcript
          let workHoursData: Partial<RoleObjectives> = {};
          let workHoursMetadata: any = {};

          try {
            const workHoursService = new WorkHoursAnalysisService();
            const workHoursResult = await workHoursService.analyzeWorkHours(
              context.meetingTranscript,
            );

            if (workHoursResult.confidence > 0.3 && workHoursResult.workHours) {
              workHoursData = {
                talentWorkHours: workHoursResult.workHours,
                talentWorkTimezone: workHoursResult.workTimezone,
              };
              workHoursMetadata = {
                workHoursAnalysis: {
                  confidence: workHoursResult.confidence,
                  sourceQuotes: workHoursResult.sourceQuotes,
                  summary: workHoursResult.summary,
                },
              };

              SharedAnalysisLogger.info("Work hours analysis completed", {
                confidence: workHoursResult.confidence,
                workHoursFound: !!workHoursResult.workHours,
                timezoneFound: !!workHoursResult.workTimezone,
              });
            }
          } catch (error) {
            SharedAnalysisLogger.error("Work hours analysis failed", error);
          }

          SharedAnalysisLogger.aiAnalysis(
            4,
            Date.now(),
            improvedResult.confidence,
            {
              fieldsExtracted: 2 + (workHoursData.talentWorkHours ? 1 : 0),
              totalObjectives: improvedResult.objectives.length,
              improvedAnalysis: true,
              hasWorkHours: !!workHoursData.talentWorkHours,
            },
          );

          console.log(
            `[AI Analyzer] Generated ${keyTasks.length} key tasks and ${coreObjectives.length} core objectives`,
          );

          // Build step4 field-level metadata
          const step4Metadata: StepMetadata = {};

          if (coreObjectives.length > 0) {
            step4Metadata.coreObjectives = this.extractComprehensiveMetadata(
              "coreObjectives",
              coreObjectives,
              improvedResult.confidence,
              improvedResult.metadata?.sourceQuotes || [],
              "Generate strategic objectives based on business analysis",
              "claude-3-5-sonnet-20241022",
              "anthropic",
              "Created SMART objectives aligned with business challenges and opportunities",
            );
          }

          if (workHoursData.talentWorkHours) {
            step4Metadata.talentWorkHours = this.extractComprehensiveMetadata(
              "talentWorkHours",
              workHoursData.talentWorkHours,
              workHoursMetadata.workHoursAnalysis?.confidence || 0.7,
              workHoursMetadata.workHoursAnalysis?.sourceQuotes || [],
              "Extract work hours and availability from conversation",
              "claude-3-5-sonnet-20241022",
              "anthropic",
              workHoursMetadata.workHoursAnalysis?.summary ||
                "Identified work schedule from transcript",
            );
          }

          return {
            data: {
              coreObjectives,
              keyTasks,
              ...workHoursData,
            },
            metadata: {
              step4: step4Metadata,
            },
            overallConfidence: improvedResult.confidence,
          };
        } catch (error) {
          SharedAnalysisLogger.error(
            "Enhanced role objectives analysis failed, falling back to basic analysis",
            error,
          );

          // Fallback to original analysis
          const fallbackAnalysis =
            await this.extractRoleObjectivesFromTranscript(
              context.meetingTranscript,
              allPreviousData,
            );

          return {
            data: fallbackAnalysis.data,
            metadata: {
              step4: fallbackAnalysis.metadata || {},
            },
            overallConfidence: fallbackAnalysis.overallConfidence,
          };
        }
      },
    );
  }

  // Step 5: Key Tasks AI Analysis
  static async analyzeKeyTasks(
    context: AIAnalysisContext,
    allPreviousData?: {
      personalProfile?: Partial<PersonalProfile>;
      businessCore?: Partial<BusinessCore>;
      operationalInsights?: Partial<OperationalInsights>;
      roleObjectives?: Partial<RoleObjectives>;
    },
  ): Promise<{
    data: Partial<KeyTasks>;
    metadata?: {
      step5: StepMetadata;
    };
    overallConfidence: number;
  }> {
    if (
      !RateLimiter.canMakeCall(context.participantEmails?.[0] || "anonymous")
    ) {
      throw new Error("Rate limit exceeded for AI analysis");
    }

    return PerformanceMonitor.measure("ai_key_tasks_analysis", async () => {
      SharedAnalysisLogger.info("Starting AI key tasks analysis", {
        hasAllPreviousData: !!allPreviousData,
        transcriptLength: context.meetingTranscript.length,
        hasRoleObjectives: !!allPreviousData?.roleObjectives,
      });

      try {
        // Count the number of objectives to generate matching outcomes
        const objectives =
          allPreviousData?.roleObjectives?.coreObjectives || [];
        const objectivesCount = objectives.length > 0 ? objectives.length : 3; // Only default to 3 if no objectives provided

        // Build context-aware prompt for task analysis
        const prompt = this.buildKeyTasksPrompt(
          context,
          allPreviousData,
          objectivesCount,
        );

        // Analyze transcript to extract key tasks organized by outcomes
        const analysis = await this.extractKeyTasksFromTranscript(
          context.meetingTranscript,
          prompt,
        );

        // Transform the outcome-based structure into enhanced tasks with all necessary fields
        let allTasks: any[] = [];
        let coreOutcomes = analysis.coreOutcomes || [];

        // Enforce that coreOutcomes matches objectives count and names
        if (objectives.length > 0) {
          // Ensure we have exactly the right number of outcomes
          while (coreOutcomes.length < objectives.length) {
            // Add missing outcomes with empty tasks
            coreOutcomes.push({
              outcomeName: objectives[coreOutcomes.length],
              successExplanation: "Tasks for this objective will be defined.",
              tasks: [],
            });
          }

          // Trim excess outcomes if too many
          if (coreOutcomes.length > objectives.length) {
            coreOutcomes = coreOutcomes.slice(0, objectives.length);
          }

          // Replace outcome names with actual objective text
          coreOutcomes = coreOutcomes.map((outcome: any, index: number) => ({
            ...outcome,
            outcomeName: objectives[index], // Use the actual objective text
          }));
        }

        // Process each outcome and its tasks
        coreOutcomes.forEach((outcome: any, outcomeIndex: number) => {
          const tasks = outcome.tasks || [];
          tasks.forEach((taskTitle: string, taskIndex: number) => {
            // Parse the task title to extract components
            // Format: "Verb Noun Tool Frequency" e.g., "Respond to Leads in Facebook Messenger Within 5 Minutes"
            const impactRating = Math.max(10 - outcomeIndex * 2, 5);
            const effortRating =
              taskTitle.includes("Within 5 Minutes") ||
              taskTitle.includes("Real-time")
                ? 6
                : taskTitle.includes("Daily")
                  ? 4
                  : taskTitle.includes("Weekly")
                    ? 3
                    : 5;

            const task: any = {
              title: taskTitle,
              description: `Part of outcome: ${outcome.outcomeName}. ${outcome.successExplanation}`,
              outcome: outcome.outcomeName,
              outcomeExplanation: outcome.successExplanation,
              // Assign impact based on outcome priority (first outcome = highest priority)
              impactRating: impactRating,
              // Effort rating based on task complexity (inferred from frequency)
              effortRating: effortRating,
              // Estimated hours based on frequency
              estimatedHours:
                taskTitle.includes("Daily") || taskTitle.includes("Twice Daily")
                  ? 10
                  : taskTitle.includes("Weekly")
                    ? 3
                    : taskTitle.includes("Real-time") ||
                        taskTitle.includes("Within")
                      ? 15
                      : 5,
              frequency: this.extractFrequency(taskTitle),
              tool: this.extractTool(taskTitle),
              // Calculate delegation score
              delegationScore: impactRating - effortRating,
            };

            allTasks.push(task);
          });
        });

        // Sort by delegation readiness (highest score first)
        allTasks.sort(
          (a: any, b: any) => b.delegationScore - a.delegationScore,
        );

        SharedAnalysisLogger.aiAnalysis(
          5,
          Date.now(),
          analysis.overallConfidence || 0.8,
          {
            outcomesIdentified: coreOutcomes.length,
            totalTasksExtracted: allTasks.length,
            averageImpact:
              allTasks.length > 0
                ? allTasks.reduce(
                    (sum: number, t: any) => sum + t.impactRating,
                    0,
                  ) / allTasks.length
                : 0,
            averageEffort:
              allTasks.length > 0
                ? allTasks.reduce(
                    (sum: number, t: any) => sum + t.effortRating,
                    0,
                  ) / allTasks.length
                : 0,
          },
        );

        // Build step5 field-level metadata
        const step5Metadata: StepMetadata = {};

        // Use metadata from analysis if available
        const analysisMetadata = analysis.metadata || {};

        if (allTasks.length > 0) {
          step5Metadata.keyTasks = this.extractComprehensiveMetadata(
            "keyTasks",
            allTasks,
            analysis.overallConfidence || 0.8,
            allTasks.slice(0, 5).map((task: any) => ({
              quote: task.title,
              timestamp: new Date().toISOString(),
              reason: `Task identified for outcome: ${task.outcome}. Impact: ${task.impactRating}/10, Effort: ${task.effortRating}/10`,
            })),
            prompt ||
              "Generate actionable tasks with impact and effort ratings based on business analysis",
            "claude-3-5-sonnet-20241022",
            "anthropic",
            "Created detailed task list with delegation scores based on objectives and outcomes",
          );
        }

        if (coreOutcomes.length > 0) {
          step5Metadata.coreOutcomes = this.extractComprehensiveMetadata(
            "coreOutcomes",
            coreOutcomes,
            analysis.overallConfidence || 0.8,
            coreOutcomes.slice(0, 3).map((outcome: any) => ({
              quote: outcome.outcomeName,
              timestamp: new Date().toISOString(),
              reason:
                outcome.successExplanation ||
                "Key outcome for business success",
            })),
            prompt ||
              "Define key business outcomes and success metrics from objectives",
            "claude-3-5-sonnet-20241022",
            "anthropic",
            "Aligned outcomes with objectives and defined specific tasks for achievement",
          );
        }

        if (analysis.workHours) {
          step5Metadata.talentWorkHours = this.extractComprehensiveMetadata(
            "talentWorkHours",
            analysis.workHours,
            analysis.overallConfidence || 0.7,
            [],
            "Extract work hours availability from conversation",
            "claude-3-5-sonnet-20241022",
            "anthropic",
            "Identified work schedule and availability preferences",
          );
        }

        // Merge any metadata from the analysis extraction
        Object.keys(analysisMetadata).forEach((key) => {
          if (!step5Metadata[key]) {
            step5Metadata[key] = analysisMetadata[key];
          }
        });

        return {
          data: {
            keyTasks: allTasks,
            coreOutcomes: coreOutcomes as any[], // Return as array for dynamic outcomes
            talentWorkHours: analysis.workHours,
            talentWorkTimezone: analysis.workTimezone,
          },
          metadata: {
            step5: step5Metadata,
          },
          overallConfidence: analysis.overallConfidence || 0.8,
        };
      } catch (error) {
        SharedAnalysisLogger.error("AI key tasks analysis failed", {
          error: error instanceof Error ? error.message : String(error),
        });
        throw error;
      }
    });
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

  static generateCacheKey(
    transcript: string,
    step: number,
    context?: any,
  ): string {
    const transcriptHash = this.simpleHash(transcript);
    const contextHash = context ? this.simpleHash(JSON.stringify(context)) : "";
    return `step_${step}_${transcriptHash}_${contextHash}`;
  }

  // Private helper methods for AI prompt building
  private static buildPersonalProfilePrompt(
    context: AIAnalysisContext,
  ): string {
    return `
      Analyze the following meeting transcript to extract personal profile information about the main client/prospect:
      
      Meeting Duration: ${context.meetingDuration} minutes
      Participants: ${context.participantEmails.join(", ")}
      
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
    personalProfile?: Partial<PersonalProfile>,
  ): string {
    const profileContext = personalProfile
      ? `
      Known personal profile:
      ${JSON.stringify(personalProfile, null, 2)}
    `
      : "";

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
    previousData?: any,
    objectivesCount?: number,
  ): string {
    const personalContext = previousData?.personalProfile
      ? `
      PERSONAL PROFILE CONTEXT:
      - Tech Comfort: ${previousData.personalProfile.techComfortLevel || "Not specified"}
      - Personality: ${previousData.personalProfile.personality || "Not specified"}
    `
      : "";

    const businessContext = previousData?.businessCore
      ? `
      BUSINESS CONTEXT:
      - Industry: ${previousData.businessCore.industryType || "Not specified"}
      - Business Description: ${previousData.businessCore.businessDescription || "Not specified"}
      - Current Tools: ${previousData.businessCore.currentSoftwareTools?.join(", ") || "Not specified"}
    `
      : "";

    const challengesContext = previousData?.operationalInsights
      ?.currentChallenges
      ? `
      IDENTIFIED CHALLENGES:
      ${previousData.operationalInsights.currentChallenges
        .map(
          (challenge: any, index: number) =>
            `${index + 1}. ${typeof challenge === "string" ? challenge : challenge.challenge}`,
        )
        .join("\n      ")}
    `
      : "";

    const objectives = previousData?.roleObjectives?.coreObjectives || [];
    const actualObjectivesCount = objectives.length || objectivesCount || 3;

    const objectivesContext =
      objectives.length > 0
        ? `
      ROLE OBJECTIVES (${actualObjectivesCount} objectives):
      ${objectives
        .map(
          (obj: any, index: number) =>
            `${index + 1}. ${typeof obj === "string" ? obj : obj.objective || obj.text || obj.description || obj}`,
        )
        .join("\n      ")}
    `
        : "";

    return `
      You are analyzing a business consultation transcript to identify critical tasks organized by core role outcomes.

      ${personalContext}
      ${businessContext}
      ${challengesContext}
      ${objectivesContext}

      TRANSCRIPT TO ANALYZE:
      ${context.meetingTranscript}

      ## Step by step instruction:
      Step 1: Identify EXACTLY ${actualObjectivesCount} core role outcomes from the conversation
      Step 2: Generate EXACTLY 16 critical tasks total that directly contribute to achieving these outcomes
      Step 3: Distribute the 16 tasks across the ${actualObjectivesCount} outcomes (aim for 3-4 tasks per outcome, but some can have more or fewer as appropriate)
      Step 4: Write a brief explanation of how these tasks overcome challenges and ensure success
      Step 5: Format each task in "Verb Noun Tool Frequency" structure
      Step 6: Organize everything under clear headings following the template

      ## Instruction:
      Analyze the conversation to identify EXACTLY 16 critical tasks organized by ${actualObjectivesCount} core role outcomes. You MUST generate a total of 16 tasks distributed across these outcomes. For each outcome, explain how the listed tasks will ensure success and address key challenges.

      Structure the output as follows:

      For each Core Role Outcome:
      - State the outcome as a clear heading
      - Provide a brief explanation (1-2 sentences) of how the tasks below will achieve this outcome and overcome typical challenges
      - List specific tasks in "Verb Noun Tool Frequency" format

      ## Task Format Examples:
      - "Respond to Leads in Facebook Messenger Within 5 Minutes"
      - "Update Job Status in Spreadsheet Daily"
      - "Schedule Appointments in Calendar System Real-time"
      - "Generate Invoices in QuickBooks After Job Completion"
      - "Post Content on Social Media Weekly"

      ## Focus on tasks that:
      - Have direct causal relationships to the outcome
      - Are specific and measurable
      - Include the tool/system used when applicable
      - Specify timing or frequency
      - Would guarantee success if done consistently

      Group related tasks under their corresponding outcome rather than listing all tasks together.

      ## Template:

      Core Role Outcomes & Critical Tasks (16 tasks total)

      [Outcome 1 Name]
      How these tasks ensure success: [Brief explanation of how consistent execution of these tasks achieves the outcome and addresses challenges]
      - [Task 1 in Verb Noun Tool Frequency format]
      - [Task 2 in Verb Noun Tool Frequency format]
      - [Task 3 in Verb Noun Tool Frequency format]
      - [Task 4 in Verb Noun Tool Frequency format] (if needed for proper distribution)

      [Outcome 2 Name]
      How these tasks ensure success: [Brief explanation]
      - [Task 1 in Verb Noun Tool Frequency format]
      - [Task 2 in Verb Noun Tool Frequency format]
      - [Task 3 in Verb Noun Tool Frequency format]
      - [Task 4 in Verb Noun Tool Frequency format] (if needed for proper distribution)

      [Outcome 3 Name]
      How these tasks ensure success: [Brief explanation]
      - [Task 1 in Verb Noun Tool Frequency format]
      - [Task 2 in Verb Noun Tool Frequency format]
      - [Task 3 in Verb Noun Tool Frequency format]
      - [Task 4 in Verb Noun Tool Frequency format] (if needed for proper distribution)

      [Outcome 4 Name] (if applicable)
      How these tasks ensure success: [Brief explanation]
      - [Task 1 in Verb Noun Tool Frequency format]
      - [Task 2 in Verb Noun Tool Frequency format]
      - [Task 3 in Verb Noun Tool Frequency format]
      - [Task 4 in Verb Noun Tool Frequency format] (if needed for proper distribution)

      [Outcome 5 Name] (if applicable)
      How these tasks ensure success: [Brief explanation]
      - [Task 1 in Verb Noun Tool Frequency format]
      - [Task 2 in Verb Noun Tool Frequency format]
      - [Task 3 in Verb Noun Tool Frequency format]
      - [Task 4 in Verb Noun Tool Frequency format] (if needed for proper distribution)

      ## OUTPUT STRUCTURE (JSON):
      Return ONLY the following JSON structure with EXACTLY ${actualObjectivesCount} core outcomes and EXACTLY 16 tasks total distributed across them.
      Each outcome MUST have these exact property names:
      - outcomeName: string (the outcome title)
      - successExplanation: string (1-2 sentences explaining how tasks ensure success)
      - tasks: string[] (array of tasks, each MUST follow "Verb Noun Tool Frequency" format)
      
      IMPORTANT: The total number of tasks across all outcomes MUST equal 16. Distribute them appropriately (3-4 per outcome on average).

      ${
        objectives.length > 0
          ? `
      IMPORTANT: Use the ${actualObjectivesCount} Role Objectives listed above as the outcome names for your coreOutcomes array.
      Map each objective to a corresponding outcome in the same order.
      `
          : ""
      }

      {
        "coreOutcomes": [
          {
            "outcomeName": "${objectives[0] ? (typeof objectives[0] === "string" ? objectives[0] : objectives[0].objective || objectives[0].text || objectives[0].description || "Outcome 1") : "[Clear, action-oriented outcome name]"}",
            "successExplanation": "[How these tasks overcome challenges and ensure success]",
            "tasks": [
              "[Task in Verb Noun Tool Frequency format]",
              "[Task in Verb Noun Tool Frequency format]",
              "[Task in Verb Noun Tool Frequency format]",
              "[Additional tasks as needed to reach 16 total]"
            ]
          },
          {
            "outcomeName": "[Clear, action-oriented outcome name]",
            "successExplanation": "[How these tasks overcome challenges and ensure success]",
            "tasks": [
              "[Task in Verb Noun Tool Frequency format]",
              "[Task in Verb Noun Tool Frequency format]",
              "[Task in Verb Noun Tool Frequency format]",
              "[Additional tasks as needed to reach 16 total]"
            ]
          },
          {
            "outcomeName": "[Clear, action-oriented outcome name]",
            "successExplanation": "[How these tasks overcome challenges and ensure success]",
            "tasks": [
              "[Task in Verb Noun Tool Frequency format]",
              "[Task in Verb Noun Tool Frequency format]",
              "[Task in Verb Noun Tool Frequency format]",
              "[Additional tasks as needed to reach 16 total]"
            ]
          }
        ],
        "totalTaskCount": 16,
        "workHours": "Preferred work hours if mentioned",
        "workTimezone": "Timezone if mentioned",
        "overallConfidence": 0.8
      }

      ## CRITICAL REQUIREMENTS:
      1. Identify EXACTLY ${actualObjectivesCount} core role outcomes based on the conversation
      2. Generate EXACTLY 16 critical tasks total across all outcomes
      3. Distribute the 16 tasks appropriately (aim for 3-4 tasks per outcome, but adjust as needed)
      4. Every task MUST follow "Verb Noun Tool Frequency" format
      5. Success explanations must reference specific challenges from the conversation
      6. Group related tasks under their corresponding outcome
      7. Ensure tasks have direct causal relationships to their outcome
      8. Include timing/frequency for EVERY task (Within X Minutes/Hours, Daily, Weekly, Real-time, etc.)
      9. Base outcomes and tasks on transcript content, supplemented with industry standards if needed
      10. MANDATORY: Total task count across ALL outcomes must equal exactly 16
    `;
  }

  private static buildOperationalInsightsPrompt(
    context: AIAnalysisContext,
    previousData?: any,
  ): string {
    const personalContext = previousData?.personalProfile
      ? `
      PERSONAL PROFILE CONTEXT:
      - Name: ${previousData.personalProfile.fullName || "Not specified"}
      - Tech Comfort: ${previousData.personalProfile.techComfortLevel || "Not specified"}
      - Personality: ${previousData.personalProfile.personality || "Not specified"}
    `
      : "";

    const businessContext = previousData?.businessCore
      ? `
      BUSINESS CONTEXT:
      - Industry: ${previousData.businessCore.industryType || "Not specified"}
      - Business Description: ${previousData.businessCore.businessDescription || "Not specified"}
      - Running Since: ${previousData.businessCore.businessRunningLength || "Not specified"}
      - Current Tools: ${previousData.businessCore.currentSoftwareTools?.join(", ") || "Not specified"}
      - Company Values: ${previousData.businessCore.coreCompanyValues?.join(", ") || "Not specified"}
    `
      : "";

    // Include Sales Analysis Modal data as PRIMARY source for challenges
    const salesAnalysisContext = previousData?.salesAnalysis
      ? `
      🎯 SALES ANALYSIS MODAL DATA (PRIMARY SOURCE - USE THESE FIRST):
      Current Challenges from Sales Analysis:
      ${
        previousData.salesAnalysis.currentChallenges
          ?.map(
            (challenge: string, index: number) =>
              `${index + 1}. ${challenge} [Source: Sales Analysis Modal - HIGH PRIORITY]`,
          )
          .join("\n      ") || "None identified"
      }
      
      Company Values: ${previousData.salesAnalysis.companyValues?.join(", ") || "Not specified"}
      Role Specifications: ${previousData.salesAnalysis.roleSpecifications ? JSON.stringify(previousData.salesAnalysis.roleSpecifications, null, 2) : "Not specified"}
      
      ⭐ CRITICAL: Include ALL Sales Analysis challenges in your response with source="sales_analysis"
      ⭐ Transform each Sales Analysis challenge into proper structured format with:
         - challenge: [challenge text]
         - impact: "high" (assume high impact for all sales analysis challenges)
         - urgency: "immediate" (assume immediate for all sales analysis challenges)
         - category: [determine from challenge content]
         - source: "sales_analysis"
    `
      : "";

    const industryType = previousData?.businessCore?.industryType || "";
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

    if (
      industry.includes("infrastructure") ||
      industry.includes("water") ||
      industry.includes("construction")
    ) {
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
    } else if (
      industry.includes("technology") ||
      industry.includes("software") ||
      industry.includes("it")
    ) {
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
    } else if (
      industry.includes("consulting") ||
      industry.includes("professional services")
    ) {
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
    allPreviousData?: any,
  ): string {
    const fullContext = allPreviousData
      ? `
      Complete analysis context:
      ${JSON.stringify(allPreviousData, null, 2)}
    `
      : "";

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
  private static async extractPersonalProfileFromTranscript(
    transcript: string,
  ): Promise<{
    data: Partial<PersonalProfile>;
    overallConfidence: number;
    metadata?: StepMetadata;
  }> {
    const data: Partial<PersonalProfile> = {};
    let confidenceSum = 0;
    let fieldCount = 0;
    const metadata: StepMetadata = {};

    try {
      // Use enhanced AI passion analysis
      const passionAnalysisService = new PassionAnalysisService();
      const passionResult =
        await passionAnalysisService.analyzePassionsAndInterests(transcript);

      if (passionResult.confidence > 0.3) {
        data.passions = passionResult.passions;
        metadata.passions = this.extractComprehensiveMetadata(
          "passions",
          passionResult.passions,
          passionResult.confidence,
          passionResult.sourceQuotes.map((q: any) => ({
            quote: q.quote,
            timestamp: q.timestamp,
            reason: q.reason,
          })),
          passionResult.analysisPrompt ||
            "Identify personal passions and interests from conversation",
          passionResult.aiModel || "claude-3-5-sonnet-20241022",
          passionResult.aiProvider || "anthropic",
          passionResult.summary,
        );
        confidenceSum += passionResult.confidence;
        fieldCount++;

        SharedAnalysisLogger.info("Enhanced passion analysis completed", {
          confidence: passionResult.confidence,
          quotesFound: passionResult.sourceQuotes.length,
        });
      }
    } catch (error) {
      SharedAnalysisLogger.error(
        "Enhanced passion analysis failed, falling back to basic",
        error,
      );

      // Fallback to improved keyword analysis for passions
      const passionKeywords = [
        "love",
        "enjoy",
        "passionate",
        "hobby",
        "interest",
        "like to",
        "excited about",
        "care about",
        "important to me",
        "spend time",
        "free time",
        "fun",
        "favorite",
      ];

      if (
        passionKeywords.some((keyword) =>
          transcript.toLowerCase().includes(keyword),
        )
      ) {
        const extractedPassions = this.extractSentencesWithKeywords(
          transcript,
          passionKeywords,
        );

        // Only set passions if we actually extracted meaningful sentences
        if (extractedPassions.length > 0) {
          // Join with proper punctuation and clean up
          let passionsText = extractedPassions
            .map((sentence) => {
              // Remove redundant phrases and clean up
              return sentence
                .replace(/^(I |We |You |They |He |She |It )?/i, "")
                .replace(/\s+/g, " ")
                .trim();
            })
            .filter((s) => s.length > 0)
            .join(". ");

          // Add period at end if missing
          if (passionsText && !passionsText.endsWith(".")) {
            passionsText += ".";
          }

          // Only set if we have meaningful content
          if (passionsText && passionsText.length > 10) {
            data.passions = passionsText;
            confidenceSum += 0.5;
            fieldCount++;
            SharedAnalysisLogger.info("Fallback passion extraction succeeded", {
              extractedLength: passionsText.length,
            });
          } else {
            SharedAnalysisLogger.warn(
              "Fallback passion extraction produced no meaningful content",
            );
          }
        }
      }
    }

    try {
      // Use enhanced AI personality analysis
      const personalityAnalysisService = new PersonalityAnalysisService();
      const personalityResult =
        await personalityAnalysisService.analyzePersonalityAndCommunication(
          transcript,
        );

      if (personalityResult.confidence > 0.3) {
        data.personality = personalityResult.personality;
        metadata.personality = this.extractComprehensiveMetadata(
          "personality",
          personalityResult.personality,
          personalityResult.confidence,
          personalityResult.sourceQuotes.map((q: any) => ({
            quote: q.quote,
            timestamp: q.timestamp,
            reason: q.reason,
          })),
          personalityResult.analysisPrompt ||
            "Analyze personality traits and communication style",
          personalityResult.aiModel || "claude-3-5-sonnet-20241022",
          personalityResult.aiProvider || "anthropic",
          personalityResult.summary,
        );
        confidenceSum += personalityResult.confidence;
        fieldCount++;

        SharedAnalysisLogger.info("Enhanced personality analysis completed", {
          confidence: personalityResult.confidence,
          quotesFound: personalityResult.sourceQuotes.length,
        });
      }
    } catch (error) {
      SharedAnalysisLogger.error(
        "Enhanced personality analysis failed, falling back to basic",
        error,
      );

      // Fallback to basic keyword analysis for personality traits
      const personalityKeywords = [
        "personality",
        "approach",
        "style",
        "prefer",
        "usually",
        "always",
      ];
      if (
        personalityKeywords.some((keyword) =>
          transcript.toLowerCase().includes(keyword),
        )
      ) {
        data.personality = this.extractSentencesWithKeywords(
          transcript,
          personalityKeywords,
        ).join(". ");
        confidenceSum += 0.7;
        fieldCount++;
      }
    }

    try {
      // Use enhanced AI tech comfort analysis
      const techComfortAnalysisService = new TechComfortAnalysisService();
      const techComfortResult =
        await techComfortAnalysisService.analyzeTechComfort(transcript);

      if (techComfortResult.confidence > 0.3) {
        data.techComfortLevel = techComfortResult.techComfortLevel as
          | "beginner"
          | "intermediate"
          | "advanced"
          | "expert";
        metadata.techComfortLevel = this.extractComprehensiveMetadata(
          "techComfortLevel",
          techComfortResult.techComfortLevel,
          techComfortResult.confidence,
          techComfortResult.sourceQuotes.map((q: any) => ({
            quote: q.quote,
            timestamp: q.timestamp,
            reason: q.reason,
          })),
          (techComfortResult as any).analysisPrompt ||
            "Assess technology comfort level and digital proficiency",
          (techComfortResult as any).aiModel || "claude-3-5-sonnet-20241022",
          (techComfortResult as any).aiProvider || "anthropic",
          techComfortResult.summary,
        );
        confidenceSum += techComfortResult.confidence;
        fieldCount++;

        SharedAnalysisLogger.info("Enhanced tech comfort analysis completed", {
          confidence: techComfortResult.confidence,
          quotesFound: techComfortResult.sourceQuotes.length,
          techLevel: techComfortResult.techComfortLevel,
        });
      }
    } catch (error) {
      SharedAnalysisLogger.error(
        "Enhanced tech comfort analysis failed, falling back to basic",
        error,
      );

      // Fallback to basic keyword analysis for tech comfort
      const techKeywords = [
        "technology",
        "software",
        "computer",
        "digital",
        "app",
        "online",
      ];
      if (
        techKeywords.some((keyword) =>
          transcript.toLowerCase().includes(keyword),
        )
      ) {
        data.techComfortLevel = this.inferTechComfortLevel(transcript);
        confidenceSum += 0.6;
        fieldCount++;
      }
    }

    try {
      // Use enhanced AI free time analysis
      const freeTimeAnalysisService = new FreeTimeAnalysisService();
      const freeTimeResult =
        await freeTimeAnalysisService.analyzeFreeTimeActivities(transcript);

      if (freeTimeResult.confidence > 0.2) {
        data.freeTimeActivities = freeTimeResult.freeTimeActivities;
        metadata.freeTimeActivities = this.extractComprehensiveMetadata(
          "freeTimeActivities",
          freeTimeResult.freeTimeActivities,
          freeTimeResult.confidence,
          freeTimeResult.sourceQuotes.map((q: any) => ({
            quote: q.quote,
            timestamp: q.timestamp,
            reason: q.reason,
          })),
          (freeTimeResult as any).analysisPrompt ||
            "Extract free time activities and hobbies",
          (freeTimeResult as any).aiModel || "claude-3-5-sonnet-20241022",
          (freeTimeResult as any).aiProvider || "anthropic",
          freeTimeResult.summary,
        );
        confidenceSum += freeTimeResult.confidence;
        fieldCount++;

        SharedAnalysisLogger.info("Enhanced free time analysis completed", {
          confidence: freeTimeResult.confidence,
          quotesFound: freeTimeResult.sourceQuotes.length,
        });
      }
    } catch (error) {
      SharedAnalysisLogger.error("Enhanced free time analysis failed", error);
    }

    try {
      // Use enhanced AI current reading analysis
      const currentReadingAnalysisService = new CurrentReadingAnalysisService();
      const currentReadingResult =
        await currentReadingAnalysisService.analyzeCurrentReading(transcript);

      if (currentReadingResult.confidence > 0.3) {
        data.currentReading = currentReadingResult.currentReading;
        metadata.currentReading = this.extractComprehensiveMetadata(
          "currentReading",
          currentReadingResult.currentReading,
          currentReadingResult.confidence,
          currentReadingResult.sourceQuotes.map((q: any) => ({
            quote: q.quote,
            timestamp: q.timestamp,
            reason: q.reason,
          })),
          (currentReadingResult as any).analysisPrompt ||
            "Identify current reading materials and learning resources",
          (currentReadingResult as any).aiModel || "claude-3-5-sonnet-20241022",
          (currentReadingResult as any).aiProvider || "anthropic",
          currentReadingResult.summary,
        );
        confidenceSum += currentReadingResult.confidence;
        fieldCount++;

        SharedAnalysisLogger.info(
          "Enhanced current reading analysis completed",
          {
            confidence: currentReadingResult.confidence,
            quotesFound: currentReadingResult.sourceQuotes.length,
          },
        );
      }
    } catch (error) {
      SharedAnalysisLogger.error(
        "Enhanced current reading analysis failed",
        error,
      );
    }

    // Add metadata for fallback extracted fields
    if (data.passions && !metadata.passions) {
      metadata.passions = this.extractComprehensiveMetadata(
        "passions",
        data.passions,
        0.5,
        [],
        "Extract passions using keyword-based fallback analysis",
        "keyword-extraction",
        "internal",
        "Fallback keyword extraction for passions when AI analysis fails",
      );
    }

    if (data.personality && !metadata.personality) {
      metadata.personality = this.extractComprehensiveMetadata(
        "personality",
        data.personality,
        0.7,
        [],
        "Extract personality traits using keyword analysis",
        "keyword-extraction",
        "internal",
        "Fallback keyword extraction for personality traits",
      );
    }

    if (data.techComfortLevel && !metadata.techComfortLevel) {
      metadata.techComfortLevel = this.extractComprehensiveMetadata(
        "techComfortLevel",
        data.techComfortLevel,
        0.6,
        [],
        "Infer technology comfort level from conversation context",
        "keyword-extraction",
        "internal",
        "Fallback inference of tech comfort based on keyword patterns",
      );
    }

    return {
      data,
      overallConfidence: fieldCount > 0 ? confidenceSum / fieldCount : 0,
      metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
    };
  }

  private static async extractBusinessCoreFromTranscript(
    transcript: string,
  ): Promise<{
    data: Partial<BusinessCore>;
    overallConfidence: number;
    metadata?: StepMetadata;
  }> {
    const data: Partial<BusinessCore> = {};
    const metadata: StepMetadata = {};
    let confidenceSum = 0;
    let fieldCount = 0;

    // Extract industry type
    const industryKeywords = [
      "industry",
      "business",
      "company",
      "service",
      "construction",
      "plumbing",
      "electrical",
    ];
    if (
      industryKeywords.some((keyword) =>
        transcript.toLowerCase().includes(keyword),
      )
    ) {
      const industryType = this.inferIndustryFromTranscript(transcript);
      data.industryType = [industryType];
      metadata.industryType = this.extractComprehensiveMetadata(
        "industryType",
        industryType,
        0.9,
        [],
        "Identify industry type using keyword-based fallback analysis",
        "keyword-extraction",
        "internal",
        "Fallback industry identification through keyword matching and context analysis",
      );
      confidenceSum += 0.9;
      fieldCount++;
    }

    // Extract business description
    const businessKeywords = [
      "we do",
      "business is",
      "company provides",
      "we offer",
      "services include",
    ];
    if (
      businessKeywords.some((keyword) =>
        transcript.toLowerCase().includes(keyword),
      )
    ) {
      const businessDescription = this.extractSentencesWithKeywords(
        transcript,
        businessKeywords,
      ).join(". ");
      data.businessDescription = businessDescription;
      metadata.businessDescription = this.extractComprehensiveMetadata(
        "businessDescription",
        businessDescription,
        0.8,
        this.extractSentencesWithKeywords(transcript, businessKeywords).map(
          (sentence) => ({
            quote: sentence,
            reason: "Contains business description keywords",
          }),
        ),
        "Extract business description using keyword-based analysis",
        "keyword-extraction",
        "internal",
        "Fallback extraction of business description through keyword matching",
      );
      confidenceSum += 0.8;
      fieldCount++;
    }

    // Extract primary client types
    const clientKeywords = ["client", "customer", "work with", "serve", "help"];
    if (
      clientKeywords.some((keyword) =>
        transcript.toLowerCase().includes(keyword),
      )
    ) {
      const primaryClientTypes = this.extractSentencesWithKeywords(transcript, [
        "client",
        "customer",
      ]).slice(0, 3);
      data.primaryClientTypes = primaryClientTypes;
      metadata.primaryClientTypes = this.extractComprehensiveMetadata(
        "primaryClientTypes",
        primaryClientTypes,
        0.7,
        primaryClientTypes.map((client) => ({
          quote: client,
          reason: "Mentions client or customer types",
        })),
        "Extract primary client types from conversation",
        "keyword-extraction",
        "internal",
        "Fallback identification of client types through keyword analysis",
      );
      confidenceSum += 0.7;
      fieldCount++;
    }

    return {
      data,
      overallConfidence: fieldCount > 0 ? confidenceSum / fieldCount : 0,
      metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
    };
  }

  private static async extractOperationalInsightsFromTranscript(
    transcript: string,
    customPrompt?: string,
  ): Promise<{
    data: Partial<OperationalInsights>;
    overallConfidence: number;
    metadata?: StepMetadata;
  }> {
    try {
      // First, run specialized team structure analysis
      const metadata: StepMetadata = {};
      let teamStructureData: any = {};
      let busyImpactData: any = {};
      let timeAllocationData: any = null;

      try {
        SharedAnalysisLogger.info(
          "Running specialized team structure and busy impact analysis",
        );
        const teamAnalysisService = new TeamStructureAnalysisService(
          0,
          transcript,
        );
        const teamAnalysisResult =
          await teamAnalysisService.analyzeTeamStructureAndImpact();

        if (teamAnalysisResult.teamStructure.confidence > 0.3) {
          teamStructureData = {
            totalEmployees: teamAnalysisResult.teamStructure.totalEmployees,
            otherTeamDetails: teamAnalysisResult.teamStructure.otherTeamDetails,
            remoteWorkArrangement: "flexible", // Default fallback
          };

          metadata.teamStructure = this.extractComprehensiveMetadata(
            "teamStructure",
            teamStructureData,
            teamAnalysisResult.teamStructure.confidence,
            teamAnalysisResult.teamStructure.evidence.map((e: any) => ({
              quote: e.quote || e,
              reason: "Team structure evidence from transcript",
            })),
            "Analyze team structure and organization from conversation",
            "claude-3-5-sonnet-20241022",
            "anthropic",
            "Extracted team composition, remote work arrangements, and organizational structure",
          );

          SharedAnalysisLogger.info("Team structure analysis successful", {
            confidence: teamAnalysisResult.teamStructure.confidence,
            totalEmployees: teamAnalysisResult.teamStructure.totalEmployees,
            otherTeamDetails: teamAnalysisResult.teamStructure.otherTeamDetails,
          });
        }

        if (teamAnalysisResult.busyImpact.confidence > 0.3) {
          busyImpactData = {
            quoteResponseTimes: {
              current: teamAnalysisResult.busyImpact.quoteResponseTime,
              desired: teamAnalysisResult.busyImpact.quoteResponseTime, // Use same as current for now
            },
            jobUpdateFrequency: {
              current: teamAnalysisResult.busyImpact.jobUpdateFrequency,
              communicationMethod: "email", // Default fallback
            },
            customerCommunication: {
              current:
                teamAnalysisResult.busyImpact.customerCommunicationQuality,
              challenges: [],
            },
          };

          // Set default time allocation data (not available from busy impact)
          timeAllocationData = {
            adminWork: 30,
            clientWork: 40,
            businessDevelopment: 20,
            other: 10,
            confidence: teamAnalysisResult.busyImpact.confidence || 0.5,
            evidence: teamAnalysisResult.busyImpact.evidence || [],
          };

          metadata.busyImpact = this.extractComprehensiveMetadata(
            "busyImpact",
            busyImpactData,
            teamAnalysisResult.busyImpact.confidence,
            teamAnalysisResult.busyImpact.evidence.map((e: any) => ({
              quote: e.quote || e,
              reason: "Business impact and operational bottleneck evidence",
            })),
            "Assess business impact and operational efficiency",
            "claude-3-5-sonnet-20241022",
            "anthropic",
            "Analyzed quote response times, job update frequency, and customer communication patterns",
          );

          SharedAnalysisLogger.info("Busy impact analysis successful", {
            confidence: teamAnalysisResult.busyImpact.confidence,
            quoteResponse: teamAnalysisResult.busyImpact.quoteResponseTime,
            communicationQuality:
              teamAnalysisResult.busyImpact.customerCommunicationQuality,
          });
        }
      } catch (teamAnalysisError) {
        SharedAnalysisLogger.error(
          "Specialized team structure analysis failed, falling back to generic AI",
          teamAnalysisError,
        );
      }

      // Use the enhanced AI analysis through Anthropic API for other operational insights
      const aiResponse = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": process.env.ANTHROPIC_API_KEY!,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: "claude-3-5-sonnet-20241022",
          max_tokens: 4000,
          temperature: 0.1,
          messages: [
            {
              role: "user",
              content:
                customPrompt ||
                `Analyze this meeting transcript to extract operational insights. Return ONLY valid JSON with this exact structure:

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

Transcript: ${transcript}`,
            },
          ],
        }),
      });

      if (!aiResponse.ok) {
        throw new Error(`AI API error: ${aiResponse.status}`);
      }

      const result = await aiResponse.json();
      const aiContent = result.content[0].text;

      // Parse the AI response
      const analysisData = JSON.parse(aiContent);

      // Add metadata for AI-extracted fields
      if (
        analysisData.currentChallenges &&
        analysisData.currentChallenges.length > 0
      ) {
        metadata.currentChallenges = this.extractComprehensiveMetadata(
          "currentChallenges",
          analysisData.currentChallenges,
          analysisData.confidence || 0.7,
          analysisData.currentChallenges.slice(0, 3).map((c: any) => ({
            quote: c.challenge || c,
            reason: `Challenge identified: ${c.category || "operational"} - ${c.urgency || "near-term"}`,
          })),
          customPrompt || "Identify and categorize current business challenges",
          "claude-3-5-sonnet-20241022",
          "anthropic",
          "AI-powered extraction of business challenges with impact and urgency assessment",
        );
      }

      if (analysisData.goals12Months) {
        metadata.goals12Months = this.extractComprehensiveMetadata(
          "goals12Months",
          analysisData.goals12Months,
          analysisData.confidence || 0.7,
          (analysisData.goals12Months.transcriptGoals || []).map(
            (g: string) => ({
              quote: g,
              reason: "Goal mentioned in transcript",
            }),
          ),
          "Extract 12-month business goals and objectives",
          "claude-3-5-sonnet-20241022",
          "anthropic",
          "Extracted transcript goals and generated AI-suggested goals aligned with business needs",
        );
      }

      if (timeAllocationData) {
        metadata.timeAllocation = this.extractComprehensiveMetadata(
          "timeAllocation",
          timeAllocationData,
          timeAllocationData.confidence,
          timeAllocationData.evidence || [],
          "Analyze time allocation across business activities",
          "claude-3-5-sonnet-20241022",
          "anthropic",
          "Time allocation analysis across admin work, client work, and business development",
        );
      }

      return {
        data: {
          currentChallenges: analysisData.currentChallenges || [],
          top3PainPoints: analysisData.top3PainPoints || [],
          busyImpact:
            Object.keys(busyImpactData).length > 0
              ? busyImpactData
              : analysisData.busyImpact || {},
          goals12Months: analysisData.goals12Months || {},
          teamStructure:
            Object.keys(teamStructureData).length > 0
              ? teamStructureData
              : analysisData.teamStructure || {},
          timeAllocation: timeAllocationData,
        },
        overallConfidence: analysisData.confidence || 0.7,
        metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
      };
    } catch (error) {
      SharedAnalysisLogger.error(
        "AI operational insights analysis failed, falling back to keyword extraction",
        error,
      );

      // Fallback to enhanced keyword extraction
      const data: Partial<OperationalInsights> = {};
      let confidenceSum = 0;
      let fieldCount = 0;

      // Extract current challenges with enhanced structure
      const challengeKeywords = [
        "challenge",
        "problem",
        "struggle",
        "difficult",
        "issue",
        "pain point",
      ];
      if (
        challengeKeywords.some((keyword) =>
          transcript.toLowerCase().includes(keyword),
        )
      ) {
        const challengeTexts = this.extractSentencesWithKeywords(
          transcript,
          challengeKeywords,
        ).slice(0, 5);
        data.currentChallenges = challengeTexts.map((challenge: string) => ({
          challenge: challenge,
          impact: "medium" as const,
          urgency: "near-term" as const,
          category: "operational" as const,
          source: "transcript" as const,
          specificExample: "",
          businessImpact: {
            growth: "",
            profitability: "",
            personalLife: "",
          },
          previousAttempts: "",
        }));

        // Extract top 3 pain points from challenges
        data.top3PainPoints = challengeTexts.slice(0, 3);

        confidenceSum += 0.6;
        fieldCount++;
      }

      // Extract goals with enhanced structure
      const goalKeywords = [
        "goal",
        "want to",
        "plan to",
        "hoping to",
        "next year",
        "future",
      ];
      if (
        goalKeywords.some((keyword) =>
          transcript.toLowerCase().includes(keyword),
        )
      ) {
        const goalTexts = this.extractSentencesWithKeywords(
          transcript,
          goalKeywords,
        ).slice(0, 3);
        data.goals12Months = {
          transcriptGoals: goalTexts,
          industryBenchmarkGoals: [],
          suggestedGoals: goalTexts.map((goal: string) => ({
            goal: goal,
            category: "growth" as const,
            priority: "medium" as const,
            timeframe: "ongoing" as const,
            source: "transcript" as const,
          })),
        };
        confidenceSum += 0.5;
        fieldCount++;
      }

      // Add fallback metadata for extracted fields
      const fallbackMetadata: StepMetadata = {};

      if (data.currentChallenges && data.currentChallenges.length > 0) {
        fallbackMetadata.currentChallenges = this.extractComprehensiveMetadata(
          "currentChallenges",
          data.currentChallenges,
          0.6,
          data.currentChallenges.slice(0, 3).map((c: any) => ({
            quote: typeof c === "string" ? c : c.challenge,
            reason: "Challenge keyword found in transcript",
          })),
          "Extract challenges using keyword-based fallback analysis",
          "keyword-extraction",
          "internal",
          "Fallback extraction of challenges through keyword matching",
        );
      }

      if (data.goals12Months) {
        fallbackMetadata.goals12Months = this.extractComprehensiveMetadata(
          "goals12Months",
          data.goals12Months,
          0.5,
          (data.goals12Months.transcriptGoals || []).map((g: string) => ({
            quote: g,
            reason: "Goal keyword found in transcript",
          })),
          "Extract goals using keyword-based fallback analysis",
          "keyword-extraction",
          "internal",
          "Fallback extraction of goals through keyword matching",
        );
      }

      return {
        data,
        overallConfidence: fieldCount > 0 ? confidenceSum / fieldCount : 0.3,
        metadata:
          Object.keys(fallbackMetadata).length > 0
            ? fallbackMetadata
            : undefined,
      };
    }
  }

  private static async extractKeyTasksFromTranscript(
    transcript: string,
    prompt: string,
  ): Promise<{
    keyTasks?: any[];
    coreOutcomes?: any[];
    workHours: string;
    workTimezone: string;
    overallConfidence: number;
    metadata?: StepMetadata;
  }> {
    try {
      const anthropic = new Anthropic({
        apiKey: process.env.ANTHROPIC_API_KEY,
      });

      const response = await anthropic.messages.create({
        model: "claude-3-5-sonnet-20241022",
        max_tokens: 3000,
        temperature: 0.1,
        messages: [
          {
            role: "user",
            content: prompt,
          },
        ],
      });

      const responseText =
        response.content[0].type === "text" ? response.content[0].text : "";

      // Use console.error to ensure it shows up in logs
      console.error("[AI TASK EXTRACTION] Raw AI Response:", {
        length: responseText.length,
        first1000: responseText.substring(0, 1000),
        last500: responseText.substring(Math.max(0, responseText.length - 500)),
      });

      // More robust JSON extraction - handle various formats
      let cleanedText = responseText;

      // Remove markdown code blocks
      cleanedText = cleanedText
        .replace(/```json\s*/gi, "")
        .replace(/```\s*/g, "");

      // Extract JSON if it's embedded in text - find first { to last }
      const firstBraceIndex = cleanedText.indexOf("{");
      if (firstBraceIndex !== -1) {
        // Find the matching closing brace by counting braces
        let braceCount = 0;
        let lastBraceIndex = -1;

        for (let i = firstBraceIndex; i < cleanedText.length; i++) {
          if (cleanedText[i] === "{") braceCount++;
          if (cleanedText[i] === "}") {
            braceCount--;
            if (braceCount === 0) {
              lastBraceIndex = i;
              break;
            }
          }
        }

        if (lastBraceIndex !== -1) {
          cleanedText = cleanedText.substring(
            firstBraceIndex,
            lastBraceIndex + 1,
          );
          console.log(
            "[AI TASK EXTRACTION] Extracted JSON from mixed content, length:",
            cleanedText.length,
          );
        }
      }

      // Parse the JSON
      let parsed;
      try {
        parsed = JSON.parse(cleanedText);
      } catch (parseError) {
        // Log the full response for debugging
        SharedAnalysisLogger.error("JSON parsing failed, full response:", {
          error:
            parseError instanceof Error
              ? parseError.message
              : String(parseError),
          responseLength: cleanedText.length,
          first500Chars: cleanedText.substring(0, 500),
          last500Chars: cleanedText.substring(
            Math.max(0, cleanedText.length - 500),
          ),
          hasOpenBrace: cleanedText.includes("{"),
          hasCloseBrace: cleanedText.includes("}"),
          positionOfError: 1602,
          charAtError: cleanedText.charAt(1602),
          contextAroundError: cleanedText.substring(1590, 1620),
        });

        // Try to fix common JSON issues
        cleanedText = cleanedText
          .replace(/,\s*}/g, "}") // Remove trailing commas
          .replace(/,\s*]/g, "]") // Remove trailing commas in arrays
          .replace(/'/g, '"'); // Replace single quotes with double quotes

        // Try again after fixes
        try {
          parsed = JSON.parse(cleanedText);
        } catch (secondError) {
          // If still failing, try to extract just the JSON object
          const jsonStartIndex = cleanedText.indexOf("{");
          const jsonEndIndex = cleanedText.lastIndexOf("}");

          if (
            jsonStartIndex !== -1 &&
            jsonEndIndex !== -1 &&
            jsonEndIndex > jsonStartIndex
          ) {
            const jsonOnly = cleanedText.substring(
              jsonStartIndex,
              jsonEndIndex + 1,
            );
            SharedAnalysisLogger.error(
              "Attempting to extract JSON portion only",
              {
                extractedLength: jsonOnly.length,
                extractedPreview: jsonOnly.substring(0, 200),
              },
            );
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
        const metadata: StepMetadata = {};

        // Add metadata for core outcomes
        metadata.coreOutcomes = this.extractComprehensiveMetadata(
          "coreOutcomes",
          coreOutcomes,
          Math.min(Math.max(parsed.overallConfidence || 0.7, 0), 1),
          coreOutcomes.slice(0, 3).map((outcome: any) => ({
            quote: outcome.outcomeName || "Outcome from analysis",
            timestamp: new Date().toISOString(),
            reason:
              outcome.successExplanation ||
              "Key outcome identified from business priorities",
          })),
          prompt ||
            "Analyze key business outcomes and success metrics from transcript",
          "claude-3-5-sonnet-20241022",
          "anthropic",
          "Extracted core business outcomes and success criteria through AI analysis",
        );

        if (parsed.workHours) {
          metadata.workHours = this.extractComprehensiveMetadata(
            "workHours",
            parsed.workHours,
            parsed.overallConfidence || 0.7,
            [],
            "Determine work hours from conversation",
            "claude-3-5-sonnet-20241022",
            "anthropic",
            "Extracted work schedule from discussion",
          );
        }

        return {
          coreOutcomes: coreOutcomes.map((outcome: any) => ({
            outcomeName: outcome.outcomeName || "Unnamed Outcome",
            successExplanation:
              outcome.successExplanation ||
              "This outcome will improve business operations.",
            tasks: outcome.tasks || [],
          })),
          workHours: parsed.workHours || "",
          workTimezone: parsed.workTimezone || "",
          overallConfidence: Math.min(
            Math.max(parsed.overallConfidence || 0.7, 0),
            1,
          ),
          metadata,
        };
      } else {
        // Legacy fallback - convert flat keyTasks to coreOutcomes structure
        const keyTasks = legacyKeyTasks.map((task: any) => ({
          title: task.title || "Untitled Task",
          description:
            task.description ||
            "Task description not provided. This task involves managing and coordinating various business activities to ensure smooth operations. Specific responsibilities and deliverables will be defined based on business requirements.",
          impactRating: Math.min(Math.max(task.impactRating || 5, 1), 10),
          effortRating: Math.min(Math.max(task.effortRating || 5, 1), 10),
          estimatedHours: Math.max(task.estimatedHours || 5, 1),
        }));

        const metadata: StepMetadata = {};

        // Add metadata for key tasks
        if (keyTasks.length > 0) {
          metadata.keyTasks = this.extractComprehensiveMetadata(
            "keyTasks",
            keyTasks,
            Math.min(Math.max(parsed.overallConfidence || 0.7, 0), 1),
            keyTasks.slice(0, 3).map((task: any) => ({
              quote: task.title || "Task identified",
              timestamp: new Date().toISOString(),
              reason: task.description || "Key task for business improvement",
            })),
            prompt ||
              "Extract key tasks and priorities from business discussion",
            "claude-3-5-sonnet-20241022",
            "anthropic",
            "Identified critical tasks based on business needs and strategic priorities",
          );
        }

        return {
          keyTasks,
          coreOutcomes: [
            {
              outcomeName: "General Business Tasks",
              successExplanation:
                "These tasks will help improve overall business operations and efficiency.",
              tasks: keyTasks.map((task: any) => task.title),
            },
          ],
          workHours: parsed.workHours || "",
          workTimezone: parsed.workTimezone || "",
          overallConfidence: Math.min(
            Math.max(parsed.overallConfidence || 0.7, 0),
            1,
          ),
          metadata,
        };
      }
    } catch (error) {
      SharedAnalysisLogger.error(
        "Failed to extract key tasks from transcript",
        {
          error: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined,
          hasApiKey: !!process.env.ANTHROPIC_API_KEY,
        },
      );

      // Return fallback with empty tasks
      return {
        keyTasks: [],
        workHours: "",
        workTimezone: "",
        overallConfidence: 0.3,
        metadata: {},
      };
    }
  }

  private static async extractRoleObjectivesFromTranscript(
    transcript: string,
    previousData?: any,
  ): Promise<{
    data: Partial<RoleObjectives>;
    overallConfidence: number;
    metadata?: StepMetadata;
  }> {
    const data: Partial<RoleObjectives> = {};
    const metadata: StepMetadata = {};
    let overallConfidence = 0.3;

    // Generate objectives based on challenges identified
    const challenges =
      previousData?.operationalInsights?.currentChallenges || [];
    if (challenges.length > 0) {
      data.coreObjectives = challenges
        .map((challengeObj: any) => {
          const challengeText =
            typeof challengeObj === "string"
              ? challengeObj
              : challengeObj.challenge;
          return `Address ${challengeText.toLowerCase().replace(/[.!?]$/, "")}`;
        })
        .slice(0, 3);

      // Add metadata for core objectives
      if (data.coreObjectives) {
        metadata.coreObjectives = this.extractComprehensiveMetadata(
          "coreObjectives",
          data.coreObjectives,
          0.8,
          data.coreObjectives.map((objective: string) => ({
            quote: objective,
            timestamp: new Date().toISOString(),
            reason:
              "Objective generated from identified challenge in transcript",
          })),
          "Generate core objectives based on identified business challenges and goals",
          "claude-3-5-sonnet-20241022",
          "anthropic",
          "Derived objectives from analysis of business challenges and strategic priorities",
        );
      }

      data.keyTasks = challenges
        .map((challengeObj: any) => {
          const challengeText =
            typeof challengeObj === "string"
              ? challengeObj
              : challengeObj.challenge;
          return {
            title: `Resolve: ${challengeText.substring(0, 50)}...`,
            description: `Develop and implement solution for: ${challengeText}`,
            priority: "high" as const,
            estimatedHours: 20,
          };
        })
        .slice(0, 3);

      // Add metadata for key tasks
      if (data.keyTasks) {
        metadata.keyTasks = this.extractComprehensiveMetadata(
          "keyTasks",
          data.keyTasks,
          0.8,
          data.keyTasks.map((task: any) => ({
            quote: task.title,
            timestamp: new Date().toISOString(),
            reason:
              "Key task derived from business challenge requiring resolution",
          })),
          "Extract key tasks and action items from business priorities and challenges",
          "claude-3-5-sonnet-20241022",
          "anthropic",
          "Generated actionable tasks from identified challenges and improvement opportunities",
        );
      }

      overallConfidence = 0.8;
    }

    // Try to extract work hours from transcript
    try {
      const workHoursService = new WorkHoursAnalysisService();
      const workHoursResult =
        await workHoursService.analyzeWorkHours(transcript);

      if (workHoursResult.confidence > 0.3 && workHoursResult.workHours) {
        data.talentWorkHours = workHoursResult.workHours;
        data.talentWorkTimezone = workHoursResult.workTimezone;

        // Add metadata for work hours
        metadata.talentWorkHours = this.extractComprehensiveMetadata(
          "talentWorkHours",
          workHoursResult.workHours,
          workHoursResult.confidence,
          workHoursResult.evidence || [],
          "Extract work hours availability from conversation",
          "claude-3-5-sonnet-20241022",
          "anthropic",
          "Identified work schedule and availability from discussion of time preferences",
        );

        SharedAnalysisLogger.info("Fallback: Work hours extracted", {
          confidence: workHoursResult.confidence,
          workHours: workHoursResult.workHours,
        });
      }
    } catch (error) {
      SharedAnalysisLogger.warn("Fallback: Work hours extraction failed", {
        error: error instanceof Error ? error.message : String(error),
      });
    }

    return {
      data,
      overallConfidence,
      metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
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
      /After (Each|Every) \w+/i,
    ];

    for (const pattern of frequencyPatterns) {
      const match = taskTitle.match(pattern);
      if (match) {
        return match[0];
      }
    }

    return "As Needed";
  }

  private static extractTool(taskTitle: string): string {
    // Extract tool/system from task title
    // Examples: "in Facebook Messenger", "in Spreadsheet", "in QuickBooks", "on Social Media"
    const toolPatterns = [
      /in ([A-Z]\w+(?:\s+\w+)*)/, // "in Simpro", "in Google Drive"
      /via ([A-Z]\w+(?:\s+\w+)*)/, // "via SMS", "via Email"
      /on ([A-Z]\w+(?:\s+\w+)*)/, // "on Social Media", "on Google Business"
      /using ([A-Z]\w+(?:\s+\w+)*)/, // "using CRM System"
    ];

    for (const pattern of toolPatterns) {
      // Use match() since we only need the first match, not all matches
      // This avoids the matchAll compatibility issues and is simpler
      const match = taskTitle.match(pattern);
      if (match && match[1]) {
        return match[1];
      }
    }

    // Look for common tool names even without prepositions
    const commonTools = [
      "Facebook Messenger",
      "WhatsApp",
      "SMS",
      "Email",
      "Spreadsheet",
      "Excel",
      "Google Sheets",
      "QuickBooks",
      "Xero",
      "MYOB",
      "CRM System",
      "HubSpot",
      "Salesforce",
      "Pipedrive",
      "Calendar System",
      "Google Calendar",
      "Outlook",
      "Social Media",
      "Instagram",
      "Facebook",
      "LinkedIn",
      "Google Drive",
      "Dropbox",
      "OneDrive",
      "Simpro",
      "ServiceM8",
      "Tradify",
      "Zendesk",
      "Freshdesk",
      "Help Scout",
    ];

    for (const tool of commonTools) {
      if (taskTitle.includes(tool)) {
        return tool;
      }
    }

    return "Business System";
  }

  private static extractSentencesWithKeywords(
    text: string,
    keywords: string[],
  ): string[] {
    // Clean up transcript formatting issues first
    let cleanedText = text
      // Remove timestamps like "00:08:25. 540" or "00:08:25.540"
      .replace(/\d{2}:\d{2}:\d{2}[\s.]*\d{0,3}/g, "")
      // Remove fragment numbers at the start of lines (e.g., "390 ", "599 ")
      .replace(/^\d+\s+/gm, "")
      // Remove speaker tags like "=lee:", "Ed Dimaschke:", "Speaker 1:", etc.
      .replace(/^[=]?[a-zA-Z\s]+\d?:/gm, "")
      .replace(/^[a-zA-Z\s]+\s[a-zA-Z]+:/gm, "")
      // Remove extra whitespace and normalize
      .replace(/\s+/g, " ")
      .trim();

    // Split into sentences more intelligently
    const sentences = cleanedText.match(/[^.!?]+[.!?]+/g) || [];

    // Extract and clean sentences containing keywords
    const extractedSentences = sentences
      .filter((sentence) =>
        keywords.some((keyword) =>
          sentence.toLowerCase().includes(keyword.toLowerCase()),
        ),
      )
      .map((s) => {
        // Clean up each sentence
        let cleaned = s.trim();
        // Remove leading dashes, asterisks, or numbers
        cleaned = cleaned.replace(/^[-*\d]+\s*/, "");
        // Remove trailing whitespace and normalize
        cleaned = cleaned.replace(/\s+/g, " ").trim();
        // Capitalize first letter if needed
        if (cleaned.length > 0 && /[a-z]/.test(cleaned[0])) {
          cleaned = cleaned[0].toUpperCase() + cleaned.slice(1);
        }
        return cleaned;
      })
      .filter((s) => {
        // Filter out sentences that are too short or just fragments
        return (
          s.length > 20 &&
          !s.startsWith("...") &&
          !s.endsWith("...") &&
          s.split(" ").length > 3
        ); // At least 4 words
      })
      .slice(0, 3);

    // If we found meaningful sentences, return them
    if (extractedSentences.length > 0) {
      return extractedSentences;
    }

    // If no good sentences found, return empty array rather than garbage
    return [];
  }

  private static inferTechComfortLevel(
    transcript: string,
  ): "beginner" | "intermediate" | "advanced" | "expert" {
    const text = transcript.toLowerCase();
    if (
      text.includes("not good with") ||
      text.includes("struggle with technology")
    )
      return "beginner";
    if (text.includes("pretty comfortable") || text.includes("use most apps"))
      return "intermediate";
    if (text.includes("tech savvy") || text.includes("love technology"))
      return "advanced";
    return "intermediate"; // default
  }

  private static inferIndustryFromTranscript(transcript: string): string {
    const text = transcript.toLowerCase();

    // Look for explicit business type declarations with priority
    const explicitPatterns = [
      // Higher priority - explicit business/company declarations
      {
        pattern:
          /i (?:have|run|own) (?:an? )?([\w\s&-]+?)\s+(?:business|company)/i,
        index: 1,
        priority: 1,
      },
      {
        pattern: /we're (?:an? )?([\w\s&-]+?)\s+(?:business|company)/i,
        index: 1,
        priority: 1,
      },
      // Lower priority - work type descriptions
      {
        pattern: /i do (?:mainly )?([\w\s&-]+?)\s+type work/i,
        index: 1,
        priority: 2,
      },
      { pattern: /we do ([\w\s&-]+?)\s+work/i, index: 1, priority: 2 },
    ];

    // Sort by priority to process high priority patterns first
    explicitPatterns.sort((a, b) => a.priority - b.priority);

    for (const { pattern, index } of explicitPatterns) {
      const match = transcript.match(pattern);
      if (match && match[index]) {
        const businessType = match[index].toLowerCase().trim();

        // Expanded mappings including noun forms and multi-word types
        const typeMap: { [key: string]: string } = {
          // Noun forms
          handyman: "Handyman Services",
          plumber: "Plumbing Services",
          electrician: "Electrical Services",
          contractor: "Construction Services",
          builder: "Construction Services",
          roofer: "Roofing Services",
          painter: "Painting Services",
          landscaper: "Landscaping Services",
          "hvac tech": "HVAC Services",
          "hvac technician": "HVAC Services",
          // Gerund/activity forms
          plumbing: "Plumbing Services",
          electrical: "Electrical Services",
          construction: "Construction Services",
          building: "Construction Services",
          roofing: "Roofing Services",
          painting: "Painting Services",
          landscaping: "Landscaping Services",
          hvac: "HVAC Services",
          "heating and cooling": "HVAC Services",
          "air conditioning": "HVAC Services",
          // Business types
          marketing: "Marketing Agency",
          consulting: "Consulting Services",
          "real estate": "Real Estate Services",
          "property management": "Property Management",
          "garage door": "Garage Door Services",
        };

        if (typeMap[businessType]) {
          return typeMap[businessType]; // Return immediately on first high-confidence match
        }
      }
    }

    // Keyword-based classification with better context checking
    const industryKeywords = [
      {
        keywords: ["handyman", "repair", "maintenance", "fix"],
        industry: "Handyman Services",
      },
      {
        keywords: [
          "plumb",
          "pipe",
          "drain",
          "toilet",
          "tap",
          "sink",
          "water system",
        ],
        industry: "Plumbing Services",
      },
      {
        keywords: ["electric", "wire", "power", "circuit", "outlet", "voltage"],
        industry: "Electrical Services",
      },
      {
        keywords: ["construct", "build", "contractor", "renovation", "remodel"],
        industry: "Construction Services",
      },
      {
        keywords: ["roof", "shingle", "gutter", "flashing"],
        industry: "Roofing Services",
      },
      {
        keywords: ["hvac", "heating", "cooling", "air condition", "furnace"],
        industry: "HVAC Services",
      },
      {
        keywords: ["paint", "decorator", "coating"],
        industry: "Painting Services",
      },
      {
        keywords: ["landscape", "lawn", "garden", "tree service"],
        industry: "Landscaping Services",
      },
      {
        keywords: [
          "market",
          "advertis",
          "brand",
          "campaign",
          "social media marketing",
        ],
        industry: "Marketing Agency",
      },
      {
        keywords: ["consult", "advisory", "strategy", "business advice"],
        industry: "Consulting Services",
      },
    ];

    // Count keyword matches for each industry
    let bestMatch = { industry: "General Business", count: 0 };

    for (const { keywords, industry } of industryKeywords) {
      const matchCount = keywords.filter((keyword) =>
        text.includes(keyword),
      ).length;
      if (matchCount > bestMatch.count) {
        bestMatch = { industry, count: matchCount };
      }
    }

    // Return best match if we found keywords, otherwise default
    return bestMatch.count > 0 ? bestMatch.industry : "General Business";
  }

  private static simpleHash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return hash.toString(36);
  }
}
