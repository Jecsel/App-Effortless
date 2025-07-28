import { Router } from 'express';
import { detectIndustryFromTranscript, quickIndustryDetection } from '../services/smartIndustryDetector';
import { db } from '../db';
import { transcripts } from '../../shared/schema';
import { eq } from 'drizzle-orm';

const router = Router();

// Detect industry from meeting transcript
router.post('/detect/:meetingId', async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    const { contactName, meetingTitle } = req.body;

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

    // Detect industry using AI
    const industryDetection = await detectIndustryFromTranscript(
      transcriptText,
      contactName,
      meetingTitle
    );

    res.json({
      success: true,
      data: industryDetection
    });

  } catch (error) {
    console.error('Error detecting industry:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to detect industry from transcript'
    });
  }
});

// Quick industry detection from meeting metadata only
router.post('/quick-detect', async (req, res) => {
  try {
    const { businessName, meetingTitle, participantEmails } = req.body;

    if (!businessName && !meetingTitle && !participantEmails) {
      return res.status(400).json({
        success: false,
        message: 'At least one of businessName, meetingTitle, or participantEmails is required'
      });
    }

    const industryDetection = await quickIndustryDetection(
      businessName,
      meetingTitle,
      participantEmails
    );

    res.json({
      success: true,
      data: industryDetection
    });

  } catch (error) {
    console.error('Error in quick industry detection:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to perform quick industry detection'
    });
  }
});

// Test endpoint for industry detection
router.post('/test', async (req, res) => {
  try {
    const { text, businessName, meetingTitle } = req.body;

    if (!text) {
      return res.status(400).json({
        success: false,
        message: 'Text content is required for testing'
      });
    }

    const industryDetection = await detectIndustryFromTranscript(
      text,
      businessName,
      meetingTitle
    );

    res.json({
      success: true,
      data: industryDetection,
      debug: {
        textLength: text.length,
        businessName: businessName || 'Not provided',
        meetingTitle: meetingTitle || 'Not provided'
      }
    });

  } catch (error) {
    console.error('Error in industry detection test:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to test industry detection'
    });
  }
});

export default router;