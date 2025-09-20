import { Router } from 'express';
import { GHLContactPrefillingService } from '../services/ghlContactPrefillingService';
import { BusinessFieldsAnalysisService } from '../services/businessFieldsAnalysisService';
import { BusinessOverviewOrchestrator } from '../services/businessOverviewOrchestrator';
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

    // Use quick analysis for responsive UI (optimized for speed)
    const businessOverview = await BusinessOverviewOrchestrator.quickBusinessAnalysis(meetingId);
    
    // Get basic GHL contact data for fallback
    const contactData = await GHLContactPrefillingService.getContactDataForMeeting(meetingId);
    
    // Combine all sources with intelligent prioritization
    const enhancedData = {
      ...contactData,
      // Business Overview fields from orchestrator
      website: businessOverview.website || contactData.website,
      socialPages: businessOverview.socialPages || [],
      industryType: businessOverview.industryType || contactData.industryType,
      
      // Enhanced industry fields
      selectedIndustries: businessOverview.selectedIndustries || [],
      subIndustryDetails: businessOverview.subIndustryDetails || [],
      customIndustries: businessOverview.customIndustries || [],
      reasoning: businessOverview.reasoning || '',
      
      businessDescription: businessOverview.businessDescription || contactData.businessDescription,
      primaryClientTypes: businessOverview.primaryClientTypes || [],
      coreCompanyValues: businessOverview.coreCompanyValues || [],
      businessRunningLength: businessOverview.businessRunningLength || contactData.businessRunningLength,
      currentSoftwareTools: businessOverview.currentSoftwareTools || [],
      // Enhanced metadata
      analysisMetadata: {
        ghlConfidence: contactData.confidence,
        orchestratorUsed: true,
        hasBusinessOverview: Object.keys(businessOverview).length > 0,
        fieldsPopulated: Object.keys(businessOverview).length,
        combinedConfidence: contactData.confidence * 0.5 + 0.5 // Boost for orchestrator
      }
    };
    
    // Trigger comprehensive background analysis for future requests
    BusinessOverviewOrchestrator.triggerBackgroundAnalysis(meetingId);
    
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