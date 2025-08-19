import express from 'express';
import { requireAuth } from '../auth';
import { db } from '../db';
import { fieldVersions, analysisShareLinks } from '../../shared/schema';
import { eq, desc, and } from 'drizzle-orm';

const router = express.Router();

// Get field version history for a specific field (public endpoint for shared pages)
router.get('/:shareToken/:fieldPath/history', async (req, res) => {
  try {
    const { shareToken, fieldPath } = req.params;
    console.log(`🔍 Fetching field history for ${fieldPath} in ${shareToken}`);
    
    // Validate share token exists
    const shareLink = await db
      .select()
      .from(analysisShareLinks)
      .where(eq(analysisShareLinks.shareToken, shareToken))
      .limit(1);
    
    if (shareLink.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Invalid or expired share token'
      });
    }
    
    // Decode field path to handle special characters
    const decodedFieldPath = decodeURIComponent(fieldPath);
    
    // Query field versions directly using the database connection
    const history = await db
      .select()
      .from(fieldVersions)
      .where(
        and(
          eq(fieldVersions.shareToken, shareToken),
          eq(fieldVersions.fieldPath, decodedFieldPath)
        )
      )
      .orderBy(desc(fieldVersions.versionNumber));
    
    console.log(`📋 Found ${history.length} versions for ${decodedFieldPath}`);
    
    res.json({
      success: true,
      fieldPath: decodedFieldPath,
      shareToken,
      history: history.map(v => ({
        id: v.id,
        versionNumber: v.versionNumber,
        fieldValue: v.fieldValue,
        previousValue: v.previousValue,
        changeSource: v.changeSource,
        changeDescription: v.changeDescription,
        aiConfidence: v.aiConfidence,
        aiSourceQuotes: v.aiSourceQuotes,
        createdAt: v.createdAt,
        isActive: v.isActive
      }))
    });
    
  } catch (error) {
    console.error('❌ Failed to get field history:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get field history',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Rollback to a specific version (public endpoint for shared pages)
router.post('/:shareToken/:fieldPath/rollback/:versionNumber', async (req, res) => {
  try {
    const { shareToken, fieldPath, versionNumber } = req.params;
    
    // Validate share token exists
    const shareLink = await db
      .select()
      .from(analysisShareLinks)
      .where(eq(analysisShareLinks.shareToken, shareToken))
      .limit(1);
    
    if (shareLink.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Invalid or expired share token'
      });
    }
    
    const decodedFieldPath = decodeURIComponent(fieldPath);
    const targetVersion = parseInt(versionNumber);
    
    console.log(`🔄 Rolling back ${decodedFieldPath} to version ${targetVersion} in ${shareToken}`);
    
    // Find the target version
    const targetVersionRecord = await db
      .select()
      .from(fieldVersions)
      .where(
        and(
          eq(fieldVersions.shareToken, shareToken),
          eq(fieldVersions.fieldPath, decodedFieldPath),
          eq(fieldVersions.versionNumber, targetVersion)
        )
      )
      .limit(1);
    
    if (targetVersionRecord.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Version not found'
      });
    }
    
    const targetRecord = targetVersionRecord[0];
    
    // Get current active version
    const currentVersions = await db
      .select()
      .from(fieldVersions)
      .where(
        and(
          eq(fieldVersions.shareToken, shareToken),
          eq(fieldVersions.fieldPath, decodedFieldPath),
          eq(fieldVersions.isActive, true)
        )
      );
    
    // Deactivate current active version
    if (currentVersions.length > 0) {
      await db
        .update(fieldVersions)
        .set({ isActive: false })
        .where(eq(fieldVersions.id, currentVersions[0].id));
    }
    
    // Get next version number
    const allVersions = await db
      .select()
      .from(fieldVersions)
      .where(
        and(
          eq(fieldVersions.shareToken, shareToken),
          eq(fieldVersions.fieldPath, decodedFieldPath)
        )
      )
      .orderBy(desc(fieldVersions.versionNumber));
    
    const nextVersionNumber = allVersions.length > 0 ? allVersions[0].versionNumber + 1 : 1;
    
    // Create new version with restored content
    const newVersion = await db
      .insert(fieldVersions)
      .values({
        meetingId: targetRecord.meetingId,
        shareToken: shareToken,
        fieldPath: decodedFieldPath,
        stepNumber: targetRecord.stepNumber,
        versionNumber: nextVersionNumber,
        globalVersionNumber: targetRecord.globalVersionNumber,
        fieldName: targetRecord.fieldName,
        fieldValue: targetRecord.fieldValue,
        previousValue: currentVersions[0]?.fieldValue || null,
        changeType: 'rollback',
        changeSource: 'rollback',
        changeDescription: `Restored to version ${targetVersion}`,
        aiConfidence: targetRecord.aiConfidence,
        aiSourceQuotes: targetRecord.aiSourceQuotes,
        createdAt: new Date(),
        isActive: true
      })
      .returning();
    
    console.log(`✅ Successfully rolled back ${decodedFieldPath} to version ${targetVersion} (new version: ${nextVersionNumber})`);
    
    res.json({
      success: true,
      message: `Successfully rolled back to version ${targetVersion}`,
      newVersion: newVersion[0],
      restoredContent: targetRecord.fieldValue
    });
    
  } catch (error) {
    console.error('❌ Failed to rollback field version:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to rollback field version',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export default router;