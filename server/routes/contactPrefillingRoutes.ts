import { Router } from 'express';
import { GHLContactPrefillingService } from '../services/ghlContactPrefillingService';
import { BusinessFieldsAnalysisService } from '../services/businessFieldsAnalysisService';
// Simple auth middleware inline
const requireAuth = (req: any, res: any, next: any) => {
  if (req.isAuthenticated && req.isAuthenticated()) {
    return next();
  }
  res.status(401).json({ message: 'Authentication required' });
};

const router = Router();

// Get contact prefill data for a meeting
router.get('/meeting/:meetingId', requireAuth, async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    
    if (isNaN(meetingId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid meeting ID'
      });
    }

    const contactData = await GHLContactPrefillingService.getContactDataForMeeting(meetingId);
    
    // Enhanced analysis for business fields
    const businessFieldsAnalysis = await BusinessFieldsAnalysisService.analyzeBusinessFields(meetingId);
    
    // Combine GHL data with AI analysis
    const enhancedData = {
      ...contactData,
      // Override with AI analysis if more confident
      industryType: businessFieldsAnalysis?.industryType || contactData.industryType,
      businessDescription: businessFieldsAnalysis?.businessDescription || contactData.businessDescription,
      businessRunningLength: businessFieldsAnalysis?.businessRunningLength || contactData.businessRunningLength,
      website: businessFieldsAnalysis?.websiteUrl || contactData.website,
      // Track analysis metadata
      analysisMetadata: {
        ghlConfidence: contactData.confidence,
        aiConfidence: businessFieldsAnalysis?.confidence || 0,
        aiSource: businessFieldsAnalysis?.source || 'none',
        combinedConfidence: Math.max(contactData.confidence, businessFieldsAnalysis?.confidence || 0)
      }
    };
    
    res.json({
      success: true,
      data: enhancedData
    });

  } catch (error) {
    console.error('Error getting contact prefill data:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get contact data'
    });
  }
});

// Get contact prefill data by share token
router.get('/share/:shareToken', async (req, res) => {
  try {
    const { shareToken } = req.params;
    
    // This endpoint can be enhanced later to work with share tokens
    // For now, we'll return empty data for public access
    res.json({
      success: true,
      data: {
        source: 'none',
        confidence: 0
      }
    });

  } catch (error) {
    console.error('Error getting contact prefill data by share token:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get contact data'
    });
  }
});

export { router as default };