import { eq, desc, and, inArray, sql } from 'drizzle-orm';
import { db } from '../db';
import { 
  fieldVersions, 
  fieldRollbackSessions, 
  sharedAnalysisWorkflowSubmissions,
  analysisShareLinks 
} from '../../shared/schema';
import { v4 as uuidv4 } from 'uuid';
import { FieldVersionControlService } from './fieldVersionControlService';
import { SharedAnalysisLogger } from '../utils/logger';

export interface FieldChange {
  fieldPath: string;
  stepNumber: number;
  fieldName: string;
  oldValue: any;
  newValue: any;
  aiConfidence?: number;
  aiSourceQuotes?: Array<{
    quote: string;
    speaker: string;
    timestamp?: string;
    relevance: number;
  }>;
  changeReason?: string;
}

export interface WorkflowUpdate {
  shareToken: string;
  meetingId: number;
  stepNumber: number;
  changes: FieldChange[];
  changeSource: 'ai-analysis' | 'user-input' | 'auto-save' | 'rollback' | 'import';
  userId?: number;
}

/**
 * Unified Version Control Service - Coordinates field-level and workflow-level versioning
 */
export class UnifiedVersionControlService {
  
  /**
   * Track workflow changes with field-level precision
   */
  static async trackWorkflowChanges(update: WorkflowUpdate): Promise<{
    fieldVersions: any[];
    sessionId: string;
  }> {
    const sessionId = uuidv4();
    const createdVersions: any[] = [];

    try {
      SharedAnalysisLogger.info('Starting unified version tracking', {
        shareToken: update.shareToken,
        stepNumber: update.stepNumber,
        changesCount: update.changes.length,
        sessionId
      });

      // Process each field change
      for (const change of update.changes) {
        // Only track changes where value actually changed
        if (JSON.stringify(change.oldValue) !== JSON.stringify(change.newValue)) {
          const fieldVersion = await FieldVersionControlService.createFieldVersion(
            update.meetingId,
            update.shareToken,
            {
              fieldPath: change.fieldPath,
              stepNumber: change.stepNumber,
              fieldName: change.fieldName,
              fieldValue: change.newValue,
              previousValue: change.oldValue,
              aiConfidence: change.aiConfidence,
              aiSourceQuotes: change.aiSourceQuotes,
              changeDescription: change.changeReason || `${update.changeSource} update`
            },
            update.changeSource,
            this.inferChangeType(update.changeSource, change.oldValue, change.newValue),
            update.userId
          );

          createdVersions.push(fieldVersion);
        }
      }

      // Update the workflow submission's lastModifiedAt
      if (createdVersions.length > 0) {
        await db
          .update(sharedAnalysisWorkflowSubmissions)
          .set({ 
            lastModifiedAt: new Date()
          })
          .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, update.shareToken));
      }

      SharedAnalysisLogger.info('Unified version tracking completed', {
        shareToken: update.shareToken,
        sessionId,
        versionsCreated: createdVersions.length
      });

      return {
        fieldVersions: createdVersions,
        sessionId
      };

    } catch (error) {
      SharedAnalysisLogger.error('Failed to track workflow changes', error, {
        shareToken: update.shareToken,
        sessionId
      });
      throw error;
    }
  }

  /**
   * Rollback specific fields and sync with workflow
   */
  static async rollbackFieldsAndSync(
    shareToken: string,
    rollbackPlan: Array<{
      fieldPath: string;
      targetVersionNumber: number;
    }>,
    description: string,
    userId?: number
  ): Promise<{
    rollbackSessionId: string;
    updatedWorkflow: any;
  }> {
    try {
      // Get meeting ID from share token
      const shareLink = await db
        .select()
        .from(analysisShareLinks)
        .where(eq(analysisShareLinks.shareToken, shareToken))
        .limit(1);

      if (shareLink.length === 0) {
        throw new Error('Share link not found');
      }

      const meetingId = shareLink[0].meetingId;

      // Execute field rollbacks
      const rollbackSessionId = await FieldVersionControlService.rollbackFields(
        meetingId,
        rollbackPlan,
        description,
        shareToken,
        userId
      );

      // Get current state of all fields to sync with workflow
      const currentFieldState = await FieldVersionControlService.getCurrentFieldState(
        meetingId,
        shareToken
      );

      // Build updated workflow data from current field states
      const workflowUpdate: any = {};
      
      for (const [stepNumber, fields] of Object.entries(currentFieldState)) {
        for (const field of fields as any[]) {
          // Map field path to workflow property
          const workflowProperty = this.mapFieldPathToWorkflowProperty(field.fieldPath);
          if (workflowProperty) {
            workflowUpdate[workflowProperty] = field.value;
          }
        }
      }

      // Update workflow submission with rolled back data
      await db
        .update(sharedAnalysisWorkflowSubmissions)
        .set({
          ...workflowUpdate,
          lastModifiedAt: new Date()
        })
        .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken));

      SharedAnalysisLogger.info('Rollback and sync completed', {
        shareToken,
        rollbackSessionId,
        fieldsRolledBack: rollbackPlan.length
      });

      return {
        rollbackSessionId,
        updatedWorkflow: workflowUpdate
      };

    } catch (error) {
      SharedAnalysisLogger.error('Failed to rollback and sync', error, {
        shareToken
      });
      throw error;
    }
  }

  /**
   * Auto-save workflow changes with field tracking
   */
  static async autoSaveWorkflowChanges(
    shareToken: string,
    currentData: any,
    userId?: number
  ): Promise<{ changesMade: number }> {
    try {
      // Get meeting ID and current workflow state
      const shareLink = await db
        .select()
        .from(analysisShareLinks)
        .where(eq(analysisShareLinks.shareToken, shareToken))
        .limit(1);

      if (shareLink.length === 0) {
        throw new Error('Share link not found');
      }

      const meetingId = shareLink[0].meetingId;

      // Get current workflow submission
      const currentSubmission = await db
        .select()
        .from(sharedAnalysisWorkflowSubmissions)
        .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken))
        .limit(1);

      if (currentSubmission.length === 0) {
        throw new Error('Workflow submission not found');
      }

      const previousData = currentSubmission[0];
      
      // Detect field changes
      const changes = this.detectFieldChanges(previousData, currentData);

      if (changes.length === 0) {
        return { changesMade: 0 };
      }

      // Track changes using unified system
      const result = await this.trackWorkflowChanges({
        shareToken,
        meetingId,
        stepNumber: currentData.currentStep || 1,
        changes,
        changeSource: 'auto-save',
        userId
      });

      SharedAnalysisLogger.info('Auto-save completed with field tracking', {
        shareToken,
        changesMade: result.fieldVersions.length,
        sessionId: result.sessionId
      });

      return { changesMade: result.fieldVersions.length };

    } catch (error) {
      SharedAnalysisLogger.error('Failed to auto-save with field tracking', error, {
        shareToken
      });
      throw error;
    }
  }

  // Helper methods
  private static inferChangeType(
    changeSource: string,
    oldValue: any,
    newValue: any
  ): 'initial' | 'ai-generated' | 'user-edited' | 'rollback' | 'auto-corrected' {
    if (oldValue === null || oldValue === undefined) return 'initial';
    if (changeSource === 'ai-analysis') return 'ai-generated';
    if (changeSource === 'rollback') return 'rollback';
    return 'user-edited';
  }

  private static mapFieldPathToWorkflowProperty(fieldPath: string): string | null {
    const mappings: Record<string, string> = {
      'personalProfile.fullName': 'fullName',
      'personalProfile.email': 'email',
      'personalProfile.mobile': 'mobile',
      'personalProfile.passions': 'passions',
      'personalProfile.personality': 'personality',
      'businessCore.website': 'website',
      'businessCore.industryType': 'industryType',
      'businessCore.businessDescription': 'businessDescription',
      'businessCore.primaryClientTypes': 'primaryClientTypes',
      'businessCore.coreCompanyValues': 'coreCompanyValues',
      'operationalInsights.currentChallenges': 'currentChallenges',
      'operationalInsights.goalsNext12Months': 'goalsNext12Months',
      'roleObjectives.coreObjectives': 'coreObjectives',
      'roleObjectives.keyTasks': 'keyTasks',
    };

    return mappings[fieldPath] || null;
  }

  private static detectFieldChanges(previousData: any, currentData: any): FieldChange[] {
    const changes: FieldChange[] = [];

    // Define field mappings with their step numbers
    const fieldMappings = [
      // Step 1 fields
      { key: 'fullName', path: 'personalProfile.fullName', step: 1, name: 'Full Name' },
      { key: 'email', path: 'personalProfile.email', step: 1, name: 'Email' },
      { key: 'mobile', path: 'personalProfile.mobile', step: 1, name: 'Mobile' },
      { key: 'passions', path: 'personalProfile.passions', step: 1, name: 'Passions' },
      { key: 'personality', path: 'personalProfile.personality', step: 1, name: 'Personality' },
      
      // Step 2 fields
      { key: 'website', path: 'businessCore.website', step: 2, name: 'Website' },
      { key: 'industryType', path: 'businessCore.industryType', step: 2, name: 'Industry Type' },
      { key: 'businessDescription', path: 'businessCore.businessDescription', step: 2, name: 'Business Description' },
      
      // Step 3 fields
      { key: 'currentChallenges', path: 'operationalInsights.currentChallenges', step: 3, name: 'Current Challenges' },
      { key: 'goalsNext12Months', path: 'operationalInsights.goalsNext12Months', step: 3, name: '12-Month Goals' },
      
      // Step 4 fields
      { key: 'coreObjectives', path: 'roleObjectives.coreObjectives', step: 4, name: 'Core Objectives' },
      { key: 'keyTasks', path: 'roleObjectives.keyTasks', step: 4, name: 'Key Tasks' },
    ];

    for (const mapping of fieldMappings) {
      const oldValue = previousData[mapping.key];
      const newValue = currentData[mapping.key];

      if (JSON.stringify(oldValue) !== JSON.stringify(newValue)) {
        changes.push({
          fieldPath: mapping.path,
          stepNumber: mapping.step,
          fieldName: mapping.name,
          oldValue,
          newValue,
          changeReason: 'Workflow field update'
        });
      }
    }

    return changes;
  }
}