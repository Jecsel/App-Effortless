// API routes for operational insights analysis
import { Router } from 'express';
import { OperationalInsightsAnalysisService } from '../services/operationalInsightsAnalysisService';

// Simple auth middleware inline
const requireAuth = (req: any, res: any, next: any) => {
  if (req.session?.userId) {
    next();
  } else {
    res.status(401).json({ success: false, message: 'Authentication required' });
  }
};

const router = Router();

// Get operational insights analysis for a meeting
router.get('/meeting/:meetingId', requireAuth, async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    
    if (!meetingId || isNaN(meetingId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid meeting ID'
      });
    }

    const analysis = await OperationalInsightsAnalysisService.analyzeOperationalInsights(meetingId);
    
    res.json({
      success: true,
      data: analysis
    });
    
  } catch (error) {
    console.error('Operational insights analysis error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to analyze operational insights'
    });
  }
});

export default router;