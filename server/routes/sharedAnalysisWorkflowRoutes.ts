// API routes for the new 5-step shared analysis workflow
import { Router } from "express";
import { z } from "zod";
import { eq, desc, or, inArray } from "drizzle-orm";
import { db } from "../db";
import {
  sharedAnalysisWorkflowSubmissions,
  analysisShareLinks,
  meetings,
  transcripts,
  salesAnalyses,
  fieldVersions,
  meetingClientLinks,
  ghlContacts,
  analysisVersions,
  webhookLogs,
} from "../../shared/schema";
import { WorkflowStepManager } from "../services/workflowStepManager";
import { GHLContactPrefillingService } from "../services/ghlContactPrefillingService";
import { AIWorkflowAnalyzer } from "../services/aiWorkflowAnalyzer";
import { improvedObjectivesService } from "../services/improvedObjectivesService";
import { SharedAnalysisLogger, PerformanceMonitor } from "../utils/logger";
import { FeatureFlagManager, RateLimiter } from "../utils/featureFlags";
import { UnifiedAnalysisOrchestrator } from "../services/unifiedAnalysisOrchestrator";
import { StandardizedAnalysisResult } from "../../shared/types/standardizedAnalysis";
import { UnifiedVersionControlService } from "../services/unifiedVersionControlService";
import { progressiveAnalysisService } from "../services/progressiveAnalysisService";
import { StepVersionService } from "../services/stepVersionService";
import { ghlService } from "../services/ghlService";
import { industryDetectionService } from "../services/industryDetectionService";
import { BusinessFieldsAnalysisService } from "../services/businessFieldsAnalysisService";
import { DocumentFormatObjectivesService } from "../services/documentFormatObjectivesService";

import {
  personalProfileSchema,
  businessCoreSchema,
  operationalInsightsSchema,
  roleObjectivesSchema,
  keyTasksSchema,
  WorkflowValidationError,
  StepTransitionError,
  Goals12Months,
  AIConfidenceScores,
} from "../../shared/types/sharedAnalysisWorkflow";

// Normalization utility functions
function normalizeGoals12Months(input: any): Goals12Months {
  // Always return a valid object structure, even for null/undefined input
  if (!input) {
    return {
      transcriptGoals: [],
      industryBenchmarkGoals: [],
      suggestedGoals: [],
    };
  }

  // If it's already an object with the correct structure, return it
  if (typeof input === "object" && !Array.isArray(input)) {
    return {
      transcriptGoals: input.transcriptGoals || [],
      industryBenchmarkGoals: input.industryBenchmarkGoals || [],
      suggestedGoals: input.suggestedGoals || [],
    };
  }

  // If it's a string array (legacy format), convert to object
  if (Array.isArray(input)) {
    return {
      transcriptGoals: input,
      industryBenchmarkGoals: [],
      suggestedGoals: [],
    };
  }

  // Default fallback
  return {
    transcriptGoals: [],
    industryBenchmarkGoals: [],
    suggestedGoals: [],
  };
}

// Normalize current challenges from string array to object array
function normalizeCurrentChallenges(input: any): any[] | undefined {
  if (!input) return undefined;

  // If it's already an array of objects with challenge property, return it
  if (
    Array.isArray(input) &&
    input.length > 0 &&
    typeof input[0] === "object" &&
    "challenge" in input[0]
  ) {
    return input;
  }

  // If it's an array of strings, convert to array of objects
  if (Array.isArray(input)) {
    return input.map((challenge) => {
      if (typeof challenge === "string") {
        return {
          challenge: challenge,
          impact: undefined,
          urgency: undefined,
          category: undefined,
          source: "transcript" as const,
        };
      }
      return challenge;
    });
  }

  return undefined;
}

// Normalize business core data - handle 'custom:' prefix for industries
function normalizeBusinessCoreData(input: any): any {
  if (!input) return input;

  const normalized = { ...input };

  // Handle industryType field - normalize string or array inputs
  if (normalized.industryType !== undefined) {
    let industryData = normalized.industryType;
    
    // Handle legacy JSON stringified data like '{"Building - Commercial"}'
    if (typeof industryData === 'string') {
      // Try to parse JSON strings
      if (industryData.startsWith('{') || industryData.startsWith('[')) {
        try {
          const parsed = JSON.parse(industryData);
          // If it's an object like {"0": "Building - Commercial"}, extract values
          if (typeof parsed === 'object' && !Array.isArray(parsed)) {
            industryData = Object.values(parsed);
          } else {
            industryData = parsed;
          }
        } catch (e) {
          // If JSON parsing fails, clean up the string manually
          // Remove curly braces and quotes, then create an array
          industryData = industryData
            .replace(/[{}"]/g, '') // Remove {, }, and quotes
            .split(',')
            .map((s: string) => s.trim())
            .filter((s: string) => s.length > 0);
        }
      } else {
        // Single string value, convert to array
        industryData = [industryData];
      }
    }
    
    // Ensure it's an array
    if (!Array.isArray(industryData)) {
      industryData = [];
    }
    
    normalized.industryType = industryData;
  }

  // Continue with the existing array processing logic
  if (Array.isArray(normalized.industryType)) {
    const selectedIndustries: string[] = [];
    const customIndustries: string[] = [];

    // Process each industry entry
    for (const industry of normalized.industryType) {
      if (typeof industry !== "string") continue;

      // Check if it's a custom entry (has 'custom:' prefix)
      if (industry.startsWith("custom:")) {
        // Remove the 'custom:' prefix and add to customIndustries
        const customIndustry = industry.replace("custom:", "").trim();
        if (customIndustry) {
          customIndustries.push(customIndustry);
        }
      } else if (industry === "Other") {
        // 'Other' is a UI sentinel, don't store it directly
        // It will be added if there are custom industries
      } else {
        // Regular predefined industry
        selectedIndustries.push(industry);
      }
    }

    // If there are custom industries but no 'Other' in selected, add it
    if (customIndustries.length > 0 && !selectedIndustries.includes("Other")) {
      selectedIndustries.push("Other");
    }

    // Store the normalized data
    normalized.selectedIndustries = selectedIndustries;
    normalized.customIndustries = customIndustries;

    // Keep industryType as an array as the validation schema expects
    normalized.industryType = selectedIndustries;

    SharedAnalysisLogger.debug("Normalized business core data", {
      original: input.industryType,
      selectedIndustries,
      customIndustries,
      finalIndustryType: normalized.industryType,
    });
  }

  return normalized;
}

function mapSourceLiteral(
  source: string | undefined,
): "transcript" | "industry" | "ai" | undefined {
  if (!source) return undefined;

  // Map old values to new values for backward compatibility
  switch (source) {
    case "industry-benchmark":
      return "industry";
    case "ai-suggested":
      return "ai";
    case "transcript":
    case "industry":
    case "ai":
      return source;
    default:
      return "ai"; // Default fallback
  }
}

// Type guard to check if goals12Months is object structure
function isGoals12MonthsObject(input: any): input is Goals12Months {
  return (
    input &&
    typeof input === "object" &&
    !Array.isArray(input) &&
    (input.transcriptGoals !== undefined ||
      input.industryBenchmarkGoals !== undefined ||
      input.suggestedGoals !== undefined)
  );
}

const router = Router();

// Check for existing analysis versions for a meeting
router.get("/:token/check-versions", async (req, res) => {
  try {
    const { token } = req.params;

    // Get the share link to find the meeting
    const shareLink = await db
      .select()
      .from(analysisShareLinks)
      .where(eq(analysisShareLinks.shareToken, token))
      .limit(1);

    if (shareLink.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Share link not found",
      });
    }

    const meetingId = shareLink[0].meetingId;

    // Check for existing analysis versions
    const versions = await db
      .select({
        id: analysisVersions.id,
        versionNumber: analysisVersions.versionNumber,
        versionLabel: analysisVersions.versionLabel,
        createdAt: analysisVersions.createdAt,
        createdBy: analysisVersions.createdBy,
        changeSummary: analysisVersions.changeSummary,
        changeReason: analysisVersions.changeReason,
        isCurrent: analysisVersions.isCurrent,
        completionPercentage: analysisVersions.completionPercentage,
        confidenceScore: analysisVersions.confidenceScore,
        aiModel: analysisVersions.aiModel,
        sourceType: analysisVersions.sourceType,
      })
      .from(analysisVersions)
      .where(eq(analysisVersions.meetingId, meetingId))
      .orderBy(desc(analysisVersions.versionNumber));

    // Check for existing submission data
    const existingSubmission = await db
      .select()
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token))
      .limit(1);

    // Calculate completion percentage if submission exists
    let currentCompletion = 0;
    if (existingSubmission.length > 0) {
      const submission = existingSubmission[0];
      const totalSteps = 5;
      let completedSteps = 0;

      if (submission.fullName && submission.email) completedSteps++;
      if (submission.website && submission.industryType) completedSteps++;
      if (
        Array.isArray(submission.currentChallenges) &&
        submission.currentChallenges.length > 0
      )
        completedSteps++;
      if (
        Array.isArray(submission.coreObjectives) &&
        submission.coreObjectives.length > 0
      )
        completedSteps++;
      if (Array.isArray(submission.keyTasks) && submission.keyTasks.length > 0)
        completedSteps++;

      currentCompletion = Math.round((completedSteps / totalSteps) * 100);
    }

    res.json({
      success: true,
      hasExistingAnalysis: existingSubmission.length > 0,
      versions: versions,
      currentVersion: versions.find((v) => v.isCurrent) || versions[0],
      currentCompletion,
      meetingId,
    });
  } catch (error) {
    SharedAnalysisLogger.error("Failed to check versions", error, {
      token: req.params.token,
    });
    res.status(500).json({
      success: false,
      message: "Failed to check analysis versions",
    });
  }
});

// Initialize workflow for a shared analysis token
router.post("/:token/initialize", async (req, res) => {
  try {
    const { token } = req.params;
    SharedAnalysisLogger.info("Initializing workflow", { token });

    // First check if it's a workflow submission
    SharedAnalysisLogger.debug("Querying sharedAnalysisWorkflowSubmissions", {
      token,
    });
    
    let submission = await db
      .select()
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token))
      .limit(1);
    
    SharedAnalysisLogger.debug("Workflow submission query result", {
      found: submission.length > 0,
      token,
    });
    
    let meetingIdToUse;
    let isWorkflowSubmission = false;
    let expiresAt: Date | null = null;
    
    if (submission.length > 0) {
      // It's a workflow submission
      meetingIdToUse = submission[0].meetingId;
      isWorkflowSubmission = true;
      SharedAnalysisLogger.info("Found existing workflow submission", {
        token,
        meetingId: meetingIdToUse,
      });
    } else {
      // Check the old analysisShareLinks table for backwards compatibility
      SharedAnalysisLogger.debug("Checking analysisShareLinks table", {
        token,
      });
      
      const shareLink = await db
        .select()
        .from(analysisShareLinks)
        .where(eq(analysisShareLinks.shareToken, token))
        .limit(1);
      
      SharedAnalysisLogger.debug("ShareLink query result", {
        found: shareLink.length > 0,
        token,
      });
      
      if (shareLink.length === 0) {
        SharedAnalysisLogger.warn("Share link not found", { token });
        return res.status(404).json({
          success: false,
          message: "Share link not found",
        });
      }
      
      meetingIdToUse = shareLink[0].meetingId;
      expiresAt = shareLink[0].expiresAt;
      SharedAnalysisLogger.info("Found share link (backwards compatibility)", {
        token,
        meetingId: meetingIdToUse,
      });
      
      // Check if link has expired (only for analysisShareLinks)
      if (expiresAt && new Date() > expiresAt) {
        return res.status(410).json({
          success: false,
          message: "Share link has expired",
        });
      }
    }

    // Initialize the workflow with the correct meeting ID
    const workflowState = await WorkflowStepManager.initializeWorkflow(
      token,
      meetingIdToUse,
    );

    SharedAnalysisLogger.info("Workflow initialized successfully", {
      token,
      meetingId: meetingIdToUse,
      currentStep: workflowState.currentStep,
      isWorkflowSubmission,
    });

    res.json({
      success: true,
      workflowState,
      meetingId: meetingIdToUse,
    });
  } catch (error) {
    SharedAnalysisLogger.error("Failed to initialize workflow", error, {
      token: req.params.token,
    });
    res.status(500).json({
      success: false,
      message: "Failed to initialize workflow",
    });
  }
});

// Get current workflow state
router.get("/:token/state", async (req, res) => {
  try {
    const { token } = req.params;

    const workflowState = await WorkflowStepManager.getWorkflowState(token);
    if (!workflowState) {
      return res.status(404).json({
        success: false,
        message: "Workflow not found",
      });
    }

    // Also get the submission data that contains coreObjectives for StepKeyTasks
    const submission = await db
      .select()
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token))
      .limit(1);

    const submissionData = submission.length > 0 ? submission[0] : null;

    // Fetch the GHL contact ID from meetingClientLinks table by joining with ghlContacts
    let ghlContactId = null;
    if (submissionData && submissionData.meetingId) {
      const meetingLink = await db
        .select({
          ghlContactId: ghlContacts.ghlContactId,
        })
        .from(meetingClientLinks)
        .innerJoin(
          ghlContacts,
          eq(meetingClientLinks.ghlContactId, ghlContacts.id),
        )
        .where(eq(meetingClientLinks.meetingId, submissionData.meetingId))
        .orderBy(desc(meetingClientLinks.confidenceScore))
        .limit(1);

      if (meetingLink.length > 0 && meetingLink[0].ghlContactId) {
        ghlContactId = meetingLink[0].ghlContactId;
        SharedAnalysisLogger.info("Found GHL contact ID via meeting link", {
          meetingId: submissionData.meetingId,
          ghlContactId,
        });
      }
    }
    
    // If no GHL contact ID found via meeting link, try to find by email from submission data
    if (!ghlContactId && submissionData?.email) {
      const email = submissionData.email.trim();
      SharedAnalysisLogger.info("Looking up GHL contact by email from submission data", { email });
      
      const contactByEmail = await db
        .select({
          ghlContactId: ghlContacts.ghlContactId,
        })
        .from(ghlContacts)
        .where(eq(ghlContacts.email, email))
        .limit(1);
      
      if (contactByEmail.length > 0 && contactByEmail[0].ghlContactId) {
        ghlContactId = contactByEmail[0].ghlContactId;
        SharedAnalysisLogger.info("Found GHL contact ID via email match", {
          email,
          ghlContactId,
        });
      } else {
        SharedAnalysisLogger.warn("No GHL contact found for email", { email });
      }
    }

    res.json({
      success: true,
      workflowState,
      submissionData, // Include structured data like coreObjectives
      ghlContactId, // Include the GHL contact ID
    });
  } catch (error) {
    SharedAnalysisLogger.error("Failed to get workflow state", error, {
      token: req.params.token,
    });
    res.status(500).json({
      success: false,
      message: "Failed to get workflow state",
    });
  }
});

// Transition to a specific step
router.post("/:token/step/:stepNumber", async (req, res) => {
  try {
    const { token, stepNumber } = req.params;
    const step = parseInt(stepNumber, 10);

    if (isNaN(step) || step < 1 || step > 6) {
      return res.status(400).json({
        success: false,
        message: "Invalid step number",
      });
    }

    // DEBUG: Add comprehensive logging before transition attempt
    SharedAnalysisLogger.debug("Step transition attempt", {
      token,
      fromStep: "unknown",
      toStep: step,
      timestamp: new Date().toISOString(),
    });

    // Get current workflow state for debugging
    const currentSubmission = await db
      .select()
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token))
      .limit(1);

    if (currentSubmission.length > 0) {
      const data = currentSubmission[0];
      SharedAnalysisLogger.debug("Current submission data for transition", {
        token,
        step,
        hasFullName: !!data.fullName,
        hasEmail: !!data.email,
        hasMobile: !!data.mobile,
        hasIndustryType: !!data.industryType,
        hasChallenges: Array.isArray(data.currentChallenges)
          ? data.currentChallenges.length > 0
          : !!data.currentChallenges,
        hasObjectives: Array.isArray(data.coreObjectives)
          ? data.coreObjectives.length > 0
          : !!data.coreObjectives,
        coreObjectivesType: Array.isArray(data.coreObjectives)
          ? "array"
          : typeof data.coreObjectives,
        coreObjectivesLength: Array.isArray(data.coreObjectives)
          ? data.coreObjectives.length
          : "not_array",
        coreObjectivesFirst:
          Array.isArray(data.coreObjectives) && data.coreObjectives.length > 0
            ? typeof data.coreObjectives[0]
            : "none",
        currentStep: data.currentStep || 1,
        stepCompletionStatus: data.stepCompletionStatus || {},
      });
    } else {
      SharedAnalysisLogger.error("No submission found for token", {
        token,
        step,
      });
    }

    const workflowState = await WorkflowStepManager.transitionToStep(
      token,
      step,
    );

    SharedAnalysisLogger.stepTransition(workflowState.currentStep, step, {
      token,
    });

    res.json({
      success: true,
      workflowState,
    });
  } catch (error) {
    if (error instanceof StepTransitionError) {
      SharedAnalysisLogger.debug("StepTransitionError details", {
        token: req.params.token,
        targetStep: req.params.stepNumber,
        errorMessage: error.message,
        fromStep: (error as any).fromStep,
        toStep: (error as any).toStep,
        reason: (error as any).reason,
      });

      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    SharedAnalysisLogger.error("Failed to transition step", error, {
      token: req.params.token,
      targetStep: req.params.stepNumber,
    });

    res.status(500).json({
      success: false,
      message: "Failed to transition to step",
    });
  }
});

// Autosave step data
router.patch("/:token/step/:stepNumber", async (req, res) => {
  try {
    const { token, stepNumber } = req.params;
    const step = parseInt(stepNumber, 10);
    const stepData = req.body;

    if (isNaN(step) || step < 1 || step > 5) {
      return res.status(400).json({
        success: false,
        message: "Invalid step number",
      });
    }

    // Normalize step data before validation
    let normalizedStepData = stepData;

    // Normalize Step 4 data - handle field name mapping for objectives
    if (step === 4) {
      // Transform 'objectives' to 'coreObjectives' if needed
      if (stepData.objectives && !stepData.coreObjectives) {
        normalizedStepData = {
          ...stepData,
          coreObjectives: stepData.objectives,
        };
        // Remove the old field name to avoid confusion
        delete normalizedStepData.objectives;
      }
    }

    // Normalize Step 2 data - handle 'custom:' prefix for industries
    if (step === 2) {
      normalizedStepData = normalizeBusinessCoreData(stepData);

      // Enhanced Industry Detection: Run intelligent detection if industry data is provided
      if (
        normalizedStepData.industryType ||
        normalizedStepData.businessDescription ||
        normalizedStepData.website
      ) {
        try {
          SharedAnalysisLogger.info("Running enhanced industry detection", {
            token,
            hasIndustry: !!normalizedStepData.industryType,
            hasDescription: !!normalizedStepData.businessDescription,
            hasWebsite: !!normalizedStepData.website,
          });

          // Get transcript if available from share link
          let transcript = "";
          const shareData = await db
            .select({
              meetingId: analysisShareLinks.meetingId,
              transcriptContent: transcripts.content,
            })
            .from(analysisShareLinks)
            .leftJoin(
              transcripts,
              eq(transcripts.meetingId, analysisShareLinks.meetingId),
            )
            .where(eq(analysisShareLinks.shareToken, token))
            .limit(1);

          if (shareData.length > 0 && shareData[0].transcriptContent) {
            // Convert transcript to string format
            transcript = Array.isArray(shareData[0].transcriptContent)
              ? shareData[0].transcriptContent
                  .map((t: any) => `${t.speaker}: ${t.text}`)
                  .join("\n")
              : shareData[0].transcriptContent;
          }

          // Run industry detection with all available data
          const industryMetadata =
            await industryDetectionService.detectIndustry({
              transcript: transcript || undefined,
              website: normalizedStepData.website || undefined,
              businessDescription:
                normalizedStepData.businessDescription || undefined,
              currentIndustry: Array.isArray(normalizedStepData.industryType)
                ? normalizedStepData.industryType.join(", ")
                : normalizedStepData.industryType,
              customIndustry:
                normalizedStepData.customIndustries?.[0] || undefined,
              meetingId: shareData[0]?.meetingId,
            });

          // Store industry metadata in the step data for WorkflowStepManager
          normalizedStepData.industryMetadata = industryMetadata;
          normalizedStepData.detectedIndustry =
            industryMetadata.detectedIndustry;

          // Also store in aiConfidenceScores for the extractAiMetadata function
          if (!normalizedStepData.aiConfidenceScores) {
            normalizedStepData.aiConfidenceScores = {};
          }
          normalizedStepData.aiConfidenceScores.industryMetadata =
            industryMetadata;

          SharedAnalysisLogger.info("Industry detection complete", {
            token,
            detectedIndustry: industryMetadata.detectedIndustry,
            confidence: industryMetadata.confidence,
            sources: industryMetadata.sources.map((s) => ({
              type: s.type,
              weight: s.weight,
            })),
          });
        } catch (error) {
          SharedAnalysisLogger.error("Industry detection failed", error, {
            token,
          });
          // Continue without industry enhancement on error
        }
      }
    }

    // Normalize Step 3 data
    if (step === 3) {
      const normalizedData: any = {
        ...stepData,
        currentChallenges: normalizeCurrentChallenges(
          stepData.currentChallenges,
        ),
      };

      // Only normalize goals12Months if it's provided in the request
      // For partial updates, we don't want to add it if it wasn't sent
      if ("goals12Months" in stepData) {
        normalizedData.goals12Months = normalizeGoals12Months(
          stepData.goals12Months,
        );
      }

      // Normalize timeAllocation - ensure all values are numbers
      if ("timeAllocation" in stepData && stepData.timeAllocation) {
        normalizedData.timeAllocation = {
          adminWork: Number(stepData.timeAllocation.adminWork) || 25,
          clientWork: Number(stepData.timeAllocation.clientWork) || 40,
          businessDevelopment:
            Number(stepData.timeAllocation.businessDevelopment) || 20,
          other: Number(stepData.timeAllocation.other) || 15,
        };
      }

      // Normalize teamStructure - ensure numbers are numbers
      if ("teamStructure" in stepData && stepData.teamStructure) {
        normalizedData.teamStructure = {
          totalEmployees: Number(stepData.teamStructure.totalEmployees) || 1,
          roles: stepData.teamStructure.roles || [],
          others: stepData.teamStructure.others || "",
          remoteWorkPercentage:
            stepData.teamStructure.remoteWorkPercentage !== undefined
              ? Number(stepData.teamStructure.remoteWorkPercentage) || 0
              : undefined,
        };
      }

      // Normalize busyImpact - ensure numbers are numbers
      if ("busyImpact" in stepData && stepData.busyImpact) {
        normalizedData.busyImpact = {
          ...stepData.busyImpact,
          quoteResponseTimes: stepData.busyImpact.quoteResponseTimes
            ? {
                current:
                  stepData.busyImpact.quoteResponseTimes.current !== undefined
                    ? Number(stepData.busyImpact.quoteResponseTimes.current) ||
                      48
                    : stepData.busyImpact.quoteResponseTimes.current,
              }
            : {},
          jobUpdateFrequency: stepData.busyImpact.jobUpdateFrequency || {},
          customerCommunication:
            stepData.busyImpact.customerCommunication || {},
        };
      }

      normalizedStepData = normalizedData;
    }

    // Validate step data based on step number
    let validationSchema;
    switch (step) {
      case 1:
        validationSchema = personalProfileSchema.partial();
        break;
      case 2:
        validationSchema = businessCoreSchema.partial();
        break;
      case 3:
        validationSchema = operationalInsightsSchema.partial();
        break;
      case 4:
        validationSchema = roleObjectivesSchema.partial();
        break;
      case 5:
        validationSchema = z.object({
          coreOutcomes: z.any().optional(),
          keyTasks: z.array(z.any()).optional(),
          talentWorkHours: z.string().nullable().optional(),
          talentWorkTimezone: z.string().nullable().optional(),
        });
        break;
      default:
        return res.status(400).json({
          success: false,
          message: "Step validation not implemented",
        });
    }

    // DEBUG: Log step data before validation
    SharedAnalysisLogger.debug("PATCH step data before validation", {
      token,
      step,
      dataKeys: Object.keys(stepData),
      coreObjectives: stepData.coreObjectives,
      coreObjectivesType: Array.isArray(stepData.coreObjectives)
        ? "array"
        : typeof stepData.coreObjectives,
      coreObjectivesLength: Array.isArray(stepData.coreObjectives)
        ? stepData.coreObjectives.length
        : "not_array",
      coreObjectivesFirst:
        Array.isArray(stepData.coreObjectives) &&
        stepData.coreObjectives.length > 0
          ? {
              type: typeof stepData.coreObjectives[0],
              hasText:
                typeof stepData.coreObjectives[0] === "object"
                  ? !!stepData.coreObjectives[0].text
                  : false,
              hasApproval:
                typeof stepData.coreObjectives[0] === "object"
                  ? !!stepData.coreObjectives[0].isApproved
                  : false,
              value: stepData.coreObjectives[0],
            }
          : "none",
      keyTasksLength: Array.isArray(stepData.keyTasks)
        ? stepData.keyTasks.length
        : "not_array",
      keyTasksFirst:
        Array.isArray(stepData.keyTasks) && stepData.keyTasks.length > 0
          ? stepData.keyTasks[0]
          : "none",
    });

    // Validate the data (use normalized data for Step 3)
    const validationResult = validationSchema.safeParse(normalizedStepData);
    if (!validationResult.success) {
      // DEBUG: Log detailed validation errors
      SharedAnalysisLogger.error("DEBUG: PATCH validation failed", {
        token,
        step,
        errors: validationResult.error.errors,
        errorDetails: validationResult.error.errors.map((err: any) => ({
          path: err.path,
          code: err.code,
          message: err.message,
        })),
      });

      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: validationResult.error.errors,
      });
    }

    SharedAnalysisLogger.debug("PATCH validation passed", {
      token,
      step,
      validatedDataKeys: Object.keys(validationResult.data),
    });

    // Autosave the data (use normalized data for Step 3)
    await WorkflowStepManager.autosaveStepData(token, step, normalizedStepData);

    // ATOMIC VERSION TRACKING: Update step timestamp after successful save
    try {
      await StepVersionService.updateStepTimestamp(token, step);
      SharedAnalysisLogger.debug("Step version updated", { token, step });
    } catch (versionError) {
      // Log warning but don't fail the save operation
      SharedAnalysisLogger.error(
        "Failed to update step version timestamp",
        versionError,
        { token, step },
      );
    }

    SharedAnalysisLogger.autosave(
      step,
      Object.keys(normalizedStepData).length,
      { token },
    );

    // Debug logging for automatic GHL trigger
    SharedAnalysisLogger.info(
      "DEBUG: Checking automatic GHL trigger conditions",
      {
        token,
        step,
        stepType: typeof step,
        isStep1: step === 1,
        hasFullName: !!stepData.fullName,
        fullNameValue: stepData.fullName,
        hasEmail: !!stepData.email,
        emailValue: stepData.email,
        fullNameTrimmed: stepData.fullName?.trim(),
        emailTrimmed: stepData.email?.trim(),
        willTrigger:
          step === 1 && stepData.fullName?.trim() && stepData.email?.trim(),
      },
    );

    // 🚀 AUTOMATIC GHL UPDATE: Trigger when step 1 is saved with contact data
    if (step === 1 && stepData.fullName?.trim() && stepData.email?.trim()) {
      try {
        SharedAnalysisLogger.info(
          "Step 1 saved with contact data - triggering automatic GHL update via webhook",
          {
            token,
            hasFullName: !!stepData.fullName,
            hasEmail: !!stepData.email,
          },
        );

        // Get the meeting details from the share link
        const shareData = await db
          .select({
            meetingId: analysisShareLinks.meetingId,
            meetingTitle: meetings.title,
            meetingStartTime: meetings.startTime,
            meetingDuration: meetings.duration,
            meetingParticipants: meetings.participants,
          })
          .from(analysisShareLinks)
          .innerJoin(meetings, eq(meetings.id, analysisShareLinks.meetingId))
          .where(eq(analysisShareLinks.shareToken, token))
          .limit(1);

        if (shareData.length > 0) {
          const {
            meetingId,
            meetingTitle,
            meetingStartTime,
            meetingDuration,
            meetingParticipants,
          } = shareData[0];

          // Create share URL for this analysis using dynamic domain detection
          const proto =
            (req.headers["x-forwarded-proto"] as string) || req.protocol;
          const host =
            (req.headers["x-forwarded-host"] as string) || req.get("host");
          const shareUrl = `${proto}://${host}/share/typeform/${token}`;

          // Extract first and last name
          const fullName = stepData.fullName.trim();
          const [firstName, ...lastParts] = fullName.split(" ");
          const lastName = lastParts.join(" ");

          // Look up GHL contact ID from database
          let ghlContactId = null;
          try {
            const { ghlContacts, meetingClientLinks } = await import(
              "../../shared/schema"
            );

            // First try to find via meeting link
            const linkedContact = await db
              .select({ ghlContactId: ghlContacts.ghlContactId })
              .from(meetingClientLinks)
              .innerJoin(
                ghlContacts,
                eq(meetingClientLinks.ghlContactId, ghlContacts.id),
              )
              .where(eq(meetingClientLinks.meetingId, meetingId))
              .limit(1);

            if (linkedContact.length > 0) {
              ghlContactId = linkedContact[0].ghlContactId;
              SharedAnalysisLogger.info(
                "Found GHL contact ID via meeting link",
                { meetingId, ghlContactId },
              );
            } else {
              // Fallback: try to find by email
              const contactByEmail = await db
                .select({ ghlContactId: ghlContacts.ghlContactId })
                .from(ghlContacts)
                .where(eq(ghlContacts.email, stepData.email.trim()))
                .limit(1);

              if (contactByEmail.length > 0) {
                ghlContactId = contactByEmail[0].ghlContactId;
                SharedAnalysisLogger.info(
                  "Found GHL contact ID via email match",
                  { email: stepData.email, ghlContactId },
                );
              }
            }
          } catch (error) {
            SharedAnalysisLogger.warn("Could not look up GHL contact ID", {
              error,
              meetingId,
            });
          }

          // Prepare webhook payload (same as manual trigger)
          const webhookPayload = {
            // Analysis Link Information
            url: shareUrl,
            token: token,
            mode: "typeform",
            expires_at: new Date(
              Date.now() + 30 * 24 * 60 * 60 * 1000,
            ).toISOString(),
            updated_date: new Date().toISOString(),

            // Contact Information
            full_name: fullName,
            first_name: firstName,
            last_name: lastName,
            client_name: fullName,
            email: stepData.email.trim(),
            phone: stepData.mobile || "",
            ghl_contact_id: ghlContactId,
            id: ghlContactId,

            // Meeting Information
            meeting_id: meetingId,
            meeting_title: meetingTitle,
            meeting_start_time: meetingStartTime,
            meeting_duration: meetingDuration,
            meeting_participants: meetingParticipants || [],

            // System Information
            platform: "EVA",
            webhook_triggered_at: new Date().toISOString(),
            source: "automatic_step1_save",
          };

          // Send to GHL webhook (same endpoint as manual trigger)
          const webhookUrl =
            "https://services.leadconnectorhq.com/hooks/lYTmNQLXempcoysCpeaw/webhook-trigger/8a89566d-58c5-443a-b10e-bb1680af97b9";

          const webhookResponse = await fetch(webhookUrl, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "User-Agent": "EVA-Platform/1.0",
            },
            body: JSON.stringify(webhookPayload),
          });

          const responseText = await webhookResponse.text();

          if (webhookResponse.ok) {
            SharedAnalysisLogger.info(
              "Successfully sent automatic GHL webhook for Step 1 save",
              {
                meetingId,
                contactName: fullName,
                status: webhookResponse.status,
                response: responseText,
              },
            );
          } else {
            SharedAnalysisLogger.warn("Failed to send automatic GHL webhook", {
              meetingId,
              status: webhookResponse.status,
              statusText: webhookResponse.statusText,
              response: responseText,
            });
          }
        }
      } catch (ghlError) {
        // Don't fail the save operation if GHL update fails
        SharedAnalysisLogger.error(
          "Error during automatic GHL webhook on step 1 save",
          ghlError,
          { token, step },
        );
      }
    }

    // REAL-TIME TASKSYNC: Trigger sync when key tasks (step 5) are updated
    if (
      step === 5 &&
      stepData.keyTasks &&
      Array.isArray(stepData.keyTasks) &&
      stepData.keyTasks.length > 0
    ) {
      try {
        // Get the meeting to find the user
        const shareLink = await db
          .select()
          .from(analysisShareLinks)
          .where(eq(analysisShareLinks.shareToken, token))
          .limit(1);

        if (shareLink.length > 0) {
          const meeting = await db
            .select()
            .from(meetings)
            .where(eq(meetings.id, shareLink[0].meetingId))
            .limit(1);

          if (meeting.length > 0) {
            // Import the sync scheduler and trigger TaskSync sync
            const { globalSyncScheduler } = await import(
              "../services/syncScheduler"
            );

            // Execute TaskSync sync in the background (auto trigger)
            globalSyncScheduler
              .executeSync(meeting[0].userId, "tasksync", "auto")
              .then((result) => {
                if (result.success) {
                  SharedAnalysisLogger.info(
                    "Real-time TaskSync triggered for step 5 update",
                    {
                      token,
                      taskCount: stepData.keyTasks?.length || 0,
                      itemsAdded: result.itemsAdded,
                    },
                  );
                } else {
                  SharedAnalysisLogger.error(
                    "Real-time TaskSync failed for step 5 update",
                    result,
                    {
                      token,
                      step: 5,
                    },
                  );
                }
              })
              .catch((error) => {
                SharedAnalysisLogger.error(
                  "Real-time TaskSync error for step 5 update",
                  error,
                  {
                    token,
                    step: 5,
                  },
                );
              });
          }
        }
      } catch (syncError) {
        // Log error but don't fail the save operation
        SharedAnalysisLogger.error(
          "Failed to trigger real-time TaskSync for step 5 update",
          syncError,
          {
            token,
            step: 5,
          },
        );
      }
    }

    res.json({
      success: true,
      message: "Data saved successfully",
    });
  } catch (error) {
    SharedAnalysisLogger.error("Failed to autosave step data", error, {
      token: req.params.token,
      step: parseInt(req.params.stepNumber),
    });

    res.status(500).json({
      success: false,
      message: "Failed to save step data",
    });
  }
});

// AI analysis for specific step
router.post("/:token/step/:stepNumber/analyze", async (req, res) => {
  try {
    const { token, stepNumber } = req.params;
    const step = parseInt(stepNumber, 10);

    if (isNaN(step) || step < 1 || step > 5) {
      return res.status(400).json({
        success: false,
        message: "AI analysis only available for steps 1-5",
      });
    }

    // Get the submission data first
    const submission = await db
      .select()
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token))
      .limit(1);

    if (submission.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Workflow submission not found",
      });
    }

    const meeting = await db
      .select()
      .from(meetings)
      .where(eq(meetings.id, submission[0].meetingId))
      .limit(1);

    if (meeting.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Meeting not found",
      });
    }

    // Try to find transcript - if none exists, check for existing sales analysis
    const transcript = await db
      .select()
      .from(transcripts)
      .where(eq(transcripts.meetingId, meeting[0].id))
      .limit(1);

    let context: any;

    // If no transcript, check if there's existing sales analysis data
    if (transcript.length === 0) {
      const existingSalesAnalysis = await db
        .select()
        .from(salesAnalyses)
        .where(eq(salesAnalyses.meetingId, meeting[0].id))
        .limit(1);

      if (existingSalesAnalysis.length === 0) {
        return res.status(404).json({
          success: false,
          message:
            "No transcript or analysis data available for this meeting. This shared analysis requires either a meeting transcript or existing sales analysis data.",
        });
      }

      // Use sales analysis data as fallback
      context = {
        meetingId: meeting[0].id,
        meetingTranscript: "", // No transcript available
        salesAnalysisData: existingSalesAnalysis[0], // Pass the entire sales analysis record
        participantEmails: meeting[0].participants
          .map((p) => p.email)
          .filter(Boolean) as string[],
        meetingDuration: meeting[0].duration,
        confidenceThreshold: 0.7,
      };
    } else {
      // Build AI analysis context with transcript
      context = {
        meetingId: meeting[0].id,
        meetingTranscript: transcript[0].rawText,
        meetingTranscriptStructured: transcript[0].content, // Add structured transcript for speaker filtering
        participantEmails: meeting[0].participants
          .map((p) => p.email)
          .filter(Boolean) as string[],
        meetingDuration: meeting[0].duration,
        confidenceThreshold: 0.7,
      };
    }

    // Previous step data is already fetched above

    let analysisResult;

    // Perform AI analysis based on step
    if (step === 1) {
      // Get participant name from GHL contact data linked to the meeting
      const linkedContact = await GHLContactPrefillingService.getContactDataForMeeting(meeting[0].id);
      
      // Use GHL contact name if available, otherwise check submission
      const participantName = linkedContact?.fullName || 
        (submission.length > 0 && submission[0].full_name ? submission[0].full_name : undefined);
      
      console.log(`[Personality Analysis] Using participant name: ${participantName || 'Not found - will use generic prompt'}`);
      
      // Add participant name to context
      const contextWithName = {
        ...context,
        participantName
      };
      
      analysisResult = await AIWorkflowAnalyzer.analyzePersonalProfile(contextWithName);
    } else if (step === 2) {
      const personalProfile =
        submission.length > 0
          ? {
              fullName: submission[0].full_name || undefined,
              email: submission[0].email || undefined,
              mobile: submission[0].mobile || undefined,
              passions: submission[0].passions || undefined,
              personality: submission[0].personality || undefined,
              techComfortLevel: submission[0].techComfortLevel as any,
              freeTimeActivities: submission[0].freeTimeActivities || undefined,
              currentReading: submission[0].currentReading || undefined,
            }
          : undefined;

      // Use BusinessOverviewOrchestrator for Step 2 to get complete metadata for all fields including arrays
      const { BusinessOverviewOrchestrator } = await import(
        "../services/businessOverviewOrchestrator"
      );
      const businessOverviewResult =
        await BusinessOverviewOrchestrator.analyzeBusinessOverview(
          context.meetingId,
        );

      // Convert the orchestrator result to the expected format for AI analysis result
      analysisResult = {
        data: {
          website: businessOverviewResult.website,
          socialPages: businessOverviewResult.socialPages,
          industryType: businessOverviewResult.industryType,
          businessDescription: businessOverviewResult.businessDescription,
          businessRunningLength: businessOverviewResult.businessRunningLength,
          primaryClientTypes: businessOverviewResult.primaryClientTypes,
          coreCompanyValues: businessOverviewResult.coreCompanyValues,
          currentSoftwareTools: businessOverviewResult.currentSoftwareTools,
        },
        metadata: {
          // Map the metadata from orchestrator to expected field names
          websiteAnalysis:
            businessOverviewResult.analysisMetadata?.websiteAnalysis,
          socialPagesAnalysis:
            businessOverviewResult.analysisMetadata?.socialPagesAnalysis ||
            businessOverviewResult.analysisMetadata?.socialAnalysis,
          industryTypeAnalysis:
            businessOverviewResult.analysisMetadata?.industryTypeAnalysis ||
            businessOverviewResult.analysisMetadata?.industryAnalysis,
          businessDescriptionAnalysis:
            businessOverviewResult.analysisMetadata
              ?.businessDescriptionAnalysis,
          businessRunningLengthAnalysis:
            businessOverviewResult.analysisMetadata
              ?.businessRunningLengthAnalysis,
          // Map the enhanced array field metadata correctly - these are directly on analysisMetadata, not nested
          primaryClientTypesAnalysis:
            businessOverviewResult.analysisMetadata
              ?.primaryClientTypesAnalysis ||
            businessOverviewResult.analysisMetadata?.clientTypesAnalysis,
          coreCompanyValuesAnalysis:
            businessOverviewResult.analysisMetadata
              ?.coreCompanyValuesAnalysis ||
            businessOverviewResult.analysisMetadata?.companyValuesAnalysis,
          currentSoftwareToolsAnalysis:
            businessOverviewResult.analysisMetadata
              ?.currentSoftwareToolsAnalysis ||
            businessOverviewResult.analysisMetadata?.softwareToolsAnalysis,
          sources: businessOverviewResult.analysisMetadata?.sources,
        },
        overallConfidence:
          businessOverviewResult.analysisMetadata?.combinedConfidence || 0.7,
      };
    } else if (step === 3) {
      // Fetch Sales Analysis data for the meeting
      let salesAnalysisData;
      try {
        const salesAnalysisRecords = await db
          .select()
          .from(salesAnalyses)
          .where(eq(salesAnalyses.meetingId, meeting[0].id))
          .limit(1);

        if (salesAnalysisRecords.length > 0) {
          const record = salesAnalysisRecords[0];
          salesAnalysisData = {
            currentChallenges: record.currentChallenges?.challenges || [],
            companyValues: record.companyValues?.values || [],
            roleSpecifications: record.roleSpecifications || {},
            jobDescription: record.jobDescription || {},
            talentProfile: record.talentProfile || {},
          };
        }
      } catch (error) {
        console.warn("Could not fetch Sales Analysis data:", error);
      }

      const previousData =
        submission.length > 0
          ? {
              personalProfile: {
                fullName: submission[0].fullName || undefined,
                email: submission[0].email || undefined,
                mobile: submission[0].mobile || undefined,
                passions: submission[0].passions || undefined,
                personality: submission[0].personality || undefined,
              },
              businessCore: {
                website: submission[0].website || undefined,
                industryType: submission[0].industryType
                  ? [submission[0].industryType]
                  : undefined,
                businessDescription:
                  submission[0].businessDescription || undefined,
              },
            }
          : undefined;
      analysisResult = await AIWorkflowAnalyzer.analyzeOperationalInsights(
        context,
        previousData,
        salesAnalysisData,
      );
    } else if (step === 4) {
      // Use DocumentFormatObjectivesService for Step 4 to generate recruitment intelligence
      SharedAnalysisLogger.info("Step 4: Using DocumentFormatObjectivesService for role objectives", {
        token,
        meetingId: meeting[0].id,
        hasTranscript: transcript.length > 0
      });

      // Helper function to safely extract array values
      const safeExtractArray = (value: any, fieldName: string): any[] => {
        if (!value) return [];
        if (Array.isArray(value)) return value;
        if (typeof value === 'string') {
          try {
            const parsed = JSON.parse(value);
            return Array.isArray(parsed) ? parsed : [parsed];
          } catch {
            return value ? [value] : [];
          }
        }
        if (typeof value === 'object') {
          return Object.values(value);
        }
        return [];
      };

      // Prepare form data for DocumentFormatObjectivesService
      const formData = {
        businessName: submission[0]?.fullName || 'Not specified',
        industry: submission[0]?.industryType 
          ? (Array.isArray(submission[0].industryType) 
            ? submission[0].industryType.join(', ') 
            : submission[0].industryType)
          : 'Not specified',
        businessOverview: submission[0]?.businessDescription || '',
        currentChallenges: safeExtractArray(submission[0]?.currentChallenges, 'currentChallenges').map((challenge: any) => {
          if (typeof challenge === 'string') {
            return {
              challenge: challenge,
              impact: 'high',
              category: 'operational'
            };
          }
          return {
            challenge: challenge.challenge || challenge.text || String(challenge),
            impact: challenge.impact || 'high',
            category: challenge.category || 'operational'
          };
        }),
        goals12Months: (() => {
          const goals = submission[0]?.goals12Months;
          if (!goals) return [];
          
          // Handle object format with transcriptGoals, industryBenchmarkGoals, etc.
          if (typeof goals === 'object' && !Array.isArray(goals)) {
            const allGoals: any[] = [];
            if (goals.transcriptGoals) allGoals.push(...safeExtractArray(goals.transcriptGoals, 'transcriptGoals'));
            if (goals.industryBenchmarkGoals) allGoals.push(...safeExtractArray(goals.industryBenchmarkGoals, 'industryBenchmarkGoals'));
            if (goals.suggestedGoals) allGoals.push(...safeExtractArray(goals.suggestedGoals, 'suggestedGoals'));
            return allGoals;
          }
          
          return safeExtractArray(goals, 'goals12Months');
        })(),
        teamStructure: submission[0]?.teamStructureData || { totalEmployees: 0 },
        timeAllocation: submission[0]?.timeAllocationData || {}
      };

      // Get transcript text
      const transcriptText = transcript.length > 0 ? transcript[0].rawText || "" : "";

      try {
        // Generate objectives using DocumentFormatObjectivesService
        const result = await DocumentFormatObjectivesService.generateDocumentFormatObjectives(
          transcriptText,
          formData,
          meeting[0].id
        );

        SharedAnalysisLogger.info("DocumentFormatObjectivesService completed", {
          token,
          meetingId: meeting[0].id,
          outcomesCount: result.analysis.coreOutcomes?.length || 0,
          hasRecruitmentIntelligence: !!result.analysis
        });

        // Transform coreOutcomes to the format expected by the database
        const transformedObjectives = result.analysis.coreOutcomes?.map((outcome, index) => ({
          text: outcome.title,
          isApproved: true,
          id: index,
          fullObjective: {
            title: outcome.title,
            successMetrics: outcome.successMetrics
          }
        })) || [];

        // Structure the analysis result to match the expected format
        analysisResult = {
          data: {
            coreObjectives: transformedObjectives
          },
          metadata: {
            enhancedObjectives: transformedObjectives.map((obj, index) => ({
              objective: obj.text,
              priority: "high",
              dependencies: result.analysis.coreOutcomes?.[index]?.successMetrics || []
            })),
            rawObjectives: transformedObjectives.map(obj => obj.text),
            analysisMetadata: result.metadata,
            recruitmentIntelligence: result.analysis,
            source: "DocumentFormatObjectivesService"
          },
          overallConfidence: result.confidence || 0.85
        };

      } catch (error) {
        SharedAnalysisLogger.error("DocumentFormatObjectivesService failed, falling back to AIWorkflowAnalyzer", error, {
          token,
          meetingId: meeting[0].id
        });
        
        // Fallback to original method if DocumentFormatObjectivesService fails
        const allPreviousData =
          submission.length > 0
            ? {
                personalProfile: {
                  fullName: submission[0].fullName || undefined,
                  passions: submission[0].passions || undefined,
                  personality: submission[0].personality || undefined,
                  techComfortLevel:
                    (submission[0].techComfortLevel as
                      | "beginner"
                      | "intermediate"
                      | "advanced"
                      | "expert") || undefined,
                },
                businessCore: {
                  industryType: submission[0].industryType
                    ? [submission[0].industryType]
                    : undefined,
                  businessDescription:
                    submission[0].businessDescription || undefined,
                  businessRunningLength:
                    submission[0].businessRunningLength || undefined,
                  primaryClientTypes:
                    submission[0].primaryClientTypes || undefined,
                  coreCompanyValues: submission[0].coreCompanyValues || undefined,
                  currentSoftwareTools:
                    submission[0].currentSoftwareTools || undefined,
                },
                operationalInsights: {
                  currentChallenges:
                    (submission[0].currentChallenges as any) || undefined,
                  goals12Months: submission[0].goals12Months || undefined,
                  timeAllocation: submission[0].timeAllocationData || undefined,
                  teamStructure: submission[0].teamStructureData || undefined,
                  busyImpact: (submission[0].busyImpactData as any) || undefined,
                },
              }
            : undefined;
        analysisResult = await AIWorkflowAnalyzer.analyzeRoleObjectives(
          context,
          allPreviousData,
        );
      }
    } else if (step === 5) {
      // Step 5: Key Tasks Analysis - gather all previous step data
      const allPreviousData =
        submission.length > 0
          ? {
              personalProfile: {
                fullName: submission[0].fullName || undefined,
                passions: submission[0].passions || undefined,
                personality: submission[0].personality || undefined,
                techComfortLevel:
                  (submission[0].techComfortLevel as
                    | "beginner"
                    | "intermediate"
                    | "advanced"
                    | "expert") || undefined,
              },
              businessCore: {
                industryType: submission[0].industryType
                  ? [submission[0].industryType]
                  : undefined,
                businessDescription:
                  submission[0].businessDescription || undefined,
                businessRunningLength:
                  submission[0].businessRunningLength || undefined,
                primaryClientTypes:
                  submission[0].primaryClientTypes || undefined,
                coreCompanyValues: submission[0].coreCompanyValues || undefined,
                currentSoftwareTools:
                  submission[0].currentSoftwareTools || undefined,
              },
              operationalInsights: {
                currentChallenges:
                  (submission[0].currentChallenges as any) || undefined,
                goals12Months: submission[0].goals12Months || undefined,
                timeAllocation: submission[0].timeAllocationData || undefined,
                teamStructure: submission[0].teamStructureData || undefined,
                busyImpact: (submission[0].busyImpactData as any) || undefined,
              },
              roleObjectives: {
                coreObjectives:
                  (submission[0].coreObjectives as any) || undefined,
                talentWorkHours: submission[0].talentWorkHours || undefined,
                talentWorkTimezone:
                  submission[0].talentWorkTimezone || undefined,
              },
            }
          : undefined;
      analysisResult = await AIWorkflowAnalyzer.analyzeKeyTasks(
        context,
        allPreviousData,
      );
    }

    const confidence = analysisResult?.overallConfidence || 0.8;

    SharedAnalysisLogger.aiAnalysis(step, Date.now(), confidence, {
      token,
      fieldsAnalyzed: Object.keys(analysisResult?.data || {}).length,
    });

    // Save analysis results to database and mark steps complete for Steps 1, 2, 3, and 4
    if (step === 1 && analysisResult?.data) {
      try {
        // Save Step 1 AI analysis data and metadata to database
        const currentSubmission = await db
          .select()
          .from(sharedAnalysisWorkflowSubmissions)
          .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token))
          .limit(1);

        if (currentSubmission.length > 0) {
          const currentAiScores = currentSubmission[0].aiConfidenceScores || {};

          // Structure the metadata properly with details for each field
          const structuredMetadata: any = {};

          // DEBUG: Log what metadata we received from AI analysis
          console.log("DEBUG: Step 1 AI Analysis Result Metadata", {
            token,
            hasMetadata: !!analysisResult.metadata,
            hasPassionAnalysis: !!analysisResult.metadata?.passionAnalysis,
            passionAnalysisKeys: Object.keys(
              analysisResult.metadata?.passionAnalysis || {},
            ),
            passionPromptLength:
              analysisResult.metadata?.passionAnalysis?.analysisPrompt
                ?.length || 0,
            passionQuotesCount:
              analysisResult.metadata?.passionAnalysis?.sourceQuotes?.length ||
              0,
            personalityPromptLength:
              analysisResult.metadata?.personalityAnalysis?.analysisPrompt
                ?.length || 0,
            personalityQuotesCount:
              analysisResult.metadata?.personalityAnalysis?.sourceQuotes
                ?.length || 0,
          });

          // Add metadata for passions field if analyzed
          if (analysisResult.metadata?.passionAnalysis) {
            // DEBUG: Log passion analysis metadata details
            console.log("DEBUG: Passion Analysis Metadata", {
              hasAnalysisPrompt:
                !!analysisResult.metadata.passionAnalysis.analysisPrompt,
              analysisPromptLength:
                analysisResult.metadata.passionAnalysis.analysisPrompt
                  ?.length || 0,
              analysisPromptPreview:
                analysisResult.metadata.passionAnalysis.analysisPrompt?.substring(
                  0,
                  100,
                ) || "N/A",
              hasSourceQuotes:
                !!analysisResult.metadata.passionAnalysis.sourceQuotes,
              sourceQuotesCount:
                analysisResult.metadata.passionAnalysis.sourceQuotes?.length ||
                0,
              firstQuote:
                analysisResult.metadata.passionAnalysis.sourceQuotes?.[0] ||
                "no quotes",
            });

            structuredMetadata.passions = {
              confidence:
                analysisResult.metadata.passionAnalysis.confidence || 0.5,
              dataSource: "ai_analysis",
              summary: analysisResult.metadata.passionAnalysis.summary || "",
              details: {
                analysisPrompt:
                  analysisResult.metadata.passionAnalysis.analysisPrompt || "",
                sourceQuotes:
                  analysisResult.metadata.passionAnalysis.sourceQuotes || [],
                aiModel:
                  analysisResult.metadata.passionAnalysis.aiModel ||
                  "claude-3-5-sonnet-20241022",
                aiProvider:
                  analysisResult.metadata.passionAnalysis.aiProvider ||
                  "claude",
                logicSummary:
                  analysisResult.metadata.passionAnalysis.summary || "",
                analysisTimestamp:
                  analysisResult.metadata.passionAnalysis.analysisTimestamp ||
                  new Date().toISOString(),
                confidence:
                  analysisResult.metadata.passionAnalysis.confidence || 0.5,
                summary: analysisResult.metadata.passionAnalysis.summary || "",
              },
            };
          }

          // Add metadata for personality field if analyzed
          if (analysisResult.metadata?.personalityAnalysis) {
            structuredMetadata.personality = {
              confidence:
                analysisResult.metadata.personalityAnalysis.confidence || 0.5,
              dataSource: "ai_analysis",
              summary:
                analysisResult.metadata.personalityAnalysis.summary || "",
              details: {
                analysisPrompt:
                  analysisResult.metadata.personalityAnalysis.analysisPrompt ||
                  "",
                sourceQuotes:
                  analysisResult.metadata.personalityAnalysis.sourceQuotes ||
                  [],
                aiModel:
                  analysisResult.metadata.personalityAnalysis.aiModel ||
                  "claude-3-5-sonnet-20241022",
                aiProvider:
                  analysisResult.metadata.personalityAnalysis.aiProvider ||
                  "claude",
                logicSummary:
                  analysisResult.metadata.personalityAnalysis.summary || "",
                analysisTimestamp:
                  analysisResult.metadata.personalityAnalysis
                    .analysisTimestamp || new Date().toISOString(),
                confidence:
                  analysisResult.metadata.personalityAnalysis.confidence || 0.5,
                summary:
                  analysisResult.metadata.personalityAnalysis.summary || "",
              },
            };
          }

          // Add metadata for techComfortLevel field if analyzed
          if (analysisResult.metadata?.techComfortAnalysis) {
            structuredMetadata.techComfortLevel = {
              confidence:
                analysisResult.metadata.techComfortAnalysis.confidence || 0.5,
              dataSource: "ai_analysis",
              summary:
                analysisResult.metadata.techComfortAnalysis.summary || "",
              details: {
                analysisPrompt:
                  analysisResult.metadata.techComfortAnalysis.analysisPrompt ||
                  "",
                sourceQuotes:
                  analysisResult.metadata.techComfortAnalysis.sourceQuotes ||
                  [],
                aiModel:
                  analysisResult.metadata.techComfortAnalysis.aiModel ||
                  "claude-3-5-sonnet-20241022",
                aiProvider:
                  analysisResult.metadata.techComfortAnalysis.aiProvider ||
                  "claude",
                logicSummary:
                  analysisResult.metadata.techComfortAnalysis.summary || "",
                analysisTimestamp:
                  analysisResult.metadata.techComfortAnalysis
                    .analysisTimestamp || new Date().toISOString(),
                confidence:
                  analysisResult.metadata.techComfortAnalysis.confidence || 0.5,
                summary:
                  analysisResult.metadata.techComfortAnalysis.summary || "",
              },
            };
          }

          // Add metadata for freeTimeActivities field if analyzed
          if (analysisResult.metadata?.freeTimeAnalysis) {
            structuredMetadata.freeTimeActivities = {
              confidence:
                analysisResult.metadata.freeTimeAnalysis.confidence || 0.5,
              dataSource: "ai_analysis",
              summary: analysisResult.metadata.freeTimeAnalysis.summary || "",
              details: {
                analysisPrompt:
                  analysisResult.metadata.freeTimeAnalysis.analysisPrompt || "",
                sourceQuotes:
                  analysisResult.metadata.freeTimeAnalysis.sourceQuotes || [],
                aiModel:
                  analysisResult.metadata.freeTimeAnalysis.aiModel ||
                  "claude-3-5-sonnet-20241022",
                aiProvider:
                  analysisResult.metadata.freeTimeAnalysis.aiProvider ||
                  "claude",
                logicSummary:
                  analysisResult.metadata.freeTimeAnalysis.summary || "",
                analysisTimestamp:
                  analysisResult.metadata.freeTimeAnalysis.analysisTimestamp ||
                  new Date().toISOString(),
                confidence:
                  analysisResult.metadata.freeTimeAnalysis.confidence || 0.5,
                summary: analysisResult.metadata.freeTimeAnalysis.summary || "",
              },
            };
          }

          // Add metadata for currentReading field if analyzed
          if (analysisResult.metadata?.currentReadingAnalysis) {
            structuredMetadata.currentReading = {
              confidence:
                analysisResult.metadata.currentReadingAnalysis.confidence ||
                0.5,
              dataSource: "ai_analysis",
              summary:
                analysisResult.metadata.currentReadingAnalysis.summary || "",
              details: {
                analysisPrompt:
                  analysisResult.metadata.currentReadingAnalysis
                    .analysisPrompt || "",
                sourceQuotes:
                  analysisResult.metadata.currentReadingAnalysis.sourceQuotes ||
                  [],
                aiModel:
                  analysisResult.metadata.currentReadingAnalysis.aiModel ||
                  "claude-3-5-sonnet-20241022",
                aiProvider:
                  analysisResult.metadata.currentReadingAnalysis.aiProvider ||
                  "claude",
                logicSummary:
                  analysisResult.metadata.currentReadingAnalysis.summary || "",
                analysisTimestamp:
                  analysisResult.metadata.currentReadingAnalysis
                    .analysisTimestamp || new Date().toISOString(),
                confidence:
                  analysisResult.metadata.currentReadingAnalysis.confidence ||
                  0.5,
                summary:
                  analysisResult.metadata.currentReadingAnalysis.summary || "",
              },
            };
          }

          const updatedAiScores = {
            ...currentAiScores,
            autoAnalyzed: true,
            analysisTimestamp: new Date().toISOString(),
            confidence: analysisResult.overallConfidence,
            passionAnalysis: structuredMetadata.passions,
            personalityAnalysis: structuredMetadata.personality,
            techComfortAnalysis: structuredMetadata.techComfortLevel,
            freeTimeAnalysis: structuredMetadata.freeTimeActivities,
            currentReadingAnalysis: structuredMetadata.currentReading,
          };

          // DEBUG: Log what we're about to save
          console.log("DEBUG: About to save Step 1 metadata", {
            token,
            hasPassionAnalysisPrompt:
              !!updatedAiScores.passionAnalysis?.details?.analysisPrompt,
            passionPromptLength:
              updatedAiScores.passionAnalysis?.details?.analysisPrompt
                ?.length || 0,
            passionQuotesCount:
              updatedAiScores.passionAnalysis?.details?.sourceQuotes?.length ||
              0,
            hasPersonalityAnalysisPrompt:
              !!updatedAiScores.personalityAnalysis?.details?.analysisPrompt,
            personalityPromptLength:
              updatedAiScores.personalityAnalysis?.details?.analysisPrompt
                ?.length || 0,
            personalityQuotesCount:
              updatedAiScores.personalityAnalysis?.details?.sourceQuotes
                ?.length || 0,
          });

          // Update submission with AI data and metadata
          await db
            .update(sharedAnalysisWorkflowSubmissions)
            .set({
              passions: (analysisResult.data as any).passions,
              personality: (analysisResult.data as any).personality,
              techComfortLevel: (analysisResult.data as any).techComfortLevel,
              freeTimeActivities: (analysisResult.data as any)
                .freeTimeActivities,
              currentReading: (analysisResult.data as any).currentReading,
              aiConfidenceScores: updatedAiScores,
              lastModifiedAt: new Date(),
            })
            .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token));

          SharedAnalysisLogger.info(
            "Step 1 AI analysis data and metadata saved",
            {
              token,
              confidence,
              fieldsAnalyzed: Object.keys(analysisResult.data || {}).length,
              hasPassionAnalysis: !!structuredMetadata.passions,
              hasPersonalityAnalysis: !!structuredMetadata.personality,
            },
          );

          // Override the metadata to return structured version
          analysisResult.metadata = structuredMetadata;
        }
      } catch (saveError) {
        SharedAnalysisLogger.error(
          "Failed to save Step 1 analysis results",
          saveError,
          { token },
        );
        // Continue with response even if save fails
      }
    } else if (step === 2 && analysisResult?.data) {
      try {
        // Log the metadata received from AI analysis
        SharedAnalysisLogger.info("Step 2 AI analysis metadata received", {
          token,
          hasMetadata: !!analysisResult.metadata,
          metadataKeys: Object.keys(analysisResult.metadata || {}),
          hasWebsiteAnalysis: !!analysisResult.metadata?.websiteAnalysis,
          hasSocialPagesAnalysis:
            !!analysisResult.metadata?.socialPagesAnalysis,
          hasPrimaryClientTypesAnalysis:
            !!analysisResult.metadata?.primaryClientTypesAnalysis,
          hasCoreCompanyValuesAnalysis:
            !!analysisResult.metadata?.coreCompanyValuesAnalysis,
          hasCurrentSoftwareToolsAnalysis:
            !!analysisResult.metadata?.currentSoftwareToolsAnalysis,
          hasIndustryTypeAnalysis:
            !!analysisResult.metadata?.industryTypeAnalysis,
          hasBusinessDescriptionAnalysis:
            !!analysisResult.metadata?.businessDescriptionAnalysis,
          hasBusinessRunningLengthAnalysis:
            !!analysisResult.metadata?.businessRunningLengthAnalysis,
        });

        // Save Step 2 AI analysis metadata to aiConfidenceScores
        const currentSubmission = await db
          .select()
          .from(sharedAnalysisWorkflowSubmissions)
          .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token))
          .limit(1);

        if (currentSubmission.length > 0) {
          const currentAiScores = currentSubmission[0].aiConfidenceScores || {};
          const updatedAiScores = {
            ...currentAiScores,
            autoAnalyzed: true,
            analysisTimestamp: new Date().toISOString(),
            confidence: analysisResult.overallConfidence,
            // Add business-specific analysis metadata from BusinessOverviewOrchestrator
            sources: analysisResult.metadata?.sources || [],
            websiteAnalysis: analysisResult.metadata?.websiteAnalysis,
            industryTypeAnalysis: analysisResult.metadata?.industryTypeAnalysis,
            businessDescriptionAnalysis:
              analysisResult.metadata?.businessDescriptionAnalysis,
            businessRunningLengthAnalysis:
              analysisResult.metadata?.businessRunningLengthAnalysis,
            // Map the array field metadata correctly from EnhancedBusinessAnalysisService
            // The service returns clientTypesAnalysis, companyValuesAnalysis, softwareToolsAnalysis
            // But we need to store them as primaryClientTypesAnalysis, coreCompanyValuesAnalysis, currentSoftwareToolsAnalysis
            primaryClientTypesAnalysis:
              analysisResult.metadata?.clientTypesAnalysis ||
              analysisResult.metadata?.primaryClientTypesAnalysis,
            coreCompanyValuesAnalysis:
              analysisResult.metadata?.companyValuesAnalysis ||
              analysisResult.metadata?.coreCompanyValuesAnalysis,
            currentSoftwareToolsAnalysis:
              analysisResult.metadata?.softwareToolsAnalysis ||
              analysisResult.metadata?.currentSoftwareToolsAnalysis,
            socialPagesAnalysis:
              analysisResult.metadata?.socialPagesAnalysis ||
              analysisResult.metadata?.socialAnalysis,
            // Add detailed field-specific evidence from EnhancedBusinessAnalysisService
            primaryClientTypesEvidence:
              analysisResult.metadata?.clientTypesAnalysis?.evidenceQuotes ||
              [],
            coreCompanyValuesEvidence:
              analysisResult.metadata?.companyValuesAnalysis?.evidenceQuotes ||
              [],
            currentSoftwareToolsEvidence:
              analysisResult.metadata?.softwareToolsAnalysis?.evidenceQuotes ||
              [],
            // Field-specific confidence scores
            primaryClientTypesConfidence:
              analysisResult.metadata?.clientTypesAnalysis?.confidence,
            coreCompanyValuesConfidence:
              analysisResult.metadata?.companyValuesAnalysis?.confidence,
            currentSoftwareToolsConfidence:
              analysisResult.metadata?.softwareToolsAnalysis?.confidence,
          };

          // Update both the actual data fields AND aiConfidenceScores in database
          const stepData = analysisResult.data as any;

          // Log what we're about to save for debugging
          SharedAnalysisLogger.info(
            "Step 2 AI extraction results before saving",
            {
              token,
              primaryClientTypes: stepData.primaryClientTypes,
              coreCompanyValues: stepData.coreCompanyValues,
              currentSoftwareTools: stepData.currentSoftwareTools,
              hasWebsite: !!stepData.website,
              hasIndustry: !!stepData.industryType,
            },
          );

          // Only save fields with actual meaningful data to avoid overwriting existing data
          const updateData: any = {
            // Always update metadata
            aiConfidenceScores: updatedAiScores,
            lastModifiedAt: new Date(),
          };

          // Only update string fields that have actual content
          if (
            typeof stepData.website === "string" &&
            stepData.website.trim().length > 0
          ) {
            updateData.website = stepData.website;
          } else if (
            stepData.website !== undefined &&
            stepData.website !== null
          ) {
            SharedAnalysisLogger.info(
              "Skipping website update due to empty or invalid value",
              {
                token,
                value: stepData.website,
              },
            );
          }

          // Only update arrays that have actual items
          if (
            Array.isArray(stepData.socialPages) &&
            stepData.socialPages.length > 0
          ) {
            updateData.socialPages = stepData.socialPages;
          } else if (
            stepData.socialPages !== undefined &&
            stepData.socialPages !== null
          ) {
            SharedAnalysisLogger.info(
              "Skipping socialPages update due to empty array",
              {
                token,
                length: Array.isArray(stepData.socialPages)
                  ? stepData.socialPages.length
                  : "not an array",
              },
            );
          }

          if (
            typeof stepData.industryType === "string" &&
            stepData.industryType.trim().length > 0
          ) {
            updateData.industryType = stepData.industryType;
          } else if (
            stepData.industryType !== undefined &&
            stepData.industryType !== null
          ) {
            SharedAnalysisLogger.info(
              "Skipping industryType update due to empty or invalid value",
              {
                token,
                value: stepData.industryType,
              },
            );
          }

          if (
            typeof stepData.businessDescription === "string" &&
            stepData.businessDescription.trim().length > 0
          ) {
            updateData.businessDescription = stepData.businessDescription;
          } else if (
            stepData.businessDescription !== undefined &&
            stepData.businessDescription !== null
          ) {
            SharedAnalysisLogger.info(
              "Skipping businessDescription update due to empty or invalid value",
              {
                token,
                value: stepData.businessDescription,
              },
            );
          }

          // Critical array fields - only update if they have actual data
          if (
            Array.isArray(stepData.primaryClientTypes) &&
            stepData.primaryClientTypes.length > 0
          ) {
            updateData.primaryClientTypes = stepData.primaryClientTypes;
          } else if (
            stepData.primaryClientTypes !== undefined &&
            stepData.primaryClientTypes !== null
          ) {
            SharedAnalysisLogger.info(
              "Skipping primaryClientTypes update due to empty array",
              {
                token,
                length: Array.isArray(stepData.primaryClientTypes)
                  ? stepData.primaryClientTypes.length
                  : "not an array",
              },
            );
          }

          if (
            Array.isArray(stepData.coreCompanyValues) &&
            stepData.coreCompanyValues.length > 0
          ) {
            updateData.coreCompanyValues = stepData.coreCompanyValues;
          } else if (
            stepData.coreCompanyValues !== undefined &&
            stepData.coreCompanyValues !== null
          ) {
            SharedAnalysisLogger.info(
              "Skipping coreCompanyValues update due to empty array",
              {
                token,
                length: Array.isArray(stepData.coreCompanyValues)
                  ? stepData.coreCompanyValues.length
                  : "not an array",
              },
            );
          }

          if (
            typeof stepData.businessRunningLength === "string" &&
            stepData.businessRunningLength.trim().length > 0
          ) {
            updateData.businessRunningLength = stepData.businessRunningLength;
          } else if (
            stepData.businessRunningLength !== undefined &&
            stepData.businessRunningLength !== null
          ) {
            SharedAnalysisLogger.info(
              "Skipping businessRunningLength update due to empty or invalid value",
              {
                token,
                value: stepData.businessRunningLength,
              },
            );
          }

          if (
            Array.isArray(stepData.currentSoftwareTools) &&
            stepData.currentSoftwareTools.length > 0
          ) {
            updateData.currentSoftwareTools = stepData.currentSoftwareTools;
          } else if (
            stepData.currentSoftwareTools !== undefined &&
            stepData.currentSoftwareTools !== null
          ) {
            SharedAnalysisLogger.info(
              "Skipping currentSoftwareTools update due to empty array",
              {
                token,
                length: Array.isArray(stepData.currentSoftwareTools)
                  ? stepData.currentSoftwareTools.length
                  : "not an array",
              },
            );
          }

          // Log what metadata is being saved to database
          SharedAnalysisLogger.info("Saving Step 2 metadata to database", {
            token,
            metadataFieldsInUpdateData: Object.keys(updatedAiScores).filter(
              (k) => k.includes("Analysis"),
            ),
            hasWebsiteAnalysisInDB: !!updatedAiScores.websiteAnalysis,
            hasSocialPagesAnalysisInDB: !!updatedAiScores.socialPagesAnalysis,
            hasPrimaryClientTypesAnalysisInDB:
              !!updatedAiScores.primaryClientTypesAnalysis,
            hasCoreCompanyValuesAnalysisInDB:
              !!updatedAiScores.coreCompanyValuesAnalysis,
            hasCurrentSoftwareToolsAnalysisInDB:
              !!updatedAiScores.currentSoftwareToolsAnalysis,
            hasIndustryTypeAnalysisInDB: !!updatedAiScores.industryTypeAnalysis,
            hasBusinessDescriptionAnalysisInDB:
              !!updatedAiScores.businessDescriptionAnalysis,
            hasBusinessRunningLengthAnalysisInDB:
              !!updatedAiScores.businessRunningLengthAnalysis,
          });

          await db
            .update(sharedAnalysisWorkflowSubmissions)
            .set(updateData)
            .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token));

          SharedAnalysisLogger.info(
            "Step 2 AI analysis data and metadata saved",
            {
              token,
              confidence,
              fieldsAnalyzed: Object.keys(analysisResult.metadata || {}).length,
              primaryClientTypes: stepData.primaryClientTypes?.length || 0,
              coreCompanyValues: stepData.coreCompanyValues?.length || 0,
              currentSoftwareTools: stepData.currentSoftwareTools?.length || 0,
              savedFields: Object.keys(updateData),
            },
          );
        }

        // Mark Step 2 as complete after successful AI analysis
        await WorkflowStepManager.markStepComplete(token, 2);
        SharedAnalysisLogger.info("Step 2 marked complete after AI analysis", {
          token,
          confidence,
        });
      } catch (saveError) {
        SharedAnalysisLogger.error(
          "Failed to save Step 2 analysis",
          saveError,
          { token },
        );
        // Continue with response even if save fails
      }
    } else if (step === 3 && analysisResult?.data) {
      try {
        const currentSubmission = await db
          .select()
          .from(sharedAnalysisWorkflowSubmissions)
          .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token))
          .limit(1);

        if (currentSubmission.length > 0) {
          // Save Step 3 analysis results (current challenges, goals, etc.)
          const stepData = analysisResult.data as any;

          // Save Step 3 AI analysis metadata to aiConfidenceScores
          const currentAiScores = currentSubmission[0].aiConfidenceScores || {};
          const updatedAiScores = {
            ...currentAiScores,
            autoAnalyzedStep3: true,
            analysisTimestampStep3: new Date().toISOString(),
            confidenceStep3: analysisResult.overallConfidence,
            // Add operational insights-specific analysis metadata
            currentChallengesAnalysis:
              analysisResult.metadata?.currentChallengesAnalysis,
            goals12MonthsAnalysis:
              analysisResult.metadata?.goals12MonthsAnalysis,
            timeAllocationAnalysis:
              analysisResult.metadata?.timeAllocationAnalysis,
            teamStructureAnalysis:
              analysisResult.metadata?.teamStructureAnalysis,
            busyImpactAnalysis: analysisResult.metadata?.busyImpactAnalysis,
            // Add detailed evidence if available
            currentChallengesEvidence:
              analysisResult.metadata?.currentChallengesEvidence || [],
            goals12MonthsEvidence:
              analysisResult.metadata?.goals12MonthsEvidence || [],
            sourcesStep3: analysisResult.metadata?.sources || [],
          };

          await db
            .update(sharedAnalysisWorkflowSubmissions)
            .set({
              currentChallenges: stepData.currentChallenges || [],
              goals12Months: stepData.goals12Months || undefined,
              timeAllocationData: stepData.timeAllocation || undefined,
              teamStructureData: stepData.teamStructure || undefined,
              busyImpactData: stepData.busyImpact || undefined,
              aiConfidenceScores: updatedAiScores,
              lastModifiedAt: new Date(),
            })
            .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token));

          SharedAnalysisLogger.info(
            "Step 3 AI analysis data and metadata saved",
            {
              token,
              confidence: analysisResult.overallConfidence,
              hasCurrentChallenges: !!stepData.currentChallenges?.length,
              hasGoals: !!stepData.goals12Months,
            },
          );

          // Mark Step 3 as complete after successful AI analysis and data save
          await WorkflowStepManager.markStepComplete(token, 3);

          SharedAnalysisLogger.info(
            "Enhanced Step 3 analysis results saved and step marked complete",
            {
              token,
              confidence,
              challengesCount: stepData.currentChallenges?.length || 0,
              hasGoals: !!stepData.goals12Months,
              hasTimeAllocation: !!stepData.timeAllocation,
            },
          );
        }
      } catch (saveError) {
        SharedAnalysisLogger.error(
          "Failed to save Step 3 analysis results",
          saveError,
          { token },
        );
        // Continue with response even if save fails
      }
    } else if (step === 4 && analysisResult?.metadata) {
      try {
        const currentSubmission = await db
          .select()
          .from(sharedAnalysisWorkflowSubmissions)
          .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token))
          .limit(1);

        if (currentSubmission.length > 0) {
          const currentAiScores = currentSubmission[0].aiConfidenceScores || {};
          const updatedAiScores = {
            ...currentAiScores,
            autoAnalyzed: true,
            analysisTimestamp: new Date().toISOString(),
            confidence: analysisResult.overallConfidence,
            enhancedObjectives: analysisResult.metadata.enhancedObjectives,
            rawObjectives: analysisResult.metadata.rawObjectives,
            analysisMetadata: analysisResult.metadata.analysisMetadata,
            source:
              analysisResult.metadata.source ||
              "Enhanced Multi-Source Analysis",
          };

          // Get existing objectives to preserve approval status
          const existingObjectives = currentSubmission[0].coreObjectives || [];

          // Extract simplified objectives from enhanced objectives while preserving approval status
          const simplifiedObjectives =
            analysisResult.metadata.enhancedObjectives?.map(
              (obj: any, index: number) => {
                // Check if there's an existing objective with approval status
                const existingObj =
                  Array.isArray(existingObjectives) &&
                  existingObjectives[index];
                const hasApprovalStatus =
                  existingObj &&
                  typeof existingObj === "object" &&
                  "isApproved" in existingObj;

                // Return object with approval status if it exists, otherwise just the text
                if (hasApprovalStatus) {
                  return {
                    text: obj.objective,
                    isApproved: existingObj.isApproved,
                    id: existingObj.id || index,
                  };
                }

                // For new objectives, return the new format with default approval status
                return {
                  text: obj.objective,
                  isApproved: true, // Default to approved
                  id: index,
                };
              },
            ) || [];

          // Convert enhanced objectives to tasks with impact/effort ratings
          const simplifiedTasks =
            analysisResult.metadata.enhancedObjectives
              ?.flatMap(
                (obj: any) =>
                  obj.dependencies?.map((dep: string) => {
                    // Convert priority to impact/effort ratings
                    const priority = obj.priority || "medium";
                    const impactRating =
                      priority === "high" ? 8 : priority === "medium" ? 6 : 4;
                    const effortRating = 4; // Default low effort for delegation readiness

                    return {
                      title: dep,
                      description: `Supporting task for: ${obj.objective}`,
                      impactRating,
                      effortRating,
                      estimatedHours: 10,
                      // Keep legacy priority for backward compatibility
                      priority: priority,
                    };
                  }) || [],
              )
              .slice(0, 5) || [];

          // Save enhanced objectives data to database with recruitment intelligence
          // Note: Step 4 should NOT save keyTasks - that's Step 5's responsibility
          await db
            .update(sharedAnalysisWorkflowSubmissions)
            .set({
              coreObjectives: simplifiedObjectives,
              // Save recruitment intelligence from DocumentFormatObjectivesService
              recruitmentIntelligence: analysisResult.metadata?.recruitmentIntelligence || null,
              // REMOVED keyTasks from Step 4 - only Step 5 manages keyTasks
              aiConfidenceScores: updatedAiScores,
              lastModifiedAt: new Date(),
            })
            .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token));

          SharedAnalysisLogger.info(
            "Enhanced objectives analysis saved to database",
            {
              token,
              confidence: analysisResult.overallConfidence,
              objectivesCount:
                analysisResult.metadata.enhancedObjectives?.length || 0,
              hasRecruitmentIntelligence: !!analysisResult.metadata?.recruitmentIntelligence,
              recruitmentChallengesCount: analysisResult.metadata?.recruitmentIntelligence?.recruitmentChallenges?.length || 0,
              source: analysisResult.metadata?.source || "Unknown",
            },
          );

          // Mark Step 4 as complete after successful AI analysis and data save
          await WorkflowStepManager.markStepComplete(token, 4);
          SharedAnalysisLogger.info(
            "Step 4 marked complete after AI analysis",
            { token, confidence: analysisResult.overallConfidence },
          );
        }
      } catch (saveError) {
        SharedAnalysisLogger.error(
          "Failed to save Step 4 enhanced metadata",
          saveError,
          { token },
        );
        // Continue with response even if save fails
      }
    } else if (step === 5 && analysisResult?.data) {
      // Save Step 5 (Key Tasks) analysis results
      try {
        const currentSubmission = await db
          .select()
          .from(sharedAnalysisWorkflowSubmissions)
          .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token))
          .limit(1);

        if (currentSubmission.length > 0) {
          const stepData = analysisResult.data as any;

          // Save Step 5 AI analysis metadata to aiConfidenceScores
          const currentAiScores = currentSubmission[0].aiConfidenceScores || {};
          const updatedAiScores = {
            ...currentAiScores,
            autoAnalyzedStep5: true,
            analysisTimestampStep5: new Date().toISOString(),
            confidenceStep5: analysisResult.overallConfidence,
            keyTasksAnalysis: analysisResult.metadata,
          };

          // Save the key tasks from Step 5 analysis
          await db
            .update(sharedAnalysisWorkflowSubmissions)
            .set({
              keyTasks: stepData.keyTasks || [],
              talentWorkHours: stepData.talentWorkHours || undefined,
              talentWorkTimezone: stepData.talentWorkTimezone || undefined,
              aiConfidenceScores: updatedAiScores,
              lastModifiedAt: new Date(),
            })
            .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token));

          // REAL-TIME TASKSYNC: Trigger sync when AI analysis generates key tasks
          if (
            stepData.keyTasks &&
            Array.isArray(stepData.keyTasks) &&
            stepData.keyTasks.length > 0
          ) {
            try {
              // Get meeting ID from submission
              const meetingId = currentSubmission[0].meetingId || 0;
              
              // Use the helper function that uses the fixed newTaskSyncService
              const syncResult = await syncContactToTaskSync(
                currentSubmission[0],
                meetingId,
                token
              );

              SharedAnalysisLogger.info(
                "Real-time TaskSync triggered after Step 5 AI analysis",
                {
                  token,
                  syncResult: syncResult.success,
                  confidence: analysisResult.overallConfidence,
                },
              );
            } catch (syncError) {
              // Log error but don't fail the analysis save
              SharedAnalysisLogger.error(
                "Real-time TaskSync failed after Step 5 AI analysis",
                syncError,
                {
                  token,
                  tasksCount: stepData.keyTasks?.length || 0,
                },
              );
            }
          }

          SharedAnalysisLogger.info(
            "Step 5 Key Tasks analysis saved to database",
            {
              token,
              confidence: analysisResult.overallConfidence,
              tasksCount: stepData.keyTasks?.length || 0,
              workHours: stepData.talentWorkHours,
              workTimezone: stepData.talentWorkTimezone,
            },
          );

          // Mark Step 5 as complete after successful AI analysis and data save
          await WorkflowStepManager.markStepComplete(token, 5);
        }
      } catch (saveError) {
        SharedAnalysisLogger.error(
          "Failed to save Step 5 analysis results",
          saveError,
          { token },
        );
        // Continue with response even if save fails
      }
    }

    res.json({
      success: true,
      analysisResult: analysisResult?.data || {},
      metadata: analysisResult?.metadata,
      step,
    });
  } catch (error) {
    SharedAnalysisLogger.error("AI analysis failed", error, {
      token: req.params.token,
      step: parseInt(req.params.stepNumber),
    });

    res.status(500).json({
      success: false,
      message: "AI analysis failed",
    });
  }
});

// Get AI suggestions for a specific step using shareToken
router.get("/:token/step/:stepNumber/ai-suggestions", async (req, res) => {
  try {
    const { token, stepNumber } = req.params;
    const step = parseInt(stepNumber, 10);

    if (isNaN(step) || step < 1 || step > 6) {
      return res.status(400).json({
        success: false,
        message: "Invalid step number",
      });
    }

    // Get submission to find meetingId
    const submission = await db
      .select()
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token))
      .limit(1);

    if (submission.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Submission not found",
      });
    }

    const meetingId = submission[0].meetingId;
    if (!meetingId) {
      return res.status(400).json({
        success: false,
        message: "Meeting ID not found for this submission",
      });
    }

    // Handle Step 3 (Operational Insights) AI suggestions
    if (step === 3) {
      try {
        SharedAnalysisLogger.info("Fetching AI suggestions for Step 3", {
          meetingId,
          token,
          step,
        });

        const operationalInsightsService = await import(
          "../services/operationalInsightsAnalysisService"
        );
        const result =
          await operationalInsightsService.OperationalInsightsAnalysisService.analyzeOperationalInsights(
            meetingId,
          );

        if (result) {
          const normalizedGoals = normalizeGoals12Months(result.goals12Months);
          SharedAnalysisLogger.info(
            "AI operational insights retrieved successfully",
            {
              meetingId,
              hasGoals: !!normalizedGoals,
              transcriptGoalsCount:
                normalizedGoals?.transcriptGoals?.length || 0,
              industryGoalsCount:
                normalizedGoals?.industryBenchmarkGoals?.length || 0,
              hasTeamStructure: !!result.teamStructure,
              hasBusyImpact: !!result.busyImpact,
            },
          );

          // Save the AI analysis results to the database
          try {
            const currentAiScores = submission[0].aiConfidenceScores || {};
            const updatedAiScores = {
              ...currentAiScores,
              autoAnalyzedStep3: true,
              analysisTimestampStep3: new Date().toISOString(),
              confidenceStep3: result.confidence || 0.75,
              currentChallengesAnalysis:
                result.metadata?.currentChallengesAnalysis,
              goals12MonthsAnalysis: result.metadata?.goals12MonthsAnalysis,
              teamStructureAnalysis: result.metadata?.teamStructureAnalysis,
              busyImpactAnalysis: result.metadata?.busyImpactAnalysis,
            };

            // Create fieldMetadata structure for Step 3 with all 14 individual fields
            const step3FieldMetadata: any = {};

            // Define all 14 Step 3 fields
            const step3FieldPaths = [
              "currentChallenges",
              "goals12Months",
              "timeAllocation.adminWork",
              "timeAllocation.clientWork",
              "timeAllocation.businessDevelopment",
              "timeAllocation.other",
              "teamStructure.totalEmployees",
              "teamStructure.roles",
              "teamStructure.others",
              "busyImpact.quoteResponseTimes",
              "busyImpact.jobUpdateFrequency",
              "busyImpact.customerCommunication",
              "busyImpact.missedOpportunities",
              "busyImpact.overtimeWork",
            ];

            // Process each field
            step3FieldPaths.forEach((fieldPath) => {
              // Check if we have metadata for this field in the result
              const metadata = result.metadata?.[fieldPath];

              if (metadata) {
                // Direct field metadata (from individual field analysis)
                step3FieldMetadata[fieldPath] = {
                  dataSource: "ai_analysis",
                  confidence: Math.round((metadata.confidence || 0.75) * 100),
                  summary: metadata.summary || `AI analyzed ${fieldPath}`,
                  details: {
                    analysisPrompt:
                      metadata.analysisPrompt ||
                      `Extract ${fieldPath} information`,
                    sourceQuotes: metadata.sourceQuotes || [],
                    aiModel: metadata.aiModel || "claude-3-5-sonnet-20241022",
                    aiProvider: metadata.aiProvider || "claude",
                    logicSummary:
                      metadata.logicSummary ||
                      metadata.summary ||
                      `Analyzed ${fieldPath}`,
                    analysisTimestamp:
                      metadata.analysisTimestamp || new Date().toISOString(),
                  },
                };
              } else {
                // Try to get metadata from aggregate analysis
                let aggregateMetadata: any = null;
                let fieldValue: any = null;

                if (fieldPath === "currentChallenges") {
                  aggregateMetadata =
                    result.metadata?.currentChallengesAnalysis;
                  fieldValue = result.currentChallenges;
                } else if (fieldPath === "goals12Months") {
                  aggregateMetadata = result.metadata?.goals12MonthsAnalysis;
                  fieldValue = normalizedGoals;
                } else if (fieldPath.startsWith("timeAllocation.")) {
                  aggregateMetadata = result.metadata?.timeAllocationAnalysis;
                  const subField = fieldPath.split(".")[1];
                  fieldValue = result.timeAllocation?.[subField];
                } else if (fieldPath.startsWith("teamStructure.")) {
                  aggregateMetadata = result.metadata?.teamStructureAnalysis;
                  const subField = fieldPath.split(".")[1];
                  fieldValue = result.teamStructure?.[subField];
                } else if (fieldPath.startsWith("busyImpact.")) {
                  aggregateMetadata = result.metadata?.busyImpactAnalysis;
                  const subField = fieldPath.split(".")[1];
                  fieldValue = result.busyImpact?.[subField];
                }

                if (aggregateMetadata) {
                  step3FieldMetadata[fieldPath] = {
                    dataSource: "ai_analysis",
                    confidence: Math.round(
                      (aggregateMetadata.confidence || 0.75) * 100,
                    ),
                    summary:
                      aggregateMetadata.summary || `AI analyzed ${fieldPath}`,
                    details: {
                      analysisPrompt:
                        aggregateMetadata.analysisPrompt ||
                        `Extract ${fieldPath.replace(/\./g, " ")} information`,
                      sourceQuotes: aggregateMetadata.sourceQuotes || [],
                      aiModel:
                        aggregateMetadata.aiModel ||
                        "claude-3-5-sonnet-20241022",
                      aiProvider: aggregateMetadata.aiProvider || "claude",
                      logicSummary:
                        aggregateMetadata.logicSummary ||
                        aggregateMetadata.summary ||
                        `Analyzed ${fieldPath}`,
                      analysisTimestamp:
                        aggregateMetadata.analysisTimestamp ||
                        new Date().toISOString(),
                    },
                  };
                } else {
                  // Default metadata for fields without analysis
                  step3FieldMetadata[fieldPath] = {
                    dataSource: fieldValue ? "manual_entry" : "not_provided",
                    confidence: 0,
                    summary: fieldValue
                      ? "Data manually entered"
                      : "Data not provided",
                    details: {
                      analysisPrompt: `Extract ${fieldPath.replace(/\./g, " ")} information`,
                      sourceQuotes: [],
                      aiModel: "none",
                      aiProvider: "none",
                      logicSummary: "No AI analysis available",
                      analysisTimestamp: new Date().toISOString(),
                    },
                  };
                }
              }
            });

            SharedAnalysisLogger.info(
              "Created Step 3 fieldMetadata with all 14 fields",
              {
                token,
                fieldsCreated: Object.keys(step3FieldMetadata),
                fieldCount: Object.keys(step3FieldMetadata).length,
              },
            );

            // Include fieldMetadata in updatedAiScores
            updatedAiScores.fieldMetadata = {
              ...((currentAiScores.fieldMetadata as any) || {}),
              step3: step3FieldMetadata,
            };

            // Save Step 3 data to database
            await db
              .update(sharedAnalysisWorkflowSubmissions)
              .set({
                goals12Months: normalizedGoals, // Save the 12-month goals
                currentChallenges: result.currentChallenges || [],
                busyImpactData: result.busyImpact || null,
                timeAllocationData:
                  result.timeAllocation &&
                  typeof result.timeAllocation === "object" &&
                  !Array.isArray(result.timeAllocation)
                    ? result.timeAllocation
                    : null,
                teamStructureData: result.teamStructure || null,
                aiConfidenceScores: updatedAiScores,
                lastModifiedAt: new Date(),
              })
              .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token));

            SharedAnalysisLogger.info(
              "Step 3 operational insights saved to database",
              {
                token,
                confidence: result.confidence || 0.75,
                goalsCount: normalizedGoals?.transcriptGoals?.length || 0,
              },
            );
          } catch (saveError) {
            SharedAnalysisLogger.error(
              "Failed to save Step 3 AI analysis results",
              saveError,
              { token },
            );
            // Continue with response even if save fails
          }

          return res.json({
            success: true,
            data: {
              goals12Months: normalizedGoals,
              currentChallenges: result.currentChallenges,
              teamStructure: result.teamStructure,
              busyImpact: result.busyImpact,
              timeAllocation: result.timeAllocation,
              currentSoftwareTools: result.currentSoftwareTools,
              confidence: result.confidence || 0.75,
            },
            metadata: {
              stepNumber: step,
              meetingId,
              source: "AI transcript analysis",
              timestamp: new Date().toISOString(),
              teamStructureAnalysis: result.metadata?.teamStructureAnalysis,
              busyImpactAnalysis: result.metadata?.busyImpactAnalysis,
            },
          });
        } else {
          SharedAnalysisLogger.info(
            "No AI operational insights found for meeting",
            { meetingId },
          );
        }
      } catch (error) {
        SharedAnalysisLogger.error(
          "Error fetching operational insights",
          error,
          { meetingId, token, step },
        );
      }
    }

    // For other steps or fallback, return empty data structure
    res.json({
      success: true,
      data: {},
      metadata: {
        stepNumber: step,
        meetingId,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    SharedAnalysisLogger.error("Error fetching AI suggestions", error, {
      token: req.params.token,
      stepNumber: parseInt(req.params.stepNumber),
    });
    res.status(500).json({
      success: false,
      message: "Failed to fetch AI suggestions",
    });
  }
});

// Mark step as complete
router.post("/:token/step/:stepNumber/complete", async (req, res) => {
  try {
    const { token, stepNumber } = req.params;
    const step = parseInt(stepNumber, 10);

    if (isNaN(step) || step < 1 || step > 6) {
      return res.status(400).json({
        success: false,
        message: "Invalid step number",
      });
    }

    await WorkflowStepManager.markStepComplete(token, step);

    SharedAnalysisLogger.info(`Step ${step} marked complete`, { token });

    // REAL-TIME TASKSYNC: Trigger sync when step 5 (Key Tasks) is marked as complete
    if (step === 5) {
      try {
        // Get submission data to check for key tasks
        const submission = await db
          .select()
          .from(sharedAnalysisWorkflowSubmissions)
          .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token))
          .limit(1);

        if (
          submission.length > 0 &&
          submission[0].keyTasks &&
          Array.isArray(submission[0].keyTasks) &&
          submission[0].keyTasks.length > 0
        ) {
          const submissionData = submission[0];
          
          // Get meeting ID from submission
          const meetingId = submissionData.meetingId || 0;
          
          // Use the helper function that uses the fixed newTaskSyncService
          const syncResult = await syncContactToTaskSync(
            submissionData,
            meetingId,
            token
          );

          SharedAnalysisLogger.info(
            "TaskSync completed for Step 5",
            {
              token,
              syncResult: syncResult?.success || false,
            },
          );
        }
      } catch (syncError) {
        // Log error but don't fail the step completion
        SharedAnalysisLogger.error(
          "Real-time TaskSync failed for Step 5 completion",
          syncError,
          {
            token,
            step: 5,
          },
        );
      }
    }

    res.json({
      success: true,
      message: `Step ${step} completed successfully`,
    });
  } catch (error) {
    SharedAnalysisLogger.error("Failed to mark step complete", error, {
      token: req.params.token,
      step: parseInt(req.params.stepNumber),
    });

    res.status(500).json({
      success: false,
      message: "Failed to mark step complete",
    });
  }
});

// Get submission data for a specific step with automatic AI analysis for step 1
// Check AI analysis status for a step (for polling)
router.get("/:token/step/:stepNumber/analysis-status", async (req, res) => {
  try {
    const { token, stepNumber } = req.params;
    const step = parseInt(stepNumber, 10);

    const submission = await db
      .select()
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token))
      .limit(1);

    if (submission.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Submission not found",
      });
    }

    const data = submission[0];
    const aiScores = (data.aiConfidenceScores as any) || {};

    // Build metadata for each field that has AI analysis
    const fieldMetadata: any = {};

    // Check for freeTimeActivities metadata
    if (aiScores.freeTimeAnalysis) {
      fieldMetadata.freeTimeActivities = {
        confidence: aiScores.freeTimeAnalysis.confidence || 0.7,
        evidence: aiScores.freeTimeAnalysis.evidence || [],
        summary:
          aiScores.freeTimeAnalysis.summary ||
          "AI-analyzed free time activities",
        dataSource: "ai_transcript",
        hasAnalysis: true,
      };
    }

    // Check for currentReading metadata
    if (aiScores.currentReadingAnalysis) {
      fieldMetadata.currentReading = {
        confidence: aiScores.currentReadingAnalysis.confidence || 0.7,
        evidence: aiScores.currentReadingAnalysis.evidence || [],
        summary:
          aiScores.currentReadingAnalysis.summary ||
          "AI-analyzed current reading habits",
        dataSource: "ai_transcript",
        hasAnalysis: true,
      };
    }

    // Check for other Step 1 field metadata
    if (aiScores.passionAnalysis) {
      fieldMetadata.passions = {
        confidence: aiScores.passionAnalysis.confidence || 0.8,
        evidence: aiScores.passionAnalysis.evidence || [],
        summary:
          aiScores.passionAnalysis.summary ||
          "AI-analyzed passions from discussion",
        dataSource: "ai_transcript",
        hasAnalysis: true,
      };
    }

    if (aiScores.personalityAnalysis) {
      fieldMetadata.personality = {
        confidence: aiScores.personalityAnalysis.confidence || 0.8,
        evidence: aiScores.personalityAnalysis.evidence || [],
        summary:
          aiScores.personalityAnalysis.summary ||
          "AI-analyzed personality traits",
        dataSource: "ai_transcript",
        hasAnalysis: true,
      };
    }

    if (aiScores.techComfortAnalysis) {
      fieldMetadata.techComfortLevel = {
        confidence: aiScores.techComfortAnalysis.confidence || 0.7,
        evidence: aiScores.techComfortAnalysis.evidence || [],
        summary:
          aiScores.techComfortAnalysis.summary ||
          "AI-analyzed tech comfort level",
        dataSource: "ai_transcript",
        hasAnalysis: true,
      };
    }

    // Return analysis status and any newly analyzed fields with metadata
    res.json({
      success: true,
      status: aiScores.analysisStatus || "idle",
      timestamp: aiScores.analysisTimestamp,
      confidence: aiScores.confidence,
      // Return newly analyzed fields if available
      updatedFields: {
        passions: data.passions,
        personality: data.personality,
        techComfortLevel: data.techComfortLevel,
        freeTimeActivities: data.freeTimeActivities,
        currentReading: data.currentReading,
      },
      // Include metadata for brain icons
      aiMetadata: fieldMetadata,
    });
  } catch (error) {
    SharedAnalysisLogger.error("Failed to get analysis status", error, {
      token: req.params.token,
    });
    res.status(500).json({
      success: false,
      message: "Failed to get analysis status",
    });
  }
});

router.get("/:token/step/:stepNumber/data", async (req, res) => {
  try {
    const { token, stepNumber } = req.params;
    const step = parseInt(stepNumber, 10);

    if (isNaN(step) || step < 1 || step > 6) {
      return res.status(400).json({
        success: false,
        message: "Invalid step number",
      });
    }

    const submission = await db
      .select()
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token))
      .limit(1);

    if (submission.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Submission not found",
      });
    }

    const data = submission[0];

    // DEBUG: Log the raw aiConfidenceScores data
    SharedAnalysisLogger.info("DEBUG: Raw aiConfidenceScores from database", {
      token,
      step,
      hasAiConfidenceScores: !!data.aiConfidenceScores,
      aiConfidenceScoresType: typeof data.aiConfidenceScores,
      aiConfidenceScoresKeys: data.aiConfidenceScores
        ? Object.keys(data.aiConfidenceScores as any)
        : [],
      hasFreeTimeAnalysis: !!(data.aiConfidenceScores as any)?.freeTimeAnalysis,
      hasCurrentReadingAnalysis: !!(data.aiConfidenceScores as any)
        ?.currentReadingAnalysis,
      freeTimeAnalysisKeys: (data.aiConfidenceScores as any)?.freeTimeAnalysis
        ? Object.keys((data.aiConfidenceScores as any).freeTimeAnalysis)
        : [],
      currentReadingAnalysisKeys: (data.aiConfidenceScores as any)
        ?.currentReadingAnalysis
        ? Object.keys((data.aiConfidenceScores as any).currentReadingAnalysis)
        : [],
      autoAnalyzed: (data.aiConfidenceScores as any)?.autoAnalyzed,
    });

    let stepData: any = {};
    let enhancedMetadata: any = {};

    // Safe array coercion function to handle Drizzle's auto-parsed JSON columns
    const safeArrayCoercion = (value: any): any[] | null => {
      // If already an array, return as-is (Drizzle already parsed it)
      if (Array.isArray(value)) {
        return value;
      }
      // If it's a string that looks like JSON array, parse it
      if (typeof value === "string" && value.trim().startsWith("[")) {
        try {
          const parsed = JSON.parse(value);
          return Array.isArray(parsed) ? parsed : null;
        } catch (e) {
          SharedAnalysisLogger.warn("Failed to parse array field", {
            value,
            error: e,
          });
          return null;
        }
      }
      // Otherwise, return null for consistency
      return null;
    };

    // Return data specific to the requested step with automatic AI analysis for step 1
    if (step === 1) {
      // Check if we need to fetch GHL contact data
      const needsGHLData =
        !data.fullName?.trim() || !data.email?.trim() || !data.mobile?.trim();

      if (needsGHLData) {
        // Get the meeting ID from the share link to fetch GHL data
        const shareLink = await db
          .select()
          .from(analysisShareLinks)
          .where(eq(analysisShareLinks.shareToken, token))
          .limit(1);

        if (shareLink.length > 0) {
          const meetingId = shareLink[0].meetingId;
          SharedAnalysisLogger.info("Fetching GHL contact data for step 1", {
            token,
            meetingId,
          });

          const contactData =
            await GHLContactPrefillingService.getContactDataForMeeting(
              meetingId,
            );

          if (contactData.source !== "none") {
            // Update the submission with GHL data if fields are missing
            const updates: any = {};

            if (!data.fullName?.trim() && contactData.fullName) {
              updates.fullName = contactData.fullName;
              data.fullName = contactData.fullName;
            }
            if (!data.email?.trim() && contactData.email) {
              updates.email = contactData.email;
              data.email = contactData.email;
            }
            if (!data.mobile?.trim() && contactData.mobile) {
              updates.mobile = contactData.mobile;
              data.mobile = contactData.mobile;
            }

            if (Object.keys(updates).length > 0) {
              // Get existing aiConfidenceScores to preserve them
              const existingAiConfidenceScores = data.aiConfidenceScores || {};

              // Update the database with GHL data AND aiConfidenceScores
              await db
                .update(sharedAnalysisWorkflowSubmissions)
                .set({
                  ...updates,
                  aiConfidenceScores: {
                    ...existingAiConfidenceScores,
                    prefilledFrom: "ghl_crm",
                    prefilledConfidence: 0.95,
                    prefilledTimestamp: new Date().toISOString(),
                  },
                  lastModifiedAt: new Date(),
                })
                .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token));

              SharedAnalysisLogger.info(
                "Updated step 1 with GHL contact data",
                {
                  token,
                  fieldsUpdated: Object.keys(updates),
                  source: contactData.source,
                  prefilledFrom: "ghl_crm",
                },
              );
            }
          }
        }
      }

      // Trigger automatic GHL update when Step 1 data loads with contact info
      if (data.fullName?.trim() && data.email?.trim()) {
        const shareData = await db
          .select({
            meetingId: analysisShareLinks.meetingId,
            meetingTitle: meetings.title,
            meetingStartTime: meetings.startTime,
            meetingDuration: meetings.duration,
            meetingParticipants: meetings.participants,
          })
          .from(analysisShareLinks)
          .innerJoin(meetings, eq(meetings.id, analysisShareLinks.meetingId))
          .where(eq(analysisShareLinks.shareToken, token))
          .limit(1);

        if (shareData.length > 0) {
          const {
            meetingId,
            meetingTitle,
            meetingStartTime,
            meetingDuration,
            meetingParticipants,
          } = shareData[0];

          // Capture domain from the request context for use in setTimeout
          const proto =
            (req.headers["x-forwarded-proto"] as string) || req.protocol;
          const host =
            (req.headers["x-forwarded-host"] as string) || req.get("host");
          const baseUrl = `${proto}://${host}`;

          // Trigger GHL webhook in background (non-blocking)
          setTimeout(async () => {
            try {
              SharedAnalysisLogger.info(
                "Step 1 loaded with contact data - triggering automatic GHL update via webhook",
                {
                  token,
                  meetingId,
                  fullName: data.fullName,
                  email: data.email,
                },
              );

              // Use captured baseUrl for share URL
              const shareUrl = `${baseUrl}/share/typeform/${token}`;

              // Extract first and last name
              const fullName = data.fullName!.trim();
              const [firstName, ...lastParts] = fullName.split(" ");
              const lastName = lastParts.join(" ");

              // Look up GHL contact ID from database
              let ghlContactId = null;
              try {
                const { ghlContacts, meetingClientLinks } = await import(
                  "../../shared/schema"
                );

                // First try to find via meeting link
                const linkedContact = await db
                  .select({ ghlContactId: ghlContacts.ghlContactId })
                  .from(meetingClientLinks)
                  .innerJoin(
                    ghlContacts,
                    eq(meetingClientLinks.ghlContactId, ghlContacts.id),
                  )
                  .where(eq(meetingClientLinks.meetingId, meetingId))
                  .limit(1);

                if (linkedContact.length > 0) {
                  ghlContactId = linkedContact[0].ghlContactId;
                  SharedAnalysisLogger.info(
                    "Found GHL contact ID via meeting link",
                    { meetingId, ghlContactId },
                  );
                } else {
                  // Fallback: try to find by email
                  const contactByEmail = await db
                    .select({ ghlContactId: ghlContacts.ghlContactId })
                    .from(ghlContacts)
                    .where(eq(ghlContacts.email, data.email!.trim()))
                    .limit(1);

                  if (contactByEmail.length > 0) {
                    ghlContactId = contactByEmail[0].ghlContactId;
                    SharedAnalysisLogger.info(
                      "Found GHL contact ID via email match",
                      { email: data.email, ghlContactId },
                    );
                  }
                }
              } catch (error) {
                SharedAnalysisLogger.warn("Could not look up GHL contact ID", {
                  error,
                  meetingId,
                });
              }

              // Prepare webhook payload (same as manual trigger)
              const webhookPayload = {
                // Analysis Link Information
                url: shareUrl,
                token: token,
                mode: "typeform",
                expires_at: new Date(
                  Date.now() + 30 * 24 * 60 * 60 * 1000,
                ).toISOString(),
                updated_date: new Date().toISOString(),

                // Contact Information
                full_name: fullName,
                first_name: firstName,
                last_name: lastName,
                client_name: fullName,
                email: data.email!.trim(),
                phone: data.mobile || "",
                ghl_contact_id: ghlContactId,
                id: ghlContactId,

                // Meeting Information
                meeting_id: meetingId,
                meeting_title: meetingTitle,
                meeting_start_time: meetingStartTime,
                meeting_duration: meetingDuration,
                meeting_participants: meetingParticipants || [],

                // System Information
                platform: "EVA",
                webhook_triggered_at: new Date().toISOString(),
                source: "automatic_step1_load",
              };

              // Send to GHL webhook (same endpoint as manual trigger)
              const webhookUrl =
                "https://services.leadconnectorhq.com/hooks/lYTmNQLXempcoysCpeaw/webhook-trigger/8a89566d-58c5-443a-b10e-bb1680af97b9";

              const webhookResponse = await fetch(webhookUrl, {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  "User-Agent": "EVA-Platform/1.0",
                },
                body: JSON.stringify(webhookPayload),
              });

              const responseText = await webhookResponse.text();

              if (webhookResponse.ok) {
                SharedAnalysisLogger.info(
                  "Successfully sent automatic GHL webhook for Step 1 load",
                  {
                    meetingId,
                    contactName: fullName,
                    status: webhookResponse.status,
                    response: responseText,
                  },
                );
              } else {
                SharedAnalysisLogger.warn(
                  "Failed to send automatic GHL webhook on Step 1 load",
                  {
                    meetingId,
                    status: webhookResponse.status,
                    statusText: webhookResponse.statusText,
                    response: responseText,
                  },
                );
              }
            } catch (error) {
              SharedAnalysisLogger.error(
                "Error sending automatic GHL webhook on Step 1 load",
                error,
                {
                  token,
                  meetingId,
                },
              );
            }
          }, 100); // Small delay to ensure response is sent first
        }
      }

      stepData = {
        fullName: data.fullName,
        email: data.email,
        mobile: data.mobile,
        birthday: data.birthday,
        passions: data.passions,
        personality: data.personality,
        techComfortLevel: data.techComfortLevel,
        freeTimeActivities: data.freeTimeActivities,
        currentReading: data.currentReading,
      };

      // Check if we should run AI analysis in background
      const hasBeenAnalyzed = data.aiConfidenceScores?.autoAnalyzed === true;
      const analysisTimestamp = data.aiConfidenceScores?.analysisTimestamp;
      const isRecentAnalysis =
        analysisTimestamp &&
        new Date().getTime() - new Date(analysisTimestamp).getTime() <
          60 * 60 * 1000; // 1 hour cache

      // Check if analysis is currently in progress
      const analysisInProgress =
        data.aiConfidenceScores?.analysisStatus === "analyzing";

      const criticalFieldsMissing =
        !data.passions?.trim() ||
        !data.personality?.trim() ||
        !data.techComfortLevel;
      // Run analysis if critical fields are missing, even if previously analyzed
      const shouldRunAnalysis =
        criticalFieldsMissing &&
        !analysisInProgress &&
        (!hasBeenAnalyzed || !isRecentAnalysis);

      // Trigger AI analysis in background (non-blocking)
      if (shouldRunAnalysis) {
        // Mark analysis as in progress to prevent duplicates
        db.update(sharedAnalysisWorkflowSubmissions)
          .set({
            aiConfidenceScores: {
              ...data.aiConfidenceScores,
              analysisStatus: "analyzing",
              analysisStartedAt: new Date().toISOString(),
            },
          })
          .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token))
          .catch((err) =>
            console.error("Failed to mark analysis in progress:", err),
          );

        // Run analysis in background - DO NOT AWAIT
        setTimeout(async () => {
          try {
            SharedAnalysisLogger.info(
              "Background AI analysis starting for step 1",
              { token },
            );

            // Get the meeting ID from share token for AI analysis
            const shareLink = await db
              .select()
              .from(analysisShareLinks)
              .where(eq(analysisShareLinks.shareToken, token))
              .limit(1);

            if (shareLink.length > 0) {
              const transcript = await db
                .select()
                .from(transcripts)
                .where(eq(transcripts.meetingId, shareLink[0].meetingId))
                .limit(1);

              if (transcript.length > 0 && transcript[0].rawText) {
                // Get participant name from existing data or GHL
                let participantName = data.fullName;
                
                // If no name in submission, try to get from GHL
                if (!participantName) {
                  const linkedContact = await GHLContactPrefillingService.getContactDataForMeeting(shareLink[0].meetingId);
                  participantName = linkedContact?.fullName;
                }
                
                SharedAnalysisLogger.info('Background analysis: Using participant name', {
                  token,
                  participantName: participantName || 'Not found'
                });
                
                // Run AI passion analysis with participant name for personality
                const context = {
                  meetingId: shareLink[0].meetingId,
                  meetingTranscript: transcript[0].rawText,
                  meetingTranscriptStructured: transcript[0].content, // Include structured transcript for speaker filtering
                  participantEmails: data.email ? [data.email] : [],
                  meetingDuration: 60, // Default duration
                  confidenceThreshold: 0.7,
                  participantName: participantName // Include participant name for personality analysis
                };

                const analysisResult =
                  await AIWorkflowAnalyzer.analyzePersonalProfile(context);

                if (analysisResult?.data) {
                  // Log what we're about to save
                  SharedAnalysisLogger.info('[Background Analysis] Preparing to save analysis results', {
                    token,
                    hasPersonality: !!analysisResult.data.personality,
                    personalityLength: analysisResult.data.personality?.length || 0,
                    personalityPreview: analysisResult.data.personality?.substring(0, 100) || 'EMPTY',
                    hasPassions: !!analysisResult.data.passions,
                    participantName
                  });
                  
                  // Save the analysis to database
                  await db
                    .update(sharedAnalysisWorkflowSubmissions)
                    .set({
                      passions: analysisResult.data.passions || data.passions,
                      personality:
                        analysisResult.data.personality || data.personality,
                      techComfortLevel:
                        analysisResult.data.techComfortLevel ||
                        data.techComfortLevel,
                      freeTimeActivities:
                        analysisResult.data.freeTimeActivities ||
                        data.freeTimeActivities,
                      currentReading:
                        analysisResult.data.currentReading ||
                        data.currentReading,
                      aiConfidenceScores: {
                        ...data.aiConfidenceScores,
                        autoAnalyzed: true,
                        analysisStatus: "completed",
                        analysisTimestamp: new Date().toISOString(),
                        confidence: analysisResult.overallConfidence,
                        passionAnalysis:
                          analysisResult.metadata?.passionAnalysis,
                        personalityAnalysis:
                          analysisResult.metadata?.personalityAnalysis,
                        techComfortAnalysis:
                          analysisResult.metadata?.techComfortAnalysis,
                        freeTimeAnalysis:
                          analysisResult.metadata?.freeTimeAnalysis,
                        currentReadingAnalysis:
                          analysisResult.metadata?.currentReadingAnalysis,
                        // Add any missing properties from aiConfidenceScores type definition
                      },
                      lastModifiedAt: new Date(),
                    })
                    .where(
                      eq(sharedAnalysisWorkflowSubmissions.shareToken, token),
                    );

                  SharedAnalysisLogger.info(
                    "[Background Analysis] AI analysis completed and saved successfully",
                    {
                      token,
                      confidence: analysisResult.overallConfidence,
                      personalitySaved: !!analysisResult.data.personality,
                      passionsSaved: !!analysisResult.data.passions,
                      techComfortSaved: !!analysisResult.data.techComfortLevel,
                      participantName
                    },
                  );
                }
              }
            }
          } catch (error) {
            SharedAnalysisLogger.error("Background AI analysis failed", error, {
              token,
            });
            // Mark analysis as failed
            await db
              .update(sharedAnalysisWorkflowSubmissions)
              .set({
                aiConfidenceScores: {
                  ...data.aiConfidenceScores,
                  analysisStatus: "failed",
                  analysisError: (error as Error).message,
                },
              })
              .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token))
              .catch(() => {});
          }
        }, 100); // Start after 100ms to not block response

        // Add analysis status to metadata for frontend
        enhancedMetadata = {
          ...data.aiConfidenceScores,
          analysisStatus: shouldRunAnalysis
            ? "analyzing"
            : data.aiConfidenceScores?.analysisStatus,
        };
      }
    } else if (step === 2) {
      // Check if we have AI-analyzed business data stored in the metadata
      const aiScores = data.aiConfidenceScores as any;

      // DEBUG: Log specifically for Step 2 fields to understand what's available
      SharedAnalysisLogger.info("DEBUG: Step 2 aiConfidenceScores structure", {
        token,
        hasAiScores: !!aiScores,
        aiScoresType: typeof aiScores,
        topLevelKeys: aiScores ? Object.keys(aiScores) : [],
        // Check each Step 2 field metadata explicitly
        hasWebsiteAnalysis: !!aiScores?.websiteAnalysis,
        hasSocialPagesAnalysis: !!aiScores?.socialPagesAnalysis,
        hasIndustryTypeAnalysis: !!aiScores?.industryTypeAnalysis,
        hasBusinessDescriptionAnalysis: !!aiScores?.businessDescriptionAnalysis,
        hasBusinessRunningLengthAnalysis:
          !!aiScores?.businessRunningLengthAnalysis,
        hasPrimaryClientTypesAnalysis: !!aiScores?.primaryClientTypesAnalysis,
        hasCoreCompanyValuesAnalysis: !!aiScores?.coreCompanyValuesAnalysis,
        hasCurrentSoftwareToolsAnalysis:
          !!aiScores?.currentSoftwareToolsAnalysis,
        // Check if data might be stringified
        isString: typeof aiScores === "string",
      });

      // If aiScores is a string, try to parse it
      let parsedAiScores = aiScores;
      if (typeof aiScores === "string") {
        try {
          parsedAiScores = JSON.parse(aiScores);
          SharedAnalysisLogger.info("Parsed stringified aiConfidenceScores", {
            token,
            parsedKeys: Object.keys(parsedAiScores),
          });

          // Check if the result is still a string (double-stringified)
          if (typeof parsedAiScores === "string") {
            SharedAnalysisLogger.info(
              "Double-stringified aiConfidenceScores detected, parsing again",
              { token },
            );
            parsedAiScores = JSON.parse(parsedAiScores);
          }
        } catch (e) {
          SharedAnalysisLogger.error(
            "Failed to parse stringified aiConfidenceScores",
            e,
            { token },
          );
        }
      }

      // Use parsed scores
      const effectiveAiScores = parsedAiScores || {};

      // Log the final effective scores structure
      SharedAnalysisLogger.info("DEBUG: Effective aiScores after parsing", {
        token,
        hasEffectiveScores: !!effectiveAiScores,
        effectiveScoresType: typeof effectiveAiScores,
        effectiveTopLevelKeys: effectiveAiScores
          ? Object.keys(effectiveAiScores).slice(0, 10)
          : [], // Limit to first 10 keys
        // Check each field again after parsing
        hasWebsiteAnalysisParsed: !!effectiveAiScores?.websiteAnalysis,
        hasSocialPagesAnalysisParsed: !!effectiveAiScores?.socialPagesAnalysis,
        hasPrimaryClientTypesAnalysisParsed:
          !!effectiveAiScores?.primaryClientTypesAnalysis,
        hasCoreCompanyValuesAnalysisParsed:
          !!effectiveAiScores?.coreCompanyValuesAnalysis,
        hasCurrentSoftwareToolsAnalysisParsed:
          !!effectiveAiScores?.currentSoftwareToolsAnalysis,
      });
      const businessAnalysis = effectiveAiScores?.businessAnalysis;
      const enhancedAnalysis = effectiveAiScores?.enhancedAnalysis;

      // Use AI-analyzed data if available, otherwise fall back to stored column data
      if (businessAnalysis) {
        SharedAnalysisLogger.info(
          "Using AI-analyzed business data from metadata",
          {
            token,
            hasIndustry: !!businessAnalysis.industryType,
            hasClients: !!businessAnalysis.primaryClientTypes,
            hasValues: !!businessAnalysis.coreCompanyValues,
            hasTools: !!businessAnalysis.currentSoftwareTools,
          },
        );

        // Debug logging for socialPages in AI analysis path
        SharedAnalysisLogger.info(
          "DEBUG: Social pages data retrieval (AI path)",
          {
            token,
            hasSocialPages: !!data.socialPages,
            socialPagesType: typeof data.socialPages,
            socialPagesValue: data.socialPages,
            socialPagesCoerced: safeArrayCoercion(data.socialPages),
          },
        );

        // Convert industryType to array if it's a string (database stores as string, client expects array)
        const industryTypeValue =
          businessAnalysis.industryType || data.industryType || "";
        const industryTypeArray =
          typeof industryTypeValue === "string" && industryTypeValue
            ? [industryTypeValue]
            : Array.isArray(industryTypeValue)
              ? industryTypeValue
              : [];

        stepData = {
          website: data.website || businessAnalysis.website || "",
          socialPages: safeArrayCoercion(data.socialPages) || [],
          industryType: industryTypeArray,
          businessDescription:
            businessAnalysis.businessDescription ||
            data.businessDescription ||
            "",
          primaryClientTypes:
            businessAnalysis.primaryClientTypes ||
            safeArrayCoercion(data.primaryClientTypes) ||
            [],
          coreCompanyValues:
            businessAnalysis.coreCompanyValues ||
            safeArrayCoercion(data.coreCompanyValues) ||
            [],
          businessRunningLength:
            businessAnalysis.businessRunningLength ||
            data.businessRunningLength ||
            "",
          currentSoftwareTools:
            businessAnalysis.currentSoftwareTools ||
            safeArrayCoercion(data.currentSoftwareTools) ||
            [],
        };

        // Include ALL 8 Step 2 field metadata for frontend display
        enhancedMetadata = {
          ...enhancedMetadata,
          // Include all individual field metadata (use effectiveAiScores instead of aiScores)
          websiteAnalysis: effectiveAiScores?.websiteAnalysis,
          socialPagesAnalysis: effectiveAiScores?.socialPagesAnalysis,
          industryTypeAnalysis: effectiveAiScores?.industryTypeAnalysis,
          businessDescriptionAnalysis:
            effectiveAiScores?.businessDescriptionAnalysis,
          businessRunningLengthAnalysis:
            effectiveAiScores?.businessRunningLengthAnalysis,
          primaryClientTypesAnalysis:
            effectiveAiScores?.primaryClientTypesAnalysis,
          coreCompanyValuesAnalysis:
            effectiveAiScores?.coreCompanyValuesAnalysis,
          currentSoftwareToolsAnalysis:
            effectiveAiScores?.currentSoftwareToolsAnalysis,
          // Also include business analysis if available
          businessAnalysis,
          enhancedAnalysis,
          aiProvider:
            businessAnalysis?.aiProvider || effectiveAiScores?.aiProvider,
          aiModel: businessAnalysis?.aiModel || effectiveAiScores?.aiModel,
          analysisTimestamp:
            businessAnalysis?.analysisTimestamp ||
            effectiveAiScores?.analysisTimestamp,
        };

        SharedAnalysisLogger.info("Step 2 metadata being sent to frontend", {
          token,
          hasWebsiteAnalysis: !!enhancedMetadata.websiteAnalysis,
          hasSocialPagesAnalysis: !!enhancedMetadata.socialPagesAnalysis,
          hasIndustryTypeAnalysis: !!enhancedMetadata.industryTypeAnalysis,
          hasBusinessDescriptionAnalysis:
            !!enhancedMetadata.businessDescriptionAnalysis,
          hasBusinessRunningLengthAnalysis:
            !!enhancedMetadata.businessRunningLengthAnalysis,
          hasPrimaryClientTypesAnalysis:
            !!enhancedMetadata.primaryClientTypesAnalysis,
          hasCoreCompanyValuesAnalysis:
            !!enhancedMetadata.coreCompanyValuesAnalysis,
          hasCurrentSoftwareToolsAnalysis:
            !!enhancedMetadata.currentSoftwareToolsAnalysis,
        });
      } else {
        // Fall back to stored column data (original behavior)
        SharedAnalysisLogger.info(
          "No AI business analysis found, using stored column data",
          { token },
        );

        // Debug logging for socialPages
        SharedAnalysisLogger.info("DEBUG: Social pages data retrieval", {
          token,
          hasSocialPages: !!data.socialPages,
          socialPagesType: typeof data.socialPages,
          socialPagesValue: data.socialPages,
          socialPagesCoerced: safeArrayCoercion(data.socialPages),
        });

        // Convert industryType to array if it's a string (database stores as string, client expects array)
        const industryTypeArray =
          typeof data.industryType === "string" && data.industryType
            ? [data.industryType]
            : Array.isArray(data.industryType)
              ? data.industryType
              : [];

        stepData = {
          website: data.website,
          socialPages: safeArrayCoercion(data.socialPages) || [],
          industryType: industryTypeArray,
          businessDescription: data.businessDescription,
          primaryClientTypes: safeArrayCoercion(data.primaryClientTypes) || [],
          coreCompanyValues: safeArrayCoercion(data.coreCompanyValues) || [],
          businessRunningLength: data.businessRunningLength,
          currentSoftwareTools:
            safeArrayCoercion(data.currentSoftwareTools) || [],
        };

        // Even when using stored data, include field metadata if available
        enhancedMetadata = {
          ...enhancedMetadata,
          // Include all individual field metadata (use effectiveAiScores instead of aiScores)
          websiteAnalysis: effectiveAiScores?.websiteAnalysis,
          socialPagesAnalysis: effectiveAiScores?.socialPagesAnalysis,
          industryTypeAnalysis: effectiveAiScores?.industryTypeAnalysis,
          businessDescriptionAnalysis:
            effectiveAiScores?.businessDescriptionAnalysis,
          businessRunningLengthAnalysis:
            effectiveAiScores?.businessRunningLengthAnalysis,
          primaryClientTypesAnalysis:
            effectiveAiScores?.primaryClientTypesAnalysis,
          coreCompanyValuesAnalysis:
            effectiveAiScores?.coreCompanyValuesAnalysis,
          currentSoftwareToolsAnalysis:
            effectiveAiScores?.currentSoftwareToolsAnalysis,
          // Include any general metadata if available
          aiProvider: effectiveAiScores?.aiProvider,
          aiModel: effectiveAiScores?.aiModel,
          analysisTimestamp: effectiveAiScores?.analysisTimestamp,
        };

        SharedAnalysisLogger.info(
          "Step 2 metadata being sent to frontend (fallback path)",
          {
            token,
            hasWebsiteAnalysis: !!enhancedMetadata.websiteAnalysis,
            hasSocialPagesAnalysis: !!enhancedMetadata.socialPagesAnalysis,
            hasIndustryTypeAnalysis: !!enhancedMetadata.industryTypeAnalysis,
            hasBusinessDescriptionAnalysis:
              !!enhancedMetadata.businessDescriptionAnalysis,
            hasBusinessRunningLengthAnalysis:
              !!enhancedMetadata.businessRunningLengthAnalysis,
            hasPrimaryClientTypesAnalysis:
              !!enhancedMetadata.primaryClientTypesAnalysis,
            hasCoreCompanyValuesAnalysis:
              !!enhancedMetadata.coreCompanyValuesAnalysis,
            hasCurrentSoftwareToolsAnalysis:
              !!enhancedMetadata.currentSoftwareToolsAnalysis,
          },
        );
      }
    } else if (step === 3) {
      stepData = {
        currentChallenges: safeArrayCoercion(data.currentChallenges) || [],
        busyImpact: data.busyImpactData,
        timeAllocation: data.timeAllocationData,
        teamStructure: data.teamStructureData,
        goals12Months: data.goals12Months,
        removedChallenges: safeArrayCoercion(data.removedChallenges) || [],
      };
    } else if (step === 4) {
      // Return the coreObjectives as-is to preserve approval status structure
      stepData = {
        coreObjectives: safeArrayCoercion(data.coreObjectives) || [],
        keyTasks: safeArrayCoercion(data.keyTasks) || [],
        recruitmentIntelligence: data.recruitmentIntelligence || null,
      };
    } else if (step === 5) {
      const keyTasks = safeArrayCoercion(data.keyTasks) || [];

      // Transform keyTasks into grouped coreOutcomes structure
      // Since tasks don't have outcome property, create intelligent groupings based on task content
      const transformedCoreOutcomes: any[] = [];
      const outcomeGroups = new Map<
        string,
        { outcomeName: string; successExplanation: string; tasks: any[] }
      >();

      // Helper function to determine outcome category based on task content
      const determineOutcome = (task: any): string => {
        const title = task.title?.toLowerCase() || "";
        const description = task.description?.toLowerCase() || "";
        const content = `${title} ${description}`;

        if (
          content.includes("quote") ||
          content.includes("estimat") ||
          content.includes("pricing") ||
          content.includes("propos")
        ) {
          return "Streamline Quote Management";
        } else if (
          content.includes("account") ||
          content.includes("financial") ||
          content.includes("bookkeep") ||
          content.includes("invoic")
        ) {
          return "Optimize Financial Operations";
        } else if (
          content.includes("project") ||
          content.includes("coordinat") ||
          content.includes("manage") ||
          content.includes("oversee")
        ) {
          return "Enhance Project Management";
        } else if (
          content.includes("client") ||
          content.includes("customer") ||
          content.includes("communication") ||
          content.includes("relationship")
        ) {
          return "Strengthen Client Relations";
        } else {
          return "Scale Business Operations";
        }
      };

      // Helper function to generate success explanation based on outcome
      const getSuccessExplanation = (outcomeName: string): string => {
        switch (outcomeName) {
          case "Streamline Quote Management":
            return "Efficient quoting processes that reduce turnaround time, improve accuracy, and increase conversion rates through systematic quote management and follow-up procedures.";
          case "Optimize Financial Operations":
            return "Well-organized financial systems that ensure accurate bookkeeping, timely invoice processing, and comprehensive financial reporting for better business decision-making.";
          case "Enhance Project Management":
            return "Structured project coordination that ensures timely delivery, efficient resource allocation, and clear communication across all project stakeholders.";
          case "Strengthen Client Relations":
            return "Improved client communication and relationship management that leads to higher satisfaction, increased retention, and more referral opportunities.";
          case "Scale Business Operations":
            return "Streamlined operational processes that support business growth, improve efficiency, and create scalable systems for future expansion.";
          default:
            return "Improved operational efficiency and business outcomes through systematic task management and process optimization.";
        }
      };

      // Group tasks by their determined outcome
      keyTasks.forEach((task: any) => {
        if (task.title) {
          const outcomeName = determineOutcome(task);

          if (!outcomeGroups.has(outcomeName)) {
            outcomeGroups.set(outcomeName, {
              outcomeName,
              successExplanation: getSuccessExplanation(outcomeName),
              tasks: [],
            });
          }

          // Add full task object instead of just title
          outcomeGroups.get(outcomeName)!.tasks.push({
            title: task.title,
            description: task.description,
            priority: task.priority,
            estimatedHours: task.estimatedHours,
            impactRating: task.impactRating,
            effortRating: task.effortRating,
            delegationScore: task.delegationScore,
            isApproved: task.isApproved,
          });
        }
      });

      // Convert to array
      transformedCoreOutcomes.push(...Array.from(outcomeGroups.values()));

      stepData = {
        keyTasks: keyTasks,
        coreOutcomes: transformedCoreOutcomes,
        talentWorkHours: data.talentWorkHours,
        talentWorkTimezone: data.talentWorkTimezone,
      };
    } else if (step === 6) {
      // Step 6: Review - Return aggregated data from all previous steps
      stepData = {
        // Step 1 data
        personalProfile: {
          fullName: data.fullName,
          email: data.email,
          mobile: data.mobile,
          birthday: data.birthday,
          passions: data.passions,
          personality: data.personality,
          techComfortLevel: data.techComfortLevel,
          freeTimeActivities: data.freeTimeActivities,
          currentReading: data.currentReading,
        },
        // Step 2 data
        businessCore: {
          website: data.website,
          socialPages: safeArrayCoercion(data.socialPages) || [],
          industryType:
            typeof data.industryType === "string" && data.industryType
              ? [data.industryType]
              : Array.isArray(data.industryType)
                ? data.industryType
                : [],
          businessDescription: data.businessDescription,
          primaryClientTypes: safeArrayCoercion(data.primaryClientTypes) || [],
          coreCompanyValues: safeArrayCoercion(data.coreCompanyValues) || [],
          businessRunningLength: data.businessRunningLength,
          currentSoftwareTools:
            safeArrayCoercion(data.currentSoftwareTools) || [],
        },
        // Step 3 data
        operationalInsights: {
          currentChallenges: safeArrayCoercion(data.currentChallenges) || [],
          busyImpact: data.busyImpactData,
          timeAllocation: data.timeAllocationData,
          teamStructure: data.teamStructureData,
          goals12Months: data.goals12Months,
          removedChallenges: safeArrayCoercion(data.removedChallenges) || [],
        },
        // Step 4 data
        roleObjectives: {
          coreObjectives: safeArrayCoercion(data.coreObjectives) || [],
        },
        // Step 5 data
        keyTasks: {
          keyTasks: safeArrayCoercion(data.keyTasks) || [],
          talentWorkHours: data.talentWorkHours,
          talentWorkTimezone: data.talentWorkTimezone,
        },
      };
    }

    // Add metadata for pre-filled data and AI analysis
    let metadata: any = {};
    if (step === 1) {
      if (data.aiConfidenceScores?.prefilledFrom) {
        const prefilledFields = [];
        if (stepData.fullName) prefilledFields.push("fullName");
        if (stepData.email) prefilledFields.push("email");
        if (stepData.mobile) prefilledFields.push("mobile");

        metadata = {
          prefilledFrom: data.aiConfidenceScores.prefilledFrom,
          confidenceScore: data.aiConfidenceScores.prefilledConfidence || 0.95,
          prefilledFields,
        };
      }

      // Include stored AI analysis metadata
      const aiScores = data.aiConfidenceScores as any;
      if (
        aiScores?.passionAnalysis ||
        aiScores?.personalityAnalysis ||
        aiScores?.techComfortAnalysis ||
        aiScores?.freeTimeAnalysis ||
        aiScores?.currentReadingAnalysis
      ) {
        metadata.autoAnalyzed = aiScores.autoAnalyzed;
        metadata.analysisTimestamp = aiScores.analysisTimestamp;
        metadata.confidence = aiScores.confidence;
        if (aiScores.passionAnalysis) {
          metadata.passionAnalysis = aiScores.passionAnalysis;
        }
        if (aiScores.personalityAnalysis) {
          metadata.personalityAnalysis = aiScores.personalityAnalysis;
        }
        if (aiScores.techComfortAnalysis) {
          metadata.techComfortAnalysis = aiScores.techComfortAnalysis;
        }
        if (aiScores.freeTimeAnalysis) {
          metadata.freeTimeAnalysis = aiScores.freeTimeAnalysis;
        }
        if (aiScores.currentReadingAnalysis) {
          metadata.currentReadingAnalysis = aiScores.currentReadingAnalysis;
        }
      }

      // Merge enhanced metadata from auto-analysis (if just completed)
      metadata = { ...metadata, ...enhancedMetadata };
    } else if (step === 2) {
      // Include stored AI analysis metadata for business fields
      const aiScores = data.aiConfidenceScores as any;
      if (aiScores) {
        metadata.autoAnalyzed = aiScores.autoAnalyzed;
        metadata.analysisTimestamp = aiScores.analysisTimestamp;
        metadata.confidence = aiScores.confidence;

        // Add business-specific analysis metadata
        if (aiScores.websiteAnalysis) {
          metadata.websiteAnalysis = aiScores.websiteAnalysis;
        }
        if (aiScores.industryTypeAnalysis) {
          metadata.industryTypeAnalysis = aiScores.industryTypeAnalysis;
        }
        if (aiScores.businessDescriptionAnalysis) {
          metadata.businessDescriptionAnalysis =
            aiScores.businessDescriptionAnalysis;
        }
        if (aiScores.businessRunningLengthAnalysis) {
          metadata.businessRunningLengthAnalysis =
            aiScores.businessRunningLengthAnalysis;
        }
        if (aiScores.primaryClientTypesAnalysis) {
          metadata.primaryClientTypesAnalysis =
            aiScores.primaryClientTypesAnalysis;
        }
        if (aiScores.coreCompanyValuesAnalysis) {
          metadata.coreCompanyValuesAnalysis =
            aiScores.coreCompanyValuesAnalysis;
        }
        if (aiScores.currentSoftwareToolsAnalysis) {
          metadata.currentSoftwareToolsAnalysis =
            aiScores.currentSoftwareToolsAnalysis;
        }
        if (aiScores.socialPagesAnalysis) {
          // Ensure socialPagesAnalysis has the complete details structure
          const socialAnalysis = aiScores.socialPagesAnalysis;
          if (socialAnalysis.details) {
            // Already has details structure
            metadata.socialPagesAnalysis = socialAnalysis;
          } else {
            // Add details structure if missing
            metadata.socialPagesAnalysis = {
              ...socialAnalysis,
              details: {
                analysisPrompt:
                  socialAnalysis.analysisPrompt ||
                  "Extract social media pages and profiles from conversation",
                sourceQuotes: socialAnalysis.sourceQuotes || [],
                aiModel: socialAnalysis.aiModel || "claude-3-5-sonnet-20241022",
                aiProvider: socialAnalysis.aiProvider || "claude",
                logicSummary:
                  socialAnalysis.logicSummary ||
                  socialAnalysis.summary ||
                  "Social media pages extracted from transcript",
                analysisTimestamp:
                  socialAnalysis.analysisTimestamp || socialAnalysis.timestamp,
                confidence: socialAnalysis.confidence || 0.7,
                summary:
                  socialAnalysis.summary ||
                  "Social media pages extracted from transcript",
              },
            };
          }
        }

        // Add field-specific evidence and confidence scores
        if (aiScores.primaryClientTypesEvidence) {
          metadata.primaryClientTypesEvidence =
            aiScores.primaryClientTypesEvidence;
        }
        if (aiScores.coreCompanyValuesEvidence) {
          metadata.coreCompanyValuesEvidence =
            aiScores.coreCompanyValuesEvidence;
        }
        if (aiScores.currentSoftwareToolsEvidence) {
          metadata.currentSoftwareToolsEvidence =
            aiScores.currentSoftwareToolsEvidence;
        }
        if (aiScores.primaryClientTypesConfidence) {
          metadata.primaryClientTypesConfidence =
            aiScores.primaryClientTypesConfidence;
        }
        if (aiScores.coreCompanyValuesConfidence) {
          metadata.coreCompanyValuesConfidence =
            aiScores.coreCompanyValuesConfidence;
        }
        if (aiScores.currentSoftwareToolsConfidence) {
          metadata.currentSoftwareToolsConfidence =
            aiScores.currentSoftwareToolsConfidence;
        }

        // Include the business analysis if we used it for data
        if (aiScores.businessAnalysis) {
          metadata.businessAnalysis = aiScores.businessAnalysis;
        }
        if (aiScores.enhancedAnalysis) {
          metadata.enhancedAnalysis = aiScores.enhancedAnalysis;
        }
      }

      // Merge enhanced metadata from analysis (if available)
      metadata = { ...metadata, ...enhancedMetadata };
    } else if (step === 3) {
      // Include stored AI analysis metadata for Step 3
      const aiScores = data.aiConfidenceScores as any;
      if (aiScores) {
        metadata.autoAnalyzedStep3 = aiScores.autoAnalyzedStep3;
        metadata.analysisTimestampStep3 = aiScores.analysisTimestampStep3;
        metadata.confidenceStep3 = aiScores.confidenceStep3;

        // Add operational insights-specific analysis metadata
        if (aiScores.currentChallengesAnalysis) {
          metadata.currentChallengesAnalysis =
            aiScores.currentChallengesAnalysis;
        }
        if (aiScores.goals12MonthsAnalysis) {
          metadata.goals12MonthsAnalysis = aiScores.goals12MonthsAnalysis;
        }
        if (aiScores.timeAllocationAnalysis) {
          metadata.timeAllocationAnalysis = aiScores.timeAllocationAnalysis;
        }
        // Check for teamStructureAnalysis in aiScores OR create from teamStructureData
        if (aiScores.teamStructureAnalysis || data.teamStructureData?.evidence) {
          const teamAnalysis = aiScores.teamStructureAnalysis || {};
          
          // If we have evidence in teamStructureData but not in the analysis metadata, create it
          if (data.teamStructureData?.evidence && (!teamAnalysis.sourceQuotes || teamAnalysis.sourceQuotes?.length === 0)) {
            // Convert simple evidence strings to structured sourceQuotes
            const evidence = data.teamStructureData.evidence;
            const sourceQuotes = Array.isArray(evidence) ? evidence.map((quote: any, idx: number) => {
              if (typeof quote === 'string') {
                // Parse the quote to extract speaker if possible
                let speaker = 'Owner';  // Default to Owner for team structure discussions
                let cleanQuote = quote;
                
                // Check if quote contains speaker info (e.g., "Owner: I've got a foreman...")
                const speakerMatch = quote.match(/^([A-Za-z\s]+):\s*(.+)$/);
                if (speakerMatch) {
                  speaker = speakerMatch[1];
                  cleanQuote = speakerMatch[2];
                }
                
                return {
                  quote: cleanQuote,
                  speaker: speaker,
                  timestamp: `Evidence ${idx + 1}`,
                  reason: 'Provides information about team structure and roles',
                  confidence: data.teamStructureData?.confidence || 0.85
                };
              }
              return quote; // Already structured
            }) : [];
            
            metadata.teamStructureAnalysis = {
              dataSource: 'ai_analysis',
              confidence: Math.round((data.teamStructureData?.confidence || aiScores.phase2Confidence?.teamStructure || 0.85) * 100),
              summary: 'Team structure and roles analyzed from transcript',
              details: {
                analysisPrompt: 'Extract comprehensive team structure information from the transcript including employee counts, roles, and organizational hierarchy',
                sourceQuotes: sourceQuotes,
                aiModel: aiScores.aiModel || 'claude-3-5-sonnet-20241022',
                aiProvider: aiScores.aiProvider || 'Anthropic',
                logicSummary: data.teamStructureData?.otherTeamDetails || 'Analyzed team composition, roles, and organizational structure',
                analysisTimestamp: aiScores.analysisTimestamp || new Date().toISOString(),
                confidence: data.teamStructureData?.confidence || aiScores.phase2Confidence?.teamStructure || 0.85,
                summary: data.teamStructureData?.otherTeamDetails || 'Team structure and roles analyzed from transcript'
              }
            };
          } else if (teamAnalysis.sourceQuotes) {
            // Use existing teamStructureAnalysis if it has sourceQuotes
            metadata.teamStructureAnalysis = teamAnalysis;
          } else if (Object.keys(teamAnalysis).length > 0) {
            // Add details structure if missing
            metadata.teamStructureAnalysis = {
              ...teamAnalysis,
              details: teamAnalysis.details || {
                analysisPrompt: 'Extract comprehensive team structure information from the transcript',
                sourceQuotes: [],
                aiModel: aiScores.aiModel || 'claude-3-5-sonnet-20241022',
                aiProvider: aiScores.aiProvider || 'Anthropic',
                logicSummary: 'Analyzed team composition, roles, and organizational structure',
                analysisTimestamp: aiScores.analysisTimestamp || new Date().toISOString(),
                confidence: aiScores.phase2Confidence?.teamStructure || 0.85,
                summary: 'Team structure and roles analyzed from transcript'
              }
            };
          }
        }
        if (aiScores.busyImpactAnalysis) {
          metadata.busyImpactAnalysis = aiScores.busyImpactAnalysis;
        }

        // Add field-specific evidence
        if (aiScores.currentChallengesEvidence) {
          metadata.currentChallengesEvidence =
            aiScores.currentChallengesEvidence;
        }
        if (aiScores.goals12MonthsEvidence) {
          metadata.goals12MonthsEvidence = aiScores.goals12MonthsEvidence;
        }
        if (aiScores.sourcesStep3) {
          metadata.sourcesStep3 = aiScores.sourcesStep3;
        }
      }
    } else if (step === 4) {
      // Include enhanced role objectives metadata if available
      const enhancedObjectivesData = data.aiConfidenceScores as any;
      if (
        enhancedObjectivesData?.enhancedObjectives ||
        enhancedObjectivesData?.rawObjectives
      ) {
        metadata.autoAnalyzed = true;
        metadata.analysisTimestamp = enhancedObjectivesData.analysisTimestamp;
        metadata.confidence = enhancedObjectivesData.confidence;
        metadata.source =
          enhancedObjectivesData.source || "Enhanced Multi-Source Analysis";

        if (enhancedObjectivesData.enhancedObjectives) {
          metadata.enhancedObjectives =
            enhancedObjectivesData.enhancedObjectives;
        }
        if (enhancedObjectivesData.rawObjectives) {
          metadata.rawObjectives = enhancedObjectivesData.rawObjectives;
        }
        if (enhancedObjectivesData.analysisMetadata) {
          metadata.analysisMetadata = enhancedObjectivesData.analysisMetadata;
        }
      }

      // Merge enhanced metadata from auto-analysis (if just completed)
      metadata = { ...metadata, ...enhancedMetadata };
    }

    // Extract aiMetadata from aiConfidenceScores for brain icon display
    const extractAiMetadata = (
      aiConfidenceScores: any,
    ): Record<string, any> => {
      SharedAnalysisLogger.info(
        "DEBUG: Inside extractAiMetadata function start",
        {
          token,
          step,
          hasAiConfidenceScores: !!aiConfidenceScores,
          aiConfidenceScoresType: typeof aiConfidenceScores,
          aiConfidenceScoresKeys: aiConfidenceScores
            ? Object.keys(aiConfidenceScores)
            : [],
        },
      );

      const aiMetadata: Record<string, any> = {};

      if (!aiConfidenceScores) {
        SharedAnalysisLogger.info(
          "DEBUG: extractAiMetadata early return - no aiConfidenceScores",
          {
            token,
            step,
            returnedAiMetadata: aiMetadata,
          },
        );
        return aiMetadata;
      }

      // IMPORTANT: Filter out actual data fields from aiConfidenceScores
      // These fields contain actual data values, not metadata
      const dataFieldsToExclude = [
        "goals12Months",
        "currentChallenges",
        "teamStructure",
        "busyImpact",
        "timeAllocation",
        "primaryClientTypes",
        "coreCompanyValues",
        "currentSoftwareTools",
        "socialPages",
        "removedChallenges",
        "coreObjectives",
        "keyTasks",
      ];

      // Helper function to check if a field should be excluded
      const isDataField = (fieldName: string): boolean => {
        // Check if field name starts with any of the excluded fields
        return dataFieldsToExclude.some(
          (excludedField) =>
            fieldName === excludedField ||
            fieldName.startsWith(excludedField + ".") ||
            fieldName.startsWith(excludedField + "["),
        );
      };

      // Clean up aiConfidenceScores by removing actual data fields
      // This ensures we only process metadata fields
      if (aiConfidenceScores) {
        Object.keys(aiConfidenceScores).forEach((key) => {
          if (isDataField(key)) {
            SharedAnalysisLogger.info(
              "DEBUG: Excluding data field from processing",
              {
                token,
                step,
                fieldName: key,
                fieldType: typeof aiConfidenceScores[key],
                isArray: Array.isArray(aiConfidenceScores[key]),
              },
            );
            // Don't process this field as it contains actual data, not metadata
          }
        });
      }

      // Helper function to determine data source from prefilled info
      const getDataSource = (
        prefilledFrom: string | string[] | undefined,
      ): string => {
        if (!prefilledFrom) return "transcript";

        // Handle both string and array cases
        const searchString = Array.isArray(prefilledFrom)
          ? prefilledFrom.join(" ").toLowerCase()
          : prefilledFrom.toLowerCase();

        if (
          searchString.includes("ghl") ||
          searchString.includes("gohighlevel")
        ) {
          return "ghl_crm";
        }
        if (searchString.includes("crm")) {
          return "crm";
        }
        return "transcript";
      };

      // Helper function to generate summary based on data source
      const getSummary = (dataSource: string, fieldName: string): string => {
        switch (dataSource) {
          case "ghl_crm":
            return "Data synced from GoHighLevel CRM";
          case "crm":
            return "Data synced from CRM system";
          case "transcript":
            return "Data extracted from meeting transcript";
          default:
            return "Data analyzed from meeting content";
        }
      };

      // Check for prefilled fields from GHL/CRM
      if (aiConfidenceScores.prefilledFrom) {
        const dataSource = getDataSource(aiConfidenceScores.prefilledFrom);
        const confidence = Math.round(
          (aiConfidenceScores.prefilledConfidence || 0.95) * 100,
        );

        // Add metadata for common step 1 fields that might be prefilled
        if (step === 1) {
          const step1Fields = ["fullName", "email", "mobile"];
          step1Fields.forEach((fieldName) => {
            if (stepData[fieldName] && !isDataField(fieldName)) {
              // Check if metadata already exists in aiConfidenceScores from database (e.g., GHL metadata)
              // Don't create new metadata if it already exists with correct attribution
              const existingMetadata = aiConfidenceScores[fieldName];

              if (existingMetadata && existingMetadata.dataSource) {
                // Use existing metadata from database (preserves GHL attribution)
                aiMetadata[fieldName] = existingMetadata;
              } else {
                // Create new metadata based on prefilledFrom
                const fieldMetadata = {
                  dataSource,
                  confidence,
                  summary: getSummary(dataSource, fieldName),
                };

                aiMetadata[fieldName] = fieldMetadata;
              }
            } else {
            }
          });
        } else {
        }
      }

      // Fallback: detect likely GHL-prefilled fields for step 1 when prefilledFrom is missing
      if (step === 1 && !aiConfidenceScores.prefilledFrom) {
        const step1Fields = ["fullName", "email", "mobile"];

        step1Fields.forEach((fieldName) => {
          const hasValue = stepData[fieldName] && stepData[fieldName].trim();
          const hasAiAnalysis =
            aiConfidenceScores.autoAnalyzed &&
            (fieldName === "passions" ||
              fieldName === "personality" ||
              fieldName === "techComfortLevel" ||
              fieldName === "freeTimeActivities");
        });

        const ghlPrefilledFields = step1Fields.filter((fieldName) => {
          // Field exists and has a value, but no AI analysis metadata for it
          const hasValue = stepData[fieldName] && stepData[fieldName].trim();
          // Check for individual field analysis (more specific check)
          const hasIndividualAnalysis = !!(
            aiConfidenceScores[`${fieldName}Analysis`] ||
            (fieldName === "passions" && aiConfidenceScores.passionAnalysis) ||
            (fieldName === "personality" &&
              aiConfidenceScores.personalityAnalysis) ||
            (fieldName === "techComfortLevel" &&
              aiConfidenceScores.techComfortAnalysis) ||
            (fieldName === "freeTimeActivities" &&
              aiConfidenceScores.freeTimeAnalysis) ||
            (fieldName === "currentReading" &&
              aiConfidenceScores.currentReadingAnalysis)
          );
          // Only consider it GHL prefilled if it has value, no individual analysis, and not part of auto-analyzed batch
          return (
            hasValue &&
            !hasIndividualAnalysis &&
            !aiConfidenceScores.autoAnalyzed
          );
        });

        if (ghlPrefilledFields.length > 0) {
          ghlPrefilledFields.forEach((fieldName) => {
            if (!isDataField(fieldName)) {
              // Check if metadata already exists in aiConfidenceScores from database
              const existingMetadata = aiConfidenceScores[fieldName];

              if (existingMetadata && existingMetadata.dataSource) {
                // Use existing metadata from database (preserves correct attribution)
                aiMetadata[fieldName] = existingMetadata;
              } else {
                // Create new GHL metadata for fallback detection
                aiMetadata[fieldName] = {
                  dataSource: "ghl_crm",
                  confidence: 95,
                  summary: "Data synced from GoHighLevel CRM",
                };
              }
            }
          });
        }
      }

      // Process all Step 1 fields to ensure they have metadata
      if (step === 1) {
        // Define all Step 1 fields with their corresponding analysis keys
        // Check for individual field metadata stored directly in aiConfidenceScores
        const allStep1Fields = [
          {
            field: "fullName",
            analysis:
              aiConfidenceScores.fullName ||
              aiConfidenceScores.fullNameAnalysis ||
              null,
          },
          {
            field: "email",
            analysis:
              aiConfidenceScores.email ||
              aiConfidenceScores.emailAnalysis ||
              null,
          },
          {
            field: "mobile",
            analysis:
              aiConfidenceScores.mobile ||
              aiConfidenceScores.mobileAnalysis ||
              null,
          },
          {
            field: "birthday",
            analysis:
              aiConfidenceScores.birthday ||
              aiConfidenceScores.birthdayAnalysis ||
              null,
          },
          {
            field: "passions",
            analysis:
              aiConfidenceScores.passions || aiConfidenceScores.passionAnalysis,
          },
          {
            field: "personality",
            analysis:
              aiConfidenceScores.personality ||
              aiConfidenceScores.personalityAnalysis,
          },
          {
            field: "techComfortLevel",
            analysis:
              aiConfidenceScores.techComfortLevel ||
              aiConfidenceScores.techComfortAnalysis,
          },
          {
            field: "freeTimeActivities",
            analysis:
              aiConfidenceScores.freeTimeActivities ||
              aiConfidenceScores.freeTimeAnalysis,
          },
          {
            field: "currentReading",
            analysis:
              aiConfidenceScores.currentReading ||
              aiConfidenceScores.currentReadingAnalysis,
          },
        ];

        SharedAnalysisLogger.info("DEBUG: All Step 1 fields to process", {
          token,
          step,
          fieldsToProcess: allStep1Fields.map((f) => ({
            field: f.field,
            hasAnalysis: !!f.analysis,
            analysisKeys: f.analysis ? Object.keys(f.analysis) : [],
          })),
        });

        allStep1Fields.forEach(({ field, analysis }) => {
          const hasFieldValue = !!stepData[field];
          const hasAnalysisData = !!analysis;

          // Skip only if field has neither a value NOR analysis data
          if (!hasFieldValue && !hasAnalysisData) {
            SharedAnalysisLogger.info(
              "DEBUG: Skipping field - no value and no analysis data",
              {
                token,
                step,
                field,
                stepDataValue: stepData[field],
                hasAnalysisData,
              },
            );
            return;
          }

          // Skip if already added (e.g., from GHL prefilled fields)
          if (aiMetadata[field]) {
            SharedAnalysisLogger.info(
              "DEBUG: Skipping field - already in metadata",
              {
                token,
                step,
                field,
                existingMetadata: aiMetadata[field],
              },
            );
            return;
          }

          // Special detailed logging for currentReading field
          if (field === "currentReading") {
            SharedAnalysisLogger.info(
              "DEBUG: CURRENT_READING DETAILED STRUCTURE",
              {
                token,
                field,
                hasAnalysisData,
                analysisType: typeof analysis,
                analysisKeys: analysis ? Object.keys(analysis) : null,
                analysisContent: analysis ? JSON.stringify(analysis) : null,
                hasDetails: analysis?.details ? true : false,
                detailsKeys: analysis?.details
                  ? Object.keys(analysis.details)
                  : null,
                rawAiConfidenceScores: {
                  currentReading: aiConfidenceScores.currentReading,
                  currentReadingAnalysis:
                    aiConfidenceScores.currentReadingAnalysis,
                },
              },
            );
          }

          SharedAnalysisLogger.info("DEBUG: Processing Step 1 field", {
            token,
            step,
            field,
            hasFieldValue,
            fieldValue: stepData[field],
            hasAnalysisData,
            analysisKeys: analysis ? Object.keys(analysis) : [],
            analysisConfidence: analysis?.confidence,
            analysisSummary: analysis?.summary,
          });

          // Determine the data source and metadata
          let fieldMetadata: any = {};

          // Define which fields are basic contact fields that come from GHL
          const isBasicContactField = ["fullName", "email", "mobile"].includes(
            field,
          );
          // Define which fields can be AI-analyzed
          const isAIAnalyzableField = [
            "passions",
            "personality",
            "techComfortLevel",
            "freeTimeActivities",
            "currentReading",
          ].includes(field);

          // Check if field is prefilled from GHL (handles both string and array formats)
          let isGhlPrefilled = false;
          if (aiConfidenceScores.prefilledFrom) {
            if (Array.isArray(aiConfidenceScores.prefilledFrom)) {
              // New format: array of field names
              isGhlPrefilled = aiConfidenceScores.prefilledFrom.includes(field);
            } else if (typeof aiConfidenceScores.prefilledFrom === "string") {
              // Legacy format: string source type
              // Basic contact fields are considered GHL prefilled if source indicates GHL
              isGhlPrefilled =
                isBasicContactField &&
                (aiConfidenceScores.prefilledFrom.includes("ghl") ||
                  aiConfidenceScores.prefilledFrom.includes("GHL"));
            }
          }

          // Additional check: If basic contact field has value and no individual AI analysis, it's likely from GHL
          const isLikelyGhlField =
            isBasicContactField && hasFieldValue && !hasAnalysisData;

          if (hasAnalysisData) {
            // Check if the analysis object already has a dataSource (e.g., from GHL metadata)
            // If it does, use that instead of assuming it's AI analysis
            const existingDataSource = analysis.dataSource;

            fieldMetadata = {
              dataSource: existingDataSource || "ai_analysis",
              confidence: Math.round(
                (analysis.confidence || aiConfidenceScores.confidence || 0.7) *
                  100,
              ),
              summary:
                analysis.summary ||
                (existingDataSource === "ghl_crm"
                  ? "Data synced from GoHighLevel CRM"
                  : "Data analyzed from meeting transcript using AI"),
            };

            // Handle both structures: direct fields or nested in details
            let analysisPrompt = "";
            let sourceQuotes: any[] = [];

            // Check if fields are directly on analysis object
            if (analysis.analysisPrompt !== undefined) {
              analysisPrompt = analysis.analysisPrompt;
            } else if (analysis.details?.analysisPrompt !== undefined) {
              // Or check if they're nested in details
              analysisPrompt = analysis.details.analysisPrompt;
            }

            // Same for sourceQuotes
            if (analysis.sourceQuotes !== undefined) {
              sourceQuotes = analysis.sourceQuotes || [];
            } else if (analysis.details?.sourceQuotes !== undefined) {
              sourceQuotes = analysis.details.sourceQuotes || [];
            }

            // Convert sourceQuotes confidence values to percentage format for consistency
            const normalizedSourceQuotes = sourceQuotes.map((quote: any) => ({
              ...quote,
              confidence: quote.confidence
                ? Math.round(quote.confidence * 100)
                : quote.confidence,
            }));

            // Only add details structure if this is truly AI analysis, not GHL metadata
            if (!existingDataSource || existingDataSource === "ai_analysis") {
              // Special comprehensive handling for currentReading to ensure it always has proper structure
              // This handles ALL possible structures from different analysis versions
              if (field === "currentReading") {
                // Build details from whatever structure we have
                const detailsObject = {
                  analysisPrompt:
                    analysis.analysisPrompt ||
                    analysis.details?.analysisPrompt ||
                    analysisPrompt ||
                    "Extract current reading interests and book recommendations from conversation",
                  sourceQuotes:
                    analysis.sourceQuotes ||
                    analysis.details?.sourceQuotes ||
                    normalizedSourceQuotes ||
                    [],
                  aiModel:
                    analysis.aiModel ||
                    analysis.details?.aiModel ||
                    "claude-3-5-sonnet-20241022",
                  aiProvider:
                    analysis.aiProvider ||
                    analysis.details?.aiProvider ||
                    "claude",
                  logicSummary:
                    analysis.logicSummary ||
                    analysis.details?.logicSummary ||
                    analysis.summary ||
                    "Current reading interests extracted from conversation",
                  analysisTimestamp:
                    analysis.analysisTimestamp ||
                    analysis.details?.analysisTimestamp ||
                    analysis.timestamp ||
                    new Date().toISOString(),
                  confidence: Math.round(
                    (analysis.confidence ||
                      analysis.details?.confidence ||
                      0.7) * 100,
                  ),
                  summary:
                    analysis.summary ||
                    analysis.details?.summary ||
                    "Current reading interests extracted from conversation",
                };

                // Always ensure details structure exists for currentReading
                fieldMetadata.details = detailsObject;

                SharedAnalysisLogger.info(
                  "DEBUG: CURRENT_READING FIXED STRUCTURE",
                  {
                    token,
                    field,
                    fixedDetails: detailsObject,
                    originalAnalysis: analysis,
                  },
                );
              } else {
                // Standard handling for other fields
                fieldMetadata.details = {
                  analysisPrompt: analysisPrompt,
                  sourceQuotes: normalizedSourceQuotes,
                  aiModel:
                    analysis.aiModel ||
                    analysis.details?.aiModel ||
                    "claude-3-5-sonnet-20241022",
                  aiProvider:
                    analysis.aiProvider ||
                    analysis.details?.aiProvider ||
                    "claude",
                  logicSummary:
                    analysis.logicSummary ||
                    analysis.details?.logicSummary ||
                    analysis.summary ||
                    "AI-powered transcript analysis",
                  analysisTimestamp:
                    analysis.analysisTimestamp ||
                    analysis.details?.analysisTimestamp ||
                    new Date().toISOString(),
                  confidence: Math.round(
                    (analysis.confidence ||
                      analysis.details?.confidence ||
                      0.7) * 100,
                  ),
                  summary:
                    analysis.summary ||
                    analysis.details?.summary ||
                    "Data analyzed from meeting transcript using AI",
                };
              }
            } else {
              // For GHL metadata, preserve whatever details structure exists
              if (analysis.details) {
                fieldMetadata.details = analysis.details;
              }
              // Also preserve other fields like aiProvider, aiModel if they exist
              if (analysis.aiProvider)
                fieldMetadata.aiProvider = analysis.aiProvider;
              if (analysis.aiModel) fieldMetadata.aiModel = analysis.aiModel;
              if (analysis.analysisTimestamp)
                fieldMetadata.analysisTimestamp = analysis.analysisTimestamp;
            }
          } else if (
            isBasicContactField &&
            (isGhlPrefilled || isLikelyGhlField)
          ) {
            // Basic contact fields from GHL should always be marked as GHL source
            // This includes fields that are explicitly marked as prefilled OR
            // basic contact fields with values that aren't AI-analyzed
            fieldMetadata = {
              dataSource: "ghl_crm",
              confidence: 95,
              summary: "Data synced from GoHighLevel CRM",
            };
          } else if (
            isAIAnalyzableField &&
            aiConfidenceScores.autoAnalyzed &&
            !isBasicContactField
          ) {
            // Only apply autoAnalyzed logic to fields that CAN be AI-analyzed
            // This prevents basic contact fields from being incorrectly marked as AI-analyzed
            // Double-check it's not a basic contact field
            fieldMetadata = {
              dataSource: "ai_analysis",
              confidence: Math.round(
                (aiConfidenceScores.confidence || 0.7) * 100,
              ),
              summary: "Data analyzed from meeting transcript using AI",
            };
          } else if (isGhlPrefilled) {
            // Any other field prefilled from GHL
            fieldMetadata = {
              dataSource: "ghl_crm",
              confidence: 95,
              summary: "Data synced from GoHighLevel CRM",
            };
          } else {
            // Field has value but no AI analysis - check what type of field it is
            if (isBasicContactField && hasFieldValue) {
              // Basic contact fields with values but no explicit source are likely from GHL
              fieldMetadata = {
                dataSource: "ghl_crm",
                confidence: 95,
                summary: "Data synced from GoHighLevel CRM",
              };
            } else {
              // Other fields without AI analysis are manual entries
              fieldMetadata = {
                dataSource: "manual_entry",
                confidence: 0,
                summary: "Data entered manually",
              };
            }
          }

          // Only add to aiMetadata if it's not a data field
          if (!isDataField(field)) {
            aiMetadata[field] = fieldMetadata;
          } else {
            SharedAnalysisLogger.info(
              "DEBUG: Excluded data field from aiMetadata",
              {
                token,
                step,
                field,
                reason: "Field contains actual data values, not metadata",
              },
            );
          }

          SharedAnalysisLogger.info("DEBUG: Added field to metadata", {
            token,
            step,
            field,
            addedMetadata: fieldMetadata,
            aiMetadataKeys: Object.keys(aiMetadata),
          });
        });
      }

      // Handle Step 2 fields if applicable
      if (step === 2) {
        SharedAnalysisLogger.info("DEBUG: Processing Step 2 field metadata", {
          token,
          step,
          hasIndustryAnalysis: !!aiConfidenceScores?.industryTypeAnalysis,
          hasIndustryMetadata: !!aiConfidenceScores?.industryMetadata,
          industryType: stepData?.industryType,
        });

        // Handle industryType field specifically
        if (
          stepData?.industryType &&
          !aiMetadata["industryTypeAnalysis"] &&
          !isDataField("industryType")
        ) {
          // Check if we have industry detection metadata
          const industryMetadata =
            aiConfidenceScores?.industryMetadata ||
            aiConfidenceScores?.industryTypeAnalysis;

          if (industryMetadata) {
            // Use the enhanced industry detection metadata
            aiMetadata["industryTypeAnalysis"] = {
              dataSource:
                industryMetadata.sources?.length > 0
                  ? "ai_analysis"
                  : "manual_entry",
              confidence: Math.round(
                (industryMetadata.confidence || 0.5) * 100,
              ),
              summary:
                industryMetadata.sources?.length > 0
                  ? `Industry detected from ${industryMetadata.sources.map((s: any) => s.type).join(", ")}`
                  : "Industry selected manually",
              details: {
                detectedIndustry: industryMetadata.detectedIndustry,
                sources: industryMetadata.sources,
                fallbackAnalysis: industryMetadata.fallbackAnalysis,
                customIndustry: industryMetadata.customIndustry,
                aiModel: industryMetadata.aiModel,
                analysisPrompt: industryMetadata.analysisPrompt,
                timestamp: industryMetadata.timestamp,
              },
            };
          } else if (aiConfidenceScores?.autoAnalyzed) {
            // Fallback to generic AI analysis metadata
            aiMetadata["industryTypeAnalysis"] = {
              dataSource: "ai_analysis",
              confidence: Math.round(
                (aiConfidenceScores.confidence || 0.7) * 100,
              ),
              summary: "Industry analyzed from business context",
            };
          } else {
            // Manual entry
            aiMetadata["industryTypeAnalysis"] = {
              dataSource: "manual_entry",
              confidence: 0,
              summary: "Industry manually selected",
            };
          }
        }

        // Handle other Step 2 fields with AI analysis
        const step2AIFields = [
          { field: "website", analysis: aiConfidenceScores?.websiteAnalysis },
          {
            field: "socialPages",
            analysis: aiConfidenceScores?.socialPagesAnalysis,
          },
          {
            field: "primaryClientTypes",
            analysis: aiConfidenceScores?.primaryClientTypesAnalysis,
          },
          {
            field: "coreCompanyValues",
            analysis: aiConfidenceScores?.coreCompanyValuesAnalysis,
          },
          {
            field: "currentSoftwareTools",
            analysis: aiConfidenceScores?.currentSoftwareToolsAnalysis,
          },
          {
            field: "businessDescription",
            analysis: aiConfidenceScores?.businessDescriptionAnalysis,
          },
          {
            field: "businessRunningLength",
            analysis: aiConfidenceScores?.businessRunningLengthAnalysis,
          },
        ];

        step2AIFields.forEach(({ field, analysis }) => {
          // For Step 2, we DO want to generate metadata for all fields including arrays
          // The isDataField check was incorrectly filtering out array field metadata
          // We're generating metadata here, not adding data values

          // Add 'Analysis' suffix to the metadata key name
          const metadataKey = field + "Analysis";

          if (stepData[field] && !aiMetadata[metadataKey]) {
            if (analysis) {
              // Pass through the complete analysis structure directly
              // The analysis object already contains all the detailed metadata
              aiMetadata[metadataKey] = {
                dataSource: "ai_analysis",
                confidence: Math.round((analysis.confidence || 0.7) * 100),
                summary:
                  analysis.summary || "Data analyzed from meeting transcript",
                // Include full details structure for rich metadata display
                details: {
                  analysisPrompt:
                    analysis.analysisPrompt ||
                    `Analyze meeting transcript for ${field}`,
                  sourceQuotes: analysis.sourceQuotes || [],
                  logicSummary:
                    analysis.logicSummary ||
                    analysis.reasoning ||
                    analysis.summary ||
                    `AI extracted ${field} from meeting`,
                  aiModel: analysis.aiModel || "claude-3-5-sonnet-20241022",
                  aiProvider: analysis.aiProvider || "claude",
                  analysisTimestamp:
                    analysis.analysisTimestamp || analysis.timestamp,
                  confidence: analysis.confidence || 0.7,
                  transcript: analysis.transcript,
                },
              };
            } else if (aiConfidenceScores?.autoAnalyzed) {
              // Only show metadata if we have actual source quotes
              // Don't show generic fallback messages
              aiMetadata[metadataKey] = {
                dataSource: "ai_analysis",
                confidence: Math.round(
                  (aiConfidenceScores.confidence || 0.6) * 100,
                ),
                summary: "Data extracted from meeting transcript",
                details: {
                  sourceQuotes: [], // Empty array to indicate no real quotes
                },
              };
            } else {
              aiMetadata[metadataKey] = {
                dataSource: "manual_entry",
                confidence: 0,
                summary: "Data manually entered",
              };
            }
          }
        });
      }

      // Handle Step 3 fields - Generate metadata for all 14 operational insight fields
      if (step === 3) {
        SharedAnalysisLogger.info(
          "Processing Step 3 metadata for all 14 fields",
          {
            token,
            step,
            hasStep3Metadata: !!aiConfidenceScores?.fieldMetadata?.step3,
          },
        );

        // Check if we have the detailed Step 3 metadata from aiConfidenceScores
        const step3DetailedMetadata = aiConfidenceScores?.fieldMetadata?.step3;

        // Create a structured aiMetadata.step3 with all 14 fields
        const step3Fields: Record<string, any> = {};

        // Define all 14 Step 3 fields
        const step3FieldDefinitions = [
          "currentChallenges",
          "goals12Months",
          "timeAllocation.adminWork",
          "timeAllocation.clientWork",
          "timeAllocation.businessDevelopment",
          "timeAllocation.other",
          "teamStructure.totalEmployees",
          "teamStructure.roles",
          "teamStructure.others",
          "busyImpact.quoteResponseTimes",
          "busyImpact.jobUpdateFrequency",
          "busyImpact.customerCommunication",
          "busyImpact.missedOpportunities",
          "busyImpact.overtimeWork",
        ];

        // Process each field
        step3FieldDefinitions.forEach((fieldPath) => {
          // Check if we have detailed metadata for this field
          if (step3DetailedMetadata && step3DetailedMetadata[fieldPath]) {
            // Use the detailed metadata from database
            step3Fields[fieldPath] = step3DetailedMetadata[fieldPath];
          } else {
            // Check if we have aggregate analysis for this field from aiConfidenceScores
            let fieldMetadata: any = null;

            if (
              fieldPath === "currentChallenges" &&
              aiConfidenceScores?.currentChallengesAnalysis
            ) {
              fieldMetadata = aiConfidenceScores.currentChallengesAnalysis;
            } else if (
              fieldPath === "goals12Months" &&
              aiConfidenceScores?.goals12MonthsAnalysis
            ) {
              fieldMetadata = aiConfidenceScores.goals12MonthsAnalysis;
            } else if (
              fieldPath.startsWith("timeAllocation.") &&
              aiConfidenceScores?.timeAllocationAnalysis
            ) {
              fieldMetadata = aiConfidenceScores.timeAllocationAnalysis;
            } else if (
              fieldPath.startsWith("teamStructure.") &&
              aiConfidenceScores?.teamStructureAnalysis
            ) {
              fieldMetadata = aiConfidenceScores.teamStructureAnalysis;
            } else if (
              fieldPath.startsWith("busyImpact.") &&
              aiConfidenceScores?.busyImpactAnalysis
            ) {
              fieldMetadata = aiConfidenceScores.busyImpactAnalysis;
            }

            // Structure the metadata properly
            if (fieldMetadata) {
              step3Fields[fieldPath] = {
                dataSource: "ai_analysis",
                confidence: Math.round((fieldMetadata.confidence || 0.7) * 100),
                summary:
                  fieldMetadata.summary ||
                  `AI analyzed ${fieldPath.replace(/\./g, " ")}`,
                details: {
                  analysisPrompt:
                    fieldMetadata.analysisPrompt ||
                    fieldMetadata.details?.analysisPrompt ||
                    `Extract ${fieldPath} from meeting transcript`,
                  sourceQuotes:
                    fieldMetadata.sourceQuotes ||
                    fieldMetadata.details?.sourceQuotes ||
                    [],
                  aiModel:
                    fieldMetadata.aiModel ||
                    fieldMetadata.details?.aiModel ||
                    "claude-3-5-sonnet-20241022",
                  aiProvider:
                    fieldMetadata.aiProvider ||
                    fieldMetadata.details?.aiProvider ||
                    "claude",
                  logicSummary:
                    fieldMetadata.logicSummary ||
                    fieldMetadata.details?.logicSummary ||
                    fieldMetadata.summary ||
                    `Analyzed ${fieldPath}`,
                  analysisTimestamp:
                    fieldMetadata.analysisTimestamp ||
                    fieldMetadata.details?.analysisTimestamp ||
                    new Date().toISOString(),
                },
              };
            } else {
              // Create default metadata for fields without analysis
              step3Fields[fieldPath] = {
                dataSource: stepData[fieldPath.split(".")[0]]
                  ? "manual_entry"
                  : "not_provided",
                confidence: 0,
                summary: stepData[fieldPath.split(".")[0]]
                  ? "Data manually entered"
                  : "Data not provided",
                details: {
                  analysisPrompt: `Extract ${fieldPath.replace(/\./g, " ")} information`,
                  sourceQuotes: [],
                  aiModel: "none",
                  aiProvider: "none",
                  logicSummary: "No AI analysis available",
                  analysisTimestamp: new Date().toISOString(),
                },
              };
            }
          }
        });

        // Flatten Step 3 metadata directly into aiMetadata (don't wrap in step3 object)
        Object.assign(aiMetadata, step3Fields);

        SharedAnalysisLogger.info(
          "Step 3 metadata generated for all 14 fields (flattened)",
          {
            token,
            step,
            fieldsGenerated: Object.keys(step3Fields),
            fieldCount: Object.keys(step3Fields).length,
            aiMetadataKeys: Object.keys(aiMetadata),
          },
        );
      }

      SharedAnalysisLogger.info("DEBUG: extractAiMetadata function complete", {
        token,
        step,
        finalAiMetadata: aiMetadata,
        aiMetadataKeys: Object.keys(aiMetadata),
        aiMetadataFieldCount: Object.keys(aiMetadata).length,
        detailedAiMetadata: Object.entries(aiMetadata).map(([key, value]) => ({
          field: key,
          dataSource: value?.dataSource,
          confidence: value?.confidence,
          summary: value?.summary,
        })),
      });

      return aiMetadata;
    };

    // DEBUG: Log data before extractAiMetadata function call
    SharedAnalysisLogger.info("DEBUG: Before extractAiMetadata call", {
      token,
      step,
      stepType: typeof step,
      hasAiConfidenceScores: !!data.aiConfidenceScores,
      aiConfidenceScoresKeys: data.aiConfidenceScores
        ? Object.keys(data.aiConfidenceScores)
        : [],
      aiConfidenceScoresStructure: data.aiConfidenceScores
        ? {
            hasPrefilledFrom: !!data.aiConfidenceScores.prefilledFrom,
            prefilledFromValue: data.aiConfidenceScores.prefilledFrom,
            hasPrefilledConfidence:
              !!data.aiConfidenceScores.prefilledConfidence,
            prefilledConfidenceValue:
              data.aiConfidenceScores.prefilledConfidence,
            hasAutoAnalyzed: !!data.aiConfidenceScores.autoAnalyzed,
            autoAnalyzedValue: data.aiConfidenceScores.autoAnalyzed,
          }
        : null,
      stepDataFields: Object.keys(stepData),
      stepDataValues: {
        hasFullName: !!stepData.fullName,
        fullNameValue: stepData.fullName,
        hasEmail: !!stepData.email,
        emailValue: stepData.email,
        hasMobile: !!stepData.mobile,
        mobileValue: stepData.mobile,
      },
    });

    // Generate aiMetadata for the response
    const aiMetadata = extractAiMetadata(data.aiConfidenceScores);

    // DEBUG: Log the final response being sent
    SharedAnalysisLogger.info("DEBUG: Final response being sent", {
      token,
      step,
      aiMetadataKeys: Object.keys(aiMetadata),
      aiMetadataFreeTimeActivities: aiMetadata.freeTimeActivities,
      aiMetadataCurrentReading: aiMetadata.currentReading,
      stepDataHasFreeTimeActivities: !!stepData.freeTimeActivities,
      stepDataHasCurrentReading: !!stepData.currentReading,
      metadataKeys: Object.keys(metadata),
      hasFreeTimeAnalysisInMetadata: !!metadata.freeTimeAnalysis,
      hasCurrentReadingAnalysisInMetadata: !!metadata.currentReadingAnalysis,
    });

    res.json({
      success: true,
      stepData,
      aiMetadata,
      step,
      isComplete:
        data.stepCompletionStatus?.[
          `step${step}` as keyof typeof data.stepCompletionStatus
        ] || false,
    });
  } catch (error) {
    SharedAnalysisLogger.error("Failed to get step data", error, {
      token: req.params.token,
      step: parseInt(req.params.stepNumber),
    });

    res.status(500).json({
      success: false,
      message: "Failed to get step data",
    });
  }
});

// Sync tasks when Step 5 is approved
router.post("/:token/sync-tasks", async (req, res) => {
  try {
    const { token } = req.params;

    SharedAnalysisLogger.info("Starting TaskSync sync for Step 5 approval", {
      token,
    });

    // Get the submission data
    const submission = await db
      .select()
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token))
      .limit(1);

    if (submission.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Workflow submission not found",
      });
    }

    const submissionData = submission[0];

    // Check if key tasks exist
    const keyTasks = submissionData.keyTasks as any[];
    if (!keyTasks || keyTasks.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No key tasks available to sync",
      });
    }

    // Get the meeting ID from share link
    const shareLink = await db
      .select()
      .from(analysisShareLinks)
      .where(eq(analysisShareLinks.shareToken, token))
      .limit(1);

    if (shareLink.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Share link not found",
      });
    }

    const meetingId = shareLink[0].meetingId;

    // Sync to GoHighLevel
    const syncResult = await syncContactToTaskSync(
      submissionData,
      meetingId,
      token,
    );

    // Update the submission with sync status
    await db
      .update(sharedAnalysisWorkflowSubmissions)
      .set({
        taskSyncStatus: syncResult,
        taskSyncedAt: syncResult.success ? new Date() : null,
        lastModifiedAt: new Date(),
      })
      .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token));

    SharedAnalysisLogger.info("TaskSync sync completed", {
      token,
      success: syncResult.success,
      taskCount: syncResult.taskCount,
      error: syncResult.error,
    });

    res.json({
      success: true,
      syncStatus: syncResult,
    });
  } catch (error) {
    SharedAnalysisLogger.error("Failed to sync tasks", error, {
      token: req.params.token,
    });

    res.status(500).json({
      success: false,
      message: "Failed to sync tasks",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Helper function to sync specific contact to TaskSync
async function syncContactToTaskSync(
  submissionData: any,
  meetingId: number,
  token: string,
): Promise<{
  success: boolean;
  taskCount: number;
  itemsAdded: number;
  error: string | null;
}> {
  try {
    // Import the new TaskSync service which is properly configured
    const { newTaskSyncService } = await import(
      "../services/newTaskSyncService"
    );

    // Get GHL contact ID if linked
    const linkedContact = await db
      .select({
        ghlContactId: ghlContacts.ghlContactId,
        firstName: ghlContacts.firstName,
        lastName: ghlContacts.lastName,
        company: ghlContacts.companyName,
      })
      .from(meetingClientLinks)
      .leftJoin(
        ghlContacts,
        eq(meetingClientLinks.ghlContactId, ghlContacts.id),
      )
      .where(eq(meetingClientLinks.meetingId, meetingId))
      .orderBy(desc(meetingClientLinks.confidenceScore))
      .limit(1);

    let ghlContactId = linkedContact[0]?.ghlContactId || "";
    let firstName = linkedContact[0]?.firstName || submissionData.fullName?.split(" ")[0] || "";
    let lastName = linkedContact[0]?.lastName || submissionData.fullName?.split(" ").slice(1).join(" ") || "";
    let companyName = linkedContact[0]?.company || submissionData.companyName || "";
    
    // If no linked contact, try to find by email
    if (!ghlContactId && submissionData.email) {
      SharedAnalysisLogger.info("No linked contact found, searching by email", {
        token,
        email: submissionData.email,
      });
      
      const emailContact = await db
        .select({
          ghlContactId: ghlContacts.ghlContactId,
          firstName: ghlContacts.firstName,
          lastName: ghlContacts.lastName,
          company: ghlContacts.companyName,
        })
        .from(ghlContacts)
        .where(eq(ghlContacts.email, submissionData.email))
        .limit(1);
      
      if (emailContact[0]) {
        ghlContactId = emailContact[0].ghlContactId;
        firstName = emailContact[0].firstName || firstName;
        lastName = emailContact[0].lastName || lastName;
        companyName = emailContact[0].company || companyName;
        
        SharedAnalysisLogger.info("Found GHL contact by email", {
          token,
          email: submissionData.email,
          ghlContactId,
        });
      }
    }
    
    // If still no GHL contact, create one
    if (!ghlContactId && submissionData.email) {
      SharedAnalysisLogger.info("No existing GHL contact found, creating new contact", {
        token,
        email: submissionData.email,
      });
      
      // Import GHL service to create contact
      const { ghlService } = await import("../services/ghlService");
      
      try {
        const newContact = await ghlService.createContact({
          email: submissionData.email,
          firstName: firstName || "Unknown",
          lastName: lastName || "User",
          phone: submissionData.mobile || "",
          name: `${firstName || ""} ${lastName || ""}`.trim() || submissionData.fullName || "Unknown User",
          companyName: companyName || "",
        });
        
        if (newContact && newContact.id) {
          // Save the new contact to our database
          const insertedContact = await db.insert(ghlContacts).values({
            ghlContactId: newContact.id,
            email: submissionData.email,
            firstName: firstName || "Unknown",
            lastName: lastName || "User",
            phone: submissionData.mobile || null,
            companyName: companyName || null,
            source: "shared_workflow",
            tags: [],
            customFields: {},
          }).returning();
          
          ghlContactId = newContact.id;
          SharedAnalysisLogger.info("Created new GHL contact successfully", {
            token,
            ghlContactId,
            email: submissionData.email,
          });
        }
      } catch (ghlError: any) {
        SharedAnalysisLogger.error("Failed to create GHL contact", ghlError, {
          token,
          email: submissionData.email,
        });
        
        // Return error if we can't create a GHL contact
        return {
          success: false,
          taskCount: 0,
          itemsAdded: 0,
          error: `Cannot sync to EVA TaskSync without a GHL Contact ID. Please ensure the contact exists in GoHighLevel first.`,
        };
      }
    }
    
    // If still no GHL contact ID, we cannot proceed
    if (!ghlContactId) {
      SharedAnalysisLogger.error("No GHL contact ID available for TaskSync", null, {
        token,
        email: submissionData.email || "No email provided",
      });
      
      return {
        success: false,
        taskCount: 0,
        itemsAdded: 0,
        error: "Cannot sync to EVA TaskSync without a valid email address and GHL Contact ID.",
      };
    }

    const syncData = {
      meetingId: meetingId.toString(), // Convert to string as required by TaskSync
      contact: {
        id: `workflow-${token}-${Date.now()}`,
        ghlContactId: ghlContactId,
        firstName: firstName,
        lastName: lastName,
        email: submissionData.email || "",
        phone: submissionData.mobile || "",
        companyName: companyName,
      },
      tasks: [] as any[], // Type will be set when tasks are assigned
    };

    // Import the transformation utility
    const { convertCoreOutcomesToEVAFormat } = await import("../utils/taskFormatConverter");
    
    // Prepare tasks based on the data format
    if (submissionData.coreOutcomes && Array.isArray(submissionData.coreOutcomes)) {
      // New format: categorized Core Outcomes
      syncData.tasks = convertCoreOutcomesToEVAFormat(submissionData.coreOutcomes);
    } else if (submissionData.keyTasks && Array.isArray(submissionData.keyTasks)) {
      // Fallback: flat keyTasks array (old format)
      syncData.tasks = submissionData.keyTasks.map(
        (task: any, index: number) => ({
          id: `task-${index + 1}`,
          title: task.task || task.title || "Untitled Task",
          description: task.explanation || task.description || "",
          priority: task.priority || "medium" as const,
          impactRating: task.impactRating || 8, // Default high impact for workflow tasks
          effortRating: task.effortRating || 3, // Default medium effort
          estimatedHours: task.estimatedHours || 2, // Default 2 hours
        }),
      );
    }

    SharedAnalysisLogger.info("Syncing workflow contact to TaskSync", {
      token,
      meetingId,
      contactName: `${firstName} ${lastName}`,
      taskCount: syncData.tasks.length,
      ghlContactId: syncData.contact.ghlContactId,
    });

    // Use the new service's syncContact method
    const result = await newTaskSyncService.syncContact(syncData);

    if (result.success) {
      SharedAnalysisLogger.info("TaskSync sync completed successfully", {
        token,
        contactName: `${firstName} ${lastName}`,
        tasksSynced: syncData.tasks.length,
        result: result,
      });

      return {
        success: true,
        taskCount: syncData.tasks.length,
        itemsAdded: result.tasksProcessed || syncData.tasks.length,
        error: null,
      };
    } else {
      throw new Error(result.message || "Sync failed");
    }
  } catch (error: any) {
    SharedAnalysisLogger.error("TaskSync sync failed", error, {
      token,
      error: error.message,
    });

    // Return actual failure status instead of fake success
    return {
      success: false,
      taskCount: submissionData.keyTasks?.length || 0,
      itemsAdded: 0,
      error: error.message || "Failed to sync to TaskSync",
    };
  }
}

// Complete the entire workflow
router.post("/:token/complete", async (req, res) => {
  try {
    const { token } = req.params;

    // Get the submission data before marking as completed
    const submission = await db
      .select()
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token))
      .limit(1);

    if (submission.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Workflow submission not found",
      });
    }

    const submissionData = submission[0];

    // VALIDATION: Check if workflow can be completed
    // 1. Check if at least one objective is approved
    const coreObjectives = submissionData.coreObjectives as any[];
    const hasApprovedObjectives =
      coreObjectives &&
      coreObjectives.length > 0 &&
      coreObjectives.some((obj: any) => {
        // Handle both string and object formats
        if (typeof obj === "string") return false; // String format doesn't have approval
        return obj.isApproved === true;
      });

    if (!hasApprovedObjectives) {
      return res.status(400).json({
        success: false,
        message:
          "Cannot complete workflow: No objectives have been approved in Step 4. Please approve at least one objective before proceeding.",
        details: {
          totalObjectives: coreObjectives?.length || 0,
          approvedCount: 0,
        },
      });
    }

    // 2. Check if key tasks are generated
    const keyTasks = submissionData.keyTasks as any[];
    const hasKeyTasks = keyTasks && keyTasks.length > 0;

    if (!hasKeyTasks) {
      return res.status(400).json({
        success: false,
        message:
          "Cannot complete workflow: No key tasks have been generated in Step 5. Key tasks are automatically generated after objectives are approved.",
        details: {
          keyTasksCount: 0,
          hint: "Ensure objectives are approved in Step 4, then key tasks will generate in Step 5",
        },
      });
    }

    // 3. Check step completion status
    const stepStatus = submissionData.stepCompletionStatus as any;
    const requiredSteps = ["step1", "step2", "step3", "step4", "step5"];
    const missingSteps = requiredSteps.filter((step) => !stepStatus?.[step]);

    if (missingSteps.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot complete workflow: The following steps are not marked as complete: ${missingSteps.map((s) => s.replace("step", "Step ")).join(", ")}`,
        details: {
          missingSteps,
          completedSteps: requiredSteps.filter((step) => stepStatus?.[step]),
        },
      });
    }

    // All validations passed - mark submission as completed
    await db
      .update(sharedAnalysisWorkflowSubmissions)
      .set({
        isCompleted: true,
        completedAt: new Date(),
        lastModifiedAt: new Date(),
      })
      .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token));

    SharedAnalysisLogger.info("Workflow completed successfully", { token });

    // AUTO-SYNC: Make TaskSync synchronous to ensure completion before redirect
    let syncResult = {
      success: false,
      taskCount: 0,
      itemsAdded: 0,
      error: null as string | null,
    };
    
    // Get the GHL contact ID and CRO Bot chatUrl to include in response
    let ghlContactId = null;
    let croBotChatUrl = null;

    try {
      if (
        submissionData.keyTasks &&
        Array.isArray(submissionData.keyTasks) &&
        submissionData.keyTasks.length > 0
      ) {
        // Get the meeting ID from share link
        const shareLink = await db
          .select()
          .from(analysisShareLinks)
          .where(eq(analysisShareLinks.shareToken, token))
          .limit(1);

        if (shareLink.length > 0) {
          const meetingId = shareLink[0].meetingId;
          
          // Get CRO Bot chatUrl from webhook logs
          const webhookLog = await db
            .select({
              chatUrl: webhookLogs.responseData,
            })
            .from(webhookLogs)
            .where(eq(webhookLogs.meetingId, meetingId))
            .orderBy(desc(webhookLogs.createdAt))
            .limit(1);
          
          if (webhookLog.length > 0 && webhookLog[0].chatUrl) {
            const responseData = webhookLog[0].chatUrl as any;
            croBotChatUrl = responseData?.chatUrl;
            SharedAnalysisLogger.info("Found CRO Bot chatUrl for completion", {
              token,
              meetingId,
              croBotChatUrl,
            });
          }
          
          // Get GHL contact ID from meeting link
          const meetingLink = await db
            .select({
              ghlContactId: ghlContacts.ghlContactId,
            })
            .from(meetingClientLinks)
            .innerJoin(
              ghlContacts,
              eq(meetingClientLinks.ghlContactId, ghlContacts.id),
            )
            .where(eq(meetingClientLinks.meetingId, meetingId))
            .orderBy(desc(meetingClientLinks.confidenceScore))
            .limit(1);
          
          if (meetingLink.length > 0) {
            ghlContactId = meetingLink[0].ghlContactId;
            SharedAnalysisLogger.info("Found GHL contact ID for completion", {
              token,
              meetingId,
              ghlContactId,
            });
          }
          
          // If no linked contact, try to find by email
          if (!ghlContactId && submissionData.email) {
            const emailContact = await db
              .select({
                ghlContactId: ghlContacts.ghlContactId,
              })
              .from(ghlContacts)
              .where(eq(ghlContacts.email, submissionData.email))
              .limit(1);
            
            if (emailContact.length > 0) {
              ghlContactId = emailContact[0].ghlContactId;
              SharedAnalysisLogger.info("Found GHL contact ID by email for completion", {
                token,
                email: submissionData.email,
                ghlContactId,
              });
            }
          }

          // Sync to GoHighLevel
          syncResult = await syncContactToTaskSync(
            submissionData,
            meetingId,
            token,
          );

          if (!syncResult.success) {
            // Log the failure but don't block workflow completion
            SharedAnalysisLogger.warn(
              "TaskSync sync failed but workflow will complete",
              {
                token,
                error: syncResult.error,
              },
            );
          }
        } else {
          syncResult.error = "Share link not found";
        }
      } else {
        // No tasks to sync, but that's okay
        syncResult = {
          success: true,
          taskCount: 0,
          itemsAdded: 0,
          error: null,
        };
      }
    } catch (syncError: any) {
      // Log the error but don't fail the workflow completion
      SharedAnalysisLogger.error(
        "Failed to trigger auto-sync for shared workflow",
        syncError,
        {
          token,
          contactName: submissionData.fullName,
        },
      );

      syncResult = {
        success: false,
        taskCount: submissionData.keyTasks?.length || 0,
        itemsAdded: 0,
        error: syncError.message || "Unexpected error during sync",
      };
    }

    // Return the response with sync status, GHL contact ID, and CRO Bot chatUrl
    res.json({
      success: true,
      message: "Workflow completed successfully",
      syncStatus: syncResult,
      ghlContactId: ghlContactId, // Include GHL contact ID for redirect
      croBotChatUrl: croBotChatUrl, // Include CRO Bot chatUrl for redirect
    });
  } catch (error) {
    SharedAnalysisLogger.error("Failed to complete workflow", error, {
      token: req.params.token,
    });

    res.status(500).json({
      success: false,
      message: "Failed to complete workflow",
    });
  }
});

// DEBUG: Test GHL prefill service with detailed auto-matching info
router.get("/debug/ghl-prefill-test/:meetingId", async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId, 10);

    // Get meeting details
    const meeting = await db
      .select({ title: meetings.title })
      .from(meetings)
      .where(eq(meetings.id, meetingId))
      .limit(1);

    if (meeting.length === 0) {
      return res.status(404).json({
        success: false,
        error: "Meeting not found",
      });
    }

    const meetingTitle = meeting[0].title;

    // Test name extraction
    const extractedNames =
      GHLContactPrefillingService.extractNamesFromMeetingTitle(meetingTitle);

    // Test contact matching
    let matchingContacts = [];
    if (extractedNames.length > 0) {
      matchingContacts =
        await GHLContactPrefillingService.findMatchingContacts(extractedNames);
    }

    // Calculate confidence for best match (debug only)
    let confidence = 0;
    if (matchingContacts.length > 0) {
      confidence = GHLContactPrefillingService.calculateNameMatchConfidence(
        extractedNames,
        matchingContacts[0],
      );
    }

    // Get final contact data
    const contactData =
      await GHLContactPrefillingService.getContactDataForMeeting(meetingId);

    return res.json({
      success: true,
      meetingId,
      debug: {
        meetingTitle,
        extractedNames,
        matchingContactsCount: matchingContacts.length,
        matchingContacts: matchingContacts.map((c) => ({
          id: c.id,
          firstName: c.firstName,
          lastName: c.lastName,
          email: c.email,
          phone: c.phone,
        })),
        bestMatchConfidence: confidence,
      },
      contactData,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
      stack: error instanceof Error ? error.stack : undefined,
    });
  }
});

// MeetingId-based routes for direct meeting access
// Initialize workflow for a specific meeting
router.post("/meeting/:meetingId/initialize", async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId, 10);
    SharedAnalysisLogger.info("Initializing workflow for meeting", {
      meetingId,
    });

    if (isNaN(meetingId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid meeting ID",
      });
    }

    // Verify the meeting exists
    const meeting = await db
      .select()
      .from(meetings)
      .where(eq(meetings.id, meetingId))
      .limit(1);

    if (meeting.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Meeting not found",
      });
    }

    // Generate a temporary token for this meeting
    const tempToken = `meeting_${meetingId}_temp`;

    // Initialize the workflow with temp token
    const workflowState = await WorkflowStepManager.initializeWorkflow(
      tempToken,
      meetingId,
    );

    SharedAnalysisLogger.info("Workflow initialized successfully for meeting", {
      meetingId,
      tempToken,
      currentStep: workflowState.currentStep,
    });

    res.json({
      success: true,
      workflowState,
      meetingId: meetingId,
      tempToken,
    });
  } catch (error) {
    SharedAnalysisLogger.error(
      "Failed to initialize workflow for meeting",
      error,
      { meetingId: parseInt(req.params.meetingId) },
    );
    res.status(500).json({
      success: false,
      message: "Failed to initialize workflow",
    });
  }
});

// Get workflow state for a meeting
router.get("/meeting/:meetingId/state", async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId, 10);

    if (isNaN(meetingId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid meeting ID",
      });
    }

    // Find existing workflow or create temp token
    const tempToken = `meeting_${meetingId}_temp`;

    let workflowState = await WorkflowStepManager.getWorkflowState(tempToken);

    if (!workflowState) {
      // Initialize new workflow for this meeting
      workflowState = await WorkflowStepManager.initializeWorkflow(
        tempToken,
        meetingId,
      );
    }

    // Fetch the GHL contact ID from meetingClientLinks table by joining with ghlContacts
    let ghlContactId = null;
    const meetingLink = await db
      .select({
        ghlContactId: ghlContacts.ghlContactId,
      })
      .from(meetingClientLinks)
      .innerJoin(
        ghlContacts,
        eq(meetingClientLinks.ghlContactId, ghlContacts.id),
      )
      .where(eq(meetingClientLinks.meetingId, meetingId))
      .orderBy(desc(meetingClientLinks.confidenceScore))
      .limit(1);

    if (meetingLink.length > 0 && meetingLink[0].ghlContactId) {
      ghlContactId = meetingLink[0].ghlContactId;
      SharedAnalysisLogger.info("Found GHL contact ID via meeting link", {
        meetingId,
        ghlContactId,
      });
    }

    res.json({
      success: true,
      workflowState,
      tempToken,
      ghlContactId, // Include the GHL contact ID
    });
  } catch (error) {
    SharedAnalysisLogger.error(
      "Failed to get workflow state for meeting",
      error,
      { meetingId: parseInt(req.params.meetingId) },
    );
    res.status(500).json({
      success: false,
      message: "Failed to get workflow state",
    });
  }
});

// Get step data for a meeting
router.get("/meeting/:meetingId/step/:stepNumber/data", async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId, 10);
    const step = parseInt(req.params.stepNumber, 10);

    if (isNaN(meetingId) || isNaN(step) || step < 1 || step > 6) {
      return res.status(400).json({
        success: false,
        message: "Invalid meeting ID or step number",
      });
    }

    // First try to find submission by meeting ID
    let submission = await db
      .select()
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.meetingId, meetingId))
      .orderBy(desc(sharedAnalysisWorkflowSubmissions.lastModifiedAt))
      .limit(1);

    const tempToken =
      submission.length > 0
        ? submission[0].shareToken
        : `meeting_${meetingId}_temp`;

    // If no submission exists, create one with AI analysis and prefilled contact data
    if (submission.length === 0) {
      // Check for auto-matched contact data
      const linkedContact = await db
        .select()
        .from(meetingClientLinks)
        .leftJoin(
          ghlContacts,
          eq(meetingClientLinks.ghlContactId, ghlContacts.id),
        )
        .where(eq(meetingClientLinks.meetingId, meetingId))
        .orderBy(desc(meetingClientLinks.confidenceScore))
        .limit(1);

      let contactData = {};
      if (linkedContact.length > 0 && linkedContact[0].ghl_contacts) {
        const contact = linkedContact[0].ghl_contacts;
        SharedAnalysisLogger.info(
          `Auto-filling contact data for meeting ${meetingId}`,
          {
            contactId: contact.id,
            confidence: linkedContact[0].meeting_client_links.confidenceScore,
            method: linkedContact[0].meeting_client_links.matchMethod,
          },
        );

        contactData = {
          fullName: `${contact.firstName} ${contact.lastName}`.trim(),
          email: contact.email,
          mobile: contact.phone,
        };
      }

      // Get operational data from sales_analyses if it exists
      let operationalData: any = {};
      const salesAnalysis = await db
        .select()
        .from(salesAnalyses)
        .where(eq(salesAnalyses.meetingId, meetingId))
        .limit(1);

      if (salesAnalysis.length > 0) {
        const analysis = salesAnalysis[0];

        // Extract current challenges if available
        if (analysis.currentChallenges) {
          const challenges = analysis.currentChallenges as any;
          // The JSON structure is { challenges: [...], confidenceScore: N, keyQuotes: [...] }
          // We need just the challenges array for the shared workflow
          if (challenges && challenges.challenges) {
            operationalData.currentChallenges = challenges.challenges;

            SharedAnalysisLogger.info(
              `Populating currentChallenges from sales_analyses`,
              {
                meetingId,
                challengesCount: challenges.challenges.length,
                confidence: challenges.confidenceScore,
              },
            );
          }
        }

        // Extract goals12Months if available
        if (analysis.goals12Months) {
          const goals = analysis.goals12Months as any;
          if (goals && goals.goals) {
            operationalData.goals12Months = goals.goals;

            SharedAnalysisLogger.info(
              `Populating goals12Months from sales_analyses`,
              {
                meetingId,
                goalsCount: goals.goals.length,
                confidence: goals.confidenceScore,
              },
            );
          }
        }

        // Extract timeAllocation if available
        if (analysis.timeAllocation) {
          const timeAllocation = analysis.timeAllocation as any;
          if (timeAllocation && timeAllocation.allocation) {
            operationalData.timeAllocationData = timeAllocation.allocation;

            SharedAnalysisLogger.info(
              `Populating timeAllocation from sales_analyses`,
              {
                meetingId,
                hasAdminWork: !!timeAllocation.allocation.adminWork,
                confidence: timeAllocation.confidenceScore,
              },
            );
          }
        }

        // Extract teamStructure if available
        if (analysis.teamStructure) {
          const teamStructure = analysis.teamStructure as any;
          if (teamStructure && teamStructure.structure) {
            operationalData.teamStructureData = teamStructure.structure;

            SharedAnalysisLogger.info(
              `Populating teamStructure from sales_analyses`,
              {
                meetingId,
                totalEmployees: teamStructure.structure.totalEmployees,
                confidence: teamStructure.confidenceScore,
              },
            );
          }
        }

        // Extract busyImpact if available
        if (analysis.busyImpact) {
          const busyImpact = analysis.busyImpact as any;
          if (busyImpact && busyImpact.impact) {
            operationalData.busyImpactData = busyImpact.impact;

            SharedAnalysisLogger.info(
              `Populating busyImpact from sales_analyses`,
              {
                meetingId,
                hasQuoteResponseTimes: !!busyImpact.impact.quoteResponseTimes,
                confidence: busyImpact.confidenceScore,
              },
            );
          }
        }
      }

      // Create aiConfidenceScores to indicate which fields were prefilled from GHL
      let aiConfidenceScores: any = {};

      if (Object.keys(contactData).length > 0) {
        // Mark contact fields as prefilled from GHL
        aiConfidenceScores.prefilledFrom = Object.keys(contactData); // Array of field names
        aiConfidenceScores.prefilledConfidence = 95;
        aiConfidenceScores.prefilledSource = "ghl_crm";

        SharedAnalysisLogger.info(
          `Setting GHL prefilled metadata for contact fields`,
          {
            meetingId,
            prefilledFields: Object.keys(contactData),
            hasFullName: !!contactData.fullName,
            hasEmail: !!contactData.email,
            hasMobile: !!contactData.mobile,
          },
        );
      }

      // Create submission entry with prefilled contact and operational data
      await db.insert(sharedAnalysisWorkflowSubmissions).values({
        shareToken: tempToken,
        meetingId: meetingId,
        currentStep: 1,
        lastModifiedAt: new Date(),
        isCompleted: false,
        ...contactData,
        ...operationalData,
        aiConfidenceScores:
          Object.keys(aiConfidenceScores).length > 0
            ? aiConfidenceScores
            : null,
      });

      // Fetch the newly created submission
      submission = await db
        .select()
        .from(sharedAnalysisWorkflowSubmissions)
        .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, tempToken))
        .limit(1);
    }

    const data = submission[0];
    let stepData: any = {};
    let enhancedMetadata: any = {};

    // Return data specific to the requested step with automatic AI analysis for step 1
    if (step === 1) {
      // Check if we already have personal profile data
      if (!data.passions && !data.personality && !data.techComfortLevel) {
        // Trigger AI analysis for step 1
        const meeting = await db
          .select()
          .from(meetings)
          .where(eq(meetings.id, meetingId))
          .limit(1);

        const transcript = await db
          .select()
          .from(transcripts)
          .where(eq(transcripts.meetingId, meetingId))
          .limit(1);

        if (meeting.length > 0 && transcript.length > 0) {
          try {
            PerformanceMonitor.start("ai_personal_profile_analysis");

            const context = {
              meetingId: meetingId,
              meetingTranscript: transcript[0].rawText,
              participantEmails: meeting[0].participants
                .map((p) => p.email)
                .filter(Boolean) as string[],
              meetingDuration: meeting[0].duration,
              confidenceThreshold: 0.5,
            };

            const aiResult =
              await AIWorkflowAnalyzer.analyzePersonalProfile(context);

            const perfTime = PerformanceMonitor.end(
              "ai_personal_profile_analysis",
            );
            SharedAnalysisLogger.info(
              `AI analysis completed for step ${step} in ${perfTime}ms (confidence: ${aiResult.overallConfidence})`,
              {
                fieldsExtracted: Object.keys(aiResult.data).length,
                hasPassionAnalysis: !!aiResult.data.passions,
                passionQuotesFound:
                  aiResult.metadata?.passionAnalysis?.evidenceQuotes?.length ||
                  0,
                action: "ai_analysis",
              },
            );

            // Update the submission with AI data
            await db
              .update(sharedAnalysisWorkflowSubmissions)
              .set({
                passions: aiResult.data.passions,
                personality: aiResult.data.personality,
                techComfortLevel: aiResult.data.techComfortLevel,
                freeTimeActivities: aiResult.data.freeTimeActivities,
                currentReading: aiResult.data.currentReading,
                lastModifiedAt: new Date(),
              })
              .where(
                eq(sharedAnalysisWorkflowSubmissions.shareToken, tempToken),
              );

            stepData = aiResult.data;

            // Structure the metadata properly with details for each field
            enhancedMetadata = {};

            // Add metadata for passions field if analyzed
            if (aiResult.metadata?.passionAnalysis) {
              enhancedMetadata.passions = {
                confidence: aiResult.metadata.passionAnalysis.confidence || 0.5,
                dataSource: "ai_analysis",
                summary: aiResult.metadata.passionAnalysis.summary || "",
                details: {
                  analysisPrompt:
                    aiResult.metadata.passionAnalysis.analysisPrompt || "",
                  sourceQuotes:
                    aiResult.metadata.passionAnalysis.sourceQuotes || [],
                  aiModel:
                    aiResult.metadata.passionAnalysis.aiModel ||
                    "claude-3-5-sonnet-20241022",
                  aiProvider:
                    aiResult.metadata.passionAnalysis.aiProvider || "claude",
                  logicSummary: aiResult.metadata.passionAnalysis.summary || "",
                  analysisTimestamp:
                    aiResult.metadata.passionAnalysis.analysisTimestamp ||
                    new Date().toISOString(),
                  confidence:
                    aiResult.metadata.passionAnalysis.confidence || 0.5,
                  summary: aiResult.metadata.passionAnalysis.summary || "",
                },
              };
            }

            // Add metadata for personality field if analyzed
            if (aiResult.metadata?.personalityAnalysis) {
              enhancedMetadata.personality = {
                confidence:
                  aiResult.metadata.personalityAnalysis.confidence || 0.5,
                dataSource: "ai_analysis",
                summary: aiResult.metadata.personalityAnalysis.summary || "",
                details: {
                  analysisPrompt:
                    aiResult.metadata.personalityAnalysis.analysisPrompt || "",
                  sourceQuotes:
                    aiResult.metadata.personalityAnalysis.sourceQuotes || [],
                  aiModel:
                    aiResult.metadata.personalityAnalysis.aiModel ||
                    "claude-3-5-sonnet-20241022",
                  aiProvider:
                    aiResult.metadata.personalityAnalysis.aiProvider ||
                    "claude",
                  logicSummary:
                    aiResult.metadata.personalityAnalysis.summary || "",
                  analysisTimestamp:
                    aiResult.metadata.personalityAnalysis.analysisTimestamp ||
                    new Date().toISOString(),
                  confidence:
                    aiResult.metadata.personalityAnalysis.confidence || 0.5,
                  summary: aiResult.metadata.personalityAnalysis.summary || "",
                },
              };
            }

            // Add metadata for techComfortLevel field if analyzed
            if (aiResult.metadata?.techComfortAnalysis) {
              enhancedMetadata.techComfortLevel = {
                confidence:
                  aiResult.metadata.techComfortAnalysis.confidence || 0.5,
                dataSource: "ai_analysis",
                summary: aiResult.metadata.techComfortAnalysis.summary || "",
                details: {
                  analysisPrompt:
                    aiResult.metadata.techComfortAnalysis.analysisPrompt || "",
                  sourceQuotes:
                    aiResult.metadata.techComfortAnalysis.sourceQuotes || [],
                  aiModel:
                    aiResult.metadata.techComfortAnalysis.aiModel ||
                    "claude-3-5-sonnet-20241022",
                  aiProvider:
                    aiResult.metadata.techComfortAnalysis.aiProvider ||
                    "claude",
                  logicSummary:
                    aiResult.metadata.techComfortAnalysis.summary || "",
                  analysisTimestamp:
                    aiResult.metadata.techComfortAnalysis.analysisTimestamp ||
                    new Date().toISOString(),
                  confidence:
                    aiResult.metadata.techComfortAnalysis.confidence || 0.5,
                  summary: aiResult.metadata.techComfortAnalysis.summary || "",
                },
              };
            }

            // Add metadata for freeTimeActivities field if analyzed
            if (aiResult.metadata?.freeTimeAnalysis) {
              enhancedMetadata.freeTimeActivities = {
                confidence:
                  aiResult.metadata.freeTimeAnalysis.confidence || 0.5,
                dataSource: "ai_analysis",
                summary: aiResult.metadata.freeTimeAnalysis.summary || "",
                details: {
                  analysisPrompt:
                    aiResult.metadata.freeTimeAnalysis.analysisPrompt || "",
                  sourceQuotes:
                    aiResult.metadata.freeTimeAnalysis.sourceQuotes || [],
                  aiModel:
                    aiResult.metadata.freeTimeAnalysis.aiModel ||
                    "claude-3-5-sonnet-20241022",
                  aiProvider:
                    aiResult.metadata.freeTimeAnalysis.aiProvider || "claude",
                  logicSummary:
                    aiResult.metadata.freeTimeAnalysis.summary || "",
                  analysisTimestamp:
                    aiResult.metadata.freeTimeAnalysis.analysisTimestamp ||
                    new Date().toISOString(),
                  confidence:
                    aiResult.metadata.freeTimeAnalysis.confidence || 0.5,
                  summary: aiResult.metadata.freeTimeAnalysis.summary || "",
                },
              };
            }

            // Add metadata for currentReading field if analyzed
            if (aiResult.metadata?.currentReadingAnalysis) {
              enhancedMetadata.currentReading = {
                confidence:
                  aiResult.metadata.currentReadingAnalysis.confidence || 0.5,
                dataSource: "ai_analysis",
                summary: aiResult.metadata.currentReadingAnalysis.summary || "",
                details: {
                  analysisPrompt:
                    aiResult.metadata.currentReadingAnalysis.analysisPrompt ||
                    "",
                  sourceQuotes:
                    aiResult.metadata.currentReadingAnalysis.sourceQuotes || [],
                  aiModel:
                    aiResult.metadata.currentReadingAnalysis.aiModel ||
                    "claude-3-5-sonnet-20241022",
                  aiProvider:
                    aiResult.metadata.currentReadingAnalysis.aiProvider ||
                    "claude",
                  logicSummary:
                    aiResult.metadata.currentReadingAnalysis.summary || "",
                  analysisTimestamp:
                    aiResult.metadata.currentReadingAnalysis
                      .analysisTimestamp || new Date().toISOString(),
                  confidence:
                    aiResult.metadata.currentReadingAnalysis.confidence || 0.5,
                  summary:
                    aiResult.metadata.currentReadingAnalysis.summary || "",
                },
              };
            }

            // Add overall confidence if available
            if (aiResult.overallConfidence) {
              enhancedMetadata.overallConfidence = aiResult.overallConfidence;
            }
          } catch (error) {
            SharedAnalysisLogger.error(
              `AI analysis failed for step ${step}`,
              error,
            );
            // When AI analysis fails, ensure contact data is still returned
            stepData = {
              fullName: data.fullName,
              email: data.email,
              mobile: data.mobile,
              birthday: data.birthday,
              passions: data.passions,
              personality: data.personality,
              techComfortLevel: data.techComfortLevel,
              freeTimeActivities: data.freeTimeActivities,
              currentReading: data.currentReading,
            };
          }
        }
      } else {
        // Return existing data (Drizzle ORM already maps to camelCase)
        stepData = {
          fullName: data.fullName,
          email: data.email,
          mobile: data.mobile,
          birthday: data.birthday,
          passions: data.passions,
          personality: data.personality,
          techComfortLevel: data.techComfortLevel,
          freeTimeActivities: data.freeTimeActivities,
          currentReading: data.currentReading,
        };
        enhancedMetadata = {};
      }

      // Always ensure contact information is included, even when AI analysis fails
      if (!stepData.fullName && data.fullName)
        stepData.fullName = data.fullName;
      if (!stepData.email && data.email) stepData.email = data.email;
      if (!stepData.mobile && data.mobile) stepData.mobile = data.mobile;
    } else if (step === 2) {
      stepData = {
        website: data.website,
        industryType: data.industryType,
        businessDescription: data.businessDescription,
        businessRunningLength: data.businessRunningLength,
        primaryClientTypes: data.primaryClientTypes,
        coreCompanyValues: data.coreCompanyValues,
        currentSoftwareTools: data.currentSoftwareTools,
      };
    } else if (step === 3) {
      stepData = {
        currentChallenges: data.currentChallenges,
        goals12Months: data.goals12Months,
        timeAllocation: data.timeAllocationData,
        teamStructure: data.teamStructureData,
        busyImpact: data.busyImpactData,
      };

      // Extract Step 3 metadata from aiConfidenceScores if it exists
      const aiConfidenceScores = data.aiConfidenceScores as any;

      // Check if we have the fieldMetadata.step3 structure (saved by comprehensive analysis)
      if (aiConfidenceScores?.fieldMetadata?.step3) {
        enhancedMetadata = aiConfidenceScores.fieldMetadata.step3;

        SharedAnalysisLogger.info("Step 3 metadata loaded from database", {
          meetingId,
          hasCurrentChallengesMetadata: !!enhancedMetadata.currentChallenges,
          hasGoals12MonthsMetadata: !!enhancedMetadata.goals12Months,
          hasTeamStructureMetadata: !!enhancedMetadata.teamStructure,
          hasBusyImpactMetadata: !!enhancedMetadata.busyImpact,
          hasTimeAllocationMetadata: !!enhancedMetadata.timeAllocation,
          metadataFieldCount: Object.keys(enhancedMetadata).length,
        });
      } else {
        enhancedMetadata = {};
        SharedAnalysisLogger.info("No Step 3 metadata found in database", {
          meetingId,
          hasFieldMetadata: !!aiConfidenceScores?.fieldMetadata,
          hasStep3: !!aiConfidenceScores?.fieldMetadata?.step3,
        });
      }
    } else if (step === 4) {
      // Check if we have enhanced objectives in AI confidence scores
      const aiScores = data.aiConfidenceScores as any;
      if (
        aiScores?.enhancedObjectives &&
        aiScores.enhancedObjectives.length > 0
      ) {
        // Convert enhanced objectives to simple core objectives format
        const simplifiedObjectives = aiScores.enhancedObjectives.map(
          (obj: any) => obj.objective,
        );

        // Generate key tasks from dependencies with impact/effort ratings
        const enhancedTasks = aiScores.enhancedObjectives
          .flatMap(
            (obj: any) =>
              obj.dependencies?.map((dep: string) => {
                // Convert priority to impact/effort ratings
                const priority = obj.priority || "medium";
                const impactRating =
                  priority === "high" ? 8 : priority === "medium" ? 6 : 4;
                const effortRating = 4; // Default low effort for delegation readiness

                return {
                  title: dep,
                  description: `Supporting task for: ${obj.objective}`,
                  impactRating,
                  effortRating,
                  estimatedHours: 10,
                  // Keep legacy priority for backward compatibility
                  priority: priority,
                };
              }) || [],
          )
          .slice(0, 5);

        stepData = {
          coreObjectives: simplifiedObjectives,
          keyTasks:
            enhancedTasks.length > 0 ? enhancedTasks : data.keyTasks || [],
          recruitmentIntelligence: data.recruitmentIntelligence || null,
        };

        // Include enhanced metadata
        enhancedMetadata = {
          ...enhancedMetadata,
          autoAnalyzed: aiScores.autoAnalyzed,
          analysisTimestamp: aiScores.analysisTimestamp,
          confidence: aiScores.confidence,
          source: aiScores.source,
          enhancedObjectives: aiScores.enhancedObjectives,
        };
      } else {
        // No enhanced objectives yet - trigger AI analysis automatically
        try {
          const meeting = await db
            .select()
            .from(meetings)
            .where(eq(meetings.id, meetingId))
            .limit(1);

          const transcript = await db
            .select()
            .from(transcripts)
            .where(eq(transcripts.meetingId, meetingId))
            .limit(1);

          if (meeting.length > 0 && transcript.length > 0 && data.id) {
            // Check if we have data from previous steps
            const hasStep1Data = data.passions || data.personality;
            const hasStep2Data = data.website || data.industryType;
            const hasStep3Data = data.currentChallenges || data.goals12Months;

            if (hasStep1Data && hasStep2Data && hasStep3Data) {
              // Trigger AI analysis for improved objectives
              PerformanceMonitor.start("ai_improved_objectives_analysis");

              const { ImprovedObjectivesService } = await import(
                "../services/improvedObjectivesService"
              );
              const improvedAnalysis =
                await ImprovedObjectivesService.generateImprovedObjectives(
                  transcript[0].rawText,
                  {
                    personality: data.personality,
                    passions: data.passions,
                    techComfortLevel: data.techComfortLevel,
                    freeTimeActivities: data.freeTimeActivities,
                    currentReading: data.currentReading,
                  },
                  {
                    website: data.website,
                    industryType: data.industryType,
                    businessDescription: data.businessDescription,
                    businessRunningLength: data.businessRunningLength,
                    primaryClientTypes: data.primaryClientTypes,
                    coreCompanyValues: data.coreCompanyValues,
                    currentSoftwareTools: data.currentSoftwareTools,
                  },
                  {
                    currentChallenges: data.currentChallenges,
                    goals12Months: data.goals12Months,
                    timeAllocation: data.timeAllocationData,
                  },
                  undefined, // salesAnalysisData
                  meetingId,
                );

              const performanceResult = PerformanceMonitor.end(
                "ai_improved_objectives_analysis",
              );

              // Save enhanced objectives
              if (
                improvedAnalysis.objectives &&
                improvedAnalysis.objectives.length > 0
              ) {
                const updatedConfidenceScores = {
                  ...(data.aiConfidenceScores || {}),
                  enhancedObjectives: improvedAnalysis.objectives,
                  autoAnalyzed: true,
                  analysisTimestamp: new Date().toISOString(),
                  confidence: 0.82,
                  source: "AI",
                };

                await db
                  .update(sharedAnalysisWorkflowSubmissions)
                  .set({
                    aiConfidenceScores: updatedConfidenceScores,
                    lastModifiedAt: new Date(),
                  })
                  .where(eq(sharedAnalysisWorkflowSubmissions.id, data.id));

                // Return the enhanced objectives
                const simplifiedObjectives = improvedAnalysis.objectives.map(
                  (obj: any) => obj.objective,
                );
                const enhancedTasks = improvedAnalysis.objectives
                  .flatMap(
                    (obj: any) =>
                      obj.dependencies?.map((dep: any) => ({
                        title: dep,
                        description: `Supporting task for: ${obj.objective}`,
                        priority: obj.priority || "medium",
                        estimatedHours: 10,
                      })) || [],
                  )
                  .slice(0, 5);

                stepData = {
                  coreObjectives: simplifiedObjectives,
                  keyTasks:
                    enhancedTasks.length > 0
                      ? enhancedTasks
                      : data.keyTasks || [],
                  recruitmentIntelligence: data.recruitmentIntelligence || null,
                };

                enhancedMetadata = {
                  autoAnalyzed: true,
                  analysisTimestamp: new Date().toISOString(),
                  confidence: 0.82,
                  source: "AI",
                  enhancedObjectives: improvedAnalysis.objectives,
                };
              } else {
                // Use fallback objectives - preserve fullObjective field containing recruitment intelligence
                const objectivesWithFullData = (data.coreObjectives as any[]) || [];
                SharedAnalysisLogger.info("Loading existing objectives with recruitment intelligence", {
                  objectivesCount: objectivesWithFullData.length,
                  hasFullObjective: objectivesWithFullData.some((obj: any) => obj.fullObjective)
                });
                stepData = {
                  coreObjectives: objectivesWithFullData,
                  keyTasks: data.keyTasks || [],
                };
              }
            } else {
              // Missing data from previous steps - preserve fullObjective field containing recruitment intelligence
              const objectivesWithFullData = (data.coreObjectives as any[]) || [];
              SharedAnalysisLogger.info("Loading existing objectives (missing previous steps)", {
                objectivesCount: objectivesWithFullData.length,
                hasFullObjective: objectivesWithFullData.some((obj: any) => obj.fullObjective)
              });
              stepData = {
                coreObjectives: objectivesWithFullData,
                keyTasks: data.keyTasks || [],
                recruitmentIntelligence: data.recruitmentIntelligence || null,
              };
            }
          } else {
            // No meeting or transcript - preserve fullObjective field containing recruitment intelligence
            const objectivesWithFullData = (data.coreObjectives as any[]) || [];
            SharedAnalysisLogger.info("Loading existing objectives (no meeting/transcript)", {
              objectivesCount: objectivesWithFullData.length,
              hasFullObjective: objectivesWithFullData.some((obj: any) => obj.fullObjective)
            });
            stepData = {
              coreObjectives: objectivesWithFullData,
              keyTasks: data.keyTasks || [],
            };
          }
        } catch (error) {
          SharedAnalysisLogger.error(
            "Failed to run automatic AI analysis for step 4",
            error,
          );
          // Even on error, preserve fullObjective field containing recruitment intelligence
          const objectivesWithFullData = (data.coreObjectives as any[]) || [];
          SharedAnalysisLogger.info("Loading existing objectives (error fallback)", {
            objectivesCount: objectivesWithFullData.length,
            hasFullObjective: objectivesWithFullData.some((obj: any) => obj.fullObjective)
          });
          stepData = {
            coreObjectives: objectivesWithFullData,
            keyTasks: data.keyTasks || [],
          };
        }
      }
    }

    // Debug logging for step 2 response
    if (step === 2) {
      SharedAnalysisLogger.info("DEBUG: Step 2 response being sent", {
        meetingId,
        stepDataKeys: Object.keys(stepData),
        hasSocialPages: !!stepData.socialPages,
        socialPagesLength: Array.isArray(stepData.socialPages)
          ? stepData.socialPages.length
          : "not_array",
        socialPagesValue: stepData.socialPages,
      });
    }

    res.json({
      success: true,
      stepData,
      enhancedMetadata,
      overallConfidence: enhancedMetadata?.overallConfidence || 0,
    });
  } catch (error) {
    SharedAnalysisLogger.error("Failed to get step data for meeting", error, {
      meetingId: parseInt(req.params.meetingId),
      step: parseInt(req.params.stepNumber),
    });

    res.status(500).json({
      success: false,
      message: "Failed to get step data",
    });
  }
});

// Autosave step data for a meeting
router.patch("/meeting/:meetingId/step/:stepNumber", async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId, 10);
    const step = parseInt(req.params.stepNumber, 10);
    const stepData = req.body;

    if (isNaN(meetingId) || isNaN(step) || step < 1 || step > 4) {
      return res.status(400).json({
        success: false,
        message: "Invalid meeting ID or step number",
      });
    }

    // Find the actual share token for version tracking
    let shareToken = null;
    try {
      const shareLink = await db
        .select()
        .from(analysisShareLinks)
        .where(eq(analysisShareLinks.meetingId, meetingId))
        .limit(1);

      if (shareLink.length > 0) {
        shareToken = shareLink[0].shareToken;
      }
    } catch (error) {
      SharedAnalysisLogger.error(
        "Failed to find share token for meeting",
        error,
        { meetingId },
      );
    }

    const tempToken = `meeting_${meetingId}_temp`;

    // Autosave the data
    await WorkflowStepManager.autosaveStepData(tempToken, step, stepData);

    // ATOMIC VERSION TRACKING: Update step timestamp after successful save
    if (shareToken) {
      try {
        await StepVersionService.updateStepTimestamp(shareToken, step);
        SharedAnalysisLogger.debug("Step version updated for meeting", {
          meetingId,
          shareToken,
          step,
        });
      } catch (versionError) {
        // Log warning but don't fail the save operation
        SharedAnalysisLogger.error(
          "Failed to update step version timestamp for meeting",
          versionError,
          { meetingId, shareToken, step },
        );
      }
    } else {
      SharedAnalysisLogger.warn(
        "No share token found for meeting, skipping version tracking",
        { meetingId, step },
      );
    }

    SharedAnalysisLogger.autosave(step, Object.keys(stepData).length, {
      meetingId,
      tempToken,
    });

    res.json({
      success: true,
      message: "Data saved successfully",
    });
  } catch (error) {
    SharedAnalysisLogger.error(
      "Failed to autosave step data for meeting",
      error,
      {
        meetingId: parseInt(req.params.meetingId),
        step: parseInt(req.params.stepNumber),
      },
    );

    res.status(500).json({
      success: false,
      message: "Failed to save step data",
    });
  }
});

// GET AI suggestions for a specific step
router.get(
  "/meeting/:meetingId/step/:stepNumber/ai-suggestions",
  async (req, res) => {
    try {
      const meetingId = parseInt(req.params.meetingId, 10);
      const stepNumber = parseInt(req.params.stepNumber);

      if (isNaN(meetingId) || isNaN(stepNumber)) {
        return res.status(400).json({
          success: false,
          message: "Invalid meeting ID or step number",
        });
      }

      // Handle Step 3 (Operational Insights) AI suggestions
      if (stepNumber === 3) {
        try {
          SharedAnalysisLogger.info("Fetching AI suggestions for Step 3", {
            meetingId,
            stepNumber,
          });

          const operationalInsightsService = await import(
            "../services/operationalInsightsAnalysisService"
          );
          const result =
            await operationalInsightsService.OperationalInsightsAnalysisService.analyzeOperationalInsights(
              meetingId,
            );

          if (result) {
            const normalizedGoals = normalizeGoals12Months(
              result.goals12Months,
            );
            SharedAnalysisLogger.info(
              "AI operational insights retrieved successfully",
              {
                meetingId,
                hasGoals: !!normalizedGoals,
                transcriptGoalsCount:
                  normalizedGoals?.transcriptGoals?.length || 0,
                industryGoalsCount:
                  normalizedGoals?.industryBenchmarkGoals?.length || 0,
                hasTeamStructure: !!result.teamStructure,
                hasBusyImpact: !!result.busyImpact,
              },
            );

            return res.json({
              success: true,
              data: {
                goals12Months: normalizedGoals,
                currentChallenges: result.currentChallenges,
                teamStructure: result.teamStructure,
                busyImpact: result.busyImpact,
                timeAllocation: result.timeAllocation,
                currentSoftwareTools: result.currentSoftwareTools,
                confidence: result.confidence || 0.75,
              },
              metadata: {
                stepNumber,
                meetingId,
                source: "AI transcript analysis",
                timestamp: new Date().toISOString(),
                // Include AI analysis metadata for blue brain icons
                teamStructureAnalysis: result.metadata?.teamStructureAnalysis,
                busyImpactAnalysis: result.metadata?.busyImpactAnalysis,
              },
            });
          } else {
            SharedAnalysisLogger.info(
              "No AI operational insights found for meeting",
              { meetingId },
            );
          }
        } catch (error) {
          SharedAnalysisLogger.error(
            "Error fetching operational insights",
            error,
            { meetingId, stepNumber },
          );
        }
      }

      // For other steps or fallback, return empty data structure
      res.json({
        success: true,
        data: {},
        metadata: {
          stepNumber,
          meetingId,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      SharedAnalysisLogger.error("Error fetching AI suggestions", error, {
        meetingId: parseInt(req.params.meetingId),
        stepNumber: parseInt(req.params.stepNumber),
      });
      res.status(500).json({
        success: false,
        message: "Failed to fetch AI suggestions",
      });
    }
  },
);

// Selective AI analysis endpoint for fast clearing and refilling
router.post("/:token/analyze-selective", async (req, res) => {
  try {
    const { token } = req.params;
    const {
      skipComprehensive = true,
      reuseExisting = true,
      fieldsToAnalyze = [],
      fastMode = true,
    } = req.body;

    SharedAnalysisLogger.info("Starting selective fast analysis", {
      token,
      skipComprehensive,
      reuseExisting,
      fieldsToAnalyze,
      fastMode,
    });

    // Get the meeting from share link
    const shareLink = await db
      .select()
      .from(analysisShareLinks)
      .where(eq(analysisShareLinks.shareToken, token))
      .limit(1);

    if (shareLink.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Share link not found",
      });
    }

    const meetingId = shareLink[0].meetingId;

    // Get existing submission to reuse data
    let existingData: any = {};
    if (reuseExisting) {
      const submission = await db
        .select()
        .from(sharedAnalysisWorkflowSubmissions)
        .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token))
        .limit(1);

      if (submission.length > 0) {
        existingData = submission[0];
        SharedAnalysisLogger.info(
          "Reusing existing data for unchanged fields",
          {
            token,
            hasExistingData: true,
          },
        );
      }
    }

    // Get existing sales analysis data
    const salesAnalysis = await db
      .select()
      .from(salesAnalyses)
      .where(eq(salesAnalyses.meetingId, meetingId))
      .limit(1);

    // Build data object with reused and new data
    const analysisData: any = {};

    // Step 1: Reuse all personal profile data (these don't change)
    if (reuseExisting && existingData) {
      analysisData.fullName = existingData.fullName;
      analysisData.email = existingData.email;
      analysisData.mobile = existingData.mobile;
      analysisData.passions = existingData.passions;
      analysisData.personality = existingData.personality;
      analysisData.techComfortLevel = existingData.techComfortLevel;
      analysisData.freeTimeActivities = existingData.freeTimeActivities;
      analysisData.currentReading = existingData.currentReading;
    }

    // Step 2: For business fields, use sales analysis data if available
    if (salesAnalysis.length > 0) {
      const sales = salesAnalysis[0];

      // Map from sales analysis to workflow fields
      if (
        fieldsToAnalyze.includes("businessDescription") ||
        !existingData.businessDescription
      ) {
        analysisData.businessDescription =
          sales.jobDescription?.companyContext ||
          existingData.businessDescription ||
          "";
      }

      if (
        fieldsToAnalyze.includes("primaryClientTypes") ||
        !existingData.primaryClientTypes
      ) {
        // Extract from job description or company values
        const clientTypes = sales.companyValues?.values || [];
        analysisData.primaryClientTypes =
          clientTypes.length > 0
            ? clientTypes
            : existingData.primaryClientTypes;
      }

      if (
        fieldsToAnalyze.includes("coreCompanyValues") ||
        !existingData.coreCompanyValues
      ) {
        analysisData.coreCompanyValues =
          sales.companyValues?.values || existingData.coreCompanyValues;
      }

      // Industry type should be preserved from existing data
      if (existingData.industryType) {
        analysisData.industryType = existingData.industryType;
      }
    }

    // Step 3: Reuse operational insights (these are complex and rarely need re-analysis)
    if (reuseExisting && existingData) {
      analysisData.currentChallenges = existingData.currentChallenges;
      analysisData.goals12Months = existingData.goals12Months;
      analysisData.timeAllocationData = existingData.timeAllocationData;
      analysisData.teamStructureData = existingData.teamStructureData;
      analysisData.busyImpactData = existingData.busyImpactData;
    }

    // Step 4: Core objectives can be regenerated from sales analysis
    if (salesAnalysis.length > 0 && salesAnalysis[0].coreRoleObjectives) {
      analysisData.coreObjectives =
        salesAnalysis[0].coreRoleObjectives.objectives;
    } else {
      analysisData.coreObjectives = existingData.coreObjectives;
    }

    // Update the submission with selective data
    if (existingData.id) {
      await db
        .update(sharedAnalysisWorkflowSubmissions)
        .set({
          ...analysisData,
          lastModifiedAt: new Date(),
          aiConfidenceScores: {
            ...existingData.aiConfidenceScores,
            selectiveAnalysis: true,
            analysisTimestamp: new Date().toISOString(),
            fastMode: true,
          },
        })
        .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token));
    } else {
      // Create new submission with the data
      await db.insert(sharedAnalysisWorkflowSubmissions).values({
        shareToken: token,
        meetingId,
        ...analysisData,
        currentStep: 1,
        status: "in_progress",
        createdAt: new Date(),
        lastModifiedAt: new Date(),
        aiConfidenceScores: {
          selectiveAnalysis: true,
          analysisTimestamp: new Date().toISOString(),
          fastMode: true,
        },
      });
    }

    SharedAnalysisLogger.info("Selective analysis completed successfully", {
      token,
      fieldsPopulated: Object.keys(analysisData).length,
      timeMs: 0, // This should be nearly instant
    });

    res.json({
      success: true,
      message: "Selective analysis completed",
      fieldsAnalyzed: Object.keys(analysisData),
      metadata: {
        fastMode,
        reuseExisting,
        skipComprehensive,
      },
    });
  } catch (error) {
    SharedAnalysisLogger.error("Selective analysis failed", error, {
      token: req.params.token,
    });
    res.status(500).json({
      success: false,
      message: "Failed to complete selective analysis",
    });
  }
});

// Populate workflow from existing sales analysis (fallback)
router.post("/:token/populate-from-sales", async (req, res) => {
  try {
    const { token } = req.params;
    const { analysisId } = req.body;

    SharedAnalysisLogger.info("Populating from sales analysis", {
      token,
      analysisId,
    });

    // Get the meeting from share link
    const shareLink = await db
      .select()
      .from(analysisShareLinks)
      .where(eq(analysisShareLinks.shareToken, token))
      .limit(1);

    if (shareLink.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Share link not found",
      });
    }

    const meetingId = shareLink[0].meetingId;

    // Get sales analysis
    const salesAnalysis = await db
      .select()
      .from(salesAnalyses)
      .where(eq(salesAnalyses.meetingId, meetingId))
      .limit(1);

    if (salesAnalysis.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No sales analysis found for this meeting",
      });
    }

    const sales = salesAnalysis[0];

    // Map sales analysis to workflow fields
    const workflowData: any = {
      // Use sales analysis data to populate core fields
      businessDescription: sales.jobDescription?.companyContext || "",
      primaryClientTypes: sales.companyValues?.values || [],
      coreCompanyValues: sales.companyValues?.values || [],
      currentChallenges: sales.currentChallenges?.challenges || [],
      coreObjectives: sales.coreRoleObjectives?.objectives || [],
    };

    // Update or create submission
    const existingSubmission = await db
      .select()
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token))
      .limit(1);

    if (existingSubmission.length > 0) {
      await db
        .update(sharedAnalysisWorkflowSubmissions)
        .set({
          ...workflowData,
          lastModifiedAt: new Date(),
        })
        .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token));
    } else {
      await db.insert(sharedAnalysisWorkflowSubmissions).values({
        shareToken: token,
        meetingId,
        ...workflowData,
        currentStep: 1,
        status: "in_progress",
        createdAt: new Date(),
        lastModifiedAt: new Date(),
      });
    }

    res.json({
      success: true,
      message: "Populated from sales analysis",
      fieldsPopulated: Object.keys(workflowData),
    });
  } catch (error) {
    SharedAnalysisLogger.error("Failed to populate from sales", error, {
      token: req.params.token,
    });
    res.status(500).json({
      success: false,
      message: "Failed to populate from sales analysis",
    });
  }
});

// Comprehensive AI analysis for all steps at once (two-phase approach)
router.post("/:token/analyze-comprehensive", async (req, res) => {
  try {
    const { token } = req.params;
    const { progressive = true, standardizedFormat = false } = req.body; // Default to progressive analysis

    SharedAnalysisLogger.info("Starting analysis", { token, progressive });

    // Get the meeting from share link
    const shareLink = await db
      .select()
      .from(analysisShareLinks)
      .where(eq(analysisShareLinks.shareToken, token))
      .limit(1);

    if (shareLink.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Share link not found",
      });
    }

    const meetingId = shareLink[0].meetingId;

    // Use progressive analysis by default - only generate Steps 1-3
    // Progressive analysis means we generate foundation data first, then objectives, then tasks
    const analysisResults = progressive
      ? await UnifiedAnalysisOrchestrator.analyzePhase1Only(meetingId)
      : await UnifiedAnalysisOrchestrator.analyzeComprehensive(meetingId);

    // Get existing submission or create new one
    let submission = await db
      .select()
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token))
      .limit(1);

    const submissionId = submission.length > 0 ? submission[0].id : null;

    // Map Phase 1 results to database fields
    const phase1Data: any = {
      // Personal Profile (Step 1)
      fullName: analysisResults.phase1.fullName,
      email: analysisResults.phase1.email,
      mobile: analysisResults.phase1.mobile,
      passions: Array.isArray(analysisResults.phase1.passions)
        ? analysisResults.phase1.passions.join(", ")
        : analysisResults.phase1.passions,
      personality: analysisResults.phase1.personality,
      techComfortLevel: analysisResults.phase1.techComfortLevel,
      freeTimeActivities: Array.isArray(
        analysisResults.phase1.freeTimeActivities,
      )
        ? analysisResults.phase1.freeTimeActivities.join(", ")
        : analysisResults.phase1.freeTimeActivities,
      currentReading: Array.isArray(analysisResults.phase1.currentReading)
        ? analysisResults.phase1.currentReading.join(", ")
        : analysisResults.phase1.currentReading,

      // Business Core (Step 2) - Phase 1 fields
      website: analysisResults.phase1.website,
      socialPages: Array.isArray(analysisResults.phase1.socialPages)
        ? analysisResults.phase1.socialPages.join(", ")
        : analysisResults.phase1.socialPages,
      industryType: analysisResults.phase1.industryType,
      businessRunningLength: analysisResults.phase1.businessRunningLength,
      currentSoftwareTools: analysisResults.phase1.currentSoftwareTools,

      // Operational Insights (Step 3) - Phase 1 fields (using correct camelCase field names)
      teamStructureData: analysisResults.phase1.teamStructure,
      busyImpactData: analysisResults.phase1.busyImpact,

      // Role Objectives (Step 4) - Phase 1 fields
      talentWorkHours: analysisResults.phase1.workHours,
      talentWorkTimezone: analysisResults.phase1.workTimezone,
    };

    // Map Phase 2 results to database fields with proper normalization
    const phase2Data: any = {
      // Business Core (Step 2) - Phase 2 fields
      businessDescription: analysisResults.phase2.businessDescription,
      primaryClientTypes: analysisResults.phase2.primaryClientTypes,
      coreCompanyValues: analysisResults.phase2.coreCompanyValues,

      // Operational Insights (Step 3) - Phase 2 fields with normalization
      currentChallenges: normalizeCurrentChallenges(
        analysisResults.phase2.currentChallenges,
      ),
      goals12Months: normalizeGoals12Months(
        analysisResults.phase2.goals12Months,
      ),
      timeAllocationData: analysisResults.phase2.timeAllocation,

      // Role Objectives (Step 4) - Phase 2 fields
      coreObjectives: analysisResults.phase2.coreObjectives,
      keyTasks: analysisResults.phase2.keyTasks,
    };

    // Log extracted operational data before saving
    SharedAnalysisLogger.debug("Extracted operational data from AI analysis", {
      token,
      teamStructure: {
        exists: !!phase1Data.teamStructureData,
        data: phase1Data.teamStructureData,
      },
      busyImpact: {
        exists: !!phase1Data.busyImpactData,
        data: phase1Data.busyImpactData,
      },
      timeAllocation: {
        exists: !!phase2Data.timeAllocationData,
        data: phase2Data.timeAllocationData,
      },
      goals12Months: {
        exists: !!phase2Data.goals12Months,
        normalized: phase2Data.goals12Months,
        original: analysisResults.phase2.goals12Months,
      },
      currentChallenges: {
        exists: !!phase2Data.currentChallenges,
        count: Array.isArray(phase2Data.currentChallenges)
          ? phase2Data.currentChallenges.length
          : 0,
        normalized: phase2Data.currentChallenges,
        original: analysisResults.phase2.currentChallenges,
      },
    });

    // Build Step 1 metadata with proper details structure
    const step1Metadata: any = {};

    // Add metadata for passions field if available
    if (analysisResults.phase1.passions) {
      // Get the passion analysis metadata which contains the AI analysis details
      const passionMetadata =
        analysisResults.phase1.metadata?.passionAnalysis || {};

      step1Metadata.passionAnalysis = {
        confidence:
          analysisResults.phase1.confidence?.passions ||
          passionMetadata.confidence ||
          0.5,
        dataSource: "ai_analysis",
        summary:
          passionMetadata.summary ||
          (Array.isArray(analysisResults.phase1.passions)
            ? `Identified passions: ${analysisResults.phase1.passions.join(", ")}`
            : `Identified passion: ${analysisResults.phase1.passions}`),
        details: {
          analysisPrompt:
            passionMetadata.analysisPrompt ||
            "Extract passions and interests from transcript",
          sourceQuotes: passionMetadata.sourceQuotes || [],
          aiModel: passionMetadata.aiModel || "claude-3-5-sonnet-20241022",
          aiProvider: passionMetadata.aiProvider || "claude",
          logicSummary:
            passionMetadata.logicSummary ||
            passionMetadata.summary ||
            (Array.isArray(analysisResults.phase1.passions)
              ? `Identified passions: ${analysisResults.phase1.passions.join(", ")}`
              : `Identified passion: ${analysisResults.phase1.passions}`),
          analysisTimestamp:
            passionMetadata.analysisTimestamp ||
            analysisResults.analysisTimestamp ||
            new Date().toISOString(),
          confidence:
            passionMetadata.confidence ||
            analysisResults.phase1.confidence?.passions ||
            0.5,
          summary:
            passionMetadata.summary ||
            (Array.isArray(analysisResults.phase1.passions)
              ? `Identified passions: ${analysisResults.phase1.passions.join(", ")}`
              : `Identified passion: ${analysisResults.phase1.passions}`),
        },
      };
    }

    // Only add personality metadata if we have real source quotes
    if (analysisResults.phase1.personality) {
      const personalityMetadata =
        analysisResults.phase1.metadata?.personalityAnalysis || {};

      // Only add metadata if we have real source quotes and confidence > 0.3
      if (
        personalityMetadata.sourceQuotes?.length > 0 &&
        (personalityMetadata.confidence || 0) > 0.3
      ) {
        step1Metadata.personalityAnalysis = {
          confidence: personalityMetadata.confidence,
          dataSource: "ai_analysis",
          summary:
            personalityMetadata.summary ||
            `Personality type: ${analysisResults.phase1.personality}`,
          details: personalityMetadata,
        };
      }
    }

    // Only add techComfortLevel metadata if we have real source quotes
    if (analysisResults.phase1.techComfortLevel) {
      const techMetadata =
        analysisResults.phase1.metadata?.techComfortAnalysis || {};

      // Only add metadata if we have real source quotes and confidence > 0.3
      if (
        techMetadata.sourceQuotes?.length > 0 &&
        (techMetadata.confidence || 0) > 0.3
      ) {
        step1Metadata.techComfortAnalysis = {
          confidence: techMetadata.confidence,
          dataSource: "ai_analysis",
          summary:
            techMetadata.summary ||
            `Tech comfort level: ${analysisResults.phase1.techComfortLevel}`,
          details: techMetadata,
        };
      }
    }

    // Only add freeTimeActivities metadata if we have real source quotes
    if (analysisResults.phase1.freeTimeActivities) {
      const freeTimeMetadata =
        analysisResults.phase1.metadata?.freeTimeAnalysis || {};

      // Only add metadata if we have real source quotes and confidence > 0.3
      if (
        freeTimeMetadata.sourceQuotes?.length > 0 &&
        (freeTimeMetadata.confidence || 0) > 0.3
      ) {
        step1Metadata.freeTimeAnalysis = {
          confidence: freeTimeMetadata.confidence,
          dataSource: "ai_analysis",
          summary:
            freeTimeMetadata.summary ||
            `Free time activities: ${analysisResults.phase1.freeTimeActivities}`,
          details: freeTimeMetadata,
        };
      }
    }

    // Only add currentReading metadata if we have real source quotes
    if (analysisResults.phase1.currentReading) {
      const readingMetadata =
        analysisResults.phase1.metadata?.currentReadingAnalysis || {};

      // Only add metadata if we have real source quotes and confidence > 0.3
      if (
        readingMetadata.sourceQuotes?.length > 0 &&
        (readingMetadata.confidence || 0) > 0.3
      ) {
        step1Metadata.currentReadingAnalysis = {
          confidence: readingMetadata.confidence,
          dataSource: "ai_analysis",
          summary:
            readingMetadata.summary ||
            `Current reading: ${analysisResults.phase1.currentReading}`,
          details: readingMetadata,
        };
      }
    }

    // Build Step 2 metadata with proper details structure
    let step2Metadata: any = {};

    // Try to generate real Step 2 metadata with sourceQuotes and analysisPrompt
    try {
      // Get the transcript text for metadata generation
      const transcript = await db
        .select()
        .from(transcripts)
        .where(eq(transcripts.meetingId, meetingId))
        .limit(1);

      if (transcript.length > 0 && transcript[0].rawText) {
        SharedAnalysisLogger.info(
          "Generating detailed Step 2 metadata for comprehensive analysis",
          { meetingId },
        );

        // Create a combined result object with all Step 2 fields
        const step2Fields = {
          website: analysisResults.phase1.website,
          socialPages: analysisResults.phase1.socialPages,
          industryType: analysisResults.phase1.industryType,
          businessDescription: analysisResults.phase2.businessDescription,
          businessRunningLength: analysisResults.phase1.businessRunningLength,
          primaryClientTypes: analysisResults.phase2.primaryClientTypes,
          coreCompanyValues: analysisResults.phase2.coreCompanyValues,
          currentSoftwareTools: analysisResults.phase1.currentSoftwareTools,
        };

        // Generate detailed metadata with real sourceQuotes and analysisPrompt
        const generatedMetadata =
          await BusinessFieldsAnalysisService.generateDetailedStep2Metadata(
            transcript[0].rawText,
            step2Fields,
          );

        // Use the generated metadata if available
        if (generatedMetadata) {
          step2Metadata = generatedMetadata;
          SharedAnalysisLogger.info(
            "Successfully generated detailed Step 2 metadata",
            {
              fieldsWithMetadata: Object.keys(step2Metadata).length,
            },
          );
        }
      } else {
        SharedAnalysisLogger.info(
          "No transcript available for detailed metadata generation",
          { meetingId },
        );
      }
    } catch (metadataError) {
      SharedAnalysisLogger.error(
        "Failed to generate detailed Step 2 metadata, using fallback",
        metadataError,
      );
    }

    // Only add website metadata if we have real source quotes
    if (!step2Metadata.websiteAnalysis && analysisResults.phase1.website) {
      const websiteMetadata =
        analysisResults.phase1.metadata?.websiteAnalysis || {};

      // Only add metadata if we have real source quotes and confidence > 0.3
      if (
        websiteMetadata.sourceQuotes?.length > 0 &&
        (websiteMetadata.confidence || 0) > 0.3
      ) {
        step2Metadata.websiteAnalysis = {
          confidence: websiteMetadata.confidence,
          dataSource: "ai_analysis",
          summary:
            websiteMetadata.summary ||
            `Website: ${analysisResults.phase1.website}`,
          details: websiteMetadata,
        };
      }
    }

    // Only add industryType metadata if we have real source quotes
    if (
      !step2Metadata.industryTypeAnalysis &&
      analysisResults.phase1.industryType
    ) {
      const industryMetadata =
        analysisResults.phase1.metadata?.industryTypeAnalysis || {};

      // Only add metadata if we have real source quotes and confidence > 0.3
      if (
        industryMetadata.sourceQuotes?.length > 0 &&
        (industryMetadata.confidence || 0) > 0.3
      ) {
        step2Metadata.industryTypeAnalysis = {
          confidence: industryMetadata.confidence,
          dataSource: "ai_analysis",
          summary:
            industryMetadata.summary ||
            `Industry: ${analysisResults.phase1.industryType}`,
          details: industryMetadata,
        };
      }
    }

    // Only add socialPages metadata if we have real source quotes
    if (
      !step2Metadata.socialPagesAnalysis &&
      analysisResults.phase1.socialPages
    ) {
      const socialPagesMetadata =
        analysisResults.phase1.metadata?.socialPagesAnalysis || {};

      // Only add metadata if we have real source quotes and confidence > 0.3
      if (
        socialPagesMetadata.sourceQuotes?.length > 0 &&
        (socialPagesMetadata.confidence || 0) > 0.3
      ) {
        step2Metadata.socialPagesAnalysis = {
          confidence: socialPagesMetadata.confidence,
          dataSource: "ai_analysis",
          summary:
            socialPagesMetadata.summary ||
            `Social Pages: ${analysisResults.phase1.socialPages?.join(", ") || "None"}`,
          details: socialPagesMetadata,
        };
      }
    }

    // Only add businessDescription metadata if we have real source quotes
    if (
      !step2Metadata.businessDescriptionAnalysis &&
      analysisResults.phase2.businessDescription
    ) {
      const businessDescMetadata =
        (analysisResults.phase2 as any).metadata?.businessDescriptionAnalysis ||
        {};

      // Only add metadata if we have real source quotes and confidence > 0.3
      if (
        businessDescMetadata.sourceQuotes?.length > 0 &&
        (businessDescMetadata.confidence || 0) > 0.3
      ) {
        step2Metadata.businessDescriptionAnalysis = {
          confidence: businessDescMetadata.confidence,
          dataSource: "ai_analysis",
          summary:
            businessDescMetadata.summary ||
            "Business description extracted from transcript",
          details: businessDescMetadata,
        };
      }
    }

    // Only add businessRunningLength metadata if we have real source quotes
    if (
      !step2Metadata.businessRunningLengthAnalysis &&
      analysisResults.phase1.businessRunningLength
    ) {
      const runningLengthMetadata =
        analysisResults.phase1.metadata?.businessRunningLengthAnalysis || {};

      // Only add metadata if we have real source quotes and confidence > 0.3
      if (
        runningLengthMetadata.sourceQuotes?.length > 0 &&
        (runningLengthMetadata.confidence || 0) > 0.3
      ) {
        step2Metadata.businessRunningLengthAnalysis = {
          confidence: runningLengthMetadata.confidence,
          dataSource: "ai_analysis",
          summary:
            runningLengthMetadata.summary ||
            `In business: ${analysisResults.phase1.businessRunningLength}`,
          details: runningLengthMetadata,
        };
      }
    }

    // Only add primaryClientTypes metadata if we have real source quotes
    if (
      !step2Metadata.primaryClientTypesAnalysis &&
      analysisResults.phase2.primaryClientTypes
    ) {
      const clientTypesMetadata =
        (analysisResults.phase2 as any).metadata?.primaryClientTypesAnalysis ||
        {};

      // Only add metadata if we have real source quotes and confidence > 0.3
      if (
        clientTypesMetadata.sourceQuotes?.length > 0 &&
        (clientTypesMetadata.confidence || 0) > 0.3
      ) {
        step2Metadata.primaryClientTypesAnalysis = {
          confidence: clientTypesMetadata.confidence,
          dataSource: "ai_analysis",
          summary:
            clientTypesMetadata.summary ||
            "Primary client types identified from transcript",
          details: clientTypesMetadata,
        };
      }
    }

    // Only add coreCompanyValues metadata if we have real source quotes
    if (
      !step2Metadata.coreCompanyValuesAnalysis &&
      analysisResults.phase2.coreCompanyValues
    ) {
      const valuesMetadata =
        (analysisResults.phase2 as any).metadata?.coreCompanyValuesAnalysis ||
        {};

      // Only add metadata if we have real source quotes and confidence > 0.3
      if (
        valuesMetadata.sourceQuotes?.length > 0 &&
        (valuesMetadata.confidence || 0) > 0.3
      ) {
        step2Metadata.coreCompanyValuesAnalysis = {
          confidence: valuesMetadata.confidence,
          dataSource: "ai_analysis",
          summary:
            valuesMetadata.summary ||
            "Core company values extracted from discussion",
          details: valuesMetadata,
        };
      }
    }

    // Only add currentSoftwareTools metadata if we have real source quotes
    if (
      !step2Metadata.currentSoftwareToolsAnalysis &&
      analysisResults.phase1.currentSoftwareTools
    ) {
      const toolsMetadata =
        analysisResults.phase1.metadata?.currentSoftwareToolsAnalysis || {};

      // Only add metadata if we have real source quotes and confidence > 0.3
      if (
        toolsMetadata.sourceQuotes?.length > 0 &&
        (toolsMetadata.confidence || 0) > 0.3
      ) {
        step2Metadata.currentSoftwareToolsAnalysis = {
          confidence: toolsMetadata.confidence,
          dataSource: "ai_analysis",
          summary: toolsMetadata.summary || "Software tools currently in use",
          details: toolsMetadata,
        };
      }
    }

    // Generate Step 3 metadata with sourceQuotes
    let step3Metadata: any = {};

    try {
      // Get the transcript text for metadata generation
      const transcript = await db
        .select()
        .from(transcripts)
        .where(eq(transcripts.meetingId, meetingId))
        .limit(1);

      if (transcript.length > 0 && transcript[0].rawText) {
        SharedAnalysisLogger.info(
          "Generating detailed Step 3 metadata for comprehensive analysis",
          { meetingId },
        );

        console.log("analysisResults", analysisResults);
        // Create a combined result object with all Step 3 fields
        const step3Fields = {
          currentChallenges: phase2Data.currentChallenges,
          goals12Months: phase2Data.goals12Months,
          timeAllocation: analysisResults.phase2.timeAllocation,
          teamStructure: analysisResults.phase1.teamStructure,
          busyImpact: analysisResults.phase1.busyImpact,
        };

        // Import and use the Step 3 metadata service
        const { OperationalInsightsMetadataService } = await import(
          "../services/operationalInsightsMetadataService"
        );

        // Generate detailed metadata with real sourceQuotes and analysisPrompt
        const generatedStep3Metadata =
          await OperationalInsightsMetadataService.generateDetailedStep3Metadata(
            transcript[0].rawText,
            step3Fields,
          );

        // Use the generated metadata if available
        if (generatedStep3Metadata) {
          step3Metadata = generatedStep3Metadata;
          SharedAnalysisLogger.info(
            "Successfully generated detailed Step 3 metadata",
            {
              fieldsWithMetadata: Object.keys(step3Metadata).length,
            },
          );
        }
      } else {
        SharedAnalysisLogger.info(
          "No transcript available for Step 3 metadata generation",
          { meetingId },
        );
      }
    } catch (metadataError) {
      SharedAnalysisLogger.error(
        "Failed to generate detailed Step 3 metadata, using fallback",
        metadataError,
      );
    }

    // Only add currentChallenges metadata if we have real source quotes
    if (
      !step3Metadata.currentChallengesAnalysis &&
      phase2Data.currentChallenges &&
      phase2Data.currentChallenges.length > 0
    ) {
      const challengesMetadata =
        (analysisResults.phase2 as any).metadata?.currentChallengesAnalysis ||
        {};

      // Only add metadata if we have real source quotes and confidence > 0.3
      if (
        challengesMetadata.sourceQuotes?.length > 0 &&
        (challengesMetadata.confidence || 0) > 0.3
      ) {
        step3Metadata.currentChallengesAnalysis = {
          confidence: challengesMetadata.confidence,
          dataSource: "ai_analysis",
          summary:
            challengesMetadata.summary ||
            "Current challenges identified from transcript",
          details: challengesMetadata,
        };
      }
    }

    // Only add goals12Months metadata if we have real source quotes
    if (!step3Metadata.goals12MonthsAnalysis && phase2Data.goals12Months) {
      const goalsMetadata =
        (analysisResults.phase2 as any).metadata?.goals12MonthsAnalysis || {};

      // Only add metadata if we have real source quotes and confidence > 0.3
      if (
        goalsMetadata.sourceQuotes?.length > 0 &&
        (goalsMetadata.confidence || 0) > 0.3
      ) {
        step3Metadata.goals12MonthsAnalysis = {
          confidence: goalsMetadata.confidence,
          dataSource: "ai_analysis",
          summary:
            goalsMetadata.summary || "12-month goals extracted from discussion",
          details: goalsMetadata,
        };
      }
    }

    // Only add timeAllocation metadata if we have real source quotes
    if (
      !step3Metadata.timeAllocationAnalysis &&
      analysisResults.phase2.timeAllocation
    ) {
      const timeMetadata =
        (analysisResults.phase2 as any).metadata?.timeAllocationAnalysis || {};

      // Only add metadata if we have real source quotes and confidence > 0.3
      if (
        timeMetadata.sourceQuotes?.length > 0 &&
        (timeMetadata.confidence || 0) > 0.3
      ) {
        step3Metadata.timeAllocationAnalysis = {
          confidence: timeMetadata.confidence,
          dataSource: "ai_analysis",
          summary:
            timeMetadata.summary || "Time allocation breakdown identified",
          details: timeMetadata,
        };
      }
    }

    // Only add teamStructure metadata if we have real source quotes
    if (
      !step3Metadata.teamStructureAnalysis &&
      analysisResults.phase1.teamStructure
    ) {
      const teamMetadata =
        analysisResults.phase1.metadata?.teamStructureAnalysis || {};

      // Only add metadata if we have real source quotes and confidence > 0.3
      if (
        teamMetadata.sourceQuotes?.length > 0 &&
        (teamMetadata.confidence || 0) > 0.3
      ) {
        step3Metadata.teamStructureAnalysis = {
          confidence: teamMetadata.confidence,
          dataSource: "ai_analysis",
          summary: teamMetadata.summary || "Team structure and size analyzed",
          details: teamMetadata,
        };
      }
    }

    // Only add busyImpact metadata if we have real source quotes
    if (
      !step3Metadata.busyImpactAnalysis &&
      analysisResults.phase1.busyImpact
    ) {
      const busyMetadata =
        analysisResults.phase1.metadata?.busyImpactAnalysis || {};

      // Only add metadata if we have real source quotes and confidence > 0.3
      if (
        busyMetadata.sourceQuotes?.length > 0 &&
        (busyMetadata.confidence || 0) > 0.3
      ) {
        step3Metadata.busyImpactAnalysis = {
          confidence: busyMetadata.confidence,
          dataSource: "ai_analysis",
          summary:
            busyMetadata.summary || "Business impact of workload analyzed",
          details: busyMetadata,
        };
      }
    }

    // Combine all data for saving
    const allData = {
      ...phase1Data,
      ...phase2Data,
      confidence: analysisResults.overallConfidence,
      lastUpdated: new Date(),
      updatedAt: new Date(), // Add updatedAt timestamp as specified in requirements
      aiConfidenceScores: {
        autoAnalyzed: true,
        analysisTimestamp: analysisResults.analysisTimestamp,
        confidence: analysisResults.overallConfidence,
        enhancedObjectives: analysisResults.phase2.enhancedObjectives || [],
        rawObjectives: analysisResults.phase2.rawObjectives || [],
        source: "Comprehensive AI Analysis",
        // Add Step 1 metadata with proper structure
        ...step1Metadata,
        // Add Step 2 metadata with proper structure
        ...step2Metadata,
        // Add Step 3 metadata in the correct nested structure for retrieval
        fieldMetadata: {
          step3: step3Metadata,
        },
      },
      aiAnalysisMetadata: {
        phase1Confidence: analysisResults.phase1.confidence,
        phase2Confidence: analysisResults.phase2.confidence,
        sourcesUsed: analysisResults.sourcesUsed,
        transcriptAvailable: analysisResults.transcriptAvailable,
        analysisTimestamp: analysisResults.analysisTimestamp,
      },
    };

    // Save to database
    if (submissionId) {
      await db
        .update(sharedAnalysisWorkflowSubmissions)
        .set(allData)
        .where(eq(sharedAnalysisWorkflowSubmissions.id, submissionId));

      SharedAnalysisLogger.info("Updated submission with operational data", {
        token,
        submissionId,
        hasTeamStructure: !!allData.teamStructureData,
        hasBusyImpact: !!allData.busyImpactData,
        hasTimeAllocation: !!allData.timeAllocationData,
        hasGoals: !!allData.goals12Months,
        hasChallenges:
          Array.isArray(allData.currentChallenges) &&
          allData.currentChallenges.length > 0,
        fieldsUpdated: Object.keys(allData).filter(
          (k) => allData[k] !== undefined && allData[k] !== null,
        ).length,
      });
    } else {
      const result = await db.insert(sharedAnalysisWorkflowSubmissions).values({
        shareToken: token,
        meetingId,
        ...allData,
      });

      SharedAnalysisLogger.info(
        "Created new submission with operational data",
        {
          token,
          meetingId,
          hasTeamStructure: !!allData.teamStructureData,
          hasBusyImpact: !!allData.busyImpactData,
          hasTimeAllocation: !!allData.timeAllocationData,
          hasGoals: !!allData.goals12Months,
          hasChallenges:
            Array.isArray(allData.currentChallenges) &&
            allData.currentChallenges.length > 0,
          fieldsCreated: Object.keys(allData).filter(
            (k) => allData[k] !== undefined && allData[k] !== null,
          ).length,
        },
      );
    }

    // FAIL-SAFE: Create individual field versions for version control system
    // Get meeting ID for field versions (reuse existing share link lookup if possible)
    const fieldVersionShareLink = await db
      .select()
      .from(analysisShareLinks)
      .where(eq(analysisShareLinks.shareToken, token))
      .limit(1);

    const fieldVersionMeetingId =
      fieldVersionShareLink.length > 0
        ? fieldVersionShareLink[0].meetingId
        : null;

    // Declare fieldVersionsToCreate at function scope for logging
    const fieldVersionsToCreate = [];

    if (!fieldVersionMeetingId) {
      SharedAnalysisLogger.error(
        "Cannot create field versions without meeting ID",
        { token },
      );
    } else {
      // Helper function to create field version record
      const createFieldVersion = (
        fieldPath: string,
        fieldValue: any,
        step: number,
        fieldName: string,
        confidence: number,
      ) => ({
        meetingId: fieldVersionMeetingId,
        shareToken: token,
        fieldPath: fieldPath,
        stepNumber: step,
        fieldName: fieldName,
        versionNumber: 1, // First version for this field
        globalVersionNumber: 1, // Will be updated by database
        fieldValue: fieldValue,
        changeType: "ai_analysis",
        changeSource: "comprehensive_analysis",
        changeDescription: "Initial AI analysis from transcript",
        aiConfidence: confidence,
        aiModel: "claude-sonnet-4",
        aiSourceQuotes: [],
        isActive: true,
        isLocked: false,
        requiresReview: false,
        createdAt: new Date(),
      });

      // Step 1 fields
      if (phase1Data.passions) {
        fieldVersionsToCreate.push(
          createFieldVersion(
            "personalProfile.passions",
            phase1Data.passions,
            1,
            "passions",
            0.8,
          ),
        );
      }

      if (phase1Data.personality) {
        fieldVersionsToCreate.push(
          createFieldVersion(
            "personalProfile.personality",
            phase1Data.personality,
            1,
            "personality",
            0.8,
          ),
        );
      }

      if (phase1Data.techComfortLevel) {
        fieldVersionsToCreate.push(
          createFieldVersion(
            "personalProfile.techComfortLevel",
            phase1Data.techComfortLevel,
            1,
            "techComfortLevel",
            0.8,
          ),
        );
      }

      if (phase1Data.freeTimeActivities) {
        fieldVersionsToCreate.push(
          createFieldVersion(
            "personalProfile.freeTimeActivities",
            phase1Data.freeTimeActivities,
            1,
            "freeTimeActivities",
            0.8,
          ),
        );
      }

      if (phase1Data.currentReading) {
        fieldVersionsToCreate.push(
          createFieldVersion(
            "personalProfile.currentReading",
            phase1Data.currentReading,
            1,
            "currentReading",
            0.8,
          ),
        );
      }

      // Step 2 Business fields
      if (phase1Data.website) {
        fieldVersionsToCreate.push(
          createFieldVersion(
            "businessCore.website",
            phase1Data.website,
            2,
            "website",
            0.8,
          ),
        );
      }

      if (phase2Data.businessDescription) {
        fieldVersionsToCreate.push(
          createFieldVersion(
            "businessCore.businessDescription",
            phase2Data.businessDescription,
            2,
            "businessDescription",
            0.8,
          ),
        );
      }

      // Insert all field versions in bulk
      if (fieldVersionsToCreate.length > 0) {
        try {
          await db.insert(fieldVersions).values(fieldVersionsToCreate);
          SharedAnalysisLogger.info("Field versions created successfully", {
            token,
            meetingId: fieldVersionMeetingId,
            versionsCreated: fieldVersionsToCreate.length,
            fields: fieldVersionsToCreate.map((f) => f.fieldPath),
          });
        } catch (error) {
          SharedAnalysisLogger.error("Failed to create field versions", {
            token,
            meetingId: fieldVersionMeetingId,
            error: error instanceof Error ? error.message : "Unknown error",
            versionsAttempted: fieldVersionsToCreate.length,
          });
        }
      }
    }

    SharedAnalysisLogger.info("Comprehensive analysis completed and saved", {
      token,
      phase1Fields: Object.keys(analysisResults.phase1).filter(
        (k) => k !== "confidence" && k !== "evidence",
      ).length,
      phase2Fields: Object.keys(analysisResults.phase2).filter(
        (k) => k !== "confidence" && k !== "evidence",
      ).length,
      overallConfidence: analysisResults.overallConfidence,
      fieldVersionsCreated: fieldVersionsToCreate.length,
    });

    // Return standardized format if requested
    if (standardizedFormat) {
      const standardizedResults =
        UnifiedAnalysisOrchestrator.transformToStandardizedFormat(
          analysisResults,
          meetingId,
        );

      res.json({
        success: true,
        message: "Comprehensive analysis completed",
        data: {
          standardized: standardizedResults,
          phase1: analysisResults.phase1,
          phase2: analysisResults.phase2,
          overallConfidence: analysisResults.overallConfidence,
          fieldVersionsCreated: fieldVersionsToCreate.length,
          fieldsPopulated: {
            step1: Object.keys(phase1Data).filter(
              (k) =>
                phase1Data[k] &&
                (k.startsWith("full") ||
                  k.startsWith("email") ||
                  k.startsWith("mobile") ||
                  k.startsWith("passion") ||
                  k.startsWith("personality") ||
                  k.startsWith("tech") ||
                  k.startsWith("free") ||
                  k.startsWith("current")),
            ).length,
            step2: Object.keys({ ...phase1Data, ...phase2Data }).filter(
              (k) =>
                (phase1Data[k] || phase2Data[k]) &&
                (k.startsWith("website") ||
                  k.startsWith("social") ||
                  k.startsWith("industry") ||
                  k.startsWith("business") ||
                  k.startsWith("primary") ||
                  k.startsWith("core") ||
                  k.startsWith("currentSoftware")),
            ).length,
            step3: Object.keys({ ...phase1Data, ...phase2Data }).filter(
              (k) =>
                (phase1Data[k] || phase2Data[k]) &&
                (k.startsWith("team") ||
                  k.startsWith("busy") ||
                  k.startsWith("currentChallenges") ||
                  k.startsWith("goals") ||
                  k.startsWith("time")),
            ).length,
            step4: Object.keys({ ...phase1Data, ...phase2Data }).filter(
              (k) =>
                (phase1Data[k] || phase2Data[k]) &&
                (k.startsWith("coreObjectives") ||
                  k.startsWith("key") ||
                  k.startsWith("talent")),
            ).length,
          },
          sourcesUsed: analysisResults.sourcesUsed,
        },
      });
    } else {
      res.json({
        success: true,
        message: "Comprehensive analysis completed",
        data: {
          phase1: analysisResults.phase1,
          phase2: analysisResults.phase2,
          overallConfidence: analysisResults.overallConfidence,
          fieldVersionsCreated: fieldVersionsToCreate.length,
          fieldsPopulated: {
            step1: Object.keys(phase1Data).filter(
              (k) =>
                phase1Data[k] &&
                (k.startsWith("full") ||
                  k.startsWith("email") ||
                  k.startsWith("mobile") ||
                  k.startsWith("passion") ||
                  k.startsWith("personality") ||
                  k.startsWith("tech") ||
                  k.startsWith("free") ||
                  k.startsWith("current")),
            ).length,
            step2: Object.keys({ ...phase1Data, ...phase2Data }).filter(
              (k) =>
                (phase1Data[k] || phase2Data[k]) &&
                (k.startsWith("website") ||
                  k.startsWith("social") ||
                  k.startsWith("industry") ||
                  k.startsWith("business") ||
                  k.startsWith("primary") ||
                  k.startsWith("core") ||
                  k.startsWith("currentSoftware")),
            ).length,
            step3: Object.keys({ ...phase1Data, ...phase2Data }).filter(
              (k) =>
                (phase1Data[k] || phase2Data[k]) &&
                (k.startsWith("team") ||
                  k.startsWith("busy") ||
                  k.startsWith("currentChallenges") ||
                  k.startsWith("goals") ||
                  k.startsWith("time")),
            ).length,
            step4: Object.keys({ ...phase1Data, ...phase2Data }).filter(
              (k) =>
                (phase1Data[k] || phase2Data[k]) &&
                (k.startsWith("coreObjectives") ||
                  k.startsWith("key") ||
                  k.startsWith("talent")),
            ).length,
          },
          sourcesUsed: analysisResults.sourcesUsed,
        },
      });
    }
  } catch (error) {
    SharedAnalysisLogger.error("Comprehensive analysis failed", error, {
      token: req.params.token,
    });

    res.status(500).json({
      success: false,
      message: "Failed to perform comprehensive analysis",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Progressive Analysis: Generate Core Objectives (Step 4) based on confirmed Steps 1-3
router.post("/:token/analyze-objectives", async (req, res) => {
  try {
    const { token } = req.params;
    SharedAnalysisLogger.info(
      "Generating core objectives based on confirmed data",
      { token },
    );

    // Get the submission with confirmed Steps 1-3 data
    const submission = await db
      .select()
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token))
      .limit(1);

    if (submission.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Submission not found",
      });
    }

    const data = submission[0];

    // Get the transcript data
    const shareLink = await db
      .select()
      .from(analysisShareLinks)
      .where(eq(analysisShareLinks.shareToken, token))
      .limit(1);

    if (shareLink.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Share link not found",
      });
    }

    const meetingTranscripts = await db
      .select()
      .from(transcripts)
      .where(eq(transcripts.meetingId, shareLink[0].meetingId))
      .limit(1);

    if (meetingTranscripts.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Transcript not found",
      });
    }

    // Build context from confirmed Steps 1-3
    const context = {
      personalProfile: {
        fullName: data.fullName || undefined,
        passions: data.passions ? [data.passions] : undefined,
        personality: data.personality || undefined,
        techComfortLevel: data.techComfortLevel || undefined,
        confidenceScore: 80,
        keyQuotes: [],
      },
      businessIntelligence: {
        industryType: data.industryType || undefined,
        businessDescription: data.businessDescription || undefined,
        primaryClientTypes: data.primaryClientTypes || undefined,
        coreCompanyValues: data.coreCompanyValues || undefined,
        confidenceScore: 80,
        keyQuotes: [],
      },
      goalsAndChallenges: {
        currentChallenges: Array.isArray(data.currentChallenges)
          ? data.currentChallenges.map((challenge: any) => ({
              challenge:
                typeof challenge === "string"
                  ? challenge
                  : challenge.challenge || challenge.text || "",
              impact: challenge.impact || "medium",
              category: challenge.category || "operational",
            }))
          : [],
        goals12Months: Array.isArray(data.goals12Months)
          ? data.goals12Months.map((goal: any) => ({
              goal:
                typeof goal === "string" ? goal : goal.goal || goal.text || "",
              priority: goal.priority || "high",
              source: goal.source || "transcript",
            }))
          : [],
        confidenceScore: 80,
        keyQuotes: [],
      },
      overallConfidence: 0.8,
    };

    // Generate objectives using confirmed context
    const objectives = await progressiveAnalysisService.analyzePhase2(
      context,
      meetingTranscripts[0].rawText,
    );

    // Update submission with objectives
    await db
      .update(sharedAnalysisWorkflowSubmissions)
      .set({
        coreObjectives: Array.isArray(objectives.coreRoleObjectives)
          ? objectives.coreRoleObjectives.map((obj: any) =>
              typeof obj === "string" ? obj : obj.text || JSON.stringify(obj),
            )
          : [],
        lastModifiedAt: new Date(),
      })
      .where(eq(sharedAnalysisWorkflowSubmissions.id, data.id));

    res.json({
      success: true,
      message: "Core objectives generated successfully",
      data: objectives,
    });
  } catch (error) {
    SharedAnalysisLogger.error("Failed to generate objectives", error, {
      token: req.params.token,
      errorDetails: {
        message: error instanceof Error ? error.message : "Unknown error",
        stack: error instanceof Error ? error.stack : undefined
      }
    });
    
    // Send more detailed error to frontend
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    const userMessage = errorMessage.includes('JSON') 
      ? "The AI response format was invalid. The system will use fallback objectives."
      : errorMessage.includes('timeout')
      ? "The AI request timed out. Please try again in a moment."
      : "Failed to generate objectives. Please try again.";
    
    res.status(500).json({
      success: false,
      message: userMessage,
      error: errorMessage,
      hint: "The system has fallback mechanisms in place. Please try again."
    });
  }
});

// Helper functions for safely extracting arrays (moved outside to avoid strict mode issues)
const safeExtractGoalsArray = (goals: any): any[] => {
  if (!goals) return [];
  if (Array.isArray(goals)) return goals;
  if (typeof goals === "object") {
    // Handle object format with arrays inside
    if (goals.transcriptGoals && Array.isArray(goals.transcriptGoals)) {
      return [
        ...goals.transcriptGoals,
        ...(goals.industryBenchmarkGoals || []),
        ...(goals.suggestedGoals || []),
      ];
    }
  }
  return [];
};

const safeExtractChallengesArray = (challenges: any): any[] => {
  if (!challenges) return [];
  if (Array.isArray(challenges)) return challenges;
  return [];
};

// Progressive Analysis: Generate Core Role Objectives (Step 4) after Step 3 is complete
router.post("/:token/generate-objectives", async (req, res) => {
  try {
    const { token } = req.params;
    const { step1Data, step2Data, step3Data } = req.body;

    SharedAnalysisLogger.info("Generating objectives from steps 1-3", {
      token,
    });

    // Get the share link and submission
    const shareLink = await db
      .select()
      .from(analysisShareLinks)
      .where(eq(analysisShareLinks.shareToken, token))
      .limit(1);

    if (shareLink.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Share link not found",
      });
    }

    const submission = await db
      .select()
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token))
      .limit(1);

    if (submission.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Workflow submission not found",
      });
    }

    const data = submission[0];
    const meetingId = shareLink[0].meetingId;

    // Get the transcript for analysis
    const transcript = await db
      .select()
      .from(transcripts)
      .where(eq(transcripts.meetingId, meetingId))
      .limit(1);

    if (transcript.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Transcript not found",
      });
    }

    // Build Phase1Analysis structure from confirmed data (Steps 1-3)
    const phase1Data = {
      personalProfile: step1Data || {
        fullName: "",
        passions: [],
        personalityTraits: [],
        techComfortLevel: "intermediate",
        freeTimeActivities: [],
        currentReading: [],
        confidenceScore: 75,
        keyQuotes: [],
      },
      businessIntelligence: step2Data || {
        industryType: [],
        businessDescription: "",
        primaryClientTypes: [],
        coreCompanyValues: [],
        businessRunningLength: "",
        currentSoftwareTools: [],
        website: "",
        socialPages: [],
        confidenceScore: 80,
        keyQuotes: [],
      },
      goalsAndChallenges: {
        twelveMonthGoals: safeExtractGoalsArray(
          step3Data?.goals12Months || data.goals12Months,
        ).map((goal: any) => ({
          goal:
            typeof goal === "string"
              ? goal
              : goal.goal || goal.text || JSON.stringify(goal),
          priority: "high" as const,
          source: "transcript" as const,
        })),
        currentChallenges: safeExtractChallengesArray(
          step3Data?.currentChallenges || data.currentChallenges,
        ).map((challenge: any) => ({
          challenge:
            typeof challenge === "string"
              ? challenge
              : challenge.challenge ||
                challenge.text ||
                JSON.stringify(challenge),
          impact: "high" as const,
          category: "operational",
          specificExamples: [],
          businessImpact: "",
          previousAttempts: "",
        })),
        confidenceScore: 85,
        keyQuotes: [],
      },
      overallConfidence: 80,
    };

    // Import the document format service
    const { DocumentFormatObjectivesService } = await import('../services/documentFormatObjectivesService');
    
    // Prepare form data for the document format service
    const formData = {
      businessName: step2Data?.businessName || data.fullName || 'Not specified',
      industry: step2Data?.industryType?.join(', ') || data.industryType || 'Not specified',
      businessOverview: step2Data?.businessDescription || data.businessDescription || '',
      currentChallenges: safeExtractChallengesArray(step3Data?.currentChallenges || data.currentChallenges),
      goals12Months: safeExtractGoalsArray(step3Data?.goals12Months || data.goals12Months),
      teamStructure: step3Data?.teamStructure || data.teamStructureData || { totalEmployees: 0 },
      timeAllocation: step3Data?.timeAllocation || data.timeAllocationData || {}
    };
    
    // Generate objectives using Document Format Service
    const result = await DocumentFormatObjectivesService.generateDocumentFormatObjectives(
      transcript[0].rawText || "",
      formData,
      meetingId
    );
    
    // Validate the AI response contains proper objectives
    if (!result?.analysis?.coreOutcomes || !Array.isArray(result.analysis.coreOutcomes)) {
      SharedAnalysisLogger.warn("AI response missing coreOutcomes", {
        token,
        hasAnalysis: !!result?.analysis,
        hasCoreOutcomes: !!result?.analysis?.coreOutcomes
      });
      throw new Error("Generated analysis is missing core objectives. Please try again.");
    }
    
    if (result.analysis.coreOutcomes.length === 0) {
      SharedAnalysisLogger.warn("AI response has empty coreOutcomes array", { token });
      throw new Error("No objectives were generated. Please try again.");
    }
    
    // Validate each outcome has required fields
    const validOutcomes = result.analysis.coreOutcomes.filter((outcome: any) => {
      return outcome && (outcome.title || outcome.outcomeName) && 
             Array.isArray(outcome.successMetrics) && outcome.successMetrics.length > 0;
    });
    
    if (validOutcomes.length === 0) {
      SharedAnalysisLogger.warn("No valid objectives after validation", {
        token,
        originalCount: result.analysis.coreOutcomes.length
      });
      throw new Error("Generated objectives are incomplete. Please try again.");
    }
    
    // Transform valid coreOutcomes to the format expected by the database
    const transformedObjectives = validOutcomes.map((outcome, index) => ({
      text: `${outcome.title || outcome.outcomeName}`,
      isApproved: true,
      fullObjective: {
        title: outcome.title || outcome.outcomeName,
        successMetrics: outcome.successMetrics,
        tasks: outcome.tasks || [],
        category: outcome.category || 'general'
      }
    }));
    
    // Store the recruitment analysis
    SharedAnalysisLogger.info("Saving objectives to database", {
      token,
      dataId: data.id,
      objectivesCount: transformedObjectives.length,
      hasRecruitmentAnalysis: !!result.analysis
    });
    
    const updateResult = await db
      .update(sharedAnalysisWorkflowSubmissions)
      .set({
        recruitmentIntelligence: result.analysis,
        coreObjectives: transformedObjectives,
        updatedAt: new Date(),
      })
      .where(eq(sharedAnalysisWorkflowSubmissions.id, data.id));
      
    SharedAnalysisLogger.info("Database update completed", {
      token,
      dataId: data.id,
      updateResult,
      savedObjectivesCount: transformedObjectives.length
    });

    SharedAnalysisLogger.info("Document format objectives generated successfully", {
      token,
      outcomesCount: result.analysis.coreOutcomes?.length || 0,
      hasRecruitmentAnalysis: !!result.analysis
    });

    res.json({
      success: true,
      message: "Core Role Outcomes Analysis generated successfully",
      data: {
        recruitmentAnalysis: result.analysis,
        objectives: result.analysis.coreOutcomes,
        coreObjectives: transformedObjectives  // Add this field that the client expects
      },
      metadata: result.metadata
    });
  } catch (error) {
    SharedAnalysisLogger.error("Failed to generate objectives", error, {
      token: req.params.token,
      errorDetails: {
        message: error instanceof Error ? error.message : "Unknown error",
        stack: error instanceof Error ? error.stack : undefined
      }
    });
    
    // Send more detailed error to frontend
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    const userMessage = errorMessage.includes('JSON') 
      ? "The AI response format was invalid. The system will use fallback objectives."
      : errorMessage.includes('timeout')
      ? "The AI request timed out. Please try again in a moment."
      : "Failed to generate objectives. Please try again.";
    
    res.status(500).json({
      success: false,
      message: userMessage,
      error: errorMessage,
      hint: "The system has fallback mechanisms in place. Please try again."
    });
  }
});

// Progressive Analysis: Generate Key Tasks (Step 5) based on confirmed objectives
router.post("/:token/generate-tasks", async (req, res) => {
  try {
    const { token } = req.params;
    const { step4Data } = req.body;

    SharedAnalysisLogger.info(
      "Generating key tasks from confirmed objectives",
      { token },
    );

    // Get the share link and submission
    const shareLink = await db
      .select()
      .from(analysisShareLinks)
      .where(eq(analysisShareLinks.shareToken, token))
      .limit(1);

    if (shareLink.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Share link not found",
      });
    }

    const submission = await db
      .select()
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token))
      .limit(1);

    if (submission.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Workflow submission not found",
      });
    }

    const data = submission[0];
    const meetingId = shareLink[0].meetingId;

    // Ensure we have confirmed objectives - check both field names
    const objectives =
      step4Data?.coreObjectives ||
      step4Data?.objectives ||
      data.coreObjectives ||
      [];
    if (!objectives || objectives.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Core objectives must be confirmed before generating tasks",
      });
    }

    // Get the transcript for analysis
    const transcript = await db
      .select()
      .from(transcripts)
      .where(eq(transcripts.meetingId, meetingId))
      .limit(1);

    if (transcript.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Transcript not found",
      });
    }

    // Build simplified data structure with just objectives
    // Handle both old complex format and new simple format
    const objectivesData = {
      coreRoleObjectives: objectives.map((obj: any) => {
        // If it's already a simple string, keep it as is
        if (typeof obj === 'string') {
          return obj;
        }
        // If it's an object with a text property, use that
        if (obj.text) {
          return obj.text;
        }
        // Fallback for old complex format
        const fullObj = obj.fullObjective || obj;
        return fullObj.keyPriority || fullObj.text || "Objective";
      }),
    };

    // Generate Core Role Outcomes using only objectives
    SharedAnalysisLogger.info("Calling progressiveAnalysisService.generateTasksFromObjectives", {
      objectivesCount: objectivesData.coreRoleObjectives?.length || 0,
      transcriptLength: transcript[0].rawText?.length || 0
    });

    let coreOutcomesResult;
    try {
      // Call a simplified version that only uses objectives
      const phase3Analysis = await progressiveAnalysisService.generateTasksFromObjectives(
        objectivesData,
        transcript[0].rawText || ""
      );

      SharedAnalysisLogger.info("Phase3 analysis completed successfully", {
        tasksCount: phase3Analysis.keyTasks?.length || 0,
        coreOutcomesCount: phase3Analysis.coreOutcomes?.length || 0,
        firstTask: phase3Analysis.keyTasks?.[0]?.title
      });

      // Transform the Phase3Analysis result to match the expected structure
      coreOutcomesResult = {
        data: {
          keyTasks: phase3Analysis.keyTasks || [],
          coreOutcomes: phase3Analysis.coreOutcomes || [] // Use the actual coreOutcomes from Phase3Analysis
        },
        overallConfidence: 0.75 // Default confidence as Phase3Analysis doesn't include it
      };
    } catch (analyzeError) {
      SharedAnalysisLogger.error("Progressive analysis Phase 3 failed", analyzeError, {
        token,
        meetingId,
        errorMessage: analyzeError instanceof Error ? analyzeError.message : "Unknown error",
        stack: analyzeError instanceof Error ? analyzeError.stack : undefined
      });
      
      // Re-throw with more context
      throw new Error(`Failed to generate key tasks: ${analyzeError instanceof Error ? analyzeError.message : 'Unknown error'}`);
    }

    // Update submission with Core Role Outcomes structure
    // CRITICAL FIX: Save key tasks to the correct field (keyTasks, not coreObjectives)
    // This preserves the approved objectives from Step 4
    await db
      .update(sharedAnalysisWorkflowSubmissions)
      .set({
        keyTasks: (coreOutcomesResult?.data?.keyTasks || []).map(
          (task: any) => ({
            title: task.title || task.description || "Untitled Task",
            description: task.description || task.explanation || "",
            impactRating: task.impactRating || 7,
            effortRating: task.effortRating || 5,
            estimatedHours: task.estimatedHours,
          }),
        ),
        lastModifiedAt: new Date(),
      })
      .where(eq(sharedAnalysisWorkflowSubmissions.id, data.id));

    SharedAnalysisLogger.info("Core Role Outcomes generated successfully", {
      token,
      tasksCount: (coreOutcomesResult?.data?.keyTasks || []).length,
      confidence: coreOutcomesResult?.overallConfidence || 0.75,
    });

    // Check if AI returned the new coreOutcomes structure
    const coreOutcomes = coreOutcomesResult?.data?.coreOutcomes || [];
    const keyTasks = coreOutcomesResult?.data?.keyTasks || [];

    // If we have coreOutcomes, flatten them into keyTasks for compatibility
    let flattenedTasks = keyTasks;
    if (coreOutcomes.length > 0) {
      flattenedTasks = coreOutcomes.flatMap((outcome: any) =>
        (outcome.tasks || []).map((task: any) => ({
          title: typeof task === 'string' ? task : task.title || "Untitled Task",
          description: typeof task === 'string' ? `Part of ${outcome.outcomeName}` : task.description || `Part of ${outcome.outcomeName}`,
          outcome: outcome.outcomeName,
          outcomeExplanation: outcome.successExplanation,
          impactRating: typeof task === 'object' ? task.impactRating || 7 : 7,
          effortRating: typeof task === 'object' ? task.effortRating || 5 : 5,
          estimatedHours: typeof task === 'object' ? task.estimatedHours || 2 : 2,
          priority: typeof task === 'object' ? task.priority || 'medium' : 'medium',
        })),
      );

      // Update the database with flattened tasks from coreOutcomes
      await db
        .update(sharedAnalysisWorkflowSubmissions)
        .set({
          keyTasks: flattenedTasks,
          lastModifiedAt: new Date(),
        })
        .where(eq(sharedAnalysisWorkflowSubmissions.id, data.id));
    }

    res.json({
      success: true,
      message: "Core Role Outcomes generated successfully",
      data: {
        coreOutcomes: coreOutcomes, // Send the structured outcomes
        keyTasks: flattenedTasks, // Also send flattened tasks for compatibility
        confidence: coreOutcomesResult?.overallConfidence || 0.75,
        formatCompliance: true,
      },
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    const errorStack = error instanceof Error ? error.stack : undefined;
    
    SharedAnalysisLogger.error("Failed to generate tasks", error, {
      token: req.params.token,
      errorMessage,
      errorStack
    });
    
    // Determine user-friendly error message based on the error
    let userMessage = "Failed to generate Key Tasks. Please try again.";
    
    if (errorMessage.includes('credit balance') || errorMessage.includes('insufficient_quota')) {
      userMessage = "AI service quota exceeded. The system will retry with an alternative AI provider.";
    } else if (errorMessage.includes('rate limit')) {
      userMessage = "Too many requests. Please wait a moment and try again.";
    } else if (errorMessage.includes('timeout')) {
      userMessage = "The AI analysis is taking longer than expected. Please try again in a moment.";
    } else if (errorMessage.includes('JSON') || errorMessage.includes('parse')) {
      userMessage = "The AI returned an invalid response format. Please try regenerating the tasks.";
    } else if (errorMessage.includes('No AI providers available')) {
      userMessage = "AI services are temporarily unavailable. Please check your API keys configuration.";
    }
    
    res.status(500).json({
      success: false,
      message: userMessage,
      error: errorMessage,
      hint: "If this issue persists, please contact support with the error details.",
      debugInfo: process.env.NODE_ENV === 'development' ? {
        errorStack: errorStack?.split('\n').slice(0, 5)
      } : undefined
    });
  }
});

// REMOVED: objectives-status endpoint completely eliminated to stop resource exhaustion
// This endpoint was causing continuous polling from shared workflow pages
// The polling source was identified as coming from multiple browser sessions accessing shared workflow URLs
// Endpoint removed permanently as it was not essential for core workflow functionality

// Clear analysis data endpoint - removes all workflow submission data for a meeting
router.delete("/meetings/:meetingId/clear", async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId, 10);
    SharedAnalysisLogger.info("Clearing workflow analysis data", { meetingId });

    // Find all submissions for this meeting to get share tokens
    const submissions = await db
      .select()
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.meetingId, meetingId));

    if (submissions.length === 0) {
      // Even if no submissions, we should still clear share links
      // Check for share links that might exist
      const shareLinks = await db
        .select()
        .from(analysisShareLinks)
        .where(eq(analysisShareLinks.meetingId, meetingId));

      if (shareLinks.length > 0) {
        // Clear share links even if no submissions
        await db
          .delete(analysisShareLinks)
          .where(eq(analysisShareLinks.meetingId, meetingId));

        SharedAnalysisLogger.info("Cleared orphaned share links", {
          meetingId,
          shareLinksDeleted: shareLinks.length,
        });
      }

      return res.status(404).json({
        success: false,
        message: "No workflow analysis found to clear",
      });
    }

    // Collect all share tokens from submissions
    const shareTokens = submissions
      .map((s) => s.shareToken)
      .filter((token) => token !== null && token !== "") as string[];

    // Clear all related data in parallel
    const deletePromises = [];

    // 1. Clear field versions for this meeting
    deletePromises.push(
      db.delete(fieldVersions).where(eq(fieldVersions.meetingId, meetingId)),
    );

    // 2. Clear analysis versions for this meeting
    // Note: analysisVersions table doesn't have shareToken field, only meetingId
    deletePromises.push(
      db
        .delete(analysisVersions)
        .where(eq(analysisVersions.meetingId, meetingId)),
    );

    // 3. Clear share links for this meeting
    deletePromises.push(
      db
        .delete(analysisShareLinks)
        .where(eq(analysisShareLinks.meetingId, meetingId)),
    );

    // 4. Clear workflow submissions for this meeting
    deletePromises.push(
      db
        .delete(sharedAnalysisWorkflowSubmissions)
        .where(eq(sharedAnalysisWorkflowSubmissions.meetingId, meetingId)),
    );

    // Execute all deletions in parallel
    await Promise.all(deletePromises);

    SharedAnalysisLogger.info(
      "Successfully cleared all workflow analysis data",
      {
        meetingId,
        submissionsDeleted: submissions.length,
        shareTokensCleared: shareTokens.length,
      },
    );

    res.json({
      success: true,
      message: "All workflow analysis data cleared successfully",
      submissionsDeleted: submissions.length,
      shareTokensCleared: shareTokens.length,
    });
  } catch (error) {
    SharedAnalysisLogger.error(
      "Failed to clear workflow analysis data",
      error,
      {
        meetingId: parseInt(req.params.meetingId, 10),
      },
    );

    res.status(500).json({
      success: false,
      message: "Failed to clear workflow analysis data",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// ===== STEP VERSION AND DEPENDENCY ENDPOINTS =====

// Get step version information for all steps
router.get("/:token/step-versions", async (req, res) => {
  try {
    const { token } = req.params;
    const { StepVersionService } = await import(
      "../services/stepVersionService"
    );

    const versions = await StepVersionService.getAllStepVersions(token);

    res.json({
      success: true,
      versions,
    });
  } catch (error) {
    SharedAnalysisLogger.error("Failed to get step versions", error, {
      token: req.params.token,
    });

    res.status(500).json({
      success: false,
      message: "Failed to get step versions",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Check if a specific step needs re-analysis
router.get("/:token/step/:stepNumber/version-check", async (req, res) => {
  try {
    const { token, stepNumber } = req.params;
    const step = parseInt(stepNumber, 10);

    if (isNaN(step) || step < 1 || step > 6) {
      return res.status(400).json({
        success: false,
        message: "Invalid step number",
      });
    }

    const { StepVersionService } = await import(
      "../services/stepVersionService"
    );
    const versionInfo = await StepVersionService.checkStepReanalysisNeeded(
      token,
      step,
    );

    res.json({
      success: true,
      versionInfo,
    });
  } catch (error) {
    SharedAnalysisLogger.error("Failed to check step version", error, {
      token: req.params.token,
      step: parseInt(req.params.stepNumber),
    });

    res.status(500).json({
      success: false,
      message: "Failed to check step version",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Update step analysis timestamp (called when step content changes)
router.post("/:token/step/:stepNumber/update-timestamp", async (req, res) => {
  try {
    const { token, stepNumber } = req.params;
    const step = parseInt(stepNumber, 10);
    // SECURITY FIX: Server controls timestamps - no client input accepted

    if (isNaN(step) || step < 1 || step > 6) {
      return res.status(400).json({
        success: false,
        message: "Invalid step number",
      });
    }

    const { StepVersionService } = await import(
      "../services/stepVersionService"
    );
    await StepVersionService.updateStepTimestamp(token, step);

    SharedAnalysisLogger.info(`Updated timestamp for step ${step}`, {
      token,
      step,
    });

    res.json({
      success: true,
      message: "Step timestamp updated successfully",
    });
  } catch (error) {
    SharedAnalysisLogger.error("Failed to update step timestamp", error, {
      token: req.params.token,
      step: parseInt(req.params.stepNumber),
    });

    res.status(500).json({
      success: false,
      message: "Failed to update step timestamp",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Invalidate a step and its downstream dependencies
router.post("/:token/step/:stepNumber/invalidate", async (req, res) => {
  try {
    const { token, stepNumber } = req.params;
    const step = parseInt(stepNumber, 10);

    if (isNaN(step) || step < 1 || step > 6) {
      return res.status(400).json({
        success: false,
        message: "Invalid step number",
      });
    }

    const { StepVersionService } = await import(
      "../services/stepVersionService"
    );
    const invalidatedSteps = await StepVersionService.invalidateStep(
      token,
      step,
    );

    SharedAnalysisLogger.info(
      `Invalidated steps: ${invalidatedSteps.join(", ")}`,
      {
        token,
        sourceStep: step,
        invalidatedSteps,
      },
    );

    res.json({
      success: true,
      message: "Steps invalidated successfully",
      invalidatedSteps,
    });
  } catch (error) {
    SharedAnalysisLogger.error("Failed to invalidate step", error, {
      token: req.params.token,
      step: parseInt(req.params.stepNumber),
    });

    res.status(500).json({
      success: false,
      message: "Failed to invalidate step",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// VERSION TRACKING ENDPOINTS

// Check step version info for shareToken
router.get("/:token/check-step-version/:stepNumber", async (req, res) => {
  try {
    const { token, stepNumber } = req.params;
    const step = parseInt(stepNumber, 10);

    if (isNaN(step) || step < 1 || step > 6) {
      return res.status(400).json({
        success: false,
        message: "Invalid step number",
      });
    }

    const versionInfo = await StepVersionService.checkStepReanalysisNeeded(
      token,
      step,
    );

    res.json({
      success: true,
      versionInfo,
    });
  } catch (error) {
    SharedAnalysisLogger.error("Failed to check step version", error, {
      token: req.params.token,
      step: parseInt(req.params.stepNumber, 10),
    });

    res.status(500).json({
      success: false,
      message: "Failed to check step version",
    });
  }
});

// Check step version info for meetingId
router.get(
  "/meeting/:meetingId/check-step-version/:stepNumber",
  async (req, res) => {
    try {
      const meetingId = parseInt(req.params.meetingId, 10);
      const step = parseInt(req.params.stepNumber, 10);

      if (isNaN(meetingId) || isNaN(step) || step < 1 || step > 6) {
        return res.status(400).json({
          success: false,
          message: "Invalid meeting ID or step number",
        });
      }

      // Find the share token for this meeting
      const shareLink = await db
        .select()
        .from(analysisShareLinks)
        .where(eq(analysisShareLinks.meetingId, meetingId))
        .limit(1);

      if (shareLink.length === 0) {
        return res.status(404).json({
          success: false,
          message: "No share link found for meeting",
        });
      }

      const versionInfo = await StepVersionService.checkStepReanalysisNeeded(
        shareLink[0].shareToken,
        step,
      );

      res.json({
        success: true,
        versionInfo,
      });
    } catch (error) {
      SharedAnalysisLogger.error(
        "Failed to check step version for meeting",
        error,
        {
          meetingId: parseInt(req.params.meetingId, 10),
          step: parseInt(req.params.stepNumber, 10),
        },
      );

      res.status(500).json({
        success: false,
        message: "Failed to check step version",
      });
    }
  },
);

// Manual step version update for shareToken (server-controlled timestamp)
router.post("/:token/update-step-version", async (req, res) => {
  try {
    const { token } = req.params;
    const { stepNumber } = req.body;

    if (
      !stepNumber ||
      isNaN(parseInt(stepNumber)) ||
      stepNumber < 1 ||
      stepNumber > 6
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid stepNumber is required",
      });
    }

    const step = parseInt(stepNumber, 10);

    // Server controls timestamp - no client input accepted
    await StepVersionService.updateStepTimestamp(token, step);

    SharedAnalysisLogger.info("Manual step version update completed", {
      token,
      step,
    });

    res.json({
      success: true,
      message: "Step version updated successfully",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    SharedAnalysisLogger.error(
      "Failed to update step version manually",
      error,
      {
        token: req.params.token,
        stepNumber: req.body.stepNumber,
      },
    );

    res.status(500).json({
      success: false,
      message: "Failed to update step version",
    });
  }
});

// Manual step version update for meetingId (server-controlled timestamp)
router.post("/meeting/:meetingId/update-step-version", async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId, 10);
    const { stepNumber } = req.body;

    if (
      isNaN(meetingId) ||
      !stepNumber ||
      isNaN(parseInt(stepNumber)) ||
      stepNumber < 1 ||
      stepNumber > 6
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid meetingId and stepNumber are required",
      });
    }

    const step = parseInt(stepNumber, 10);

    // Find the share token for this meeting
    const shareLink = await db
      .select()
      .from(analysisShareLinks)
      .where(eq(analysisShareLinks.meetingId, meetingId))
      .limit(1);

    if (shareLink.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No share link found for meeting",
      });
    }

    // Server controls timestamp - no client input accepted
    await StepVersionService.updateStepTimestamp(shareLink[0].shareToken, step);

    SharedAnalysisLogger.info(
      "Manual step version update completed for meeting",
      { meetingId, step },
    );

    res.json({
      success: true,
      message: "Step version updated successfully",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    SharedAnalysisLogger.error(
      "Failed to update step version manually for meeting",
      error,
      {
        meetingId: parseInt(req.params.meetingId, 10),
        stepNumber: req.body.stepNumber,
      },
    );

    res.status(500).json({
      success: false,
      message: "Failed to update step version",
    });
  }
});

// Invalidate step version for shareToken
router.post("/:token/invalidate-step-version", async (req, res) => {
  try {
    const { token } = req.params;
    const { stepNumber } = req.body;

    if (
      !stepNumber ||
      isNaN(parseInt(stepNumber)) ||
      stepNumber < 1 ||
      stepNumber > 6
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid stepNumber is required",
      });
    }

    const step = parseInt(stepNumber, 10);

    const invalidatedSteps = await StepVersionService.invalidateStep(
      token,
      step,
    );

    SharedAnalysisLogger.info("Step invalidation completed", {
      token,
      step,
      invalidatedSteps,
    });

    res.json({
      success: true,
      message: "Step version invalidated successfully",
      invalidatedSteps,
    });
  } catch (error) {
    SharedAnalysisLogger.error("Failed to invalidate step version", error, {
      token: req.params.token,
      stepNumber: req.body.stepNumber,
    });

    res.status(500).json({
      success: false,
      message: "Failed to invalidate step version",
    });
  }
});

// Invalidate step version for meetingId
router.post("/meeting/:meetingId/invalidate-step-version", async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId, 10);
    const { stepNumber } = req.body;

    if (
      isNaN(meetingId) ||
      !stepNumber ||
      isNaN(parseInt(stepNumber)) ||
      stepNumber < 1 ||
      stepNumber > 6
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid meetingId and stepNumber are required",
      });
    }

    const step = parseInt(stepNumber, 10);

    // Find the share token for this meeting
    const shareLink = await db
      .select()
      .from(analysisShareLinks)
      .where(eq(analysisShareLinks.meetingId, meetingId))
      .limit(1);

    if (shareLink.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No share link found for meeting",
      });
    }

    const invalidatedSteps = await StepVersionService.invalidateStep(
      shareLink[0].shareToken,
      step,
    );

    SharedAnalysisLogger.info("Step invalidation completed for meeting", {
      meetingId,
      step,
      invalidatedSteps,
    });

    res.json({
      success: true,
      message: "Step version invalidated successfully",
      invalidatedSteps,
    });
  } catch (error) {
    SharedAnalysisLogger.error(
      "Failed to invalidate step version for meeting",
      error,
      {
        meetingId: parseInt(req.params.meetingId, 10),
        stepNumber: req.body.stepNumber,
      },
    );

    res.status(500).json({
      success: false,
      message: "Failed to invalidate step version",
    });
  }
});

// Get all step versions for shareToken
router.get("/:token/step-versions", async (req, res) => {
  try {
    const { token } = req.params;

    const allVersions = await StepVersionService.getAllStepVersions(token);

    res.json({
      success: true,
      stepVersions: allVersions,
    });
  } catch (error) {
    SharedAnalysisLogger.error("Failed to get all step versions", error, {
      token: req.params.token,
    });

    res.status(500).json({
      success: false,
      message: "Failed to get step versions",
    });
  }
});

// Get all step versions for meetingId
router.get("/meeting/:meetingId/step-versions", async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId, 10);

    if (isNaN(meetingId)) {
      return res.status(400).json({
        success: false,
        message: "Valid meetingId is required",
      });
    }

    // Find the share token for this meeting
    const shareLink = await db
      .select()
      .from(analysisShareLinks)
      .where(eq(analysisShareLinks.meetingId, meetingId))
      .limit(1);

    if (shareLink.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No share link found for meeting",
      });
    }

    const allVersions = await StepVersionService.getAllStepVersions(
      shareLink[0].shareToken,
    );

    res.json({
      success: true,
      stepVersions: allVersions,
    });
  } catch (error) {
    SharedAnalysisLogger.error(
      "Failed to get all step versions for meeting",
      error,
      {
        meetingId: parseInt(req.params.meetingId, 10),
      },
    );

    res.status(500).json({
      success: false,
      message: "Failed to get step versions",
    });
  }
});

// Admin endpoint to re-analyze missing Step 3 data
router.post("/admin/reanalyze-step3", async (req, res) => {
  try {
    // Check if user is authorized (admin only)
    if (!(req.session as any).userId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
    }

    const { meetingId } = req.body;

    if (meetingId) {
      // Re-analyze a single meeting
      const { reanalyzeSingleMeetingStep3 } = await import(
        "../utils/reanalyzeMissingStep3Data"
      );
      const result = await reanalyzeSingleMeetingStep3(meetingId);

      res.json(result);
    } else {
      // Re-analyze all meetings with missing data
      const { reanalyzeMissingStep3Data } = await import(
        "../utils/reanalyzeMissingStep3Data"
      );
      const result = await reanalyzeMissingStep3Data();

      res.json({
        success: true,
        message: "Re-analysis complete",
        ...result,
      });
    }
  } catch (error) {
    SharedAnalysisLogger.error("Failed to re-analyze Step 3 data", error);
    res.status(500).json({
      success: false,
      message: "Failed to re-analyze Step 3 data",
    });
  }
});

// Get standardized analysis format
router.get("/:token/standardized-analysis", async (req, res) => {
  try {
    const { token } = req.params;

    // Get the share link to find the meeting
    const shareLink = await db
      .select()
      .from(analysisShareLinks)
      .where(eq(analysisShareLinks.shareToken, token))
      .limit(1);

    if (shareLink.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Share link not found",
      });
    }

    const meetingId = shareLink[0].meetingId;

    // Get comprehensive analysis
    const analysisResults =
      await UnifiedAnalysisOrchestrator.analyzeComprehensive(meetingId);

    // Transform to standardized format
    const standardizedResults =
      UnifiedAnalysisOrchestrator.transformToStandardizedFormat(
        analysisResults,
        meetingId,
      );

    res.json({
      success: true,
      data: standardizedResults,
      metadata: {
        token,
        meetingId,
        analysisTimestamp: standardizedResults.analysisTimestamp,
        transcriptAvailable: standardizedResults.transcriptAvailable,
      },
    });
  } catch (error) {
    SharedAnalysisLogger.error("Failed to get standardized analysis", error, {
      token: req.params.token,
    });
    res.status(500).json({
      success: false,
      message: "Failed to get standardized analysis",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// POST endpoint for workflow analysis with opt-in standardized format support
router.post("/link/:linkId/workflow/analysis", async (req, res) => {
  const perf = PerformanceMonitor.start("workflow-analysis");

  try {
    const { linkId } = req.params;

    // Check for standardized format request via query param or header
    const wantsStandardized =
      req.query.format === "standardized" ||
      req.headers["x-analysis-format"] === "standardized";

    SharedAnalysisLogger.info("Workflow analysis requested", {
      linkId,
      format: wantsStandardized ? "standardized" : "legacy",
      source: req.query.format
        ? "query"
        : req.headers["x-analysis-format"]
          ? "header"
          : "default",
    });

    // Get the share link to find the meeting
    const shareLink = await db
      .select()
      .from(analysisShareLinks)
      .where(eq(analysisShareLinks.shareToken, linkId))
      .limit(1);

    if (shareLink.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Share link not found",
      });
    }

    const meetingId = shareLink[0].meetingId;

    // Get comprehensive analysis
    const analysisResults =
      await UnifiedAnalysisOrchestrator.analyzeComprehensive(meetingId);

    // Build base response with legacy format
    const baseResponse: any = {
      success: true,
      data: {
        phase1: analysisResults.phase1,
        phase2: analysisResults.phase2,
        overallConfidence: analysisResults.overallConfidence,
        analysisTimestamp: analysisResults.analysisTimestamp,
        transcriptAvailable: analysisResults.transcriptAvailable,
        sourcesUsed: analysisResults.sourcesUsed,
      },
      metadata: {
        linkId,
        meetingId,
        timestamp: new Date().toISOString(),
      },
    };

    // If standardized format is requested, add it alongside legacy response
    if (wantsStandardized) {
      // Transform to standardized format
      const standardizedResults =
        UnifiedAnalysisOrchestrator.transformToStandardizedFormat(
          analysisResults,
          meetingId,
        );

      // Add standardized analysis to response
      baseResponse.standardizedAnalysis = standardizedResults;
      baseResponse.analysisVersion = "v2";

      SharedAnalysisLogger.info("Serving standardized analysis format", {
        linkId,
        meetingId,
        stepsCount: standardizedResults.steps.length,
        overallConfidence: standardizedResults.overallConfidence,
      });
    } else {
      // Legacy format - version v1
      baseResponse.analysisVersion = "v1";

      SharedAnalysisLogger.info("Serving legacy analysis format", {
        linkId,
        meetingId,
        overallConfidence: analysisResults.overallConfidence,
      });
    }

    const duration = PerformanceMonitor.end("workflow-analysis");
    SharedAnalysisLogger.info("Workflow analysis completed", {
      duration,
      linkId,
      format: wantsStandardized ? "standardized" : "legacy",
    });

    res.json(baseResponse);
  } catch (error) {
    const duration = PerformanceMonitor.end("workflow-analysis");
    SharedAnalysisLogger.error("Failed to process workflow analysis", error, {
      linkId: req.params.linkId,
      duration,
    });

    res.status(500).json({
      success: false,
      message: "Failed to process workflow analysis",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Polling endpoint for background analysis completion with standardized format support
router.get("/link/:linkId/workflow/analysis-status", async (req, res) => {
  try {
    const { linkId } = req.params;

    // Check for standardized format request
    const wantsStandardized =
      req.query.format === "standardized" ||
      req.headers["x-analysis-format"] === "standardized";

    // Get submission to check analysis status
    const submission = await db
      .select()
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, linkId))
      .limit(1);

    if (submission.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Submission not found",
      });
    }

    const data = submission[0];
    const aiScores = (data.aiConfidenceScores as any) || {};
    const isComplete = aiScores.analysisStatus === "completed";

    // Base response
    const response: any = {
      success: true,
      status: aiScores.analysisStatus || "pending",
      timestamp: aiScores.analysisTimestamp,
      confidence: aiScores.confidence,
      isComplete,
      analysisVersion: wantsStandardized ? "v2" : "v1",
    };

    // If analysis is complete and standardized format is requested, include it
    if (isComplete && wantsStandardized) {
      const meetingId = data.meetingId;

      if (meetingId) {
        try {
          const analysisResults =
            await UnifiedAnalysisOrchestrator.analyzeComprehensive(meetingId);
          const standardizedResults =
            UnifiedAnalysisOrchestrator.transformToStandardizedFormat(
              analysisResults,
              meetingId,
            );

          response.standardizedAnalysis = standardizedResults;

          SharedAnalysisLogger.info(
            "Serving standardized format in polling response",
            {
              linkId,
              meetingId,
              status: aiScores.analysisStatus,
            },
          );
        } catch (error) {
          SharedAnalysisLogger.warn(
            "Could not generate standardized format for polling",
            {
              linkId,
              error: error instanceof Error ? error.message : "Unknown error",
            },
          );
        }
      }
    }

    res.json(response);
  } catch (error) {
    SharedAnalysisLogger.error("Failed to get analysis status", error, {
      linkId: req.params.linkId,
    });

    res.status(500).json({
      success: false,
      message: "Failed to get analysis status",
    });
  }
});

// Re-analyze Step 2 fields when metadata is missing
router.post("/:token/step/2/reanalyze", async (req, res) => {
  try {
    const { token } = req.params;

    SharedAnalysisLogger.info("Step 2 re-analysis requested", { token });

    // Get submission
    const submission = await db
      .select()
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token))
      .limit(1);

    if (submission.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Submission not found",
      });
    }

    const meetingId = submission[0].meetingId;
    if (!meetingId) {
      return res.status(400).json({
        success: false,
        message: "Meeting ID not found",
      });
    }

    // Verify meeting exists and has transcript
    const meeting = await db
      .select()
      .from(meetings)
      .where(eq(meetings.id, meetingId))
      .limit(1);

    if (meeting.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Meeting not found",
      });
    }

    // Always verify transcript exists and has content
    const transcript = await db
      .select()
      .from(transcripts)
      .where(eq(transcripts.meetingId, meetingId))
      .limit(1);

    if (transcript.length === 0 || !transcript[0].content) {
      return res.status(400).json({
        success: false,
        message: "Meeting transcript not found or is empty",
      });
    }

    // Re-analyze Step 2 fields with metadata generation
    const businessFieldsAnalysisService = await import(
      "../services/businessFieldsAnalysisService"
    );
    const analysisResult =
      await businessFieldsAnalysisService.BusinessFieldsAnalysisService.analyzeBusinessFields(
        meetingId,
      );

    if (!analysisResult) {
      return res.status(500).json({
        success: false,
        message: "Failed to generate Step 2 analysis",
      });
    }

    // Save the re-analyzed data with metadata
    const currentAiScores = submission[0].aiConfidenceScores || {};
    const updatedAiScores = {
      ...currentAiScores,
      autoAnalyzedStep2: true,
      analysisTimestampStep2: new Date().toISOString(),
      confidenceStep2: analysisResult.confidence || 0.75,
      // Add all 8 Step 2 field metadata
      websiteAnalysis: analysisResult.metadata?.websiteAnalysis,
      socialPagesAnalysis: analysisResult.metadata?.socialPagesAnalysis || {
        // Generate placeholder metadata for socialPages since BusinessFieldsAnalysisService doesn't analyze it
        confidence: 0.5,
        sourceQuotes: [],
        summary: "Social pages field not analyzed from transcript",
        logicSummary:
          "Social pages analysis not available from BusinessFieldsAnalysisService",
        analysisTimestamp: new Date().toISOString(),
      },
      industryTypeAnalysis: analysisResult.metadata?.industryTypeAnalysis,
      businessDescriptionAnalysis:
        analysisResult.metadata?.businessDescriptionAnalysis,
      primaryClientTypesAnalysis:
        analysisResult.metadata?.primaryClientTypesAnalysis,
      coreCompanyValuesAnalysis:
        analysisResult.metadata?.coreCompanyValuesAnalysis,
      businessRunningLengthAnalysis:
        analysisResult.metadata?.businessRunningLengthAnalysis,
      currentSoftwareToolsAnalysis:
        analysisResult.metadata?.currentSoftwareToolsAnalysis,
    };

    // Update database with re-analyzed data (map from analysis result properties)
    await db
      .update(sharedAnalysisWorkflowSubmissions)
      .set({
        website: analysisResult.websiteUrl || submission[0].website,
        socialPages: submission[0].socialPages || [], // PRESERVE existing socialPages data - don't overwrite
        industryType: analysisResult.industryType || submission[0].industryType,
        businessDescription:
          analysisResult.businessDescription ||
          submission[0].businessDescription,
        primaryClientTypes:
          analysisResult.primaryClientTypes || submission[0].primaryClientTypes,
        coreCompanyValues:
          analysisResult.coreCompanyValues || submission[0].coreCompanyValues,
        businessRunningLength:
          analysisResult.businessRunningLength ||
          submission[0].businessRunningLength,
        currentSoftwareTools:
          analysisResult.currentSoftwareTools ||
          submission[0].currentSoftwareTools,
        aiConfidenceScores: updatedAiScores, // IMPORTANT: This saves all the metadata
        lastModifiedAt: new Date(),
      })
      .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token));

    SharedAnalysisLogger.info("Step 2 re-analysis completed and saved", {
      token,
      confidence: analysisResult.confidence,
      metadataFieldsAdded: Object.keys(analysisResult.metadata || {}).length,
      hasWebsiteMetadata: !!analysisResult.metadata?.websiteAnalysis,
      hasSocialPagesMetadata: !!analysisResult.metadata?.socialPagesAnalysis,
      hasPrimaryClientTypesMetadata:
        !!analysisResult.metadata?.primaryClientTypesAnalysis,
      hasCoreCompanyValuesMetadata:
        !!analysisResult.metadata?.coreCompanyValuesAnalysis,
      hasCurrentSoftwareToolsMetadata:
        !!analysisResult.metadata?.currentSoftwareToolsAnalysis,
    });

    res.json({
      success: true,
      message: "Step 2 re-analysis completed",
      confidence: analysisResult.confidence,
      metadataGenerated: {
        website: !!analysisResult.metadata?.websiteAnalysis,
        socialPages: !!analysisResult.metadata?.socialPagesAnalysis,
        industryType: !!analysisResult.metadata?.industryTypeAnalysis,
        businessDescription:
          !!analysisResult.metadata?.businessDescriptionAnalysis,
        primaryClientTypes:
          !!analysisResult.metadata?.primaryClientTypesAnalysis,
        coreCompanyValues: !!analysisResult.metadata?.coreCompanyValuesAnalysis,
        businessRunningLength:
          !!analysisResult.metadata?.businessRunningLengthAnalysis,
        currentSoftwareTools:
          !!analysisResult.metadata?.currentSoftwareToolsAnalysis,
      },
    });
  } catch (error) {
    SharedAnalysisLogger.error("Step 2 re-analysis failed", error, {
      token: req.params.token,
    });
    res.status(500).json({
      success: false,
      message: "Re-analysis failed",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Get submission data by meeting ID (for Analysis Form tab)
router.get("/submission/by-meeting/:meetingId", async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId, 10);

    if (isNaN(meetingId)) {
      return res.status(400).json({ error: "Invalid meeting ID" });
    }

    // Fetch the submission data for this meeting
    const submission = await db
      .select({
        id: sharedAnalysisWorkflowSubmissions.id,
        fullName: sharedAnalysisWorkflowSubmissions.fullName,
        coreObjectives: sharedAnalysisWorkflowSubmissions.coreObjectives,
        keyTasks: sharedAnalysisWorkflowSubmissions.keyTasks,
        currentStep: sharedAnalysisWorkflowSubmissions.currentStep,
      })
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.meetingId, meetingId))
      .limit(1);

    if (submission.length === 0) {
      return res
        .status(404)
        .json({ error: "No submission found for this meeting" });
    }

    res.json({
      success: true,
      data: submission[0],
    });
  } catch (error) {
    SharedAnalysisLogger.error(
      "Failed to fetch submission by meeting ID",
      error,
      { meetingId: req.params.meetingId },
    );
    res.status(500).json({
      success: false,
      error: "Failed to fetch submission data",
    });
  }
});

// Endpoint for re-analyzing a single field (for testing)
router.post("/reanalyze-field", async (req, res) => {
  try {
    let { shareToken, fieldName } = req.body;
    
    // Handle field name aliases for backward compatibility
    const fieldNameAliases: Record<string, string> = {
      'freeTime': 'freeTimeActivities'  // Map frontend's "freeTime" to backend's "freeTimeActivities"
    };
    
    // Apply alias if one exists
    if (fieldNameAliases[fieldName]) {
      SharedAnalysisLogger.info("Applying field name alias", {
        originalFieldName: fieldName,
        mappedFieldName: fieldNameAliases[fieldName]
      });
      fieldName = fieldNameAliases[fieldName];
    }
    
    SharedAnalysisLogger.info("Single field re-analysis requested", { 
      shareToken, 
      fieldName 
    });

    SharedAnalysisLogger.info("About to query database for submission");
    
    let submission;
    try {
      // Log the inputs for debugging
      SharedAnalysisLogger.info("Query inputs", {
        shareToken,
        hasTable: !!sharedAnalysisWorkflowSubmissions,
        tableType: typeof sharedAnalysisWorkflowSubmissions,
        hasDb: !!db,
        dbType: typeof db
      });
      
      // First, get the meeting ID from the shareToken
      // Using wildcard select to avoid Drizzle field ordering issue
      submission = await db
        .select()
        .from(sharedAnalysisWorkflowSubmissions)
        .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken))
        .limit(1);
        
      SharedAnalysisLogger.info("Database query completed", { 
        submissionCount: submission.length,
        hasMeetingId: submission.length > 0 ? !!submission[0].meetingId : false
      });
    } catch (dbError) {
      SharedAnalysisLogger.error("Database query failed", {
        errorMessage: dbError instanceof Error ? dbError.message : String(dbError),
        errorStack: dbError instanceof Error ? dbError.stack : undefined,
        shareToken
      });
      throw dbError;
    }
    
    if (!submission.length || !submission[0].meetingId) {
      return res.status(404).json({
        success: false,
        message: "Submission or meeting not found for this share token",
      });
    }
    
    const submissionMeetingId = submission[0].meetingId;
    const fullName = submission[0].fullName || "Unknown";
    const businessName = submission[0].businessName || "Unknown Business";

    SharedAnalysisLogger.info("About to query transcript");
    
    // Get the transcript for this meeting
    const meetingData = await db
      .select({
        id: meetings.id,
        transcriptContent: transcripts.content,
      })
      .from(meetings)
      .leftJoin(transcripts, eq(meetings.id, transcripts.meetingId))
      .where(eq(meetings.id, submissionMeetingId))
      .limit(1);

    SharedAnalysisLogger.info("Transcript query completed", {
      meetingDataCount: meetingData.length,
      hasTranscript: meetingData.length > 0 ? !!meetingData[0].transcriptContent : false
    });
    
    if (!meetingData.length || !meetingData[0].transcriptContent) {
      return res.status(404).json({
        success: false,
        message: "Meeting or transcript not found",
      });
    }

    const transcriptContent = meetingData[0].transcriptContent;

    SharedAnalysisLogger.info("About to create UnifiedAnalysisOrchestrator");
    
    // Initialize the UnifiedAnalysisOrchestrator
    const orchestrator = new UnifiedAnalysisOrchestrator();
    
    SharedAnalysisLogger.info("UnifiedAnalysisOrchestrator created successfully");

    // Map field names to analysis methods
    const fieldAnalysisMap: Record<string, () => Promise<any>> = {
      passions: async () => {
        const result = await orchestrator.analyzePassions(
          transcriptContent,
          fullName
        );
        return result?.passions || null;
      },
      personality: async () => {
        const result = await orchestrator.analyzePersonality(
          transcriptContent,
          fullName
        );
        return result?.personality || null;
      },
      techComfortLevel: async () => {
        const result = await orchestrator.analyzeTechComfort(
          transcriptContent,
          fullName
        );
        return result?.techComfortLevel || null;
      },
      freeTimeActivities: async () => {
        const result = await orchestrator.analyzeFreeTimeActivities(
          transcriptContent,
          fullName
        );
        return result?.freeTimeActivities || null;
      },
      currentReading: async () => {
        const result = await orchestrator.analyzeCurrentReading(
          transcriptContent,
          fullName
        );
        return result?.currentReading || null;
      },
      businessOverview: async () => {
        const result = await orchestrator.analyzeBusinessOverview(
          transcriptContent,
          fullName,
          businessName
        );
        return result?.businessOverview || null;
      },
      // Step 3 fields
      currentChallenges: async () => {
        const result = await orchestrator.analyzeCurrentChallenges(
          transcriptContent,
          submissionMeetingId
        );
        return result || null;
      },
      goals12Months: async () => {
        const result = await orchestrator.analyzeGoals12Months(
          transcriptContent,
          submissionMeetingId
        );
        return result || null;
      },
      timeAllocation: async () => {
        const result = await orchestrator.analyzeTimeAllocation(
          transcriptContent,
          submissionMeetingId
        );
        return result || null;
      },
      teamStructure: async () => {
        const result = await orchestrator.analyzeTeamStructure(
          transcriptContent,
          submissionMeetingId
        );
        return result || null;
      },
    };

    // Check if we have an analyzer for this field
    const analyzer = fieldAnalysisMap[fieldName];
    if (!analyzer) {
      return res.status(400).json({
        success: false,
        message: `No analyzer available for field: ${fieldName}`,
      });
    }

    // Run the analysis
    const analysisResult = await analyzer();
    
    SharedAnalysisLogger.info("Single field re-analysis completed", {
      fieldName,
      resultLength: analysisResult ? analysisResult.length : 0,
    });

    // Extract the main value and metadata
    let value = analysisResult;
    let metadata = null;
    
    // Check if the result has the analysis structure with metadata
    if (analysisResult && typeof analysisResult === 'object') {
      // For passion, personality, etc. the structure is { fieldName: value, analysisPrompt, ... }
      if (fieldName === 'passions' && analysisResult.passions !== undefined) {
        value = analysisResult.passions;
        metadata = {
          analysisPrompt: analysisResult.analysisPrompt,
          aiProvider: analysisResult.aiProvider,
          aiModel: analysisResult.aiModel,
          confidence: analysisResult.confidence,
          sourceQuotes: analysisResult.sourceQuotes,
          summary: analysisResult.summary,
          analysisTimestamp: analysisResult.analysisTimestamp
        };
      } else if (fieldName === 'personality' && analysisResult.personality !== undefined) {
        value = analysisResult.personality;
        metadata = {
          analysisPrompt: analysisResult.analysisPrompt,
          aiProvider: analysisResult.aiProvider,
          aiModel: analysisResult.aiModel,
          confidence: analysisResult.confidence,
          sourceQuotes: analysisResult.sourceQuotes,
          summary: analysisResult.summary,
          analysisTimestamp: analysisResult.analysisTimestamp
        };
      } else if (fieldName === 'techComfortLevel' && analysisResult.techComfortLevel !== undefined) {
        value = analysisResult.techComfortLevel;
        metadata = {
          analysisPrompt: analysisResult.analysisPrompt,
          aiProvider: analysisResult.aiProvider,
          aiModel: analysisResult.aiModel,
          confidence: analysisResult.confidence,
          sourceQuotes: analysisResult.sourceQuotes,
          summary: analysisResult.summary,
          analysisTimestamp: analysisResult.analysisTimestamp
        };
      } else if (fieldName === 'freeTimeActivities' && analysisResult.freeTimeActivities !== undefined) {
        value = analysisResult.freeTimeActivities;
        metadata = {
          analysisPrompt: analysisResult.analysisPrompt,
          aiProvider: analysisResult.aiProvider,
          aiModel: analysisResult.aiModel,
          confidence: analysisResult.confidence,
          sourceQuotes: analysisResult.sourceQuotes,
          summary: analysisResult.summary,
          analysisTimestamp: analysisResult.analysisTimestamp
        };
      } else if (fieldName === 'currentReading' && analysisResult.currentReading !== undefined) {
        value = analysisResult.currentReading;
        metadata = {
          analysisPrompt: analysisResult.analysisPrompt,
          aiProvider: analysisResult.aiProvider,
          aiModel: analysisResult.aiModel,
          confidence: analysisResult.confidence,
          sourceQuotes: analysisResult.sourceQuotes,
          summary: analysisResult.summary,
          analysisTimestamp: analysisResult.analysisTimestamp
        };
      } else if (fieldName === 'businessOverview' && analysisResult.businessOverview !== undefined) {
        value = analysisResult.businessOverview;
        metadata = {
          analysisPrompt: analysisResult.analysisPrompt,
          aiProvider: analysisResult.aiProvider,
          aiModel: analysisResult.aiModel,
          confidence: analysisResult.confidence,
          sourceQuotes: analysisResult.sourceQuotes,
          summary: analysisResult.summary,
          analysisTimestamp: analysisResult.analysisTimestamp
        };
      } else if (fieldName === 'currentChallenges' && analysisResult.challenges !== undefined) {
        // Current challenges returns { challenges, confidence, sourceQuotes, ... }
        value = analysisResult.challenges;
        metadata = {
          analysisPrompt: analysisResult.analysisPrompt,
          aiProvider: analysisResult.aiProvider,
          aiModel: analysisResult.aiModel,
          confidence: analysisResult.confidence,
          sourceQuotes: analysisResult.sourceQuotes,
          summary: analysisResult.summary,
          analysisTimestamp: analysisResult.analysisTimestamp
        };
      } else if (fieldName === 'goals12Months' && analysisResult.goals12Months !== undefined) {
        // Goals12Months returns { goals12Months: { transcriptGoals, industryBenchmarkGoals, suggestedGoals }, ... }
        value = analysisResult.goals12Months;
        metadata = {
          analysisPrompt: analysisResult.analysisPrompt,
          aiProvider: analysisResult.aiProvider,
          aiModel: analysisResult.aiModel,
          confidence: analysisResult.confidence,
          sourceQuotes: analysisResult.sourceQuotes,
          summary: analysisResult.summary,
          logicSummary: analysisResult.logicSummary,
          analysisTimestamp: analysisResult.analysisTimestamp
        };
      } else if (fieldName === 'timeAllocation' && analysisResult.timeAllocation !== undefined) {
        // Time allocation returns { timeAllocation: { adminWork, clientWork, businessDevelopment, other }, ... }
        value = analysisResult.timeAllocation;
        metadata = {
          analysisPrompt: analysisResult.analysisPrompt,
          aiProvider: analysisResult.aiProvider,
          aiModel: analysisResult.aiModel,
          confidence: analysisResult.confidence,
          sourceQuotes: analysisResult.sourceQuotes,
          summary: analysisResult.summary,
          logicSummary: analysisResult.logicSummary,
          analysisTimestamp: analysisResult.analysisTimestamp
        };
      } else if (fieldName === 'teamStructure' && (analysisResult.teamStructure !== undefined || analysisResult.busyImpact !== undefined)) {
        // Team structure returns both teamStructure and busyImpact
        value = {
          teamStructure: analysisResult.teamStructure,
          busyImpact: analysisResult.busyImpact
        };
        metadata = {
          confidence: analysisResult.teamStructure?.confidence || analysisResult.busyImpact?.confidence || 0,
          sourceQuotes: [
            ...(analysisResult.teamStructure?.evidence || []),
            ...(analysisResult.busyImpact?.evidence || [])
          ]
        };
      }
    }

    // Return the analysis result with metadata
    res.json({
      success: true,
      value: value,
      metadata: metadata,
      message: `Successfully re-analyzed ${fieldName}`,
    });
  } catch (error) {
    SharedAnalysisLogger.error("Single field re-analysis failed", error, {
      shareToken: req.body.shareToken,
      fieldName: req.body.fieldName,
    });
    
    res.status(500).json({
      success: false,
      message: "Re-analysis failed",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Test endpoint for production TaskSync service
router.post("/test/production-task-sync", async (req, res) => {
  try {
    const forceProduction = req.body.forceProduction === true;
    SharedAnalysisLogger.info("Testing TaskSync service", { forceProduction });
    
    // Create a custom production client for testing
    const axios = (await import('axios')).default;
    
    // Determine which URL to use
    let testUrl: string;
    let apiKey: string;
    
    if (forceProduction) {
      testUrl = 'https://task-flow-sync.replit.app';
      // Use production key if forcing production, otherwise use test key
      apiKey = process.env.TASKSYNC_PRODUCTION_API_KEY || process.env.TASKSYNC_API_KEY || '';
      SharedAnalysisLogger.info("Forcing production URL for test", { url: testUrl });
    } else {
      // Import the service normally for development testing
      const { newTaskSyncService } = await import("../services/newTaskSyncService");
      const status = newTaskSyncService.getStatus();
      testUrl = status.baseURL;
      apiKey = process.env.TASKSYNC_API_KEY || process.env.TASKSYNC_PRODUCTION_API_KEY || '';
      SharedAnalysisLogger.info("Using service default URL", { url: testUrl, status });
    }
    
    // Create test client
    const testClient = axios.create({
      baseURL: testUrl,
      timeout: 15000,
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': apiKey,
        'User-Agent': 'APP.EVA-TaskSync-Test/1.0'
      }
    });
    
    // Test health check
    let healthCheckResult = { success: false, message: '', url: testUrl };
    try {
      const healthResponse = await testClient.get('/health');
      healthCheckResult.success = healthResponse.status === 200;
      healthCheckResult.message = 'Health check passed';
      SharedAnalysisLogger.info("Health check response", healthResponse.data);
    } catch (healthError: any) {
      healthCheckResult.message = `Health check failed: ${healthError.message}`;
      SharedAnalysisLogger.warn("Health check failed", { 
        error: healthError.message,
        status: healthError.response?.status 
      });
    }
    
    // Create test data
    const testData = {
      contact: {
        firstName: "Test",
        lastName: "User",
        email: req.body.email || "test@example.com",
        phone: req.body.phone || "+1234567890",
        company: req.body.company || "Test Company",
        ghlContactId: req.body.ghlContactId || undefined
      },
      tasks: [{
        title: `Test Task from APP.EVA ${forceProduction ? 'Production' : 'Development'} Sync Test`,
        description: `This is a test task to verify ${forceProduction ? 'production' : 'development'} sync is working correctly`,
        priority: "medium" as const,
        impactRating: 5,
        effortRating: 3,
        estimatedHours: 2,
        meetingTitle: `${forceProduction ? 'Production' : 'Development'} Sync Test Meeting`,
        meetingDate: new Date().toISOString()
      }],
      meetingId: `test-${Date.now()}`
    };
    
    SharedAnalysisLogger.info("Sending test sync data", { testData, url: testUrl });
    
    // Attempt sync with different endpoints
    let syncResult: any = null;
    const endpointsToTry = [
      '/api/v1/sync/contacts',
      '/api/sync/contacts',
      '/sync/contacts',
      '/api/v1/contacts/sync'
    ];
    
    for (const endpoint of endpointsToTry) {
      try {
        SharedAnalysisLogger.info(`Trying endpoint: ${endpoint}`);
        const response = await testClient.post(endpoint, {
          success: true,
          data: {
            contacts: [{
              ...testData.contact,
              meetingsWithTasks: [{
                meetingId: testData.meetingId,
                title: testData.tasks[0].meetingTitle,
                date: testData.tasks[0].meetingDate,
                keyTasks: testData.tasks
              }]
            }]
          }
        });
        
        syncResult = {
          success: true,
          endpoint,
          response: response.data,
          statusCode: response.status
        };
        SharedAnalysisLogger.info(`Success with endpoint: ${endpoint}`, response.data);
        break;
      } catch (endpointError: any) {
        SharedAnalysisLogger.warn(`Failed with endpoint: ${endpoint}`, {
          error: endpointError.message,
          status: endpointError.response?.status,
          data: endpointError.response?.data
        });
      }
    }
    
    if (!syncResult) {
      syncResult = {
        success: false,
        message: "All endpoints failed",
        triedEndpoints: endpointsToTry
      };
    }
    
    res.json({
      testMode: forceProduction ? 'production' : 'development',
      serviceUrl: testUrl,
      apiKeyPrefix: apiKey.substring(0, 8) + '...',
      healthCheck: healthCheckResult,
      syncResult,
      testData,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    SharedAnalysisLogger.error("TaskSync test failed", error);
    
    res.status(500).json({
      success: false,
      message: "TaskSync test failed",
      error: error instanceof Error ? error.message : "Unknown error",
      errorDetails: error instanceof Error ? error.stack : undefined
    });
  }
});

// Generic section refinement endpoint
router.post("/:token/refine-section", async (req, res) => {
  try {
    const { token: shareToken } = req.params;
    const { sectionId, sectionTitle, currentContent, refinementPrompt } = req.body;
    
    // Validate inputs
    if (!sectionId || !sectionTitle || !currentContent || !refinementPrompt) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields: sectionId, sectionTitle, currentContent, and refinementPrompt are all required"
      });
    }

    SharedAnalysisLogger.info("Section refinement requested", {
      shareToken,
      sectionId,
      sectionTitle,
      refinementPromptLength: refinementPrompt.length
    });

    // Get the API key from environment
    const apiKey = process.env.ANTHROPIC_API_KEY || process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error("No AI API key configured");
    }

    // Determine which AI service to use
    const useOpenAI = !process.env.ANTHROPIC_API_KEY;
    
    // Prepare the AI prompt
    const systemPrompt = `You are an expert business analyst and content refiner. Your task is to refine the given section content based on the user's specific refinement request. 

IMPORTANT INSTRUCTIONS:
1. Maintain the core information and intent of the original content
2. Apply the user's refinement request precisely
3. Keep the same format and structure (e.g., if it's a numbered list, keep it as a numbered list)
4. Make meaningful improvements based on the refinement prompt, not just rewording
5. Ensure the refined version is clear, concise, and professional
6. Do not add information that wasn't in the original unless specifically requested
7. Return ONLY the refined content, no explanations or metadata`;

    const userPrompt = `Section Title: ${sectionTitle}

Current Content:
${currentContent}

User's Refinement Request:
"${refinementPrompt}"

Refined Content:`;

    let refinedContent = "";

    try {
      if (useOpenAI) {
        // Use OpenAI
        const openaiResponse = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${apiKey}`
          },
          body: JSON.stringify({
            model: "gpt-4o",
            temperature: 0.3,
            max_tokens: 2000,
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userPrompt }
            ]
          })
        });

        if (!openaiResponse.ok) {
          const errorData = await openaiResponse.json();
          throw new Error(`OpenAI API error: ${errorData.error?.message || 'Unknown error'}`);
        }

        const openaiData = await openaiResponse.json();
        refinedContent = openaiData.choices[0]?.message?.content || "";
      } else {
        // Use Anthropic
        const anthropicResponse = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": apiKey,
            "anthropic-version": "2023-06-01"
          },
          body: JSON.stringify({
            model: "claude-3-5-sonnet-20241022",
            max_tokens: 2000,
            temperature: 0.3,
            system: systemPrompt,
            messages: [
              { role: "user", content: userPrompt }
            ]
          })
        });

        if (!anthropicResponse.ok) {
          const errorData = await anthropicResponse.json();
          throw new Error(`Anthropic API error: ${errorData.error?.message || 'Unknown error'}`);
        }

        const anthropicData = await anthropicResponse.json();
        refinedContent = anthropicData.content[0]?.text || "";
      }

      // Validate that we got a refined version
      if (!refinedContent || refinedContent.trim().length === 0) {
        throw new Error("AI returned empty refinement");
      }

      // Clean up the refined content (remove any potential markdown code blocks)
      refinedContent = refinedContent.replace(/^```[\w]*\n?/gm, '').replace(/\n?```$/gm, '').trim();

      SharedAnalysisLogger.info("Section refinement successful", {
        shareToken,
        sectionId,
        originalLength: currentContent.length,
        refinedLength: refinedContent.length
      });

      res.json({
        success: true,
        refinedContent,
        sectionId,
        aiProvider: useOpenAI ? 'openai' : 'anthropic'
      });

    } catch (aiError) {
      SharedAnalysisLogger.error("AI refinement failed", aiError, {
        shareToken,
        sectionId,
        provider: useOpenAI ? 'openai' : 'anthropic'
      });

      return res.status(500).json({
        success: false,
        message: `Failed to refine content: ${aiError instanceof Error ? aiError.message : 'Unknown error'}`,
        sectionId
      });
    }

  } catch (error) {
    SharedAnalysisLogger.error("Section refinement endpoint error", error, {
      shareToken: req.params.token
    });

    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Failed to refine section"
    });
  }
});

export default router;
