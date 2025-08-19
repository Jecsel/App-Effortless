// Industry matching API routes for AI-powered industry analysis
import { Router } from 'express';
import { storage } from '../storage';
import { IndustryMatchingService } from '../services/industryMatchingService.js';
import { INDUSTRY_TYPES } from '../../shared/constants/industryTypes.js';

const requireAuth = (req: any, res: any, next: any) => {
  if (req.isAuthenticated && req.isAuthenticated()) {
    return next();
  }
  res.status(401).json({ message: 'Authentication required' });
};

const router = Router();

// AI-powered industry matching endpoint
router.post('/match', requireAuth, async (req, res) => {
  try {
    const { description, meetingId } = req.body;

    if (!description || typeof description !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Description is required'
      });
    }

    if (description.trim().length < 3) {
      return res.status(400).json({
        success: false,
        message: 'Description must be at least 3 characters'
      });
    }

    console.log(`🧠 AI Industry Matching: "${description}" (Meeting: ${meetingId || 'N/A'})`);

    // Get additional context from meeting if available
    let additionalContext = '';
    if (meetingId) {
      try {
        const meeting = await storage.getMeetingById(meetingId);
        const transcript = await storage.getTranscriptByMeetingId(meetingId);
        if (transcript?.content) {
          // Get a small sample of the transcript for context
          const content = Array.isArray(transcript.content) 
            ? transcript.content.map(item => item.text).join(' ')
            : transcript.content;
          additionalContext = content.slice(0, 500);
        }
      } catch (error) {
        console.warn('Could not fetch meeting context:', error);
      }
    }

    const result = await IndustryMatchingService.matchIndustry(description, additionalContext);

    res.json({
      success: true,
      data: result
    });

  } catch (error) {
    console.error('Error in industry matching:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to match industry'
    });
  }
});

// Get all predefined industry types
router.get('/types', (req, res) => {
  try {
    res.json({
      success: true,
      data: {
        industries: INDUSTRY_TYPES,
        count: INDUSTRY_TYPES.length
      }
    });
  } catch (error) {
    console.error('Error fetching industry types:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch industry types'
    });
  }
});

export default router;