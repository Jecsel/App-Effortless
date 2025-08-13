import express from 'express';
import { db } from '../db';
import { sharedAnalysisWorkflowSubmissions, fieldVersions, analysisShareLinks } from '../../shared/schema';
import { eq, and } from 'drizzle-orm';
import { logger } from '../services/productionLogger';

const router = express.Router();

// Reset workflow analysis data while preserving meeting/share link
router.post('/:shareToken/reset', async (req, res) => {
  const { shareToken } = req.params;
  const { confirmationCode } = req.body;

  try {
    logger.info(`[WORKFLOW RESET] Reset requested for shareToken: ${shareToken}`, {
      shareToken,
      confirmationCode,
      timestamp: new Date().toISOString()
    });

    // Validate confirmation code to prevent accidental resets
    if (confirmationCode !== 'RESET_ANALYSIS_DATA') {
      logger.warn(`[WORKFLOW RESET] Invalid confirmation code provided`, {
        shareToken,
        providedCode: confirmationCode
      });
      return res.status(400).json({
        success: false,
        message: 'Invalid confirmation code',
        code: 'INVALID_CONFIRMATION'
      });
    }

    // Verify share link exists
    const shareLink = await db
      .select()
      .from(analysisShareLinks)
      .where(eq(analysisShareLinks.shareToken, shareToken))
      .limit(1);

    if (shareLink.length === 0) {
      logger.warn(`[WORKFLOW RESET] Share token not found`, { shareToken });
      return res.status(404).json({
        success: false,
        message: 'Share token not found',
        code: 'SHARE_TOKEN_NOT_FOUND'
      });
    }

    const meetingId = shareLink[0].meetingId;

    logger.info(`[WORKFLOW RESET] Starting reset process`, {
      shareToken,
      meetingId,
      timestamp: new Date().toISOString()
    });

    // Start transaction for atomic reset
    const resetData = await db.transaction(async (tx) => {
      // 1. Get current workflow submission for backup logging
      const currentSubmission = await tx
        .select()
        .from(sharedAnalysisWorkflowSubmissions)
        .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken))
        .limit(1);

      // Log current state for reference
      if (currentSubmission.length > 0) {
        logger.info(`[WORKFLOW RESET] Current state before reset`, {
          shareToken,
          currentStep: currentSubmission[0].currentStep,
          stepCompletionStatus: currentSubmission[0].stepCompletionStatus,
          lastModified: currentSubmission[0].lastModifiedAt,
          fieldsToReset: [
            'step1Data', 'step2Data', 'step3Data', 'step4Data', 'step5Data', 'step6Data'
          ]
        });
      }

      // 2. Reset workflow submission data
      const resetWorkflow = await tx
        .update(sharedAnalysisWorkflowSubmissions)
        .set({
          currentStep: 1,
          stepCompletionStatus: JSON.stringify({}), // Reset all completion status
          step1Data: null,
          step2Data: null,
          step3Data: null,
          step4Data: null,
          step5Data: null,
          step6Data: null,
          lastModifiedAt: new Date(),
          // Keep shareToken, meetingId, and timestamps intact
        })
        .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken))
        .returning();

      // 3. Clear field version history for this workflow
      const deletedVersions = await tx
        .delete(fieldVersions)
        .where(eq(fieldVersions.shareToken, shareToken))
        .returning();

      // 4. Reset cached analysis data in share link
      const resetCachedData = await tx
        .update(analysisShareLinks)
        .set({
          analysisStatus: 'pending',
          analysisStartedAt: null,
          analysisCompletedAt: null,
          cachedAnalysisData: null,
          cacheUpdatedAt: new Date(),
          // Keep share link properties intact (shareToken, meetingId, expires, etc.)
        })
        .where(eq(analysisShareLinks.shareToken, shareToken))
        .returning();

      return {
        workflowReset: resetWorkflow[0],
        versionsDeleted: deletedVersions.length,
        cacheReset: resetCachedData[0]
      };
    });

    logger.info(`[WORKFLOW RESET] Reset completed successfully`, {
      shareToken,
      meetingId,
      versionsDeleted: resetData.versionsDeleted,
      resetToStep: resetData.workflowReset?.currentStep,
      timestamp: new Date().toISOString()
    });

    res.json({
      success: true,
      message: 'Analysis data has been reset successfully',
      data: {
        shareToken,
        meetingId,
        resetToStep: resetData.workflowReset?.currentStep || 1,
        versionsCleared: resetData.versionsDeleted,
        timestamp: new Date().toISOString()
      }
    });

  } catch (error) {
    logger.error(`[WORKFLOW RESET] Reset failed`, error, {
      shareToken,
      errorMessage: error instanceof Error ? error.message : 'Unknown error'
    });

    res.status(500).json({
      success: false,
      message: 'Failed to reset analysis data',
      error: error instanceof Error ? error.message : 'Unknown error',
      code: 'RESET_FAILED'
    });
  }
});

// Get reset preview (what will be cleared)
router.get('/:shareToken/reset-preview', async (req, res) => {
  const { shareToken } = req.params;

  try {
    // Get current workflow state
    const submission = await db
      .select()
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken))
      .limit(1);

    if (submission.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Workflow not found'
      });
    }

    // Count field versions
    const versionCount = await db
      .select({ count: fieldVersions.id })
      .from(fieldVersions)
      .where(eq(fieldVersions.shareToken, shareToken));

    const current = submission[0];
    const stepCompletion = JSON.parse(current.stepCompletionStatus || '{}');

    // Calculate what will be lost
    const dataToBeCleared = {
      currentStep: current.currentStep,
      completedSteps: Object.keys(stepCompletion).filter(step => stepCompletion[step]).length,
      stepsWithData: [
        current.step1Data ? 1 : null,
        current.step2Data ? 2 : null,
        current.step3Data ? 3 : null,
        current.step4Data ? 4 : null,
        current.step5Data ? 5 : null,
        current.step6Data ? 6 : null,
      ].filter(Boolean),
      fieldVersions: versionCount.length > 0 ? versionCount[0].count : 0,
      lastModified: current.lastModifiedAt
    };

    res.json({
      success: true,
      preview: dataToBeCleared,
      warning: `This will permanently delete all analysis data and reset the workflow to step 1. ${dataToBeCleared.stepsWithData.length} steps contain data that will be lost.`
    });

  } catch (error) {
    logger.error(`[WORKFLOW RESET] Preview failed`, error, { shareToken });
    res.status(500).json({
      success: false,
      message: 'Failed to generate reset preview'
    });
  }
});

export default router;