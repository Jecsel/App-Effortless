import { Router } from 'express';
import { intelligenceOrchestrator } from '../services/intelligenceOrchestrator';
import { db } from '../db';
import { transcripts } from '../../shared/schema';
import { eq } from 'drizzle-orm';

const router = Router();

// Perform comprehensive intelligent analysis
router.post('/analyze/:meetingId', async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    const { contactData, meetingTitle } = req.body;

    if (!meetingId) {
      return res.status(400).json({
        success: false,
        message: 'Meeting ID is required'
      });
    }

    // Get transcript for the meeting
    const transcript = await db.select()
      .from(transcripts)
      .where(eq(transcripts.meetingId, meetingId))
      .limit(1);

    if (transcript.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No transcript found for this meeting'
      });
    }

    // Convert transcript array to string format
    const transcriptText = Array.isArray(transcript[0].content) 
      ? transcript[0].content.map(t => `${t.speaker}: ${t.text}`).join('\n')
      : transcript[0].content;

    // Perform intelligent analysis
    const intelligenceResult = await intelligenceOrchestrator.performIntelligentAnalysis(
      meetingId,
      transcriptText,
      contactData
    );

    res.json({
      success: true,
      data: intelligenceResult,
      metadata: {
        analysisType: 'intelligence_layer',
        version: '2.0',
        processingTime: intelligenceResult.processingMetrics.processingTime,
        analysisDepth: intelligenceResult.processingMetrics.analysisDepth
      }
    });

  } catch (error) {
    console.error('Error in intelligent analysis:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to perform intelligent analysis',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Get contextual insights for a meeting
router.get('/insights/:meetingId', async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId);

    if (!meetingId) {
      return res.status(400).json({
        success: false,
        message: 'Meeting ID is required'
      });
    }

    // This would typically be cached from a previous analysis
    // For now, we'll return a simplified version
    res.json({
      success: true,
      data: {
        businessContext: {
          stage: 'growing',
          urgency: 'medium',
          industry: 'Unknown'
        },
        dataQuality: {
          transcriptAvailable: true,
          ghlDataAvailable: false,
          previousAnalysesCount: 0
        },
        recommendedApproach: 'standard_intelligent_analysis'
      }
    });

  } catch (error) {
    console.error('Error getting insights:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get contextual insights'
    });
  }
});

// Test intelligence features with custom data
router.post('/test', async (req, res) => {
  try {
    const { transcriptText, contactData, simulateGHLData } = req.body;

    if (!transcriptText) {
      return res.status(400).json({
        success: false,
        message: 'Transcript text is required for testing'
      });
    }

    // For testing, we'll use a mock meeting ID
    const mockMeetingId = 999999;

    // Simulate GHL data if requested
    if (simulateGHLData) {
      // In a real implementation, this would be injected into the test context
      console.log('Simulating GHL data for intelligence test');
    }

    const intelligenceResult = await intelligenceOrchestrator.performIntelligentAnalysis(
      mockMeetingId,
      transcriptText,
      contactData
    );

    res.json({
      success: true,
      data: intelligenceResult,
      debug: {
        testMode: true,
        transcriptLength: transcriptText.length,
        contactDataProvided: !!contactData,
        ghlDataSimulated: !!simulateGHLData
      }
    });

  } catch (error) {
    console.error('Error in intelligence test:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to test intelligence features',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export default router;