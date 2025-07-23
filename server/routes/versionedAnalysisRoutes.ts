import { Router } from 'express';
import { db } from '../db';
import { salesAnalyses, meetings } from '../../shared/schema';
import { eq, and, desc, or } from 'drizzle-orm';

const router = Router();

// Get all versions of analysis for a meeting
router.get('/meetings/:meetingId/analyses/versions', async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId);

    const versions = await db.select({
      id: salesAnalyses.id,
      version: salesAnalyses.version,
      overallConfidence: salesAnalyses.overallConfidence,
      analyzedAt: salesAnalyses.analyzedAt,
      createdAt: salesAnalyses.createdAt
    })
    .from(salesAnalyses)
    .where(eq(salesAnalyses.meetingId, meetingId))
    .orderBy(desc(salesAnalyses.version));

    res.json({
      success: true,
      meetingId,
      versions,
      totalVersions: versions.length
    });
  } catch (error) {
    console.error('Error fetching analysis versions:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch analysis versions'
    });
  }
});

// Get specific version of analysis
router.get('/meetings/:meetingId/analyses/version/:version', async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    const version = parseInt(req.params.version);

    const analysis = await db.select()
      .from(salesAnalyses)
      .where(and(
        eq(salesAnalyses.meetingId, meetingId),
        eq(salesAnalyses.version, version)
      ))
      .limit(1);

    if (analysis.length === 0) {
      return res.status(404).json({
        success: false,
        message: `Analysis version ${version} not found for meeting ${meetingId}`
      });
    }

    res.json({
      success: true,
      analysis: analysis[0]
    });
  } catch (error) {
    console.error('Error fetching specific analysis version:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch analysis version'
    });
  }
});

// Get latest version of analysis (highest version number)
router.get('/meetings/:meetingId/analyses/latest', async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId);

    const analysis = await db.select()
      .from(salesAnalyses)
      .where(eq(salesAnalyses.meetingId, meetingId))
      .orderBy(desc(salesAnalyses.version))
      .limit(1);

    if (analysis.length === 0) {
      return res.status(404).json({
        success: false,
        message: `No analysis found for meeting ${meetingId}`
      });
    }

    res.json({
      success: true,
      analysis: analysis[0],
      isLatest: true
    });
  } catch (error) {
    console.error('Error fetching latest analysis:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch latest analysis'
    });
  }
});

// Get analysis comparison between versions
router.get('/meetings/:meetingId/analyses/compare/:version1/:version2', async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    const version1 = parseInt(req.params.version1);
    const version2 = parseInt(req.params.version2);

    const analyses = await db.select()
      .from(salesAnalyses)
      .where(and(
        eq(salesAnalyses.meetingId, meetingId),
        or(
          eq(salesAnalyses.version, version1),
          eq(salesAnalyses.version, version2)
        )
      ))
      .orderBy(salesAnalyses.version);

    if (analyses.length !== 2) {
      return res.status(404).json({
        success: false,
        message: 'One or both analysis versions not found'
      });
    }

    res.json({
      success: true,
      meetingId,
      comparison: {
        version1: analyses.find(a => a.version === version1),
        version2: analyses.find(a => a.version === version2),
        confidenceDiff: analyses[1].overallConfidence - analyses[0].overallConfidence
      }
    });
  } catch (error) {
    console.error('Error comparing analysis versions:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to compare analysis versions'
    });
  }
});

export default router;