// Business Overview API routes for comprehensive business analysis
import { Router } from 'express';
import { BusinessOverviewOrchestrator } from '../services/businessOverviewOrchestrator';

const requireAuth = (req: any, res: any, next: any) => {
  if (req.isAuthenticated && req.isAuthenticated()) {
    return next();
  }
  res.status(401).json({ message: 'Authentication required' });
};

const router = Router();

// Get comprehensive business overview analysis for a meeting
router.get('/meeting/:meetingId/analysis', requireAuth, async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    
    if (isNaN(meetingId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid meeting ID'
      });
    }

    console.log(`🚀 Starting comprehensive business overview analysis for meeting ${meetingId}`);
    const result = await BusinessOverviewOrchestrator.analyzeBusinessOverview(meetingId);

    res.json({
      success: true,
      data: result,
      metadata: {
        analysisType: 'comprehensive',
        fieldsAnalyzed: 8,
        sources: result.analysisMetadata.sources,
        processingTime: result.analysisMetadata.processingTime
      }
    });

  } catch (error) {
    console.error('Error in comprehensive business overview analysis:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to analyze business overview'
    });
  }
});

// Quick business analysis for immediate UI response
router.get('/meeting/:meetingId/quick', requireAuth, async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    
    if (isNaN(meetingId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid meeting ID'
      });
    }

    console.log(`⚡ Starting quick business analysis for meeting ${meetingId}`);
    const result = await BusinessOverviewOrchestrator.quickBusinessAnalysis(meetingId);

    res.json({
      success: true,
      data: result,
      metadata: {
        analysisType: 'quick',
        fieldsAnalyzed: Object.keys(result).length,
        optimizedForSpeed: true
      }
    });

  } catch (error) {
    console.error('Error in quick business analysis:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to perform quick analysis'
    });
  }
});

// Trigger background analysis (fire-and-forget)
router.post('/meeting/:meetingId/trigger-background', requireAuth, async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    
    if (isNaN(meetingId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid meeting ID'
      });
    }

    // Start background analysis (don't await)
    BusinessOverviewOrchestrator.triggerBackgroundAnalysis(meetingId);

    res.json({
      success: true,
      message: 'Background analysis triggered',
      meetingId
    });

  } catch (error) {
    console.error('Error triggering background analysis:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to trigger background analysis'
    });
  }
});

export default router;