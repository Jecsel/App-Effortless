import { drizzle } from 'drizzle-orm/neon-serverless';
import { neon } from '@neondatabase/serverless';

// Initialize database connection
const sql = neon(process.env.DATABASE_URL!);
const db = drizzle(sql);
import { analysisVersions, versionComparisons, sharedAnalysisWorkflowSubmissions } from '../../shared/schema';
import { eq, desc, and } from 'drizzle-orm';

export interface VersionSnapshot {
  personalProfile?: Record<string, any>;
  businessCore?: Record<string, any>;
  operationalInsights?: Record<string, any>;
  roleObjectives?: Record<string, any>;
  analysisMetadata?: {
    aiModel?: string;
    promptVersions?: Record<string, string>;
    processingDuration?: number;
    overallConfidence?: number;
    sourcesUsed?: string[];
  };
}

export interface VersionChangeDetail {
  fieldPath: string;
  oldValue: any;
  newValue: any;
  changeType: 'added' | 'modified' | 'removed';
  confidenceChange?: number;
}

export class AnalysisVersionControlService {
  /**
   * Create a new version snapshot of the current analysis state
   */
  static async createVersion(
    meetingId: number,
    shareToken: string | null,
    analysisData: VersionSnapshot,
    changeSource: 'auto-save' | 'ai-analysis' | 'user-edit' | 'rollback',
    changeDescription?: string,
    userId?: number
  ) {
    try {
      // Get the current highest version number for this analysis
      const latestVersion = await db
        .select({ versionNumber: analysisVersions.versionNumber })
        .from(analysisVersions)
        .where(
          shareToken 
            ? eq(analysisVersions.shareToken, shareToken)
            : eq(analysisVersions.meetingId, meetingId)
        )
        .orderBy(desc(analysisVersions.versionNumber))
        .limit(1);

      const nextVersionNumber = latestVersion.length > 0 ? latestVersion[0].versionNumber + 1 : 1;

      // Mark all previous versions as inactive for this analysis
      await db
        .update(analysisVersions)
        .set({ isActive: false })
        .where(
          shareToken 
            ? eq(analysisVersions.shareToken, shareToken)
            : eq(analysisVersions.meetingId, meetingId)
        );

      // Extract AI metadata if available
      const aiPromptVersions: Record<string, string> = {};
      const confidenceScores: Record<string, number> = {};
      
      // Collect AI confidence scores from each step
      if (analysisData.personalProfile?.aiConfidenceScores) {
        Object.assign(confidenceScores, analysisData.personalProfile.aiConfidenceScores);
      }
      if (analysisData.businessCore?.aiConfidenceScores) {
        Object.assign(confidenceScores, analysisData.businessCore.aiConfidenceScores);
      }
      if (analysisData.operationalInsights?.aiConfidenceScores) {
        Object.assign(confidenceScores, analysisData.operationalInsights.aiConfidenceScores);
      }
      if (analysisData.roleObjectives?.aiConfidenceScores) {
        Object.assign(confidenceScores, analysisData.roleObjectives.aiConfidenceScores);
      }

      // Create new version
      const newVersion = await db
        .insert(analysisVersions)
        .values({
          meetingId,
          shareToken,
          versionNumber: nextVersionNumber,
          versionTag: changeSource,
          analysisData,
          changeDescription,
          changeSource,
          previousVersionId: latestVersion.length > 0 ? latestVersion[0].versionNumber : undefined,
          isActive: true,
          aiPromptVersions,
          aiModelVersion: analysisData.analysisMetadata?.aiModel || 'claude-sonnet-4-20250514',
          confidenceScores,
          createdBy: userId
        })
        .returning();

      console.log(`📝 Created analysis version ${nextVersionNumber} for ${shareToken ? `share token ${shareToken}` : `meeting ${meetingId}`}`);
      return newVersion[0];

    } catch (error) {
      console.error('❌ Failed to create analysis version:', error);
      throw error;
    }
  }

  /**
   * Get version history for an analysis
   */
  static async getVersionHistory(meetingId: number, shareToken?: string) {
    try {
      const versions = await db
        .select()
        .from(analysisVersions)
        .where(
          shareToken 
            ? eq(analysisVersions.shareToken, shareToken)
            : eq(analysisVersions.meetingId, meetingId)
        )
        .orderBy(desc(analysisVersions.versionNumber));

      return versions;
    } catch (error) {
      console.error('❌ Failed to get version history:', error);
      throw error;
    }
  }

  /**
   * Get a specific version by version number
   */
  static async getVersion(meetingId: number, versionNumber: number, shareToken?: string) {
    try {
      const version = await db
        .select()
        .from(analysisVersions)
        .where(
          and(
            shareToken 
              ? eq(analysisVersions.shareToken, shareToken)
              : eq(analysisVersions.meetingId, meetingId),
            eq(analysisVersions.versionNumber, versionNumber)
          )
        )
        .limit(1);

      return version.length > 0 ? version[0] : null;
    } catch (error) {
      console.error('❌ Failed to get version:', error);
      throw error;
    }
  }

  /**
   * Rollback analysis to a specific version
   */
  static async rollbackToVersion(
    meetingId: number,
    targetVersionNumber: number,
    shareToken?: string,
    userId?: number
  ) {
    try {
      // Get the target version
      const targetVersion = await this.getVersion(meetingId, targetVersionNumber, shareToken);
      if (!targetVersion) {
        throw new Error(`Version ${targetVersionNumber} not found`);
      }

      // Update the current workflow submission with the rollback data
      if (shareToken) {
        await db
          .update(sharedAnalysisWorkflowSubmissions)
          .set({
            // Step 1: Personal Profile
            fullName: targetVersion.analysisData.personalProfile?.fullName,
            email: targetVersion.analysisData.personalProfile?.email,
            mobile: targetVersion.analysisData.personalProfile?.mobile,
            birthday: targetVersion.analysisData.personalProfile?.birthday,
            passions: targetVersion.analysisData.personalProfile?.passions,
            personality: targetVersion.analysisData.personalProfile?.personality,
            techComfortLevel: targetVersion.analysisData.personalProfile?.techComfortLevel,
            freeTimeActivities: targetVersion.analysisData.personalProfile?.freeTimeActivities,
            currentReading: targetVersion.analysisData.personalProfile?.currentReading,
            
            // Step 2: Business Core
            website: targetVersion.analysisData.businessCore?.website,
            socialPages: targetVersion.analysisData.businessCore?.socialPages,
            industryType: targetVersion.analysisData.businessCore?.industryType,
            businessDescription: targetVersion.analysisData.businessCore?.businessDescription,
            primaryClientTypes: targetVersion.analysisData.businessCore?.primaryClientTypes,
            coreCompanyValues: targetVersion.analysisData.businessCore?.coreCompanyValues,
            businessRunningLength: targetVersion.analysisData.businessCore?.businessRunningLength,
            currentSoftwareTools: targetVersion.analysisData.businessCore?.currentSoftwareTools,
            
            // Step 3: Operational Insights
            currentChallenges: targetVersion.analysisData.operationalInsights?.currentChallenges,
            busyImpactData: targetVersion.analysisData.operationalInsights?.busyImpactData,
            timeAllocationData: targetVersion.analysisData.operationalInsights?.timeAllocationData,
            overwhelmStressData: targetVersion.analysisData.operationalInsights?.overwhelmStressData,
            goalsNext12Months: targetVersion.analysisData.operationalInsights?.goalsNext12Months,
            
            // Step 4: Role Objectives
            coreObjectives: targetVersion.analysisData.roleObjectives?.coreObjectives,
            keyTasks: targetVersion.analysisData.roleObjectives?.keyTasks,
            talentWorkHours: targetVersion.analysisData.roleObjectives?.talentWorkHours,
            talentWorkTimezone: targetVersion.analysisData.roleObjectives?.talentWorkTimezone,
          })
          .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken));
      }

      // Create a new rollback version
      await this.createVersion(
        meetingId,
        shareToken,
        targetVersion.analysisData as VersionSnapshot,
        'rollback',
        `Rolled back to version ${targetVersionNumber}`,
        userId
      );

      console.log(`🔄 Successfully rolled back to version ${targetVersionNumber} for ${shareToken ? `share token ${shareToken}` : `meeting ${meetingId}`}`);
      return targetVersion;

    } catch (error) {
      console.error('❌ Failed to rollback to version:', error);
      throw error;
    }
  }

  /**
   * Compare two versions and generate detailed change report
   */
  static async compareVersions(
    meetingId: number,
    fromVersionNumber: number,
    toVersionNumber: number,
    shareToken?: string
  ) {
    try {
      const [fromVersion, toVersion] = await Promise.all([
        this.getVersion(meetingId, fromVersionNumber, shareToken),
        this.getVersion(meetingId, toVersionNumber, shareToken)
      ]);

      if (!fromVersion || !toVersion) {
        throw new Error('One or both versions not found');
      }

      const changes = this.detectChanges(fromVersion.analysisData, toVersion.analysisData);

      // Store comparison for future reference
      await db.insert(versionComparisons).values({
        fromVersionId: fromVersion.id,
        toVersionId: toVersion.id,
        changedFields: changes,
        totalChanges: changes.length,
        significantChanges: changes.filter(c => c.confidenceChange && Math.abs(c.confidenceChange) > 0.1).length,
        overallImpactScore: this.calculateImpactScore(changes)
      });

      return {
        fromVersion,
        toVersion,
        changes,
        summary: {
          totalChanges: changes.length,
          significantChanges: changes.filter(c => c.confidenceChange && Math.abs(c.confidenceChange) > 0.1).length,
          impactScore: this.calculateImpactScore(changes)
        }
      };

    } catch (error) {
      console.error('❌ Failed to compare versions:', error);
      throw error;
    }
  }

  /**
   * Detect changes between two version snapshots
   */
  private static detectChanges(oldData: any, newData: any, basePath = ''): VersionChangeDetail[] {
    const changes: VersionChangeDetail[] = [];

    const allKeys = [...new Set([...Object.keys(oldData || {}), ...Object.keys(newData || {})])];

    for (const key of allKeys) {
      const fieldPath = basePath ? `${basePath}.${key}` : key;
      const oldValue = oldData?.[key];
      const newValue = newData?.[key];

      if (oldValue === undefined && newValue !== undefined) {
        changes.push({
          fieldPath,
          oldValue: null,
          newValue,
          changeType: 'added'
        });
      } else if (oldValue !== undefined && newValue === undefined) {
        changes.push({
          fieldPath,
          oldValue,
          newValue: null,
          changeType: 'removed'
        });
      } else if (typeof oldValue === 'object' && typeof newValue === 'object' && 
                 oldValue !== null && newValue !== null &&
                 !Array.isArray(oldValue) && !Array.isArray(newValue)) {
        // Recursively check nested objects
        changes.push(...this.detectChanges(oldValue, newValue, fieldPath));
      } else if (JSON.stringify(oldValue) !== JSON.stringify(newValue)) {
        changes.push({
          fieldPath,
          oldValue,
          newValue,
          changeType: 'modified'
        });
      }
    }

    return changes;
  }

  /**
   * Calculate overall impact score of changes
   */
  private static calculateImpactScore(changes: VersionChangeDetail[]): number {
    if (changes.length === 0) return 0;

    let totalWeight = 0;
    let weightedScore = 0;

    for (const change of changes) {
      let weight = 1;

      // Give more weight to significant fields
      if (change.fieldPath.includes('personality') || 
          change.fieldPath.includes('passions') || 
          change.fieldPath.includes('coreObjectives')) {
        weight = 3;
      } else if (change.fieldPath.includes('businessDescription') || 
                 change.fieldPath.includes('currentChallenges')) {
        weight = 2;
      }

      // Factor in confidence changes
      if (change.confidenceChange) {
        weight *= (1 + Math.abs(change.confidenceChange));
      }

      totalWeight += weight;
      weightedScore += weight * (change.changeType === 'modified' ? 0.7 : 1);
    }

    return Math.min(1, weightedScore / Math.max(1, totalWeight));
  }

  /**
   * Auto-save current analysis state (called during form interactions)
   */
  static async autoSave(meetingId: number, shareToken: string, currentData: VersionSnapshot, userId?: number) {
    // Only create auto-save versions periodically to avoid too many versions
    const lastVersion = await db
      .select()
      .from(analysisVersions)
      .where(eq(analysisVersions.shareToken, shareToken))
      .orderBy(desc(analysisVersions.createdAt))
      .limit(1);

    // Only auto-save if it's been more than 5 minutes since last save or if this is the first save
    const shouldSave = lastVersion.length === 0 || 
      (new Date().getTime() - new Date(lastVersion[0].createdAt).getTime() > 5 * 60 * 1000);

    if (shouldSave) {
      return await this.createVersion(
        meetingId,
        shareToken,
        currentData,
        'auto-save',
        'Automatic save',
        userId
      );
    }

    return null;
  }

  /**
   * Get the current active version
   */
  static async getCurrentVersion(meetingId: number, shareToken?: string) {
    try {
      const currentVersion = await db
        .select()
        .from(analysisVersions)
        .where(
          and(
            shareToken 
              ? eq(analysisVersions.shareToken, shareToken)
              : eq(analysisVersions.meetingId, meetingId),
            eq(analysisVersions.isActive, true)
          )
        )
        .limit(1);

      return currentVersion.length > 0 ? currentVersion[0] : null;
    } catch (error) {
      console.error('❌ Failed to get current version:', error);
      throw error;
    }
  }
}