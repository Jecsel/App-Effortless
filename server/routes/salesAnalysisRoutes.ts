import { Router } from 'express';
import { salesAnalysisService } from '../services/salesAnalysisService.js';
import { progressiveAnalysisService } from '../services/progressiveAnalysisService.js';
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

// Progressive Analysis Phase 1: Generate Steps 1-3 only
router.post('/meetings/:id/progressive-phase1', requireAuth, async (req, res) => {
  try {
    const meetingId = parseInt(req.params.id);
    
    if (isNaN(meetingId)) {
      return res.status(400).json({ message: 'Invalid meeting ID' });
    }

    // Get meeting transcript
    const { db } = await import('../db.js');
    const { meetings, transcripts } = await import('../../shared/schema.js');
    const { eq } = await import('drizzle-orm');
    
    const meeting = await db
      .select({
        id: meetings.id,
        title: meetings.title,
        transcript: transcripts.content,
        rawText: transcripts.rawText
      })
      .from(meetings)
      .leftJoin(transcripts, eq(meetings.id, transcripts.meetingId))
      .where(eq(meetings.id, meetingId))
      .limit(1);

    if (!meeting[0] || !meeting[0].transcript) {
      return res.status(404).json({ message: 'Meeting transcript not found' });
    }

    // Convert transcript array to readable text
    const transcriptText = Array.isArray(meeting[0].transcript) 
      ? meeting[0].transcript.map((entry: any) => 
          `[${entry.timestamp}] ${entry.speaker}: ${entry.text}`
        ).join('\n')
      : meeting[0].rawText || '';

    // Perform Phase 1 analysis (Steps 1-3)
    console.log('🚀 Starting progressive Phase 1 analysis for meeting:', meetingId);
    const phase1Analysis = await progressiveAnalysisService.analyzePhase1(
      transcriptText,
      meeting[0].title
    );

    console.log('✅ Phase 1 complete - Steps 1-3 generated');
    res.json({
      message: 'Phase 1 analysis completed successfully',
      analysis: phase1Analysis
    });
  } catch (error) {
    console.error('Error in Phase 1 analysis:', error);
    res.status(500).json({ 
      message: 'Failed to complete Phase 1 analysis',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Progressive Analysis Phase 2: Generate Step 4 (Objectives) based on confirmed Steps 1-3
router.post('/meetings/:id/progressive-phase2', requireAuth, async (req, res) => {
  try {
    const meetingId = parseInt(req.params.id);
    const { phase1Data } = req.body;
    
    if (isNaN(meetingId)) {
      return res.status(400).json({ message: 'Invalid meeting ID' });
    }

    if (!phase1Data) {
      return res.status(400).json({ message: 'Phase 1 data is required' });
    }

    // Get meeting transcript for context
    const { db } = await import('../db.js');
    const { meetings, transcripts } = await import('../../shared/schema.js');
    const { eq } = await import('drizzle-orm');
    
    const meeting = await db
      .select({
        transcript: transcripts.content,
        rawText: transcripts.rawText
      })
      .from(meetings)
      .leftJoin(transcripts, eq(meetings.id, transcripts.meetingId))
      .where(eq(meetings.id, meetingId))
      .limit(1);

    if (!meeting[0]) {
      return res.status(404).json({ message: 'Meeting not found' });
    }

    const transcriptText = Array.isArray(meeting[0].transcript)
      ? meeting[0].transcript.map((entry: any) => 
          `[${entry.timestamp}] ${entry.speaker}: ${entry.text}`
        ).join('\n')
      : meeting[0].rawText || '';

    // Generate Phase 2 objectives (Step 4)
    console.log('🚀 Starting progressive Phase 2 - generating objectives');
    const phase2Analysis = await progressiveAnalysisService.analyzePhase2(
      phase1Data,
      transcriptText
    );

    console.log('✅ Phase 2 complete - Step 4 (Objectives) generated');
    res.json({
      message: 'Phase 2 objectives generated successfully',
      analysis: phase2Analysis
    });
  } catch (error) {
    console.error('Error in Phase 2 analysis:', error);
    res.status(500).json({ 
      message: 'Failed to generate objectives',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Progressive Analysis Phase 3: Generate Step 5 (Tasks) based on confirmed Objectives
router.post('/meetings/:id/progressive-phase3', requireAuth, async (req, res) => {
  try {
    const meetingId = parseInt(req.params.id);
    const { phase1Data, phase2Data } = req.body;
    
    if (isNaN(meetingId)) {
      return res.status(400).json({ message: 'Invalid meeting ID' });
    }

    if (!phase1Data || !phase2Data) {
      return res.status(400).json({ message: 'Phase 1 and Phase 2 data are required' });
    }

    // Get meeting transcript for context
    const { db } = await import('../db.js');
    const { meetings, transcripts } = await import('../../shared/schema.js');
    const { eq } = await import('drizzle-orm');
    
    const meeting = await db
      .select({
        transcript: transcripts.content,
        rawText: transcripts.rawText
      })
      .from(meetings)
      .leftJoin(transcripts, eq(meetings.id, transcripts.meetingId))
      .where(eq(meetings.id, meetingId))
      .limit(1);

    if (!meeting[0]) {
      return res.status(404).json({ message: 'Meeting not found' });
    }

    const transcriptText = Array.isArray(meeting[0].transcript)
      ? meeting[0].transcript.map((entry: any) => 
          `[${entry.timestamp}] ${entry.speaker}: ${entry.text}`
        ).join('\n')
      : meeting[0].rawText || '';

    // Generate Phase 3 tasks (Step 5)
    console.log('🚀 Starting progressive Phase 3 - generating tasks');
    const phase3Analysis = await progressiveAnalysisService.analyzePhase3(
      phase1Data,
      phase2Data,
      transcriptText
    );

    console.log('✅ Phase 3 complete - Step 5 (Tasks) generated');
    res.json({
      message: 'Phase 3 tasks generated successfully',
      analysis: phase3Analysis
    });
  } catch (error) {
    console.error('Error in Phase 3 analysis:', error);
    res.status(500).json({ 
      message: 'Failed to generate tasks',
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