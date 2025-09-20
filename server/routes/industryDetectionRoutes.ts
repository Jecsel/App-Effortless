import { Router } from 'express';
import { detectIndustryFromTranscript, quickIndustryDetection } from '../services/smartIndustryDetector';
import { industryDetectionService } from '../services/industryDetectionService';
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

// Enhanced industry detection test endpoint
router.post('/test-enhanced', async (req, res) => {
  try {
    const { 
      transcript, 
      website, 
      businessDescription, 
      currentIndustry,
      customIndustry,
      testScenarios 
    } = req.body;

    // If test scenarios are provided, run them
    if (testScenarios && Array.isArray(testScenarios)) {
      const results = [];
      
      for (const scenario of testScenarios) {
        const result = await industryDetectionService.detectIndustry({
          transcript: scenario.transcript,
          website: scenario.website,
          businessDescription: scenario.businessDescription,
          currentIndustry: scenario.currentIndustry,
          customIndustry: scenario.customIndustry
        });
        
        results.push({
          scenario: scenario.name || 'Unnamed',
          detectedIndustry: result.detectedIndustry,
          confidence: result.confidence,
          sources: result.sources.map(s => ({ 
            type: s.type, 
            weight: s.weight, 
            evidenceCount: s.evidence.length 
          })),
          aiModel: result.aiModel,
          fallbackUsed: !!(result.fallbackAnalysis?.websiteIndustry || result.fallbackAnalysis?.suggestedCategory)
        });
      }
      
      return res.json({
        success: true,
        results,
        summary: {
          totalScenarios: results.length,
          averageConfidence: results.reduce((sum, r) => sum + r.confidence, 0) / results.length,
          uniqueIndustries: Array.from(new Set(results.map(r => r.detectedIndustry)))
        }
      });
    }
    
    // Single detection test
    const result = await industryDetectionService.detectIndustry({
      transcript,
      website,
      businessDescription,
      currentIndustry,
      customIndustry
    });

    res.json({
      success: true,
      data: result,
      debug: {
        hasTranscript: !!transcript,
        hasWebsite: !!website,
        hasDescription: !!businessDescription,
        hasCurrentIndustry: !!currentIndustry,
        hasCustom: !!customIndustry
      }
    });

  } catch (error) {
    console.error('Error in enhanced industry detection test:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to test enhanced industry detection',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export default router;