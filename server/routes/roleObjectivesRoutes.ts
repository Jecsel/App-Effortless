// API routes for role objectives analysis
import { Router } from 'express';
import { RoleObjectivesAnalysisService } from '../services/roleObjectivesAnalysisService';

// Simple auth middleware inline
const requireAuth = (req: any, res: any, next: any) => {
  if (req.session?.userId) {
    next();
  } else {
    res.status(401).json({ success: false, message: 'Authentication required' });
  }
};

const router = Router();

// Get role objectives analysis for a meeting
router.get('/meeting/:meetingId', requireAuth, async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    
    if (!meetingId || isNaN(meetingId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid meeting ID'
      });
    }

    const analysis = await RoleObjectivesAnalysisService.analyzeRoleObjectives(meetingId);
    
    res.json({
      success: true,
      data: analysis
    });
    
  } catch (error) {
    console.error('Role objectives analysis error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to analyze role objectives'
    });
  }
});

export default router;