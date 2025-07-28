import { Router } from 'express';
import { extractSmartFields, extractSpecificFields } from '../services/smartFieldExtractor';
import { db } from '../db';
import { transcripts } from '../../shared/schema';
import { eq } from 'drizzle-orm';

const router = Router();

// Extract all smart fields from meeting transcript
router.post('/extract/:meetingId', async (req, res) => {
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

    // Extract smart fields using AI
    const extractionResult = await extractSmartFields(
      transcriptText,
      contactData,
      meetingTitle
    );

    res.json({
      success: true,
      data: extractionResult
    });

  } catch (error) {
    console.error('Error extracting smart fields:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to extract smart fields from transcript'
    });
  }
});

// Extract specific fields only
router.post('/extract-specific/:meetingId', async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    const { fieldNames, contactData } = req.body;

    if (!meetingId) {
      return res.status(400).json({
        success: false,
        message: 'Meeting ID is required'
      });
    }

    if (!fieldNames || !Array.isArray(fieldNames)) {
      return res.status(400).json({
        success: false,
        message: 'fieldNames array is required'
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

    // Extract specific fields
    const suggestions = await extractSpecificFields(
      transcriptText,
      fieldNames,
      contactData
    );

    res.json({
      success: true,
      data: suggestions
    });

  } catch (error) {
    console.error('Error extracting specific fields:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to extract specific fields from transcript'
    });
  }
});

// Test extraction with custom text
router.post('/test', async (req, res) => {
  try {
    const { text, contactData, meetingTitle, fieldNames } = req.body;

    if (!text) {
      return res.status(400).json({
        success: false,
        message: 'Text content is required for testing'
      });
    }

    let result;
    if (fieldNames && Array.isArray(fieldNames)) {
      // Extract specific fields
      result = await extractSpecificFields(text, fieldNames, contactData);
    } else {
      // Extract all fields
      result = await extractSmartFields(text, contactData, meetingTitle);
    }

    res.json({
      success: true,
      data: result,
      debug: {
        textLength: text.length,
        extractionType: fieldNames ? 'specific' : 'full',
        fieldsRequested: fieldNames || 'all'
      }
    });

  } catch (error) {
    console.error('Error in field extraction test:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to test field extraction'
    });
  }
});

export default router;