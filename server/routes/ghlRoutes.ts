import express from 'express';
import { requireAuth } from '../auth';
import { ghlService } from '../services/ghlService';
import { db } from '../db';
import { ghlContacts, ghlOpportunities, meetingClientLinks } from '../../shared/schema';
import { eq } from 'drizzle-orm';

const router = express.Router();

// Test GHL connection
router.get('/test-connection', requireAuth, async (req, res) => {
  try {
    const result = await ghlService.testConnection();
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Sync GHL contacts
router.post('/sync-contacts', requireAuth, async (req, res) => {
  try {
    const result = await ghlService.syncContacts();
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      contactsSynced: 0,
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Sync GHL opportunities
router.post('/sync-opportunities', requireAuth, async (req, res) => {
  try {
    const result = await ghlService.syncOpportunities();
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      opportunitiesSynced: 0,
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Get GHL contacts with optional search
router.get('/contacts', requireAuth, async (req, res) => {
  try {
    const { search, limit = '50' } = req.query;
    
    let query = db.select().from(ghlContacts);
    
    if (search) {
      // Add search functionality later
    }
    
    const contacts = await query.limit(parseInt(limit as string));
    
    res.json({ contacts });
  } catch (error) {
    res.status(500).json({
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Get GHL opportunities
router.get('/opportunities', requireAuth, async (req, res) => {
  try {
    const { limit = '50' } = req.query;
    
    const opportunities = await db.select({
      id: ghlOpportunities.id,
      name: ghlOpportunities.name,
      monetaryValue: ghlOpportunities.monetaryValue,
      status: ghlOpportunities.status,
      pipelineStageId: ghlOpportunities.pipelineStageId,
      contactId: ghlOpportunities.contactId,
      expectedCloseDate: ghlOpportunities.expectedCloseDate
    })
    .from(ghlOpportunities)
    .limit(parseInt(limit as string));
    
    res.json({ opportunities });
  } catch (error) {
    res.status(500).json({
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Get meeting-client links for a specific meeting
router.get('/meetings/:meetingId/links', requireAuth, async (req, res) => {
  try {
    const { meetingId } = req.params;
    
    const links = await db.select({
      id: meetingClientLinks.id,
      contactId: meetingClientLinks.ghlContactId,
      relationshipType: meetingClientLinks.relationshipType,
      confidenceScore: meetingClientLinks.confidenceScore,
      matchMethod: meetingClientLinks.matchMethod,
      verifiedByUser: meetingClientLinks.verifiedByUser,
      contact: {
        id: ghlContacts.id,
        firstName: ghlContacts.firstName,
        lastName: ghlContacts.lastName,
        email: ghlContacts.email,
        companyName: ghlContacts.companyName
      }
    })
    .from(meetingClientLinks)
    .innerJoin(ghlContacts, eq(meetingClientLinks.ghlContactId, ghlContacts.id))
    .where(eq(meetingClientLinks.meetingId, parseInt(meetingId)));
    
    res.json({ links });
  } catch (error) {
    res.status(500).json({
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Auto-match meetings to GHL contacts
router.post('/auto-match-meetings', requireAuth, async (req, res) => {
  try {
    const { autoMatcher } = await import('../services/autoMatcher');
    
    const result = await autoMatcher.matchAllMeetings();
    
    const message = result.successfulMatches > 0 
      ? `Auto-matching complete: ${result.successfulMatches} meetings linked to contacts (${result.totalProcessed} processed)`
      : `Auto-matching complete: No new matches found (${result.totalProcessed} meetings processed)`;
    
    res.json({
      success: true,
      message,
      ...result
    });
  } catch (error) {
    console.error('Auto-matching error:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Auto-matching failed'
    });
  }
});

export default router;