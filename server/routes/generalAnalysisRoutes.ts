/**
 * Routes for handling general analysis generation and management
 */

import { Router } from 'express';
import { GeneralAnalysisService } from '../services/generalAnalysisService';
import { storage } from '../storage';
import { requireAuth } from '../auth';
import * as Sentry from '@sentry/node';

const router = Router();

/**
 * Generate general analysis for a meeting
 */
router.post('/api/general-analysis/generate/:meetingId', requireAuth, async (req: any, res: any) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    
    // Get meeting and transcript
    const meeting = await storage.getMeetingById(meetingId);
    if (!meeting) {
      return res.status(404).json({ error: 'Meeting not found' });
    }
    
    const transcript = await storage.getTranscriptByMeetingId(meetingId);
    if (!transcript || !transcript.rawText) {
      return res.status(400).json({ error: 'No transcript available for analysis' });
    }
    
    // Generate the new general analysis
    const generalAnalysis = await GeneralAnalysisService.generateGeneralAnalysis(
      meetingId,
      transcript.rawText,
      meeting.participants.map((p: any) => p.name || p.email || 'Unknown'),
      meeting.recordingUrl,
      meeting.duration
    );
    
    // Check if an analysis submission already exists for this meeting
    const existingSubmissions = await storage.getAnalysisSubmissionsByMeetingId(meetingId);
    
    if (existingSubmissions.length > 0) {
      // Update the existing submission with the new general_analysis
      const submission = existingSubmissions[0];
      await storage.updateAnalysisSubmission(submission.id, {
        generalAnalysis: JSON.stringify(generalAnalysis)
      });
      
      res.json({
        message: 'General analysis updated successfully',
        submissionId: submission.id,
        analysis: generalAnalysis
      });
    } else {
      // Create a new submission with the general_analysis
      const newSubmission = await storage.createAnalysisSubmission({
        meetingId,
        submittedBy: req.user?.id || null,
        status: 'in_progress',
        generalAnalysis: JSON.stringify(generalAnalysis),
        personalDetails: JSON.stringify(generalAnalysis.steps[0]?.fields || {}),
        businessDetails: JSON.stringify(generalAnalysis.steps[1]?.fields || {}),
        operationDetails: JSON.stringify(generalAnalysis.steps[2]?.fields || {}),
        coreRoleObjectives: null,
        keyTasks: null
      });
      
      res.json({
        message: 'General analysis created successfully',
        submissionId: newSubmission.id,
        analysis: generalAnalysis
      });
    }
    
  } catch (error) {
    console.error('Error generating general analysis:', error);
    Sentry.captureException(error);
    res.status(500).json({ 
      error: 'Failed to generate general analysis',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * Get parsed general analysis for a meeting
 */
router.get('/api/general-analysis/meeting/:meetingId', requireAuth, async (req: any, res: any) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    const userId = req.user.id;
    const userRole = req.user.role;
    
    // Check meeting access - super_admin can access any meeting
    if (userRole !== 'super_admin') {
      const meeting = await storage.getMeetingById(meetingId);
      if (!meeting || meeting.userId !== userId) {
        return res.status(403).json({ error: 'Access denied to this meeting' });
      }
    }
    
    // Get analysis submissions for this meeting
    const submissions = await storage.getAnalysisSubmissionsByMeetingId(meetingId);
    
    if (submissions.length === 0) {
      return res.status(404).json({ error: 'No analysis found for this meeting' });
    }
    
    const submission = submissions[0];
    
    // Parse the general analysis if it exists
    if (submission.generalAnalysis) {
      const parsedAnalysis = GeneralAnalysisService.parseGeneralAnalysis(submission.generalAnalysis);
      
      if (parsedAnalysis) {
        return res.json({
          submissionId: submission.id,
          analysis: parsedAnalysis,
          status: submission.status,
          createdAt: submission.createdAt,
          updatedAt: submission.updatedAt
        });
      }
    }
    
    // Return raw submission data if no general_analysis
    res.json({
      submissionId: submission.id,
      analysis: null,
      status: submission.status,
      personalDetails: submission.personalDetails ? JSON.parse(submission.personalDetails) : null,
      businessDetails: submission.businessDetails ? JSON.parse(submission.businessDetails) : null,
      operationDetails: submission.operationDetails ? JSON.parse(submission.operationDetails) : null,
      createdAt: submission.createdAt,
      updatedAt: submission.updatedAt
    });
    
  } catch (error) {
    console.error('Error retrieving general analysis:', error);
    Sentry.captureException(error);
    res.status(500).json({ 
      error: 'Failed to retrieve general analysis',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * Update specific step in general analysis
 */
router.patch('/api/general-analysis/:submissionId/step/:stepNumber', requireAuth, async (req: any, res: any) => {
  try {
    const submissionId = parseInt(req.params.submissionId);
    const stepNumber = parseInt(req.params.stepNumber);
    
    if (stepNumber < 1 || stepNumber > 5) {
      return res.status(400).json({ error: 'Invalid step number. Must be between 1 and 5' });
    }
    
    // Get the submission
    const submission = await storage.getAnalysisSubmissionById(submissionId);
    if (!submission) {
      return res.status(404).json({ error: 'Analysis submission not found' });
    }
    
    // Parse existing general analysis
    let generalAnalysis = submission.generalAnalysis 
      ? GeneralAnalysisService.parseGeneralAnalysis(submission.generalAnalysis)
      : null;
    
    if (!generalAnalysis) {
      return res.status(400).json({ error: 'No general analysis structure found' });
    }
    
    // Update the specific step
    const stepIndex = generalAnalysis.steps.findIndex(s => s.step === stepNumber);
    if (stepIndex !== -1) {
      generalAnalysis.steps[stepIndex] = {
        ...generalAnalysis.steps[stepIndex],
        fields: { ...generalAnalysis.steps[stepIndex].fields, ...req.body.fields },
        isComplete: req.body.isComplete !== undefined ? req.body.isComplete : generalAnalysis.steps[stepIndex].isComplete,
        completedAt: req.body.isComplete ? new Date().toISOString() : generalAnalysis.steps[stepIndex].completedAt,
        lastModified: new Date().toISOString()
      };
    }
    
    // Save the updated analysis
    await storage.updateAnalysisSubmission(submissionId, {
      generalAnalysis: JSON.stringify(generalAnalysis)
    });
    
    res.json({
      message: `Step ${stepNumber} updated successfully`,
      step: generalAnalysis.steps[stepIndex]
    });
    
  } catch (error) {
    console.error('Error updating general analysis step:', error);
    Sentry.captureException(error);
    res.status(500).json({ 
      error: 'Failed to update analysis step',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export default router;