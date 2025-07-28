import { Router } from 'express';
import { generateBusinessOverviewOptimized } from '../services/optimizedBusinessOverviewService';
import { db } from '../db';
import { transcripts } from '../../shared/schema';
import { eq } from 'drizzle-orm';

const router = Router();

// Generate business overview data from transcript and contact data
router.post('/generate/:meetingId', async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    const { contactData } = req.body;

    if (!contactData) {
      return res.status(400).json({
        success: false,
        message: 'Contact data is required'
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

    // Generate business overview using optimized AI processing
    const businessOverview = await generateBusinessOverviewOptimized(
      transcriptText,
      contactData
    );

    res.json({
      success: true,
      data: businessOverview
    });
  } catch (error) {
    console.error('Error generating business overview:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate business overview'
    });
  }
});

export default router;