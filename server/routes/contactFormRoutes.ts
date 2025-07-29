import { Router } from 'express';
import { db } from '../db';
import { contactFormSubmissions, insertContactFormSubmissionSchema } from '@shared/schema';
import { eq, desc } from 'drizzle-orm';

const router = Router();

// Submit contact form data
router.post('/submit', async (req, res) => {
  try {
    // Validate request body
    const validatedData = insertContactFormSubmissionSchema.parse(req.body);
    
    // Add user ID from session
    const userId = (req as any).user?.id;
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'User authentication required'
      });
    }

    // Calculate completion time if start time provided
    const formStartTime = req.body.formStartTime;
    const completionTime = formStartTime ? Math.round((Date.now() - formStartTime) / 1000) : null;

    // Insert form submission with proper data structure
    const submissionData = {
      meetingId: validatedData.meetingId,
      userId,
      ghlContactId: validatedData.ghlContactId || null,
      fullName: validatedData.fullName,
      email: validatedData.email,
      mobile: validatedData.mobile || null,
      website: validatedData.website || null,
      industry: validatedData.industry || null,
      businessBrief: validatedData.businessBrief || null,
      clientTypes: validatedData.clientTypes || null,
      businessChallenges: validatedData.businessChallenges || null,
      teamDetails: validatedData.teamDetails || null,
      timeManagement: validatedData.timeManagement || null,
      overwhelmStress: validatedData.overwhelmStress || null,
      birthday: validatedData.birthday || null,
      passions: validatedData.passions || null,
      personality: validatedData.personality || null,
      techSavviness: validatedData.techSavviness || null,
      freeTimeActivities: validatedData.freeTimeActivities || null,
      currentBook: validatedData.currentBook || null,
      appliedSuggestions: validatedData.appliedSuggestions || [],
      extractionSummary: validatedData.extractionSummary || null,
      completionTime,
    };

    const [submission] = await db.insert(contactFormSubmissions).values([submissionData]).returning();

    res.json({
      success: true,
      data: submission,
      message: 'Contact form submitted successfully'
    });

  } catch (error) {
    console.error('Error submitting contact form:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to submit contact form',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Get contact form submissions for a meeting
router.get('/meeting/:meetingId', async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    
    if (!meetingId) {
      return res.status(400).json({
        success: false,
        message: 'Meeting ID is required'
      });
    }

    const submissions = await db.select()
      .from(contactFormSubmissions)
      .where(eq(contactFormSubmissions.meetingId, meetingId))
      .orderBy(desc(contactFormSubmissions.createdAt));

    res.json({
      success: true,
      data: submissions
    });

  } catch (error) {
    console.error('Error fetching contact form submissions:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch contact form submissions'
    });
  }
});

// Get all contact form submissions for a user
router.get('/user/:userId?', async (req, res) => {
  try {
    const userId = req.params.userId ? parseInt(req.params.userId) : (req as any).user?.id;
    
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'User ID required'
      });
    }

    const submissions = await db.select()
      .from(contactFormSubmissions)
      .where(eq(contactFormSubmissions.userId, userId))
      .orderBy(desc(contactFormSubmissions.createdAt));

    res.json({
      success: true,
      data: submissions
    });

  } catch (error) {
    console.error('Error fetching user contact forms:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch contact forms'
    });
  }
});

// Get specific contact form submission
router.get('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    
    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Submission ID is required'
      });
    }

    const [submission] = await db.select()
      .from(contactFormSubmissions)
      .where(eq(contactFormSubmissions.id, id))
      .limit(1);

    if (!submission) {
      return res.status(404).json({
        success: false,
        message: 'Contact form submission not found'
      });
    }

    res.json({
      success: true,
      data: submission
    });

  } catch (error) {
    console.error('Error fetching contact form submission:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch contact form submission'
    });
  }
});

export default router;