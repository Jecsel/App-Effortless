import { Router } from 'express';
import { salesAnalysisService } from '../services/salesAnalysisService.js';
import { requireAuth } from '../auth.js';

const router = Router();

// Get sales analysis for a specific meeting
router.get('/meetings/:id/sales-analysis', requireAuth, async (req, res) => {
  try {

    const meetingId = parseInt(req.params.id);
    
    if (isNaN(meetingId)) {
      return res.status(400).json({ message: 'Invalid meeting ID' });
    }

    const analysis = await salesAnalysisService.getAnalysisForMeeting(meetingId);
    

    
    if (!analysis) {

      return res.status(404).json({ message: 'Sales analysis not found' });
    }


    res.json(analysis);
  } catch (error) {
    console.error('❌ [API] Error getting sales analysis:', error);
    res.status(500).json({ message: 'Failed to get sales analysis' });
  }
});

// Analyze a specific TradieVA Strategy Session meeting
router.post('/meetings/:id/analyze', requireAuth, async (req, res) => {
  try {

    const meetingId = parseInt(req.params.id);
    
    if (isNaN(meetingId)) {
      return res.status(400).json({ message: 'Invalid meeting ID' });
    }

    const analysis = await salesAnalysisService.analyzeTradieVAMeeting(meetingId);
    

    
    if (!analysis) {

      return res.status(400).json({ 
        message: 'Unable to analyze meeting. Meeting may not be a TradieVA meeting or may not have a transcript.' 
      });
    }


    
    res.json({
      message: 'Sales analysis completed successfully',
      analysis
    });
  } catch (error) {
    console.error('Error analyzing meeting:', error);
    res.status(500).json({ 
      message: 'Failed to analyze meeting',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Analyze all TradieVA Strategy Session meetings in bulk
router.post('/analyze-all-tradieva', requireAuth, async (req, res) => {
  try {

    
    const result = await salesAnalysisService.analyzeAllTradieVAMeetings();
    
    res.json({
      message: 'Bulk analysis completed',
      analyzed: result.analyzed,
      failed: result.failed,
      total: result.analyzed + result.failed
    });
  } catch (error) {
    console.error('Error in bulk analysis:', error);
    res.status(500).json({ 
      message: 'Bulk analysis failed',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Get all meetings with sales analysis
router.get('/meetings-with-analysis', requireAuth, async (req, res) => {
  try {
    const { db } = await import('../db.js');
    const { meetings, salesAnalyses } = await import('../../shared/schema.js');
    const { eq } = await import('drizzle-orm');
    
    const meetingsWithAnalysis = await db
      .select({
        id: meetings.id,
        title: meetings.title,
        startTime: meetings.startTime,
        overallConfidence: salesAnalyses.overallConfidence,
        analyzedAt: salesAnalyses.analyzedAt
      })
      .from(meetings)
      .innerJoin(salesAnalyses, eq(meetings.id, salesAnalyses.meetingId))
      .orderBy(salesAnalyses.analyzedAt);

    res.json(meetingsWithAnalysis);
  } catch (error) {
    console.error('Error getting meetings with analysis:', error);
    res.status(500).json({ message: 'Failed to get meetings with analysis' });
  }
});

// Clear/delete sales analysis for a specific meeting
router.delete('/meetings/:id/clear', requireAuth, async (req, res) => {
  try {
    const meetingId = parseInt(req.params.id);
    
    if (isNaN(meetingId)) {
      return res.status(400).json({ message: 'Invalid meeting ID' });
    }

    // Clear the sales analysis for this meeting
    const result = await salesAnalysisService.clearAnalysisForMeeting(meetingId);
    
    if (result.success) {
      res.json({ 
        success: true, 
        message: 'Sales analysis cleared successfully' 
      });
    } else {
      res.status(404).json({ 
        success: false, 
        message: 'No analysis found to clear' 
      });
    }
  } catch (error) {
    console.error('❌ [API] Error clearing sales analysis:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to clear sales analysis',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export default router;