// Step management service for 6-step shared analysis workflow
import { eq, and } from 'drizzle-orm';
import { db } from '../db';
import { sharedAnalysisWorkflowSubmissions, analysisShareLinks, meetings, transcripts } from '../../shared/schema';
import { SharedAnalysisLogger, PerformanceMonitor } from '../utils/logger';
import { FeatureFlagManager, RateLimiter } from '../utils/featureFlags';
import { GHLContactPrefillingService } from './ghlContactPrefillingService';
import {
  WorkflowState,
  StepProgress,
  WorkflowValidationError,
  StepTransitionError,
  personalProfileSchema,
  businessCoreSchema,
  operationalInsightsSchema,
  coreObjectivesSchema,
  keyTasksSchema
} from '../../shared/types/sharedAnalysisWorkflow';

export class WorkflowStepManager {
  /**
   * Filter keyTasks to only include valid database schema fields
   */
  private static filterKeyTasks(tasks: any[]): any[] {
    if (!Array.isArray(tasks)) return [];
    
    return tasks.map(task => {
      // Only include the fields that exist in the database schema
      const filteredTask: any = {
        title: task.title || '',
        description: task.description || '',
        impactRating: typeof task.impactRating === 'number' ? task.impactRating : undefined,
        effortRating: typeof task.effortRating === 'number' ? task.effortRating : undefined,
      };
      
      // Optional fields
      if (typeof task.estimatedHours === 'number') {
        filteredTask.estimatedHours = task.estimatedHours;
      }
      if (task.priority === 'high' || task.priority === 'medium' || task.priority === 'low') {
        filteredTask.priority = task.priority;
      }
      
      // Log if we're filtering out any extra fields
      const extraFields = Object.keys(task).filter(key => 
        !['title', 'description', 'impactRating', 'effortRating', 'estimatedHours', 'priority'].includes(key)
      );
      
      if (extraFields.length > 0) {
        SharedAnalysisLogger.debug('Filtering out extra keyTasks fields in WorkflowStepManager', {
          taskTitle: task.title,
          extraFields: extraFields
        });
      }
      
      return filteredTask;
    });
  }

  private static readonly STEP_SCHEMAS = {
    1: personalProfileSchema,
    2: businessCoreSchema,
    3: operationalInsightsSchema,
    4: coreObjectivesSchema,
    5: keyTasksSchema,
  };

  private static readonly REQUIRED_FIELDS_PER_STEP = {
    1: ['fullName', 'email', 'mobile'],
    2: ['industryType'],
    3: ['currentChallenges'],
    4: ['coreObjectives'],
    5: ['keyTasks'],
  };

  /**
   * Helper function to create aiMetadata entries for GHL-prefilled fields
   */
  private static createGHLFieldMetadata(contactData: any): Record<string, any> {
    const timestamp = new Date().toISOString();
    const metadata: Record<string, any> = {};
    
    // Normalize confidence to 0-100 scale (AIFieldIndicator expects 0-100)
    const normalizedConfidence = (contactData.confidence || 0.8) <= 1 
      ? Math.round((contactData.confidence || 0.8) * 100)
      : Math.min(Math.max(contactData.confidence || 80, 0), 100);
    
    // Define fields that can be prefilled from GHL
    const ghlFields = {
      fullName: contactData.fullName,
      email: contactData.email,
      mobile: contactData.mobile,
      website: contactData.website,
      industryType: contactData.industryType,
      businessDescription: contactData.businessDescription,
      businessRunningLength: contactData.businessRunningLength
    };
    
    // Create metadata for each populated field
    Object.entries(ghlFields).forEach(([fieldKey, fieldValue]) => {
      if (fieldValue) {
        metadata[fieldKey] = {
          dataSource: 'ghl_crm',
          confidence: normalizedConfidence,
          summary: 'Data synced from GoHighLevel CRM',
          evidence: [],
          analysisTimestamp: timestamp,
          aiProvider: 'ghl_crm',
          aiModel: 'ghl_sync'
        };
      }
    });
    
    return metadata;
  }

  static async initializeWorkflow(shareToken: string, meetingId: number): Promise<WorkflowState> {
    SharedAnalysisLogger.info('Initializing workflow', { token: shareToken, meetingId });
    
    try {
      // Check if submission already exists
      const existing = await db
        .select()
        .from(sharedAnalysisWorkflowSubmissions)
        .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken))
        .limit(1);

      if (existing.length > 0) {
        SharedAnalysisLogger.debug('Found existing workflow submission', { token: shareToken });
        
        // Check if we need to update with GHL contact data
        const submission = existing[0];
        const needsGHLData = !submission.fullName?.trim() || !submission.email?.trim() || !submission.mobile?.trim();
        
        if (needsGHLData) {
          console.log(`🔄 Existing submission missing contact data, checking for GHL data...`);
          const contactData = await GHLContactPrefillingService.getContactDataForMeeting(meetingId);
          
          if (contactData.source !== 'none') {
            const updates: any = {};
            
            if (!submission.fullName?.trim() && contactData.fullName) {
              updates.fullName = contactData.fullName;
              console.log(`✅ Updating fullName from GHL: ${contactData.fullName}`);
            }
            if (!submission.email?.trim() && contactData.email) {
              updates.email = contactData.email;
              console.log(`✅ Updating email from GHL: ${contactData.email}`);
            }
            if (!submission.mobile?.trim() && contactData.mobile) {
              updates.mobile = contactData.mobile;
              console.log(`✅ Updating mobile from GHL: ${contactData.mobile}`);
            }
            
            if (Object.keys(updates).length > 0) {
              // Create field-specific aiMetadata entries for GHL-prefilled fields
              const ghlFieldMetadata = this.createGHLFieldMetadata(contactData);
              
              // Get existing aiConfidenceScores to merge with new metadata
              const existingMetadata = submission.aiConfidenceScores || {};
              
              // Merge existing metadata with new GHL field metadata
              updates.aiConfidenceScores = {
                ...existingMetadata,
                prefilledFrom: contactData.source,
                prefilledConfidence: contactData.confidence,
                ...ghlFieldMetadata, // Include field-specific metadata
              };
              
              // Update the existing submission with GHL data and metadata
              await db
                .update(sharedAnalysisWorkflowSubmissions)
                .set(updates)
                .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken));
              
              SharedAnalysisLogger.info('Updated existing submission with GHL contact data', {
                token: shareToken,
                source: contactData.source,
                confidence: contactData.confidence,
                fieldsUpdated: Object.keys(updates).filter(key => key !== 'aiConfidenceScores'),
                aiMetadataFields: Object.keys(ghlFieldMetadata)
              });
              
              // Fetch the updated submission
              const updated = await db
                .select()
                .from(sharedAnalysisWorkflowSubmissions)
                .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken))
                .limit(1);
              
              return this.buildWorkflowState(updated[0]);
            }
          }
        }
        
        // Check if we need to backfill aiMetadata for existing submissions with GHL values
        const hasGHLValues = submission.fullName || submission.email || submission.mobile || 
                           submission.website || submission.industryType || submission.businessDescription;
        
        if (hasGHLValues && (!submission.aiConfidenceScores || Object.keys(submission.aiConfidenceScores).length === 0)) {
          console.log(`🔄 Existing submission has GHL values but missing aiMetadata, backfilling...`);
          const contactDataForBackfill = await GHLContactPrefillingService.getContactDataForMeeting(meetingId);
          
          if (contactDataForBackfill.source !== 'none') {
            // Create field-specific aiMetadata entries for any existing GHL-populated fields
            const existingGHLData = {
              fullName: submission.fullName,
              email: submission.email,
              mobile: submission.mobile,
              website: submission.website,
              industryType: submission.industryType,
              businessDescription: submission.businessDescription,
              confidence: contactDataForBackfill.confidence || 0.8
            };
            
            const ghlFieldMetadata = this.createGHLFieldMetadata(existingGHLData);
            
            // Update submission with backfilled aiMetadata
            const updates = {
              aiConfidenceScores: {
                ...submission.aiConfidenceScores,
                prefilledFrom: contactDataForBackfill.source,
                prefilledConfidence: contactDataForBackfill.confidence,
                ...ghlFieldMetadata,
              }
            };
            
            await db
              .update(sharedAnalysisWorkflowSubmissions)
              .set(updates)
              .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken));
            
            SharedAnalysisLogger.info('Backfilled aiMetadata for existing GHL submission', {
              token: shareToken,
              source: contactDataForBackfill.source,
              confidence: contactDataForBackfill.confidence,
              backfilledFields: Object.keys(ghlFieldMetadata)
            });
            
            // Fetch the updated submission
            const updated = await db
              .select()
              .from(sharedAnalysisWorkflowSubmissions)
              .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken))
              .limit(1);
            
            return this.buildWorkflowState(updated[0]);
          }
        }
        
        // Check if array fields need to be populated
        const needsArrayExtraction = 
          (!submission.primaryClientTypes || submission.primaryClientTypes.length === 0) ||
          (!submission.coreCompanyValues || submission.coreCompanyValues.length === 0) ||
          (!submission.currentSoftwareTools || submission.currentSoftwareTools.length === 0);
        
        // Check if any step needs comprehensive AI analysis
        const needsComprehensiveAnalysis = 
          // Step 1 fields missing or no AI metadata
          (!submission.passions || !submission.personality || !submission.techComfortLevel || 
           !submission.aiConfidenceScores?.passionAnalysis) ||
          // Step 2 fields missing or no AI metadata  
          (!submission.primaryClientTypes || submission.primaryClientTypes.length === 0 ||
           !submission.coreCompanyValues || submission.coreCompanyValues.length === 0 ||
           !submission.currentSoftwareTools || submission.currentSoftwareTools.length === 0 ||
           !submission.aiConfidenceScores?.industryAnalysis);
        
        if (needsComprehensiveAnalysis) {
          SharedAnalysisLogger.info('Existing workflow needs comprehensive AI analysis', {
            token: shareToken,
            hasPassions: !!submission.passions,
            hasClientTypes: submission.primaryClientTypes?.length || 0,
            hasValues: submission.coreCompanyValues?.length || 0,
            hasTools: submission.currentSoftwareTools?.length || 0,
            hasAIMetadata: !!submission.aiConfidenceScores?.passionAnalysis
          });
          
          // Get GHL contact data for the comprehensive analysis
          const contactDataForAnalysis = await GHLContactPrefillingService.getContactDataForMeeting(meetingId);
          // Trigger comprehensive AI analysis for all steps
          this.triggerComprehensiveAIAnalysis(shareToken, meetingId, contactDataForAnalysis);
        }
        
        return this.buildWorkflowState(submission);
      }

      // Get GHL contact data for pre-filling
      const contactData = await GHLContactPrefillingService.getContactDataForMeeting(meetingId);
      SharedAnalysisLogger.info('GHL contact data retrieved', { meetingId, contactData });
      
      // Create new submission
      const sessionId = `workflow_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      // Create base submission values
      const submissionValues: any = {
        shareToken,
        meetingId,
        currentStep: 1,
        sessionId,
        stepCompletionStatus: {
          step1: false,
          step2: false,
          step3: false,
          step4: false,
          step5: false,
          step6: false,
        },
        aiConfidenceScores: {},
        userEditCounts: {},
      };
      
      // Pre-fill contact information if available
      if (contactData.source !== 'none') {
        const prefilledFields = [];
        
        if (contactData.fullName) {
          submissionValues.fullName = contactData.fullName;
          prefilledFields.push('fullName');
        }
        if (contactData.email) {
          submissionValues.email = contactData.email;
          prefilledFields.push('email');
        }
        if (contactData.mobile) {
          submissionValues.mobile = contactData.mobile;
          prefilledFields.push('mobile');
        }
        
        // Pre-fill business information if available from GHL
        if (contactData.website) {
          submissionValues.website = contactData.website;
          prefilledFields.push('website');
        }
        if (contactData.industryType) {
          submissionValues.industryType = contactData.industryType;
          prefilledFields.push('industryType');
        }
        if (contactData.businessDescription) {
          submissionValues.businessDescription = contactData.businessDescription;
          prefilledFields.push('businessDescription');
        }
        
        // Create field-specific aiMetadata entries for GHL-prefilled fields
        const ghlFieldMetadata = this.createGHLFieldMetadata(contactData);
        
        // Add metadata for pre-filled fields
        submissionValues.aiConfidenceScores = {
          prefilledFrom: prefilledFields,  // Array of field names that were prefilled
          prefilledSource: contactData.source,  // Keep the source for reference
          prefilledConfidence: contactData.confidence,
          ...ghlFieldMetadata, // Include field-specific metadata
        };
        
        SharedAnalysisLogger.info('Pre-filling contact data from GHL', {
          source: contactData.source,
          confidence: contactData.confidence,
          fields: Object.keys({
            fullName: contactData.fullName,
            email: contactData.email,
            mobile: contactData.mobile,
          }).filter(key => contactData[key as keyof typeof contactData]),
          aiMetadataFields: Object.keys(ghlFieldMetadata)
        });
      }
      
      const newSubmission = await db
        .insert(sharedAnalysisWorkflowSubmissions)
        .values(submissionValues)
        .returning();

      SharedAnalysisLogger.info('Created new workflow submission', { 
        token: shareToken, 
        sessionId,
        submissionId: newSubmission[0].id 
      });

      // Trigger comprehensive background AI analysis for all steps
      this.triggerComprehensiveAIAnalysis(shareToken, meetingId, contactData);

      return this.buildWorkflowState(newSubmission[0]);

    } catch (error) {
      SharedAnalysisLogger.error('Failed to initialize workflow', error, { token: shareToken, meetingId });
      throw error;
    }
  }

  static async validateStep(stepNumber: number, data: any): Promise<{ isValid: boolean; errors: any[] }> {
    // For step completion, use simpler field-based validation instead of strict schemas
    const requiredFields = this.REQUIRED_FIELDS_PER_STEP[stepNumber as keyof typeof this.REQUIRED_FIELDS_PER_STEP];
    if (!requiredFields) {
      throw new WorkflowValidationError(stepNumber, 'schema', 'Invalid step number');
    }

    try {
      // Check if all required fields are present and have meaningful content
      const missingFields = requiredFields.filter(field => {
        const value = data[field];
        
        // Check for missing or empty strings
        if (!value || (typeof value === 'string' && value.trim() === '')) {
          return true;
        }
        
        // Special validation for Step 3 currentChallenges - must have at least one challenge
        if (stepNumber === 3 && field === 'currentChallenges') {
          return !Array.isArray(value) || value.length === 0;
        }
        
        // Special validation for Step 4 coreObjectives - must have approved objectives
        if (stepNumber === 4 && field === 'coreObjectives') {
          if (!Array.isArray(value) || value.length === 0) {
            return true;
          }
          // Check if all objectives are approved (for new format)
          const firstObj = value[0];
          if (typeof firstObj === 'object' && firstObj !== null && 'isApproved' in firstObj) {
            // New format - check all are approved
            return !value.every((obj: any) => obj.isApproved === true);
          }
          // Legacy format (string array) - can't check approval status, so consider incomplete
          return typeof firstObj === 'string';
        }
        
        // Special validation for Step 5 keyTasks - must have at least one task
        if (stepNumber === 5 && field === 'keyTasks') {
          return !Array.isArray(value) || value.length === 0;
        }
        
        return false;
      });
      
      if (missingFields.length > 0) {
        SharedAnalysisLogger.warn(`Step ${stepNumber} validation failed - missing required fields`, { 
          stepNumber, 
          missingFields,
          currentChallengesCount: stepNumber === 3 ? (Array.isArray(data.currentChallenges) ? data.currentChallenges.length : 0) : 'N/A',
          coreObjectivesCount: stepNumber === 4 ? (Array.isArray(data.coreObjectives) ? data.coreObjectives.length : 0) : 'N/A',
          keyTasksCount: stepNumber === 5 ? (Array.isArray(data.keyTasks) ? data.keyTasks.length : 0) : 'N/A'
        });
        return { isValid: false, errors: [`Missing required fields: ${missingFields.join(', ')}`] };
      }
      
      SharedAnalysisLogger.info(`Step ${stepNumber} validation passed`, { 
        stepNumber, 
        fieldCount: Object.keys(data).length,
        requiredFields,
        currentChallengesCount: stepNumber === 3 ? (Array.isArray(data.currentChallenges) ? data.currentChallenges.length : 0) : 'N/A',
        coreObjectivesCount: stepNumber === 4 ? (Array.isArray(data.coreObjectives) ? data.coreObjectives.length : 0) : 'N/A',
        keyTasksCount: stepNumber === 5 ? (Array.isArray(data.keyTasks) ? data.keyTasks.length : 0) : 'N/A'
      });
      return { isValid: true, errors: [] };
    } catch (error: any) {
      SharedAnalysisLogger.warn(`Step ${stepNumber} validation failed`, { 
        stepNumber, 
        errors: error.message 
      });
      return { isValid: false, errors: [error.message] };
    }
  }

  static async canTransitionToStep(
    shareToken: string, 
    targetStep: number
  ): Promise<{ canTransition: boolean; reason?: string }> {
    
    if (targetStep < 1 || targetStep > 6) {
      return { canTransition: false, reason: 'Invalid step number' };
    }

    const submission = await this.getCurrentSubmission(shareToken);
    if (!submission) {
      return { canTransition: false, reason: 'Submission not found' };
    }

    // DEBUG: Log current submission state for transition validation
    SharedAnalysisLogger.debug('Transition validation data', {
      token: shareToken,
      targetStep,
      currentStep: submission.currentStep,
      stepCompletionStatus: submission.stepCompletionStatus,
      hasStepCompletionStatus: !!submission.stepCompletionStatus,
      coreObjectives: submission.coreObjectives,
      coreObjectivesType: Array.isArray(submission.coreObjectives) ? 'array' : typeof submission.coreObjectives,
      coreObjectivesLength: Array.isArray(submission.coreObjectives) ? submission.coreObjectives.length : 'not_array',
    });

    const currentStep = submission.currentStep;

    // Always allow going backward
    if (targetStep <= currentStep) {
      SharedAnalysisLogger.debug('Allowing backward transition', { token: shareToken, targetStep, currentStep });
      return { canTransition: true };
    }

    // For forward transitions, check if previous steps are complete
    for (let step = 1; step < targetStep; step++) {
      const stepKey = `step${step}` as keyof typeof submission.stepCompletionStatus;
      const isStepComplete = submission.stepCompletionStatus?.[stepKey];
      
      SharedAnalysisLogger.debug('Checking step completion', {
        token: shareToken,
        checkingStep: step,
        stepKey,
        isComplete: isStepComplete,
        targetStep
      });
      
      if (!isStepComplete) {
        // DEBUG: Special validation for Step 4 using actual data
        if (step === 4) {
          const hasObjectives = submission.coreObjectives && Array.isArray(submission.coreObjectives) && submission.coreObjectives.length > 0;
          
          // Check if all objectives are approved
          let allObjectivesApproved = false;
          if (hasObjectives && submission.coreObjectives) {
            // Handle both new object format and legacy string array format
            const firstObjective = submission.coreObjectives[0];
            if (typeof firstObjective === 'object' && firstObjective !== null) {
              // New format with approval status
              allObjectivesApproved = submission.coreObjectives.every((obj: any) => obj.isApproved === true);
            } else {
              // Legacy string array format - can't determine approval status
              allObjectivesApproved = false;
            }
          }
          
          SharedAnalysisLogger.debug('Step 4 validation - checking objectives', {
            token: shareToken,
            hasObjectives,
            allObjectivesApproved,
            objectivesArray: Array.isArray(submission.coreObjectives),
            objectivesLength: Array.isArray(submission.coreObjectives) ? submission.coreObjectives.length : 'not_array',
            stepCompletionFlag: isStepComplete,
            shouldAllowBasedOnData: hasObjectives && allObjectivesApproved
          });
          
          // Only mark complete if all objectives are approved
          if (hasObjectives && allObjectivesApproved && !isStepComplete) {
            SharedAnalysisLogger.debug('Step 4 has all objectives approved - marking complete', {
              token: shareToken,
              objectivesCount: submission.coreObjectives?.length || 0,
              allApproved: true
            });
            
            await this.markStepComplete(shareToken, 4);
            return { canTransition: true }; // Allow transition since we just marked it complete
          }
        }
        
        return { 
          canTransition: false, 
          reason: `Step ${step} must be completed before proceeding to step ${targetStep}` 
        };
      }
    }

    SharedAnalysisLogger.debug('All steps validated - allowing transition', {
      token: shareToken,
      targetStep
    });

    return { canTransition: true };
  }

  static async transitionToStep(shareToken: string, targetStep: number): Promise<WorkflowState> {
    const submission = await this.getCurrentSubmission(shareToken);
    const currentStep = submission?.currentStep || 0;
    
    SharedAnalysisLogger.stepTransition(currentStep, targetStep, { token: shareToken });

    const { canTransition, reason } = await this.canTransitionToStep(shareToken, targetStep);
    if (!canTransition) {
      throw new StepTransitionError(currentStep, targetStep, reason || 'Unknown validation error');
    }

    await db
      .update(sharedAnalysisWorkflowSubmissions)
      .set({ 
        currentStep: targetStep,
        lastModifiedAt: new Date(),
      })
      .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken));

    const updatedSubmission = await this.getCurrentSubmission(shareToken);
    if (!updatedSubmission) {
      throw new Error('Failed to retrieve updated submission');
    }

    return this.buildWorkflowState(updatedSubmission);
  }

  static async autosaveStepData(
    shareToken: string, 
    stepNumber: number, 
    stepData: any
  ): Promise<void> {
    if (!FeatureFlagManager.isEnabled('enableAdvancedAutosave')) {
      return;
    }

    const startTime = Date.now();
    
    try {
      // Validate the data before saving
      const { isValid } = await this.validateStep(stepNumber, stepData);
      
      // Prepare update data based on step
      const updateData: any = {
        lastModifiedAt: new Date(),
      };

      // Map step data to database columns
      if (stepNumber === 1) {
        Object.assign(updateData, {
          fullName: stepData.fullName,
          email: stepData.email,
          mobile: stepData.mobile,
          birthday: stepData.birthday,
          passions: stepData.passions,
          personality: stepData.personality,
          techComfortLevel: stepData.techComfortLevel,
          freeTimeActivities: stepData.freeTimeActivities,
          currentReading: stepData.currentReading,
        });
      } else if (stepNumber === 2) {
        // Get current submission to preserve existing aiConfidenceScores
        const currentSubmission = await this.getCurrentSubmission(shareToken);
        const existingAiScores = currentSubmission?.aiConfidenceScores || {};
        
        Object.assign(updateData, {
          website: stepData.website,
          socialPages: stepData.socialPages,
          industryType: stepData.detectedIndustry || stepData.selectedIndustries || stepData.industryType, // Prefer detected industry
          businessDescription: stepData.businessDescription,
          primaryClientTypes: stepData.primaryClientTypes,
          coreCompanyValues: stepData.coreCompanyValues,
          businessRunningLength: stepData.businessRunningLength,
          currentSoftwareTools: stepData.currentSoftwareTools,
        });
        
        // Enhanced: Store comprehensive industry metadata including detection results
        if (stepData.industryMetadata || stepData.customIndustries) {
          updateData.aiConfidenceScores = {
            ...existingAiScores,
            customIndustries: stepData.customIndustries || existingAiScores.customIndustries,
            industryDataLastUpdated: new Date().toISOString(),
            // Store enhanced industry detection metadata using existing industryAnalysis field
            industryAnalysis: stepData.industryMetadata ? {
              analysisPrompt: `Industry detection using ${stepData.industryMetadata.sources.map((s: any) => s.type).join(', ')}`,
              sourceQuotes: stepData.industryMetadata.sources.flatMap((s: any) => s.evidence.map((e: any) => ({
                quote: e,
                speaker: s.type,
                timestamp: stepData.industryMetadata!.timestamp,
                reason: `Detected ${stepData.industryMetadata!.detectedIndustry} from ${s.type}`,
                confidence: s.weight
              }))),
              fieldValue: stepData.industryMetadata.detectedIndustry,
              confidence: stepData.industryMetadata.confidence,
              model: stepData.industryMetadata.aiModel,
              processingTime: 0,
              timestamp: stepData.industryMetadata.timestamp,
              error: stepData.industryMetadata.fallbackAnalysis?.error,
              summary: `Industry: ${stepData.industryMetadata.detectedIndustry} (${Math.round(stepData.industryMetadata.confidence * 100)}% confidence)`,
              // Store additional metadata in summary for completeness
              metadata: {
                sources: stepData.industryMetadata.sources,
                fallbackAnalysis: stepData.industryMetadata.fallbackAnalysis,
                customIndustry: stepData.industryMetadata.customIndustry
              }
            } as any : existingAiScores.industryAnalysis
          };
          
          SharedAnalysisLogger.debug('Saving enhanced industry metadata', {
            token: shareToken,
            selectedIndustries: stepData.selectedIndustries,
            detectedIndustry: stepData.detectedIndustry,
            customIndustries: stepData.customIndustries,
            industryConfidence: stepData.industryMetadata?.confidence,
            industrySources: stepData.industryMetadata?.sources?.length
          });
        }
      } else if (stepNumber === 3) {
        // Get current submission to check for AI-generated challenges
        const currentSubmission = await this.getCurrentSubmission(shareToken);
        const existingChallenges = currentSubmission?.currentChallenges || [];
        const userChallenges = stepData.currentChallenges || [];
        
        Object.assign(updateData, {
          busyImpactData: stepData.busyImpact,
          timeAllocationData: stepData.timeAllocation,
          teamStructureData: stepData.teamStructure,
          goals12Months: stepData.goals12Months,
          removedChallenges: stepData.removedChallenges, // Track manually removed challenges
        });
        
        // Merge user challenges with existing challenges to preserve both
        const mergedChallenges = [...existingChallenges];
        
        // Add user challenges that aren't already in the existing list
        userChallenges.forEach((userChallenge: any) => {
          const challengeText = typeof userChallenge === 'string' ? userChallenge : userChallenge?.challenge;
          const existingTexts = mergedChallenges.map((c: any) => typeof c === 'string' ? c : c?.challenge);
          
          if (challengeText && !existingTexts.includes(challengeText)) {
            mergedChallenges.push(typeof userChallenge === 'string' ? { challenge: userChallenge, source: 'user' } : userChallenge);
          }
        });
        
        updateData.currentChallenges = mergedChallenges;
        SharedAnalysisLogger.info(`Step 3 autosave: merged challenges`, { 
          token: shareToken,
          userChallengesCount: userChallenges.length,
          existingChallengesCount: existingChallenges.length,
          mergedChallengesCount: mergedChallenges.length
        });
      } else if (stepNumber === 4) {
        Object.assign(updateData, {
          coreObjectives: stepData.coreObjectives,
        });
      } else if (stepNumber === 5) {
        // Filter keyTasks to ensure only valid schema fields are saved
        const filteredKeyTasks = this.filterKeyTasks(stepData.keyTasks);
        SharedAnalysisLogger.debug('Filtering keyTasks in WorkflowStepManager', {
          originalCount: stepData.keyTasks?.length || 0,
          filteredCount: filteredKeyTasks.length,
          shareToken
        });
        
        Object.assign(updateData, {
          keyTasks: filteredKeyTasks,
          talentWorkHours: stepData.talentWorkHours,
          talentWorkTimezone: stepData.talentWorkTimezone,
        });
      }

      // Update step completion status if valid
      SharedAnalysisLogger.info(`Step ${stepNumber} validation result: ${isValid}`, { 
        stepNumber, 
        isValid,
        token: shareToken 
      });
      
      if (isValid) {
        const submission = await this.getCurrentSubmission(shareToken);
        if (submission?.stepCompletionStatus) {
          const stepKey = `step${stepNumber}` as keyof typeof submission.stepCompletionStatus;
          updateData.stepCompletionStatus = {
            ...submission.stepCompletionStatus,
            [stepKey]: true,
          };
          SharedAnalysisLogger.info(`Step ${stepNumber} marked as complete in autosave`, { 
            stepNumber, 
            token: shareToken,
            stepKey 
          });
        }
      }

      const [updatedSubmission] = await db
        .update(sharedAnalysisWorkflowSubmissions)
        .set(updateData)
        .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken))
        .returning({ id: sharedAnalysisWorkflowSubmissions.id, meetingId: sharedAnalysisWorkflowSubmissions.meetingId });

      const duration = Date.now() - startTime;
      SharedAnalysisLogger.autosave(stepNumber, Object.keys(stepData).length, { 
        token: shareToken, 
        duration,
        isValid 
      });

      // Sync extracted business data to GHL after Step 2 completion
      if (stepNumber === 2 && isValid && updatedSubmission?.id) {
        try {
          SharedAnalysisLogger.info('Triggering GHL business data sync for Step 2', { 
            submissionId: updatedSubmission.id,
            meetingId: updatedSubmission.meetingId 
          });
          
          // Import GHL service and trigger sync in background
          const { ghlService } = await import('./ghlService');
          
          // Run GHL sync in background to avoid blocking
          setTimeout(async () => {
            try {
              const syncResult = await ghlService.syncBusinessDataToGHL(updatedSubmission.id);
              if (syncResult.success) {
                SharedAnalysisLogger.info('GHL business data sync successful', {
                  submissionId: updatedSubmission.id,
                  updatedFields: syncResult.updatedFields,
                  message: syncResult.message
                });
              } else {
                SharedAnalysisLogger.warn('GHL business data sync failed', {
                  submissionId: updatedSubmission.id,
                  message: syncResult.message
                });
              }
            } catch (error) {
              SharedAnalysisLogger.error('GHL business data sync error', error, {
                submissionId: updatedSubmission.id
              });
            }
          }, 1000); // Delay slightly to ensure data is committed
          
        } catch (error) {
          // Log but don't fail the autosave if GHL sync fails
          SharedAnalysisLogger.error('Failed to trigger GHL sync', error, {
            submissionId: updatedSubmission.id,
            stepNumber
          });
        }
      }

    } catch (error) {
      SharedAnalysisLogger.error(`Autosave failed for step ${stepNumber}`, error, { 
        token: shareToken,
        stepNumber 
      });
      throw error;
    }
  }

  static async markStepComplete(shareToken: string, stepNumber: number): Promise<void> {
    const submission = await this.getCurrentSubmission(shareToken);
    if (!submission) {
      throw new Error('Submission not found');
    }

    const stepKey = `step${stepNumber}` as keyof typeof submission.stepCompletionStatus;
    const currentStatus = submission.stepCompletionStatus || {
      step1: false,
      step2: false, 
      step3: false,
      step4: false,
      step5: false,
      step6: false
    };
    const updatedStatus = {
      ...currentStatus,
      [stepKey]: true,
    };

    await db
      .update(sharedAnalysisWorkflowSubmissions)
      .set({ 
        stepCompletionStatus: updatedStatus,
        lastModifiedAt: new Date(),
      })
      .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken));

    SharedAnalysisLogger.info(`Step ${stepNumber} marked complete`, { token: shareToken });
  }

  static async getWorkflowState(shareToken: string): Promise<WorkflowState | null> {
    const submission = await this.getCurrentSubmission(shareToken);
    if (!submission) {
      return null;
    }

    return this.buildWorkflowState(submission);
  }

  private static async getCurrentSubmission(shareToken: string) {
    const submissions = await db
      .select()
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken))
      .limit(1);

    return submissions.length > 0 ? submissions[0] : null;
  }

  // Comprehensive AI analysis for all workflow steps
  private static async triggerComprehensiveAIAnalysis(
    shareToken: string,
    meetingId: number,
    contactData?: any
  ): Promise<void> {
    try {
      // Validate meetingId
      if (!meetingId || isNaN(meetingId)) {
        SharedAnalysisLogger.warn('Invalid or missing meetingId for comprehensive analysis', { shareToken, meetingId });
        
        // Mark analysis as failed due to missing meeting ID
        const currentSubmission = await db
          .select()
          .from(sharedAnalysisWorkflowSubmissions)
          .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken))
          .limit(1);
        
        if (currentSubmission.length) {
          const existingScores = currentSubmission[0]?.aiConfidenceScores || {};
          await db
            .update(sharedAnalysisWorkflowSubmissions)
            .set({
              aiConfidenceScores: {
                ...existingScores,
                analysisStatus: 'failed',
                analysisError: 'Meeting ID is required for AI analysis'
              },
              lastModifiedAt: new Date()
            })
            .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken));
        }
        return;
      }
      
      // First, immediately mark that analysis has been triggered to prevent race conditions
      const currentSubmission = await db
        .select()
        .from(sharedAnalysisWorkflowSubmissions)
        .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken))
        .limit(1);
      
      if (!currentSubmission.length) {
        SharedAnalysisLogger.warn('No submission found to update analysis status', { shareToken });
        return;
      }

      const existingScores = currentSubmission[0]?.aiConfidenceScores || {};
      
      // Check if analysis is already in progress or completed
      if (existingScores.analysisStatus === 'in_progress') {
        SharedAnalysisLogger.info('Analysis already in progress, skipping duplicate', { shareToken });
        return;
      }
      
      if (existingScores.analysisStatus === 'completed') {
        SharedAnalysisLogger.info('Comprehensive analysis already completed, skipping', { shareToken });
        return;
      }

      // Mark analysis as in progress immediately for idempotency
      await db
        .update(sharedAnalysisWorkflowSubmissions)
        .set({
          aiConfidenceScores: {
            ...existingScores,
            analysisStatus: 'in_progress',
            analysisStartedAt: new Date().toISOString()
          },
          lastModifiedAt: new Date()
        })
        .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken));

      SharedAnalysisLogger.info('Marked analysis as in progress', { shareToken });

      // Run the actual analysis in background
      setTimeout(async () => {
        try {
          SharedAnalysisLogger.info('Starting comprehensive AI analysis for all steps', { shareToken, meetingId });
        
        // Get transcript for analysis
        const transcript = await db
          .select()
          .from(transcripts)
          .where(eq(transcripts.meetingId, meetingId))
          .limit(1);
        
        if (!transcript.length || !transcript[0].rawText) {
          SharedAnalysisLogger.warn('No transcript available for comprehensive analysis', { shareToken, meetingId });
          // Mark analysis as failed
          const failedSubmission = await db
            .select()
            .from(sharedAnalysisWorkflowSubmissions)
            .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken))
            .limit(1);
          
          if (failedSubmission.length) {
            const failedScores = failedSubmission[0]?.aiConfidenceScores || {};
            await db
              .update(sharedAnalysisWorkflowSubmissions)
              .set({
                aiConfidenceScores: {
                  ...failedScores,
                  analysisStatus: 'failed',
                  analysisError: 'No transcript available for analysis'
                },
                lastModifiedAt: new Date()
              })
              .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken));
          }
          return;
        }

        // Get meeting details for context
        const meeting = await db
          .select()
          .from(meetings)
          .where(eq(meetings.id, meetingId))
          .limit(1);
        
        if (!meeting.length) {
          SharedAnalysisLogger.warn('Meeting not found for analysis', { shareToken, meetingId });
          // Mark analysis as failed
          const failedSubmission = await db
            .select()
            .from(sharedAnalysisWorkflowSubmissions)
            .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken))
            .limit(1);
          
          if (failedSubmission.length) {
            const failedScores = failedSubmission[0]?.aiConfidenceScores || {};
            await db
              .update(sharedAnalysisWorkflowSubmissions)
              .set({
                aiConfidenceScores: {
                  ...failedScores,
                  analysisStatus: 'failed',
                  analysisError: 'Meeting not found for analysis'
                },
                lastModifiedAt: new Date()
              })
              .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken));
          }
          return;
        }

        // Build context for AI analysis
        const context = {
          meetingId,
          meetingTranscript: transcript[0].rawText,
          participantEmails: contactData?.email ? [contactData.email] : [],
          meetingDuration: meeting[0].duration || 60,
          confidenceThreshold: 0.3  // Lower threshold to capture more evidence
        };

        const updates: any = {
          lastModifiedAt: new Date()
        };
        const aiMetadata: any = {};

        // Step 1: Personal Profile Analysis
        try {
          SharedAnalysisLogger.info('Running Step 1 Personal Profile AI analysis', { shareToken });
          const { AIWorkflowAnalyzer } = await import('./aiWorkflowAnalyzer');
          const personalAnalysis = await AIWorkflowAnalyzer.analyzePersonalProfile(context);
          
          if (personalAnalysis?.data) {
            // Save the analyzed data
            if (personalAnalysis.data.passions) updates.passions = personalAnalysis.data.passions;
            if (personalAnalysis.data.personality) updates.personality = personalAnalysis.data.personality;
            if (personalAnalysis.data.techComfortLevel) updates.techComfortLevel = personalAnalysis.data.techComfortLevel;
            if (personalAnalysis.data.freeTimeActivities) updates.freeTimeActivities = personalAnalysis.data.freeTimeActivities;
            if (personalAnalysis.data.currentReading) updates.currentReading = personalAnalysis.data.currentReading;
            
            // Store metadata with evidence quotes in the proper structure with details object
            if (personalAnalysis.metadata?.passionAnalysis) {
              aiMetadata.passionAnalysis = {
                confidence: personalAnalysis.metadata.passionAnalysis.confidence || 0,
                dataSource: 'ai_analysis',
                summary: personalAnalysis.metadata.passionAnalysis.summary || 'Data analyzed from meeting transcript using AI',
                details: {
                  analysisPrompt: personalAnalysis.metadata.passionAnalysis.analysisPrompt,
                  sourceQuotes: personalAnalysis.metadata.passionAnalysis.sourceQuotes || [],
                  aiModel: personalAnalysis.metadata.passionAnalysis.aiModel,
                  aiProvider: personalAnalysis.metadata.passionAnalysis.aiProvider,
                  logicSummary: personalAnalysis.metadata.passionAnalysis.logicSummary,
                  analysisTimestamp: personalAnalysis.metadata.passionAnalysis.analysisTimestamp
                }
              };
            }
            if (personalAnalysis.metadata?.personalityAnalysis) {
              aiMetadata.personalityAnalysis = {
                confidence: personalAnalysis.metadata.personalityAnalysis.confidence || 0,
                dataSource: 'ai_analysis',
                summary: personalAnalysis.metadata.personalityAnalysis.summary || 'Data analyzed from meeting transcript using AI',
                details: {
                  analysisPrompt: personalAnalysis.metadata.personalityAnalysis.analysisPrompt,
                  sourceQuotes: personalAnalysis.metadata.personalityAnalysis.sourceQuotes || [],
                  aiModel: personalAnalysis.metadata.personalityAnalysis.aiModel,
                  aiProvider: personalAnalysis.metadata.personalityAnalysis.aiProvider,
                  logicSummary: personalAnalysis.metadata.personalityAnalysis.logicSummary,
                  analysisTimestamp: personalAnalysis.metadata.personalityAnalysis.analysisTimestamp
                }
              };
            }
            if (personalAnalysis.metadata?.techComfortAnalysis) {
              aiMetadata.techComfortAnalysis = {
                confidence: personalAnalysis.metadata.techComfortAnalysis.confidence || 0,
                dataSource: 'ai_analysis',
                summary: personalAnalysis.metadata.techComfortAnalysis.summary || 'Data analyzed from meeting transcript using AI',
                details: {
                  analysisPrompt: personalAnalysis.metadata.techComfortAnalysis.analysisPrompt,
                  sourceQuotes: personalAnalysis.metadata.techComfortAnalysis.sourceQuotes || [],
                  aiModel: personalAnalysis.metadata.techComfortAnalysis.aiModel,
                  aiProvider: personalAnalysis.metadata.techComfortAnalysis.aiProvider,
                  logicSummary: personalAnalysis.metadata.techComfortAnalysis.logicSummary,
                  analysisTimestamp: personalAnalysis.metadata.techComfortAnalysis.analysisTimestamp
                }
              };
            }
            if (personalAnalysis.metadata?.freeTimeAnalysis) {
              aiMetadata.freeTimeAnalysis = {
                confidence: personalAnalysis.metadata.freeTimeAnalysis.confidence || 0,
                dataSource: 'ai_analysis',
                summary: personalAnalysis.metadata.freeTimeAnalysis.summary || 'Data analyzed from meeting transcript using AI',
                details: {
                  analysisPrompt: personalAnalysis.metadata.freeTimeAnalysis.analysisPrompt,
                  sourceQuotes: personalAnalysis.metadata.freeTimeAnalysis.sourceQuotes || [],
                  aiModel: personalAnalysis.metadata.freeTimeAnalysis.aiModel,
                  aiProvider: personalAnalysis.metadata.freeTimeAnalysis.aiProvider,
                  logicSummary: personalAnalysis.metadata.freeTimeAnalysis.logicSummary,
                  analysisTimestamp: personalAnalysis.metadata.freeTimeAnalysis.analysisTimestamp
                }
              };
            }
            
            SharedAnalysisLogger.info('Step 1 analysis completed', {
              shareToken,
              fieldsAnalyzed: Object.keys(personalAnalysis.data).length,
              confidence: personalAnalysis.overallConfidence
            });
          }
        } catch (error) {
          SharedAnalysisLogger.error('Step 1 analysis failed', error, { shareToken });
        }

        // Step 2: Business Core Analysis
        try {
          SharedAnalysisLogger.info('Running Step 2 Business Core AI analysis', { shareToken });
          const { AIWorkflowAnalyzer } = await import('./aiWorkflowAnalyzer');
          
          // Pass personal profile data for better context
          const personalProfile = {
            fullName: updates.fullName || contactData?.fullName,
            email: updates.email || contactData?.email,
            passions: updates.passions,
            personality: updates.personality
          };
          
          const businessAnalysis = await AIWorkflowAnalyzer.analyzeBusinessCore(context, personalProfile);
          
          if (businessAnalysis?.data) {
            // Save the analyzed data
            if (businessAnalysis.data.website) updates.website = businessAnalysis.data.website;
            if (businessAnalysis.data.industryType) updates.industryType = businessAnalysis.data.industryType;
            if (businessAnalysis.data.businessDescription) updates.businessDescription = businessAnalysis.data.businessDescription;
            if (businessAnalysis.data.businessRunningLength) updates.businessRunningLength = businessAnalysis.data.businessRunningLength;
            if (businessAnalysis.data.primaryClientTypes) updates.primaryClientTypes = businessAnalysis.data.primaryClientTypes;
            if (businessAnalysis.data.coreCompanyValues) updates.coreCompanyValues = businessAnalysis.data.coreCompanyValues;
            if (businessAnalysis.data.currentSoftwareTools) updates.currentSoftwareTools = businessAnalysis.data.currentSoftwareTools;
            if (businessAnalysis.data.socialPages) updates.socialPages = businessAnalysis.data.socialPages;
            
            // Store metadata with evidence quotes in the proper structure with details object
            if (businessAnalysis.metadata?.websiteAnalysis) {
              aiMetadata.websiteAnalysis = {
                confidence: businessAnalysis.metadata.websiteAnalysis.confidence || 0,
                dataSource: 'ai_analysis',
                summary: businessAnalysis.metadata.websiteAnalysis.summary || 'Data analyzed from meeting transcript using AI',
                details: {
                  analysisPrompt: businessAnalysis.metadata.websiteAnalysis.analysisPrompt,
                  sourceQuotes: businessAnalysis.metadata.websiteAnalysis.sourceQuotes || [],
                  aiModel: businessAnalysis.metadata.websiteAnalysis.aiModel,
                  aiProvider: businessAnalysis.metadata.websiteAnalysis.aiProvider,
                  logicSummary: businessAnalysis.metadata.websiteAnalysis.logicSummary,
                  analysisTimestamp: businessAnalysis.metadata.websiteAnalysis.analysisTimestamp
                }
              };
            }
            if (businessAnalysis.metadata?.industryAnalysis) {
              aiMetadata.industryAnalysis = {
                confidence: businessAnalysis.metadata.industryAnalysis.confidence || 0,
                dataSource: 'ai_analysis',
                summary: businessAnalysis.metadata.industryAnalysis.summary || 'Data analyzed from meeting transcript using AI',
                details: {
                  analysisPrompt: businessAnalysis.metadata.industryAnalysis.analysisPrompt,
                  sourceQuotes: businessAnalysis.metadata.industryAnalysis.sourceQuotes || [],
                  aiModel: businessAnalysis.metadata.industryAnalysis.aiModel,
                  aiProvider: businessAnalysis.metadata.industryAnalysis.aiProvider,
                  logicSummary: businessAnalysis.metadata.industryAnalysis.logicSummary,
                  analysisTimestamp: businessAnalysis.metadata.industryAnalysis.analysisTimestamp
                }
              };
            }
            if (businessAnalysis.metadata?.businessDescriptionAnalysis) {
              aiMetadata.businessDescriptionAnalysis = {
                confidence: businessAnalysis.metadata.businessDescriptionAnalysis.confidence || 0,
                dataSource: 'ai_analysis',
                summary: businessAnalysis.metadata.businessDescriptionAnalysis.summary || 'Data analyzed from meeting transcript using AI',
                details: {
                  analysisPrompt: businessAnalysis.metadata.businessDescriptionAnalysis.analysisPrompt,
                  sourceQuotes: businessAnalysis.metadata.businessDescriptionAnalysis.sourceQuotes || [],
                  aiModel: businessAnalysis.metadata.businessDescriptionAnalysis.aiModel,
                  aiProvider: businessAnalysis.metadata.businessDescriptionAnalysis.aiProvider,
                  logicSummary: businessAnalysis.metadata.businessDescriptionAnalysis.logicSummary,
                  analysisTimestamp: businessAnalysis.metadata.businessDescriptionAnalysis.analysisTimestamp
                }
              };
            }
            if (businessAnalysis.metadata?.businessRunningLengthAnalysis) {
              aiMetadata.businessRunningLengthAnalysis = {
                confidence: businessAnalysis.metadata.businessRunningLengthAnalysis.confidence || 0,
                dataSource: 'ai_analysis',
                summary: businessAnalysis.metadata.businessRunningLengthAnalysis.summary || 'Data analyzed from meeting transcript using AI',
                details: {
                  analysisPrompt: businessAnalysis.metadata.businessRunningLengthAnalysis.analysisPrompt,
                  sourceQuotes: businessAnalysis.metadata.businessRunningLengthAnalysis.sourceQuotes || [],
                  aiModel: businessAnalysis.metadata.businessRunningLengthAnalysis.aiModel,
                  aiProvider: businessAnalysis.metadata.businessRunningLengthAnalysis.aiProvider,
                  logicSummary: businessAnalysis.metadata.businessRunningLengthAnalysis.logicSummary,
                  analysisTimestamp: businessAnalysis.metadata.businessRunningLengthAnalysis.analysisTimestamp
                }
              };
            }
            if (businessAnalysis.metadata?.primaryClientTypesAnalysis) {
              aiMetadata.primaryClientTypesAnalysis = {
                confidence: businessAnalysis.metadata.primaryClientTypesAnalysis.confidence || 0,
                dataSource: 'ai_analysis',
                summary: businessAnalysis.metadata.primaryClientTypesAnalysis.summary || 'Data analyzed from meeting transcript using AI',
                details: {
                  analysisPrompt: businessAnalysis.metadata.primaryClientTypesAnalysis.analysisPrompt,
                  sourceQuotes: businessAnalysis.metadata.primaryClientTypesAnalysis.sourceQuotes || [],
                  aiModel: businessAnalysis.metadata.primaryClientTypesAnalysis.aiModel,
                  aiProvider: businessAnalysis.metadata.primaryClientTypesAnalysis.aiProvider,
                  logicSummary: businessAnalysis.metadata.primaryClientTypesAnalysis.logicSummary,
                  analysisTimestamp: businessAnalysis.metadata.primaryClientTypesAnalysis.analysisTimestamp
                }
              };
            }
            if (businessAnalysis.metadata?.coreCompanyValuesAnalysis) {
              aiMetadata.coreCompanyValuesAnalysis = {
                confidence: businessAnalysis.metadata.coreCompanyValuesAnalysis.confidence || 0,
                dataSource: 'ai_analysis',
                summary: businessAnalysis.metadata.coreCompanyValuesAnalysis.summary || 'Data analyzed from meeting transcript using AI',
                details: {
                  analysisPrompt: businessAnalysis.metadata.coreCompanyValuesAnalysis.analysisPrompt,
                  sourceQuotes: businessAnalysis.metadata.coreCompanyValuesAnalysis.sourceQuotes || [],
                  aiModel: businessAnalysis.metadata.coreCompanyValuesAnalysis.aiModel,
                  aiProvider: businessAnalysis.metadata.coreCompanyValuesAnalysis.aiProvider,
                  logicSummary: businessAnalysis.metadata.coreCompanyValuesAnalysis.logicSummary,
                  analysisTimestamp: businessAnalysis.metadata.coreCompanyValuesAnalysis.analysisTimestamp
                }
              };
            }
            if (businessAnalysis.metadata?.currentSoftwareToolsAnalysis) {
              aiMetadata.currentSoftwareToolsAnalysis = {
                confidence: businessAnalysis.metadata.currentSoftwareToolsAnalysis.confidence || 0,
                dataSource: 'ai_analysis',
                summary: businessAnalysis.metadata.currentSoftwareToolsAnalysis.summary || 'Data analyzed from meeting transcript using AI',
                details: {
                  analysisPrompt: businessAnalysis.metadata.currentSoftwareToolsAnalysis.analysisPrompt,
                  sourceQuotes: businessAnalysis.metadata.currentSoftwareToolsAnalysis.sourceQuotes || [],
                  aiModel: businessAnalysis.metadata.currentSoftwareToolsAnalysis.aiModel,
                  aiProvider: businessAnalysis.metadata.currentSoftwareToolsAnalysis.aiProvider,
                  logicSummary: businessAnalysis.metadata.currentSoftwareToolsAnalysis.logicSummary,
                  analysisTimestamp: businessAnalysis.metadata.currentSoftwareToolsAnalysis.analysisTimestamp
                }
              };
            }
            if (businessAnalysis.metadata?.socialPagesAnalysis) {
              aiMetadata.socialPagesAnalysis = {
                confidence: businessAnalysis.metadata.socialPagesAnalysis.confidence || 0,
                dataSource: 'ai_analysis',
                summary: businessAnalysis.metadata.socialPagesAnalysis.summary || 'Data analyzed from meeting transcript using AI',
                details: {
                  analysisPrompt: businessAnalysis.metadata.socialPagesAnalysis.analysisPrompt,
                  sourceQuotes: businessAnalysis.metadata.socialPagesAnalysis.sourceQuotes || [],
                  aiModel: businessAnalysis.metadata.socialPagesAnalysis.aiModel,
                  aiProvider: businessAnalysis.metadata.socialPagesAnalysis.aiProvider,
                  logicSummary: businessAnalysis.metadata.socialPagesAnalysis.logicSummary,
                  analysisTimestamp: businessAnalysis.metadata.socialPagesAnalysis.analysisTimestamp
                }
              };
            }
            
            // Store field-specific evidence from enhanced services
            if (businessAnalysis.metadata?.clientTypesAnalysis?.evidenceQuotes) {
              aiMetadata.primaryClientTypesEvidence = businessAnalysis.metadata.clientTypesAnalysis.evidenceQuotes;
              aiMetadata.primaryClientTypesConfidence = businessAnalysis.metadata.clientTypesAnalysis.confidence;
            }
            if (businessAnalysis.metadata?.companyValuesAnalysis?.evidenceQuotes) {
              aiMetadata.coreCompanyValuesEvidence = businessAnalysis.metadata.companyValuesAnalysis.evidenceQuotes;
              aiMetadata.coreCompanyValuesConfidence = businessAnalysis.metadata.companyValuesAnalysis.confidence;
            }
            if (businessAnalysis.metadata?.softwareToolsAnalysis?.evidenceQuotes) {
              aiMetadata.currentSoftwareToolsEvidence = businessAnalysis.metadata.softwareToolsAnalysis.evidenceQuotes;
              aiMetadata.currentSoftwareToolsConfidence = businessAnalysis.metadata.softwareToolsAnalysis.confidence;
            }
            
            SharedAnalysisLogger.info('Step 2 analysis completed', {
              shareToken,
              fieldsAnalyzed: Object.keys(businessAnalysis.data).length,
              confidence: businessAnalysis.overallConfidence
            });
          }
        } catch (error) {
          SharedAnalysisLogger.error('Step 2 analysis failed', error, { shareToken });
        }

        // Get current submission to merge AI confidence scores
        const currentSubmission = await db
          .select()
          .from(sharedAnalysisWorkflowSubmissions)
          .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken))
          .limit(1);
        
        const existingScores = currentSubmission[0]?.aiConfidenceScores || {};
        
        // Merge all AI metadata and mark as completed
        updates.aiConfidenceScores = {
          ...existingScores,
          ...aiMetadata,
          comprehensiveAnalysisCompleted: true,
          comprehensiveAnalysisTimestamp: new Date().toISOString(),
          analysisSource: 'comprehensive_init',  // Mark that this came from initialization
          autoAnalyzed: true,
          analysisStatus: 'completed',  // Mark analysis as completed
          analysisCompletedAt: new Date().toISOString()
        };

        // Save all updates to database
        await db
          .update(sharedAnalysisWorkflowSubmissions)
          .set(updates)
          .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken));
        
        SharedAnalysisLogger.info('Comprehensive AI analysis completed and saved', {
          shareToken,
          fieldsUpdated: Object.keys(updates).filter(k => k !== 'aiConfidenceScores' && k !== 'lastModifiedAt').length,
          metadataFields: Object.keys(aiMetadata).length
        });
        
      } catch (error) {
        SharedAnalysisLogger.error('Comprehensive AI analysis failed', error, { shareToken });
        
        // Mark analysis as failed
        try {
          const failedSubmission = await db
            .select()
            .from(sharedAnalysisWorkflowSubmissions)
            .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken))
            .limit(1);
          
          if (failedSubmission.length) {
            const failedScores = failedSubmission[0]?.aiConfidenceScores || {};
            await db
              .update(sharedAnalysisWorkflowSubmissions)
              .set({
                aiConfidenceScores: {
                  ...failedScores,
                  analysisStatus: 'failed',
                  analysisError: error instanceof Error ? error.message : 'Unknown error'
                },
                lastModifiedAt: new Date()
              })
              .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken));
          }
        } catch (updateError) {
          SharedAnalysisLogger.error('Failed to update analysis status after error', updateError, { shareToken });
        }
      }
    }, 2000); // Start after 2 seconds to not block initialization
    } catch (error) {
      SharedAnalysisLogger.error('Failed to trigger comprehensive AI analysis', error, { shareToken });
    }
  }

  // Background pre-analysis for business fields
  private static async triggerBackgroundBusinessAnalysis(
    shareToken: string,
    meetingId: number,
    contactData: any
  ): Promise<void> {
    // Run in background without blocking workflow initialization
    setTimeout(async () => {
      try {
        SharedAnalysisLogger.info('Starting background business pre-analysis', { shareToken, meetingId });
        
        // Import services dynamically to avoid circular dependencies
        const { detectIndustryFromTranscript, quickIndustryDetection } = await import('./smartIndustryDetector');
        const { IndustryMatchingService } = await import('./industryMatchingService');
        const { BusinessFieldsAnalysisService } = await import('./businessFieldsAnalysisService');
        
        // Get meeting data for context
        const meeting = await db
          .select()
          .from(meetings)
          .where(eq(meetings.id, meetingId))
          .limit(1);
          
        if (!meeting[0]) {
          SharedAnalysisLogger.warn('Meeting not found for pre-analysis', { meetingId });
          return;
        }
        
        // Get transcript if available
        const transcript = await db
          .select()
          .from(transcripts)
          .where(eq(transcripts.meetingId, meetingId))
          .limit(1);
        
        let industryType = '';
        let businessDescription = '';
        let analysisMetadata: any = {
          preAnalyzed: true,
          preAnalysisTimestamp: new Date().toISOString(),
          sources: []
        };
        
        // 1. Try to detect industry from website if available
        const website = contactData?.website || contactData?.contactData?.website;
        if (website && typeof website === 'string' && website.length > 5) {
          try {
            // Extract content from website and use industry matching
            const websiteMatch = await IndustryMatchingService.matchIndustry(
              `Website: ${website}`,
              `Business website for analysis`
            );
            if (websiteMatch && websiteMatch.match !== 'Other') {
              industryType = websiteMatch.match;
              analysisMetadata.websiteAnalysis = websiteMatch;
              analysisMetadata.sources.push('website');
              SharedAnalysisLogger.info('Industry detected from website', { 
                shareToken, 
                industry: industryType,
                confidence: websiteMatch.confidence 
              });
            }
          } catch (error) {
            SharedAnalysisLogger.warn('Website analysis failed', { error, website });
          }
        }
        
        // 2. If no industry from website, try transcript analysis
        if (!industryType && transcript[0]) {
          try {
            // Extract transcript text properly
            let transcriptText = '';
            if (typeof transcript[0].rawText === 'string') {
              transcriptText = transcript[0].rawText;
            } else if (typeof transcript[0].content === 'string') {
              transcriptText = transcript[0].content;
            } else if (Array.isArray(transcript[0].content)) {
              // Handle structured transcript format
              transcriptText = transcript[0].content
                .map((item: any) => item.text || '')
                .join(' ');
            }
            
            const transcriptAnalysis = await detectIndustryFromTranscript(
              transcriptText,
              contactData?.fullName,
              meeting[0].title
            );
            
            if (transcriptAnalysis && transcriptAnalysis.suggested !== 'Other') {
              industryType = transcriptAnalysis.suggested;
              analysisMetadata.transcriptAnalysis = transcriptAnalysis;
              analysisMetadata.sources.push('transcript');
              SharedAnalysisLogger.info('Industry detected from transcript', { 
                shareToken, 
                industry: industryType,
                confidence: transcriptAnalysis.confidence 
              });
            }
          } catch (error) {
            SharedAnalysisLogger.warn('Transcript analysis failed', { error });
          }
        }
        
        // 3. Try to extract business description from transcript
        if (transcript[0]) {
          try {
            const businessAnalysis = await BusinessFieldsAnalysisService.analyzeBusinessFields(meetingId);
            
            if (businessAnalysis?.businessDescription) {
              businessDescription = businessAnalysis.businessDescription;
              analysisMetadata.businessAnalysis = businessAnalysis;
              if (!analysisMetadata.sources.includes('transcript')) {
                analysisMetadata.sources.push('transcript');
              }
            }
          } catch (error) {
            SharedAnalysisLogger.warn('Business fields analysis failed', { error });
          }
        }
        
        // 4. Extract array fields (primaryClientTypes, coreCompanyValues, currentSoftwareTools)
        let primaryClientTypes: string[] = [];
        let coreCompanyValues: string[] = [];
        let currentSoftwareTools: string[] = [];
        
        if (transcript[0]) {
          try {
            SharedAnalysisLogger.info('Starting enhanced business array fields analysis', { shareToken, meetingId });
            
            // Use BusinessOverviewOrchestrator for comprehensive analysis including array fields
            const { BusinessOverviewOrchestrator } = await import('./businessOverviewOrchestrator');
            const overviewAnalysis = await BusinessOverviewOrchestrator.analyzeBusinessOverview(meetingId);
            
            // Extract the array fields from the analysis
            if (overviewAnalysis) {
              primaryClientTypes = overviewAnalysis.primaryClientTypes || [];
              coreCompanyValues = overviewAnalysis.coreCompanyValues || [];
              currentSoftwareTools = overviewAnalysis.currentSoftwareTools || [];
              
              // Update industry type and business description if better data is found
              if (overviewAnalysis.industryType && !industryType) {
                industryType = overviewAnalysis.industryType;
              }
              if (overviewAnalysis.businessDescription && !businessDescription) {
                businessDescription = overviewAnalysis.businessDescription;
              }
              
              analysisMetadata.enhancedAnalysis = {
                primaryClientTypes: primaryClientTypes.length,
                coreCompanyValues: coreCompanyValues.length,
                currentSoftwareTools: currentSoftwareTools.length,
                confidence: overviewAnalysis.analysisMetadata?.combinedConfidence || 0.75
              };
              
              SharedAnalysisLogger.info('Enhanced array fields extracted successfully', {
                shareToken,
                primaryClientTypes: primaryClientTypes.length,
                coreCompanyValues: coreCompanyValues.length,
                currentSoftwareTools: currentSoftwareTools.length
              });
            }
          } catch (error) {
            SharedAnalysisLogger.warn('Enhanced business array fields analysis failed', { error, shareToken });
            
            // Try fallback to just enhanced array analysis if full orchestrator fails
            try {
              const { EnhancedBusinessAnalysisService } = await import('./enhancedBusinessAnalysisService');
              const enhancedAnalysis = await EnhancedBusinessAnalysisService.analyzeBusinessArrayFields(
                meetingId,
                industryType || 'Professional Services'
              );
              
              if (enhancedAnalysis) {
                primaryClientTypes = enhancedAnalysis.primaryClientTypes || [];
                coreCompanyValues = enhancedAnalysis.coreCompanyValues || [];
                currentSoftwareTools = enhancedAnalysis.currentSoftwareTools || [];
                
                SharedAnalysisLogger.info('Fallback enhanced analysis completed', {
                  shareToken,
                  primaryClientTypes: primaryClientTypes.length,
                  coreCompanyValues: coreCompanyValues.length,
                  currentSoftwareTools: currentSoftwareTools.length
                });
              }
            } catch (fallbackError) {
              SharedAnalysisLogger.warn('Fallback enhanced analysis also failed', { error: fallbackError, shareToken });
            }
          }
        }
        
        // 5. Update submission with pre-analyzed data if we found anything
        if (industryType || businessDescription || primaryClientTypes.length > 0 || 
            coreCompanyValues.length > 0 || currentSoftwareTools.length > 0) {
          // Get current submission to merge aiConfidenceScores
          const currentSubmission = await db
            .select()
            .from(sharedAnalysisWorkflowSubmissions)
            .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken))
            .limit(1);
          
          const existingScores = currentSubmission[0]?.aiConfidenceScores || {};
          const mergedScores = { ...existingScores, ...analysisMetadata };
          
          const updates: any = {
            aiConfidenceScores: mergedScores
          };
          
          if (industryType) {
            updates.industryType = industryType;
          }
          if (businessDescription) {
            updates.businessDescription = businessDescription;
          }
          if (primaryClientTypes.length > 0) {
            updates.primaryClientTypes = primaryClientTypes;
          }
          if (coreCompanyValues.length > 0) {
            updates.coreCompanyValues = coreCompanyValues;
          }
          if (currentSoftwareTools.length > 0) {
            updates.currentSoftwareTools = currentSoftwareTools;
          }
          
          await db
            .update(sharedAnalysisWorkflowSubmissions)
            .set(updates)
            .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken));
            
          SharedAnalysisLogger.info('Pre-analysis results saved', {
            shareToken,
            industryType: !!industryType,
            businessDescription: !!businessDescription,
            primaryClientTypes: primaryClientTypes.length,
            coreCompanyValues: coreCompanyValues.length,
            currentSoftwareTools: currentSoftwareTools.length,
            sources: analysisMetadata.sources
          });
        }
        
      } catch (error) {
        SharedAnalysisLogger.error('Background business pre-analysis failed', error, { shareToken });
      }
    }, 2000); // Start after 2 seconds to not block initialization
  }

  private static buildWorkflowState(submission: any): WorkflowState & { submissionData?: any } {
    const progress: StepProgress[] = [];
    
    for (let step = 1; step <= 6; step++) {
      const stepKey = `step${step}` as keyof typeof submission.stepCompletionStatus;
      const isComplete = submission.stepCompletionStatus?.[stepKey] || false;
      const requiredFields = this.REQUIRED_FIELDS_PER_STEP[step as keyof typeof this.REQUIRED_FIELDS_PER_STEP] || [];
      
      progress.push({
        stepNumber: step,
        isComplete,
        isValid: isComplete, // Simplified for now
        completedAt: isComplete ? submission.lastModifiedAt : undefined,
        fieldsCount: this.countFieldsForStep(submission, step),
        requiredFieldsCount: this.getTotalFieldsForStep(step),
      });
    }

    return {
      currentStep: submission.currentStep,
      totalSteps: 6,
      canProceed: submission.currentStep < 6,
      canGoBack: submission.currentStep > 1,
      progress,
      lastSavedAt: submission.lastModifiedAt,
      sessionId: submission.sessionId,
      // Include submission data for immediate frontend access
      submissionData: {
        shareToken: submission.shareToken,
        aiConfidenceScores: submission.aiConfidenceScores,
        // Mirror prefilled data at top level for easier access
        prefilledFrom: submission.aiConfidenceScores?.prefilledFrom || submission.prefilledFrom,
        prefilledFields: submission.aiConfidenceScores?.prefilledFields || submission.prefilledFields || [],
        fullName: submission.fullName,
        email: submission.email,
        mobile: submission.mobile
      }
    };
  }

  private static countFieldsForStep(submission: any, stepNumber: number): number {
    let count = 0;
    
    if (stepNumber === 1) {
      const fields = ['fullName', 'email', 'mobile', 'birthday', 'passions', 'personality', 'techComfortLevel', 'freeTimeActivities', 'currentReading'];
      count = fields.filter(field => submission[field]).length;
    } else if (stepNumber === 2) {
      const fields = ['website', 'socialPages', 'industryType', 'businessDescription', 'primaryClientTypes', 'coreCompanyValues', 'businessRunningLength', 'currentSoftwareTools'];
      count = fields.filter(field => submission[field]).length;
    } else if (stepNumber === 3) {
      const fields = ['currentChallenges', 'busyImpactData', 'timeAllocationData', 'teamStructureData', 'goals12Months'];
      count = fields.filter(field => submission[field]).length;
    } else if (stepNumber === 4) {
      const fields = ['coreObjectives'];
      count = fields.filter(field => submission[field]).length;
    } else if (stepNumber === 5) {
      const fields = ['keyTasks', 'talentWorkHours', 'talentWorkTimezone'];
      count = fields.filter(field => submission[field]).length;
    }
    
    return count;
  }

  private static getTotalFieldsForStep(stepNumber: number): number {
    if (stepNumber === 1) {
      return 9; // fullName, email, mobile, birthday, passions, personality, techComfortLevel, freeTimeActivities, currentReading
    } else if (stepNumber === 2) {
      return 8; // website, socialPages, industryType, businessDescription, primaryClientTypes, coreCompanyValues, businessRunningLength, currentSoftwareTools
    } else if (stepNumber === 3) {
      // Step 3 has 14 total fields when counting all sub-fields:
      // - currentChallenges (1 array field)
      // - goals12Months (1 array field)
      // - timeAllocation: 4 sub-fields (adminWork, clientWork, businessDevelopment, other)
      // - teamStructure: 3 sub-fields (totalEmployees, roles, others)
      // - busyImpact: 3 sub-fields (quoteResponseTimes, jobUpdateFrequency, customerCommunication)
      // Total: 2 + 4 + 3 + 3 = 12 main fields
      // However, we're keeping it as 5 to count the main field groups for consistency
      return 5; // currentChallenges, busyImpactData, timeAllocationData, teamStructureData, goals12Months
    } else if (stepNumber === 4) {
      return 1; // coreObjectives only
    } else if (stepNumber === 5) {
      return 3; // keyTasks, talentWorkHours, talentWorkTimezone
    } else if (stepNumber === 6) {
      return 0; // Final review step has no fields
    }
    
    return 0;
  }
}