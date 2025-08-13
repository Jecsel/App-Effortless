import express from 'express';
import { requireAuth } from '../auth';
import { db } from '../db';
import { fieldVersions, analysisShareLinks } from '../../shared/schema';
import { eq, desc, and } from 'drizzle-orm';
import { logger } from '../services/productionLogger';

const router = express.Router();

// Custom middleware to handle shared workflow authentication
const requireAuthOrShareToken = async (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const { shareToken } = req.params;
  
  logger.debug(`[FIELD VERSION DEBUG] Authentication check`, {
    shareToken,
    hasUser: !!(req as any).user,
    authHeader: req.headers.authorization ? 'present' : 'missing',
    sessionId: req.sessionID,
    userAgent: req.get('User-Agent')
  });

  // If user is authenticated, proceed normally
  if ((req as any).user) {
    logger.debug(`[FIELD VERSION DEBUG] User authenticated, proceeding`, {
      userId: (req as any).user.id,
      shareToken
    });
    return next();
  }

  // If no authenticated user, check if shareToken is valid
  if (shareToken) {
    try {
      logger.debug(`[FIELD VERSION DEBUG] No authenticated user, checking shareToken validity`, {
        shareToken
      });

      const shareLink = await db
        .select()
        .from(analysisShareLinks)
        .where(eq(analysisShareLinks.shareToken, shareToken))
        .limit(1);

      if (shareLink.length > 0) {
        const link = shareLink[0];
        
        // Check if link has expired
        if (link.expiresAt && new Date() > link.expiresAt) {
          logger.warn(`[FIELD VERSION DEBUG] Share link has expired`, {
            shareToken,
            expiresAt: link.expiresAt
          });
          return res.status(401).json({
            success: false,
            message: 'Share link has expired',
            code: 'SHARE_LINK_EXPIRED'
          });
        }

        logger.debug(`[FIELD VERSION DEBUG] Valid shareToken found, allowing access`, {
          shareToken,
          meetingId: link.meetingId,
          expiresAt: link.expiresAt
        });
        
        // Add share link info to request for later use
        (req as any).shareLink = link;
        return next();
      } else {
        logger.warn(`[FIELD VERSION DEBUG] Invalid shareToken provided`, {
          shareToken
        });
        return res.status(401).json({
          success: false,
          message: 'Invalid or missing share token',
          code: 'INVALID_SHARE_TOKEN'
        });
      }
    } catch (error) {
      logger.error(`[FIELD VERSION DEBUG] Error validating shareToken`, error, {
        shareToken
      });
      return res.status(500).json({
        success: false,
        message: 'Error validating access',
        code: 'VALIDATION_ERROR'
      });
    }
  }

  // No authentication and no valid share token
  logger.warn(`[FIELD VERSION DEBUG] Access denied - no authentication or valid share token`, {
    shareToken
  });
  return res.status(401).json({
    success: false,
    message: 'Authentication required',
    code: 'AUTH_REQUIRED'
  });
};

// Get field version history for a specific field 
router.get('/:shareToken/:fieldPath/history', requireAuthOrShareToken, async (req, res) => {
  const { shareToken, fieldPath } = req.params;
  
  logger.info(`[FIELD VERSION DEBUG] Fetching field history`, {
    shareToken,
    fieldPath,
    hasUser: !!(req as any).user,
    hasShareLink: !!(req as any).shareLink
  });

  try {
    // Decode field path to handle special characters
    const decodedFieldPath = decodeURIComponent(fieldPath);
    
    logger.debug(`[FIELD VERSION DEBUG] Decoded field path`, {
      originalPath: fieldPath,
      decodedPath: decodedFieldPath,
      shareToken
    });
    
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
    
    logger.info(`[FIELD VERSION DEBUG] Field history query completed`, {
      shareToken,
      fieldPath: decodedFieldPath,
      historyCount: history.length,
      versions: history.map(h => ({
        versionNumber: h.versionNumber,
        changeSource: h.changeSource,
        isActive: h.isActive
      }))
    });
    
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
    logger.error(`[FIELD VERSION DEBUG] Failed to get field history`, error, {
      shareToken,
      fieldPath,
      decodedFieldPath: decodeURIComponent(fieldPath),
      errorMessage: error instanceof Error ? error.message : 'Unknown error'
    });
    
    res.status(500).json({
      success: false,
      error: 'Failed to get field history',
      details: error instanceof Error ? error.message : 'Unknown error',
      fieldPath,
      shareToken
    });
  }
});

// Rollback to a specific version
router.post('/:shareToken/:fieldPath/rollback/:versionNumber', requireAuthOrShareToken, async (req, res) => {
  try {
    const { shareToken, fieldPath, versionNumber } = req.params;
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
        shareToken,
        fieldPath: decodedFieldPath,
        stepNumber: targetRecord.stepNumber,
        versionNumber: nextVersionNumber,
        fieldName: targetRecord.fieldName,
        fieldValue: targetRecord.fieldValue,
        previousValue: currentVersions[0]?.fieldValue || null,
        changeSource: 'rollback',
        changeDescription: `Restored to version ${targetVersion}`,
        changeReason: `User rolled back to version ${targetVersion}`,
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