import { Router } from 'express';
import { db } from '../db';
import { analysisFeedback, salesAnalyses, meetings, transcripts } from '../../shared/schema';
import { eq, and, desc } from 'drizzle-orm';
import { InsertAnalysisFeedback } from '../../shared/schema';
import { salesAnalysisService } from '../services/salesAnalysisService';

const router = Router();

// Submit feedback for a specific analysis section
router.post('/meetings/:meetingId/feedback', async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    const {
      analysisVersion,
      sectionType,
      feedbackText,
      feedbackType,
      sessionId
    } = req.body;

    if (!feedbackText || !sectionType || !feedbackType) {
      return res.status(400).json({
        success: false,
        message: 'Missing required feedback fields'
      });
    }

    const feedback: InsertAnalysisFeedback = {
      meetingId,
      analysisVersion: analysisVersion || 1,
      sectionType,
      feedbackText,
      feedbackType,
      sessionId: sessionId || null
    };

    const [insertedFeedback] = await db.insert(analysisFeedback)
      .values(feedback)
      .returning();

    res.json({
      success: true,
      feedback: insertedFeedback,
      message: 'Feedback submitted successfully'
    });
  } catch (error) {
    console.error('Error submitting feedback:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to submit feedback'
    });
  }
});

// Get all feedback for a meeting
router.get('/meetings/:meetingId/feedback', async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId);

    const feedbackList = await db.select()
      .from(analysisFeedback)
      .where(eq(analysisFeedback.meetingId, meetingId))
      .orderBy(desc(analysisFeedback.submittedAt));

    res.json({
      success: true,
      feedback: feedbackList,
      totalFeedback: feedbackList.length
    });
  } catch (error) {
    console.error('Error fetching feedback:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch feedback'
    });
  }
});

// Re-analyze meeting with feedback incorporated
router.post('/meetings/:meetingId/reanalyze', async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    const { sessionId, improvementAreas } = req.body;

    // Get meeting and transcript data
    const [meeting] = await db.select()
      .from(meetings)
      .where(eq(meetings.id, meetingId))
      .limit(1);

    if (!meeting) {
      return res.status(404).json({
        success: false,
        message: 'Meeting not found'
      });
    }

    const [transcript] = await db.select()
      .from(transcripts)
      .where(eq(transcripts.meetingId, meetingId))
      .limit(1);

    if (!transcript) {
      return res.status(404).json({
        success: false,
        message: 'Transcript not found'
      });
    }

    // Get existing feedback for this meeting
    const existingFeedback = await db.select()
      .from(analysisFeedback)
      .where(eq(analysisFeedback.meetingId, meetingId))
      .orderBy(desc(analysisFeedback.submittedAt));

    // Get current analysis version number
    const currentAnalysis = await db.select()
      .from(salesAnalyses)
      .where(eq(salesAnalyses.meetingId, meetingId))
      .orderBy(desc(salesAnalyses.version))
      .limit(1);

    const nextVersion = currentAnalysis.length > 0 ? currentAnalysis[0].version + 1 : 1;

    // Set up SSE
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Cache-Control',
    });

    const sendProgress = (step: string, progress: number, message: string) => {
      res.write(`data: ${JSON.stringify({ step, progress, message })}\n\n`);
    };

    try {
      sendProgress('starting', 0, 'Starting re-analysis with feedback incorporation...');

      // Compile feedback context
      const feedbackContext = existingFeedback.map(f => ({
        section: f.sectionType,
        feedback: f.feedbackText,
        type: f.feedbackType
      }));

      sendProgress('analyzing', 20, 'Analyzing transcript with feedback context...');

      // Call sales analysis service with feedback context
      const analysisResult = await salesAnalysisService.analyzeTradieVAMeetingWithFeedback(
        transcript.rawText,
        meeting.title,
        feedbackContext,
        improvementAreas || []
      );

      sendProgress('processing', 60, 'Processing analysis results...');

      // Save new analysis version
      const [newAnalysis] = await db.insert(salesAnalyses).values({
        meetingId,
        version: nextVersion,
        ...analysisResult,
        analyzedAt: new Date(),
      }).returning();

      sendProgress('saving', 80, 'Saving improved analysis...');

      // Mark relevant feedback as resolved
      if (sessionId) {
        await db.update(analysisFeedback)
          .set({ isResolved: true })
          .where(and(
            eq(analysisFeedback.meetingId, meetingId),
            eq(analysisFeedback.sessionId, sessionId)
          ));
      }

      sendProgress('complete', 100, 'Re-analysis completed successfully!');

      res.write(`data: ${JSON.stringify({
        step: 'complete',
        progress: 100,
        message: 'Analysis completed',
        analysis: newAnalysis,
        version: nextVersion
      })}\n\n`);

    } catch (analysisError) {
      console.error('Analysis error:', analysisError);
      res.write(`data: ${JSON.stringify({
        step: 'error',
        progress: 0,
        message: 'Analysis failed: ' + (analysisError instanceof Error ? analysisError.message : 'Unknown error')
      })}\n\n`);
    }

    res.end();

  } catch (error) {
    console.error('Error in re-analysis:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to start re-analysis'
    });
  }
});

export { router as analysisFeedbackRoutes };