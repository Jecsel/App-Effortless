import { drizzle } from 'drizzle-orm/neon-serverless';
import { neon } from '@neondatabase/serverless';
import { fieldVersions, fieldRollbackSessions, fieldComparisons, sharedAnalysisWorkflowSubmissions } from '../../shared/schema';
import { eq, desc, and, inArray } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';

// Initialize database connection
const sql = neon(process.env.DATABASE_URL!);
const db = drizzle(sql);

export interface FieldVersionData {
  fieldPath: string;
  stepNumber: number;
  fieldName: string;
  fieldValue: any;
  previousValue?: any;
  aiConfidence?: number;
  aiSourceQuotes?: Array<{
    quote: string;
    speaker: string;
    timestamp?: string;
    relevance: number;
  }>;
  changeDescription?: string;
}

export interface RollbackSession {
  sessionId: string;
  description: string;
  fields: Array<{
    fieldPath: string;
    targetVersionId: number;
  }>;
  confirmationRequired: boolean;
}

export class FieldVersionControlService {
  
  /**
   * Create a new field version
   */
  static async createFieldVersion(
    meetingId: number,
    shareToken: string | null,
    fieldData: FieldVersionData,
    changeSource: 'ai-analysis' | 'user-input' | 'auto-save' | 'rollback' | 'import',
    changeType: 'initial' | 'ai-generated' | 'user-edited' | 'rollback' | 'auto-corrected' = 'user-edited',
    userId?: number
  ) {
    try {
      // Get current version number for this specific field
      const currentVersion = await db
        .select()
        .from(fieldVersions)
        .where(
          and(
            shareToken ? eq(fieldVersions.shareToken, shareToken) : eq(fieldVersions.meetingId, meetingId),
            eq(fieldVersions.fieldPath, fieldData.fieldPath),
            eq(fieldVersions.isActive, true)
          )
        )
        .limit(1);

      // Get global version number (across all fields)
      const globalVersion = await db
        .select({ globalVersionNumber: fieldVersions.globalVersionNumber })
        .from(fieldVersions)
        .where(
          shareToken ? eq(fieldVersions.shareToken, shareToken) : eq(fieldVersions.meetingId, meetingId)
        )
        .orderBy(desc(fieldVersions.globalVersionNumber))
        .limit(1);

      const nextVersionNumber = currentVersion.length > 0 ? currentVersion[0].versionNumber + 1 : 1;
      const nextGlobalVersion = globalVersion.length > 0 ? globalVersion[0].globalVersionNumber + 1 : 1;

      // Mark current version as inactive if it exists
      if (currentVersion.length > 0) {
        await db
          .update(fieldVersions)
          .set({ isActive: false })
          .where(eq(fieldVersions.id, currentVersion[0].id));
      }

      // Create new field version
      const newVersion = await db
        .insert(fieldVersions)
        .values({
          meetingId,
          shareToken,
          fieldPath: fieldData.fieldPath,
          stepNumber: fieldData.stepNumber,
          fieldName: fieldData.fieldName,
          versionNumber: nextVersionNumber,
          globalVersionNumber: nextGlobalVersion,
          fieldValue: fieldData.fieldValue,
          previousValue: currentVersion.length > 0 ? currentVersion[0].fieldValue : null,
          changeType,
          changeSource,
          changeDescription: fieldData.changeDescription,
          aiConfidence: fieldData.aiConfidence,
          aiModel: changeSource === 'ai-analysis' ? 'claude-sonnet-4-20250514' : null,
          aiSourceQuotes: fieldData.aiSourceQuotes,
          isActive: true,
          createdBy: userId,
        })
        .returning();

      console.log(`📝 Created field version for ${fieldData.fieldPath} (v${nextVersionNumber}, global v${nextGlobalVersion})`);
      return newVersion[0];

    } catch (error) {
      console.error('❌ Failed to create field version:', error);
      throw error;
    }
  }

  /**
   * Get version history for a specific field
   */
  static async getFieldHistory(
    meetingId: number,
    fieldPath: string,
    shareToken?: string,
    limit: number = 50
  ) {
    try {
      const versions = await db
        .select()
        .from(fieldVersions)
        .where(
          and(
            shareToken ? eq(fieldVersions.shareToken, shareToken) : eq(fieldVersions.meetingId, meetingId),
            eq(fieldVersions.fieldPath, fieldPath)
          )
        )
        .orderBy(desc(fieldVersions.versionNumber))
        .limit(limit);

      return versions;
    } catch (error) {
      console.error('❌ Failed to get field history:', error);
      throw error;
    }
  }

  /**
   * Get all field versions for a specific timestamp/global version
   */
  static async getSnapshotAtVersion(
    meetingId: number,
    globalVersionNumber: number,
    shareToken?: string
  ) {
    try {
      // Get the latest version of each field at or before the target global version
      const snapshot = await db
        .select()
        .from(fieldVersions)
        .where(
          and(
            shareToken ? eq(fieldVersions.shareToken, shareToken) : eq(fieldVersions.meetingId, meetingId),
            // Get versions at or before the target global version
          )
        )
        .orderBy(desc(fieldVersions.globalVersionNumber));

      // Group by field path and take the latest version for each field
      const fieldMap = new Map();
      snapshot.forEach(version => {
        if (version.globalVersionNumber <= globalVersionNumber && !fieldMap.has(version.fieldPath)) {
          fieldMap.set(version.fieldPath, version);
        }
      });

      return Array.from(fieldMap.values());
    } catch (error) {
      console.error('❌ Failed to get snapshot:', error);
      throw error;
    }
  }

  /**
   * Rollback a specific field to a previous version
   */
  static async rollbackField(
    meetingId: number,
    fieldPath: string,
    targetVersionNumber: number,
    shareToken?: string,
    userId?: number
  ) {
    try {
      // Get the target version
      const targetVersion = await db
        .select()
        .from(fieldVersions)
        .where(
          and(
            shareToken ? eq(fieldVersions.shareToken, shareToken) : eq(fieldVersions.meetingId, meetingId),
            eq(fieldVersions.fieldPath, fieldPath),
            eq(fieldVersions.versionNumber, targetVersionNumber)
          )
        )
        .limit(1);

      if (targetVersion.length === 0) {
        throw new Error(`Version ${targetVersionNumber} not found for field ${fieldPath}`);
      }

      // Create new version with rollback data
      await this.createFieldVersion(
        meetingId,
        shareToken,
        {
          fieldPath,
          stepNumber: targetVersion[0].stepNumber,
          fieldName: targetVersion[0].fieldName,
          fieldValue: targetVersion[0].fieldValue,
          changeDescription: `Rolled back to version ${targetVersionNumber}`
        },
        'rollback',
        'rollback',
        userId
      );

      console.log(`🔄 Rolled back ${fieldPath} to version ${targetVersionNumber}`);
      return targetVersion[0];

    } catch (error) {
      console.error('❌ Failed to rollback field:', error);
      throw error;
    }
  }

  /**
   * Bulk rollback multiple fields
   */
  static async rollbackFields(
    meetingId: number,
    rollbackPlan: Array<{
      fieldPath: string;
      targetVersionNumber: number;
    }>,
    description: string,
    shareToken?: string,
    userId?: number
  ) {
    try {
      const sessionId = uuidv4();
      const affectedFields = [];

      // Execute rollbacks for each field
      for (const plan of rollbackPlan) {
        const rolledBack = await this.rollbackField(
          meetingId,
          plan.fieldPath,
          plan.targetVersionNumber,
          shareToken,
          userId
        );

        affectedFields.push({
          fieldPath: plan.fieldPath,
          fromVersionId: 0, // Current version (will be set properly)
          toVersionId: rolledBack.id,
          fieldName: rolledBack.fieldName
        });
      }

      // Create rollback session record
      await db
        .insert(fieldRollbackSessions)
        .values({
          meetingId,
          shareToken,
          sessionId,
          rollbackDescription: description,
          rollbackType: rollbackPlan.length === 1 ? 'single-field' : 'bulk-rollback',
          affectedFields,
          totalFieldsAffected: rollbackPlan.length,
          userConfirmed: true,
          executedBy: userId
        });

      console.log(`🔄 Completed bulk rollback session ${sessionId} affecting ${rollbackPlan.length} fields`);
      return sessionId;

    } catch (error) {
      console.error('❌ Failed to execute bulk rollback:', error);
      throw error;
    }
  }

  /**
   * Compare two field versions
   */
  static async compareFieldVersions(
    fieldVersionId1: number,
    fieldVersionId2: number
  ) {
    try {
      const [version1, version2] = await Promise.all([
        db.select().from(fieldVersions).where(eq(fieldVersions.id, fieldVersionId1)).limit(1),
        db.select().from(fieldVersions).where(eq(fieldVersions.id, fieldVersionId2)).limit(1)
      ]);

      if (version1.length === 0 || version2.length === 0) {
        throw new Error('One or both field versions not found');
      }

      const v1 = version1[0];
      const v2 = version2[0];

      // Calculate changes
      const comparison = {
        fieldPath: v1.fieldPath,
        fieldName: v1.fieldName,
        fromVersion: v1.versionNumber,
        toVersion: v2.versionNumber,
        changeType: this.determineChangeType(v1.fieldValue, v2.fieldValue),
        valueChanged: JSON.stringify(v1.fieldValue) !== JSON.stringify(v2.fieldValue),
        confidenceChange: (v2.aiConfidence || 0) - (v1.aiConfidence || 0),
        evidenceChange: (v2.aiSourceQuotes?.length || 0) - (v1.aiSourceQuotes?.length || 0),
        changeIntensity: this.calculateChangeIntensity(v1, v2),
        impactScore: this.calculateImpactScore(v1, v2),
        oldValue: v1.fieldValue,
        newValue: v2.fieldValue,
        oldConfidence: v1.aiConfidence,
        newConfidence: v2.aiConfidence,
        oldEvidence: v1.aiSourceQuotes,
        newEvidence: v2.aiSourceQuotes
      };

      return comparison;

    } catch (error) {
      console.error('❌ Failed to compare field versions:', error);
      throw error;
    }
  }

  /**
   * Get current state of all fields
   */
  static async getCurrentFieldState(meetingId: number, shareToken?: string) {
    try {
      const currentFields = await db
        .select()
        .from(fieldVersions)
        .where(
          and(
            shareToken ? eq(fieldVersions.shareToken, shareToken) : eq(fieldVersions.meetingId, meetingId),
            eq(fieldVersions.isActive, true)
          )
        )
        .orderBy(fieldVersions.stepNumber, fieldVersions.fieldPath);

      // Group by step for easier UI consumption
      const stepGroups: Record<number, any[]> = {};
      currentFields.forEach(field => {
        if (!stepGroups[field.stepNumber]) {
          stepGroups[field.stepNumber] = [];
        }
        stepGroups[field.stepNumber].push({
          fieldPath: field.fieldPath,
          fieldName: field.fieldName,
          value: field.fieldValue,
          confidence: field.aiConfidence,
          evidence: field.aiSourceQuotes,
          versionNumber: field.versionNumber,
          lastChanged: field.createdAt,
          changeSource: field.changeSource,
          qualityScore: field.qualityScore
        });
      });

      return stepGroups;

    } catch (error) {
      console.error('❌ Failed to get current field state:', error);
      throw error;
    }
  }

  /**
   * Auto-save field changes (batched to reduce database calls)
   */
  static async autoSaveFields(
    meetingId: number,
    shareToken: string | null,
    fieldChanges: FieldVersionData[],
    userId?: number
  ) {
    try {
      const savedFields = [];

      for (const fieldData of fieldChanges) {
        // Only save if there are actual changes
        const currentVersion = await db
          .select()
          .from(fieldVersions)
          .where(
            and(
              shareToken ? eq(fieldVersions.shareToken, shareToken) : eq(fieldVersions.meetingId, meetingId),
              eq(fieldVersions.fieldPath, fieldData.fieldPath),
              eq(fieldVersions.isActive, true)
            )
          )
          .limit(1);

        const hasChanges = currentVersion.length === 0 || 
          JSON.stringify(currentVersion[0].fieldValue) !== JSON.stringify(fieldData.fieldValue);

        if (hasChanges) {
          const saved = await this.createFieldVersion(
            meetingId,
            shareToken,
            fieldData,
            'auto-save',
            currentVersion.length === 0 ? 'initial' : 'user-edited',
            userId
          );
          savedFields.push(saved);
        }
      }

      if (savedFields.length > 0) {
        console.log(`💾 Auto-saved ${savedFields.length} field changes`);
      }

      return savedFields;

    } catch (error) {
      console.error('❌ Failed to auto-save fields:', error);
      throw error;
    }
  }

  // Helper methods
  private static determineChangeType(oldValue: any, newValue: any): string {
    if (oldValue === null || oldValue === undefined) return 'added';
    if (newValue === null || newValue === undefined) return 'removed';
    return 'modified';
  }

  private static calculateChangeIntensity(v1: any, v2: any): 'minor' | 'moderate' | 'major' | 'critical' {
    const confidenceChange = Math.abs((v2.aiConfidence || 0) - (v1.aiConfidence || 0));
    const valueChange = JSON.stringify(v1.fieldValue) !== JSON.stringify(v2.fieldValue);

    if (!valueChange && confidenceChange < 0.1) return 'minor';
    if (confidenceChange < 0.3) return 'moderate';
    if (confidenceChange < 0.5) return 'major';
    return 'critical';
  }

  private static calculateImpactScore(v1: any, v2: any): number {
    let score = 0;

    // Value change impact
    if (JSON.stringify(v1.fieldValue) !== JSON.stringify(v2.fieldValue)) {
      score += 0.5;
    }

    // Confidence change impact
    const confidenceChange = Math.abs((v2.aiConfidence || 0) - (v1.aiConfidence || 0));
    score += confidenceChange * 0.3;

    // Evidence change impact
    const evidenceChange = Math.abs((v2.aiSourceQuotes?.length || 0) - (v1.aiSourceQuotes?.length || 0));
    score += Math.min(evidenceChange * 0.1, 0.2);

    return Math.min(score, 1.0);
  }
}