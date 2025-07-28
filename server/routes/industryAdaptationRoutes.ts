import { Router } from 'express';
import { industryAdaptationService } from '../services/industryAdaptationService';
import { db } from '../db';
import { transcripts } from '../../shared/schema';
import { eq } from 'drizzle-orm';

const router = Router();

// Get industry adaptation configuration
router.get('/adapt/:industryType', async (req, res) => {
  try {
    const { industryType } = req.params;
    const { priority = 'all' } = req.query;

    if (!industryType) {
      return res.status(400).json({
        success: false,
        message: 'Industry type is required'
      });
    }

    const adaptation = industryAdaptationService.getIndustryAdaptation(industryType);
    const fieldTemplates = industryAdaptationService.getAdaptedFieldTemplates(
      industryType, 
      priority as 'all' | 'high' | 'medium'
    );

    res.json({
      success: true,
      data: {
        industryInfo: {
          displayName: adaptation.displayName,
          primaryColor: adaptation.primaryColor,
          accentColor: adaptation.accentColor,
          industryType: adaptation.industryType
        },
        fieldTemplates,
        terminology: adaptation.commonTerminology,
        priorityFields: adaptation.priorityFields,
        industryInsights: adaptation.industryInsights
      }
    });

  } catch (error) {
    console.error('Error getting industry adaptation:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get industry adaptation'
    });
  }
});

// Generate industry-specific analysis
router.post('/analyze/:industryType/:meetingId', async (req, res) => {
  try {
    const { industryType, meetingId } = req.params;
    const { analysisType = 'businessOverview' } = req.body;

    if (!industryType || !meetingId) {
      return res.status(400).json({
        success: false,
        message: 'Industry type and meeting ID are required'
      });
    }

    const meetingIdNum = parseInt(meetingId);

    // Get transcript for the meeting
    const transcript = await db.select()
      .from(transcripts)
      .where(eq(transcripts.meetingId, meetingIdNum))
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

    // Generate industry-specific analysis
    const analysis = await industryAdaptationService.generateIndustrySpecificAnalysis(
      industryType,
      transcriptText,
      analysisType as any
    );

    res.json({
      success: true,
      data: {
        industryType,
        analysisType,
        analysis,
        industryContext: industryAdaptationService.getIndustryInsights(industryType)
      }
    });

  } catch (error) {
    console.error('Error generating industry-specific analysis:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate industry-specific analysis'
    });
  }
});

// Get all available industries
router.get('/industries', async (req, res) => {
  try {
    const industries = industryAdaptationService.getAvailableIndustries();
    const industriesWithInfo = industries.map(industry => ({
      industryType: industry,
      ...industryAdaptationService.getIndustryDisplayInfo(industry)
    }));

    res.json({
      success: true,
      data: {
        industries: industriesWithInfo,
        count: industries.length
      }
    });

  } catch (error) {
    console.error('Error getting industries:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get available industries'
    });
  }
});

// Validate industry-specific field
router.post('/validate/:industryType', async (req, res) => {
  try {
    const { industryType } = req.params;
    const { fieldName, value } = req.body;

    if (!industryType || !fieldName) {
      return res.status(400).json({
        success: false,
        message: 'Industry type and field name are required'
      });
    }

    const isValid = industryAdaptationService.validateIndustrySpecificField(
      industryType,
      fieldName,
      value
    );

    res.json({
      success: true,
      data: {
        fieldName,
        value,
        isValid,
        industryType
      }
    });

  } catch (error) {
    console.error('Error validating field:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to validate field'
    });
  }
});

// Get industry terminology
router.get('/terminology/:industryType', async (req, res) => {
  try {
    const { industryType } = req.params;

    if (!industryType) {
      return res.status(400).json({
        success: false,
        message: 'Industry type is required'
      });
    }

    const terminology = industryAdaptationService.getIndustryTerminology(industryType);
    const insights = industryAdaptationService.getIndustryInsights(industryType);

    res.json({
      success: true,
      data: {
        industryType,
        terminology,
        insights
      }
    });

  } catch (error) {
    console.error('Error getting terminology:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get industry terminology'
    });
  }
});

export default router;