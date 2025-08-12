import { Router } from 'express';
import { AnalysisVersionControlService } from '../services/analysisVersionControlService';
import { drizzle } from 'drizzle-orm/neon-serverless';
import { neon } from '@neondatabase/serverless';

// Initialize database connection
const sql = neon(process.env.DATABASE_URL!);
const db = drizzle(sql);
import { analysisShareLinks } from '../../shared/schema';
import { eq } from 'drizzle-orm';

const router = Router();

/**
 * Get version history for an analysis
 * GET /api/version-control/:token/history or /api/version-control/meeting/:meetingId/history
 */
router.get('/:token/history', async (req, res) => {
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

    const versions = await AnalysisVersionControlService.getVersionHistory(
      shareLink[0].meetingId,
      token
    );

    res.json({
      success: true,
      versions: versions.map((v: any) => ({
        id: v.id,
        versionNumber: v.versionNumber,
        versionTag: v.versionTag,
        changeDescription: v.changeDescription,
        changeSource: v.changeSource,
        isActive: v.isActive,
        aiModelVersion: v.aiModelVersion,
        overallConfidence: v.confidenceScores ? 
          Object.values(v.confidenceScores as Record<string, number>).reduce((sum: number, conf: number) => sum + conf, 0) / Object.values(v.confidenceScores as Record<string, number>).length : 
          null,
        createdAt: v.createdAt,
        fieldsCount: v.analysisData ? Object.keys(v.analysisData).length : 0
      }))
    });

  } catch (error) {
    console.error('❌ Failed to get version history:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get version history'
    });
  }
});

/**
 * Get specific version details
 * GET /api/version-control/:token/version/:versionNumber
 */
router.get('/:token/version/:versionNumber', async (req, res) => {
  try {
    const { token, versionNumber } = req.params;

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

    const version = await AnalysisVersionControlService.getVersion(
      shareLink[0].meetingId,
      parseInt(versionNumber),
      token
    );

    if (!version) {
      return res.status(404).json({
        success: false,
        message: 'Version not found'
      });
    }

    res.json({
      success: true,
      version: {
        id: version.id,
        versionNumber: version.versionNumber,
        versionTag: version.versionTag,
        changeDescription: version.changeDescription,
        changeSource: version.changeSource,
        analysisData: version.analysisData,
        aiModelVersion: version.aiModelVersion,
        confidenceScores: version.confidenceScores,
        aiPromptVersions: version.aiPromptVersions,
        createdAt: version.createdAt,
        isActive: version.isActive
      }
    });

  } catch (error) {
    console.error('❌ Failed to get version:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get version'
    });
  }
});

/**
 * Rollback analysis to specific version
 * POST /api/version-control/:token/rollback/:versionNumber
 */
router.post('/:token/rollback/:versionNumber', async (req, res) => {
  try {
    const { token, versionNumber } = req.params;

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

    const rolledBackVersion = await AnalysisVersionControlService.rollbackToVersion(
      shareLink[0].meetingId,
      parseInt(versionNumber),
      token,
      undefined
    );

    res.json({
      success: true,
      message: `Successfully rolled back to version ${versionNumber}`,
      version: {
        id: rolledBackVersion.id,
        versionNumber: rolledBackVersion.versionNumber,
        analysisData: rolledBackVersion.analysisData
      }
    });

  } catch (error) {
    console.error('❌ Failed to rollback:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to rollback to version'
    });
  }
});

/**
 * Compare two versions
 * GET /api/version-control/:token/compare/:fromVersion/:toVersion
 */
router.get('/:token/compare/:fromVersion/:toVersion', async (req, res) => {
  try {
    const { token, fromVersion, toVersion } = req.params;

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

    const comparison = await AnalysisVersionControlService.compareVersions(
      shareLink[0].meetingId,
      parseInt(fromVersion),
      parseInt(toVersion),
      token
    );

    res.json({
      success: true,
      comparison: {
        fromVersion: comparison.fromVersion.versionNumber,
        toVersion: comparison.toVersion.versionNumber,
        changes: comparison.changes,
        summary: comparison.summary
      }
    });

  } catch (error) {
    console.error('❌ Failed to compare versions:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to compare versions'
    });
  }
});

/**
 * Create manual checkpoint
 * POST /api/version-control/:token/checkpoint
 */
router.post('/:token/checkpoint', async (req, res) => {
  try {
    const { token } = req.params;
    const { description, analysisData } = req.body;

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

    const checkpoint = await AnalysisVersionControlService.createVersion(
      shareLink[0].meetingId,
      token,
      analysisData,
      'user-edit',
      description || 'Manual checkpoint',
      undefined
    );

    res.json({
      success: true,
      message: 'Checkpoint created successfully',
      version: {
        id: checkpoint.id,
        versionNumber: checkpoint.versionNumber,
        changeDescription: checkpoint.changeDescription
      }
    });

  } catch (error) {
    console.error('❌ Failed to create checkpoint:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create checkpoint'
    });
  }
});

export default router;