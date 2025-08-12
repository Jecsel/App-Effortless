// Chat routes for context-aware AI assistance
import express from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db.js';
import { sharedAnalysisWorkflowSubmissions } from '../../shared/schema.js';
import { generateObjectivesChat } from '../services/objectivesChatService.js';

const router = express.Router();

// Context-aware chat for objectives refinement
router.post('/objectives', async (req, res) => {
  try {
    const { shareToken, message, currentObjectives, workflowContext } = req.body;

    if (!shareToken || !message) {
      return res.status(400).json({ error: 'Share token and message are required' });
    }

    // Fetch current submission for additional context
    const submission = await db
      .select()
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken))
      .limit(1);

    if (submission.length === 0) {
      return res.status(404).json({ error: 'Analysis submission not found' });
    }

    const submissionData = submission[0];

    // Build comprehensive context
    const fullContext = {
      ...workflowContext,
      currentStep: submissionData.currentStep,
      submissionData: {
        // Step 1: Personal Profile
        talentName: submissionData.talentName,
        talentEmail: submissionData.talentEmail,
        talentPhone: submissionData.talentPhone,
        passions: submissionData.passions,
        personality: submissionData.personality,
        techComfortLevel: submissionData.techComfortLevel,
        freeTimeActivities: submissionData.freeTimeActivities,
        currentReading: submissionData.currentReading,
        
        // Step 2: Business Core
        website: submissionData.website,
        socialPages: submissionData.socialPages,
        industryType: submissionData.industryType,
        businessDescription: submissionData.businessDescription,
        primaryClientTypes: submissionData.primaryClientTypes,
        coreCompanyValues: submissionData.coreCompanyValues,
        businessRunningLength: submissionData.businessRunningLength,
        currentSoftwareTools: submissionData.currentSoftwareTools,
        
        // Step 3: Operational Insights  
        currentChallenges: submissionData.currentChallenges,
        busyImpactData: submissionData.busyImpactData,
        timeAllocationData: submissionData.timeAllocationData,
        teamStructureData: submissionData.teamStructureData,
        goals12Months: submissionData.goals12Months,
        
        // Step 4: Current Objectives
        coreObjectives: submissionData.coreObjectives || []
      }
    };

    // Generate AI response with context
    const chatResponse = await generateObjectivesChat({
      message,
      currentObjectives,
      context: fullContext,
      shareToken
    });

    res.json(chatResponse);

  } catch (error) {
    console.error('Objectives chat error:', error);
    res.status(500).json({ 
      error: 'Failed to generate chat response',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Get chat history (if we implement persistence later)
router.get('/objectives/:shareToken/history', async (req, res) => {
  try {
    const { shareToken } = req.params;
    
    // For now, return empty history since we're not persisting chat
    // This can be implemented later if needed
    res.json({ messages: [] });
    
  } catch (error) {
    console.error('Get chat history error:', error);
    res.status(500).json({ error: 'Failed to get chat history' });
  }
});

export { router as chatRoutes };
export default router;