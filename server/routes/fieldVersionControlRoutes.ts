import { Router } from 'express';
import { FieldVersionControlService } from '../services/fieldVersionControlService';
import { drizzle } from 'drizzle-orm/neon-serverless';
import { neon } from '@neondatabase/serverless';
import { analysisShareLinks, fieldVersions } from '../../shared/schema';
import { eq, and, desc } from 'drizzle-orm';

// Initialize database connection
const sql = neon(process.env.DATABASE_URL!);
const db = drizzle(sql);

const router = Router();

/**
 * Get field history for a specific field
 * GET /api/field-version/:token/:fieldPath/history
 */
router.get('/:token/:fieldPath/history', async (req, res) => {
  try {
    const { token, fieldPath } = req.params;
    const limit = parseInt(req.query.limit as string) || 50;

    // Get meeting ID from share token
    const shareLink = await db
      .select()
      .from(analysisShareLinks)
      .where(eq(analysisShareLinks.shareToken, token))
      .limit(1);

    if (shareLink.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Share link not found'
      });
    }

    const decodedFieldPath = decodeURIComponent(fieldPath);
    const history = await FieldVersionControlService.getFieldHistory(
      shareLink[0].meetingId,
      decodedFieldPath,
      token,
      limit
    );

    res.json({
      success: true,
      fieldPath: decodedFieldPath,
      totalVersions: history.length,
      history: history.map((v: any) => ({
        id: v.id,
        versionNumber: v.versionNumber,
        globalVersionNumber: v.globalVersionNumber,
        fieldValue: v.fieldValue,
        previousValue: v.previousValue,
        changeType: v.changeType,
        changeSource: v.changeSource,
        changeDescription: v.changeDescription,
        aiConfidence: v.aiConfidence,
        aiSourceQuotes: v.aiSourceQuotes,
        qualityScore: v.qualityScore,
        evidenceStrength: v.evidenceStrength,
        createdAt: v.createdAt,
        isActive: v.isActive,
        userFeedback: v.userFeedback
      }))
    });

  } catch (error) {
    console.error('❌ Failed to get field history:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get field history'
    });
  }
});

/**
 * Get current state of all fields
 * GET /api/field-version/:token/current-state
 */
router.get('/:token/current-state', async (req, res) => {
  try {
    const { token } = req.params;

    // Get meeting ID from share token
    const shareLink = await db
      .select()
      .from(analysisShareLinks)
      .where(eq(analysisShareLinks.shareToken, token))
      .limit(1);

    if (shareLink.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Share link not found'
      });
    }

    const currentState = await FieldVersionControlService.getCurrentFieldState(
      shareLink[0].meetingId,
      token
    );

    res.json({
      success: true,
      fieldsByStep: currentState,
      totalFields: Object.values(currentState).flat().length
    });

  } catch (error) {
    console.error('❌ Failed to get current state:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get current state'
    });
  }
});

/**
 * Rollback a specific field to a previous version
 * POST /api/field-version/:token/rollback-field
 */
router.post('/:token/rollback-field', async (req, res) => {
  try {
    const { token } = req.params;
    const { fieldPath, targetVersionNumber, reason } = req.body;

    if (!fieldPath || !targetVersionNumber) {
      return res.status(400).json({
        success: false,
        message: 'fieldPath and targetVersionNumber are required'
      });
    }

    // Get meeting ID from share token
    const shareLink = await db
      .select()
      .from(analysisShareLinks)
      .where(eq(analysisShareLinks.shareToken, token))
      .limit(1);

    if (shareLink.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Share link not found'
      });
    }

    const rolledBackField = await FieldVersionControlService.rollbackField(
      shareLink[0].meetingId,
      fieldPath,
      targetVersionNumber,
      token,
      undefined
    );

    res.json({
      success: true,
      message: `Successfully rolled back ${fieldPath} to version ${targetVersionNumber}`,
      field: {
        fieldPath,
        fieldName: rolledBackField.fieldName,
        restoredValue: rolledBackField.fieldValue,
        restoredConfidence: rolledBackField.aiConfidence,
        reason: reason || `Rolled back to version ${targetVersionNumber}`
      }
    });

  } catch (error) {
    console.error('❌ Failed to rollback field:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to rollback field'
    });
  }
});

/**
 * Bulk rollback multiple fields
 * POST /api/field-version/:token/rollback-bulk
 */
router.post('/:token/rollback-bulk', async (req, res) => {
  try {
    const { token } = req.params;
    const { rollbackPlan, description } = req.body;

    if (!Array.isArray(rollbackPlan) || rollbackPlan.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'rollbackPlan must be a non-empty array'
      });
    }

    // Validate rollback plan structure
    for (const plan of rollbackPlan) {
      if (!plan.fieldPath || !plan.targetVersionNumber) {
        return res.status(400).json({
          success: false,
          message: 'Each rollback plan must have fieldPath and targetVersionNumber'
        });
      }
    }

    // Get meeting ID from share token
    const shareLink = await db
      .select()
      .from(analysisShareLinks)
      .where(eq(analysisShareLinks.shareToken, token))
      .limit(1);

    if (shareLink.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Share link not found'
      });
    }

    const sessionId = await FieldVersionControlService.rollbackFields(
      shareLink[0].meetingId,
      rollbackPlan,
      description || 'Bulk field rollback',
      token,
      undefined
    );

    res.json({
      success: true,
      message: `Successfully rolled back ${rollbackPlan.length} fields`,
      sessionId,
      affectedFields: rollbackPlan.length
    });

  } catch (error) {
    console.error('❌ Failed to execute bulk rollback:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to execute bulk rollback'
    });
  }
});

/**
 * Compare two field versions
 * GET /api/field-version/:token/compare/:fieldVersionId1/:fieldVersionId2
 */
router.get('/:token/compare/:fieldVersionId1/:fieldVersionId2', async (req, res) => {
  try {
    const { fieldVersionId1, fieldVersionId2 } = req.params;

    const comparison = await FieldVersionControlService.compareFieldVersions(
      parseInt(fieldVersionId1),
      parseInt(fieldVersionId2)
    );

    res.json({
      success: true,
      comparison
    });

  } catch (error) {
    console.error('❌ Failed to compare field versions:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to compare field versions'
    });
  }
});

/**
 * Auto-save field changes
 * POST /api/field-version/:token/auto-save
 */
router.post('/:token/auto-save', async (req, res) => {
  try {
    const { token } = req.params;
    const { fieldChanges } = req.body;

    if (!Array.isArray(fieldChanges)) {
      return res.status(400).json({
        success: false,
        message: 'fieldChanges must be an array'
      });
    }

    // Get meeting ID from share token
    const shareLink = await db
      .select()
      .from(analysisShareLinks)
      .where(eq(analysisShareLinks.shareToken, token))
      .limit(1);

    if (shareLink.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Share link not found'
      });
    }

    const savedFields = await FieldVersionControlService.autoSaveFields(
      shareLink[0].meetingId,
      token,
      fieldChanges,
      undefined
    );

    res.json({
      success: true,
      message: `Auto-saved ${savedFields.length} field changes`,
      savedFields: savedFields.length
    });

  } catch (error) {
    console.error('❌ Failed to auto-save fields:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to auto-save fields'
    });
  }
});

/**
 * Get snapshot of all fields at a specific global version
 * GET /api/field-version/:token/snapshot/:globalVersion
 */
router.get('/:token/snapshot/:globalVersion', async (req, res) => {
  try {
    const { token, globalVersion } = req.params;

    // Get meeting ID from share token
    const shareLink = await db
      .select()
      .from(analysisShareLinks)
      .where(eq(analysisShareLinks.shareToken, token))
      .limit(1);

    if (shareLink.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Share link not found'
      });
    }

    const snapshot = await FieldVersionControlService.getSnapshotAtVersion(
      shareLink[0].meetingId,
      parseInt(globalVersion),
      token
    );

    res.json({
      success: true,
      globalVersion: parseInt(globalVersion),
      snapshot: snapshot.map((field: any) => ({
        fieldPath: field.fieldPath,
        fieldName: field.fieldName,
        value: field.fieldValue,
        confidence: field.aiConfidence,
        versionNumber: field.versionNumber,
        globalVersionNumber: field.globalVersionNumber,
        changeSource: field.changeSource,
        createdAt: field.createdAt
      })),
      totalFields: snapshot.length
    });

  } catch (error) {
    console.error('❌ Failed to get snapshot:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get snapshot'
    });
  }
});

/**
 * Get field statistics for analytics
 * GET /api/field-version/:token/stats
 */
router.get('/:token/stats', async (req, res) => {
  try {
    const { token } = req.params;

    // Get meeting ID from share token
    const shareLink = await db
      .select()
      .from(analysisShareLinks)
      .where(eq(analysisShareLinks.shareToken, token))
      .limit(1);

    if (shareLink.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Share link not found'
      });
    }

    // Get field statistics
    const allVersions = await db
      .select()
      .from(fieldVersions)
      .where(eq(fieldVersions.shareToken, token));

    // Calculate statistics
    const stats = {
      totalVersions: allVersions.length,
      uniqueFields: new Set(allVersions.map(v => v.fieldPath)).size,
      aiGeneratedVersions: allVersions.filter(v => v.changeSource === 'ai-analysis').length,
      userEditedVersions: allVersions.filter(v => v.changeSource === 'user-input').length,
      rollbackVersions: allVersions.filter(v => v.changeSource === 'rollback').length,
      averageConfidence: allVersions
        .filter(v => v.aiConfidence !== null)
        .reduce((sum, v) => sum + (v.aiConfidence || 0), 0) / allVersions.filter(v => v.aiConfidence !== null).length,
      highConfidenceFields: allVersions.filter(v => (v.aiConfidence || 0) > 0.8).length,
      lowConfidenceFields: allVersions.filter(v => (v.aiConfidence || 0) < 0.5 && v.aiConfidence !== null).length
    };

    res.json({
      success: true,
      stats
    });

  } catch (error) {
    console.error('❌ Failed to get field statistics:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get field statistics'
    });
  }
});

export default router;