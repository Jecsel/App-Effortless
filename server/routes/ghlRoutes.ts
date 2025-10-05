import express from 'express';
import { requireAuth } from '../auth';
import { ghlService } from '../services/ghlService';
import { db } from '../db';
import { ghlContacts, ghlOpportunities, meetingClientLinks, meetings, transcripts, salesAnalyses } from '../../shared/schema';
import { eq, and, like, desc, sql } from 'drizzle-orm';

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

// Sync GHL contacts - redirect to simple sync to avoid JSON streaming issues
router.post('/sync-contacts', requireAuth, async (req, res) => {
  try {
    const result = await ghlService.syncContacts({ maxContacts: 2000 });
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      contactsSynced: 0,
      contactsUpdated: 0,
      totalProcessed: 0,
      errors: [error instanceof Error ? error.message : 'Unknown error'],
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Simple sync endpoint for basic usage
router.post('/sync-contacts-simple', requireAuth, async (req, res) => {
  try {
    const result = await ghlService.syncContacts();
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      contactsSynced: 0,
      contactsUpdated: 0,
      totalProcessed: 0,
      errors: [error instanceof Error ? error.message : 'Unknown error'],
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Sync GHL opportunities
router.post('/sync-opportunities', requireAuth, async (req, res) => {
  try {
    const { maxOpportunities = 1000 } = req.body;
    const result = await ghlService.syncOpportunities({ maxOpportunities });
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      opportunitiesSynced: 0,
      opportunitiesUpdated: 0,
      totalProcessed: 0,
      errors: [error instanceof Error ? error.message : 'Unknown error'],
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Get single GHL contact by ghlContactId
router.get('/contacts/:ghlContactId', requireAuth, async (req, res) => {
  try {
    const { ghlContactId } = req.params;
    
    // Find contact by ghlContactId
    const contact = await db.select({
      id: ghlContacts.id,
      ghlContactId: ghlContacts.ghlContactId,
      firstName: ghlContacts.firstName,
      lastName: ghlContacts.lastName,
      email: ghlContacts.email,
      phone: ghlContacts.phone,
      companyName: ghlContacts.companyName,
      source: ghlContacts.source,
      tags: ghlContacts.tags,
      locationId: ghlContacts.locationId,
      createdAt: ghlContacts.createdAt,
      updatedAt: ghlContacts.updatedAt,
    })
    .from(ghlContacts)
    .where(eq(ghlContacts.ghlContactId, ghlContactId))
    .limit(1);

    if (contact.length === 0) {
      return res.status(404).json({ error: 'Contact not found' });
    }

    res.json(contact[0]);
  } catch (error) {
    console.error('Error fetching contact by ghlContactId:', error);
    res.status(500).json({ error: 'Failed to fetch contact' });
  }
});

// Get GHL contacts with optional search
router.get('/contacts', requireAuth, async (req, res) => {
  try {
    const { search, limit = '500' } = req.query;
    
    // Get meeting counts for each contact (simplified for PostgreSQL compatibility)
    const meetingData = await db.select({
      contactId: meetingClientLinks.ghlContactId,
      meetingCount: sql<number>`COUNT(DISTINCT ${meetingClientLinks.meetingId})`,
    })
    .from(meetingClientLinks)
    .innerJoin(meetings, eq(meetingClientLinks.meetingId, meetings.id))
    .groupBy(meetingClientLinks.ghlContactId);

    // Build base query
    const baseQuery = db.select({
      id: ghlContacts.id,
      ghlContactId: ghlContacts.ghlContactId,
      firstName: ghlContacts.firstName,
      lastName: ghlContacts.lastName,
      email: ghlContacts.email,
      phone: ghlContacts.phone,
      companyName: ghlContacts.companyName,
      source: ghlContacts.source,
      tags: ghlContacts.tags,
      locationId: ghlContacts.locationId,
      createdAt: ghlContacts.createdAt,
      updatedAt: ghlContacts.updatedAt,
    })
    .from(ghlContacts);

    // Apply search filter if provided and execute query
    let contacts;
    if (search && typeof search === 'string' && search.trim()) {
      const searchTerm = `%${search.trim().toLowerCase()}%`;
      contacts = await baseQuery.where(
        sql`(
          LOWER(${ghlContacts.firstName}) LIKE ${searchTerm} OR
          LOWER(${ghlContacts.lastName}) LIKE ${searchTerm} OR
          LOWER(${ghlContacts.email}) LIKE ${searchTerm} OR
          LOWER(${ghlContacts.companyName}) LIKE ${searchTerm} OR
          ${ghlContacts.phone} LIKE ${searchTerm} OR
          LOWER(CONCAT(${ghlContacts.firstName}, ' ', ${ghlContacts.lastName})) LIKE ${searchTerm}
        )`
      ).limit(parseInt(limit as string));
    } else {
      contacts = await baseQuery.limit(parseInt(limit as string));
    }

    // Create a map of meeting data by contact ID
    const meetingDataMap = new Map();
    meetingData.forEach(data => {
      // For now, provide empty call types - these will be populated later via client-side logic
      const callTypes = {
        tradieva: 0,
        strategy: 0,
        discovery: 0,
        'follow-up': 0,
        kickoff: 0,
        other: 0
      };
      meetingDataMap.set(data.contactId, {
        meetingCount: data.meetingCount,
        callTypes: callTypes,
        hasCallType: (type: string) => false // Simplified for now
      });
    });

    // Merge contact data with meeting data
    const enrichedContacts = contacts.map(contact => {
      const meetingInfo = meetingDataMap.get(contact.id) || {
        meetingCount: 0,
        callTypes: {},
        hasCallType: () => false
      };
      
      return {
        ...contact,
        meetingCount: meetingInfo.meetingCount,
        callTypes: meetingInfo.callTypes,
        hasCallType: meetingInfo.hasCallType
      };
    });
    
    // Return contacts directly (not wrapped in object)
    res.json(enrichedContacts);
  } catch (error) {
    console.error('Error fetching GHL contacts:', error);
    res.status(500).json({
      message: error instanceof Error ? error.message : 'Failed to fetch contacts'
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

// Get meeting-client links for a specific meeting with opportunity data
router.get('/meetings/:meetingId/links', requireAuth, async (req, res) => {
  try {
    const { meetingId } = req.params;
    
    // Get contact links
    const links = await db.select({
      id: meetingClientLinks.id,
      contactId: meetingClientLinks.ghlContactId,
      relationshipType: meetingClientLinks.relationshipType,
      confidenceScore: meetingClientLinks.confidenceScore,
      matchMethod: meetingClientLinks.matchMethod,
      verifiedByUser: meetingClientLinks.verifiedByUser,
      contact: {
        id: ghlContacts.id,
        ghlContactId: ghlContacts.ghlContactId,
        firstName: ghlContacts.firstName,
        lastName: ghlContacts.lastName,
        email: ghlContacts.email,
        companyName: ghlContacts.companyName
      }
    })
    .from(meetingClientLinks)
    .innerJoin(ghlContacts, eq(meetingClientLinks.ghlContactId, ghlContacts.id))
    .where(eq(meetingClientLinks.meetingId, parseInt(meetingId)));

    // Get opportunity links for this meeting (if any exist)
    const { meetingOpportunityLinks } = await import('../../shared/schema');
    let opportunityLinks: any[] = [];
    
    try {
      opportunityLinks = await db.select({
        id: meetingOpportunityLinks.id,
        meetingId: meetingOpportunityLinks.meetingId,
        ghlOpportunityId: meetingOpportunityLinks.ghlOpportunityId,
        meetingStage: meetingOpportunityLinks.meetingStage,
        opportunity: {
          id: ghlOpportunities.id,
          ghlOpportunityId: ghlOpportunities.ghlOpportunityId,
          name: ghlOpportunities.name,
          monetaryValue: ghlOpportunities.monetaryValue,
          status: ghlOpportunities.status,
          pipelineStageId: ghlOpportunities.pipelineStageId,
          contactId: ghlOpportunities.contactId
        }
      })
      .from(meetingOpportunityLinks)
      .leftJoin(ghlOpportunities, eq(meetingOpportunityLinks.ghlOpportunityId, ghlOpportunities.id))
      .where(eq(meetingOpportunityLinks.meetingId, parseInt(meetingId)));
    } catch (error) {
      // If opportunity links table doesn't exist or has schema issues, continue without it
      console.log('Note: No opportunity links available for this meeting');
      opportunityLinks = [];
    }

    // For contacts that don't have direct opportunity links, try to find opportunities by contact
    const enrichedLinks = await Promise.all(links.map(async (link) => {
      // Check if this contact has any opportunities
      const contactOpportunities = await db.select({
        id: ghlOpportunities.id,
        ghlOpportunityId: ghlOpportunities.ghlOpportunityId,
        name: ghlOpportunities.name,
        monetaryValue: ghlOpportunities.monetaryValue,
        status: ghlOpportunities.status,
        pipelineStageId: ghlOpportunities.pipelineStageId
      })
      .from(ghlOpportunities)
      .where(eq(ghlOpportunities.contactId, link.contact.id))
      .limit(3); // Get up to 3 most recent opportunities for this contact

      return {
        ...link,
        opportunities: contactOpportunities
      };
    }));
    
    res.json({ 
      links: enrichedLinks, 
      opportunityLinks,
      hasDirectOpportunityLinks: opportunityLinks.length > 0
    });
  } catch (error) {
    console.error('Error fetching meeting links:', error);
    res.status(500).json({
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Auto-match meetings to GHL contacts
router.post('/auto-match-meetings', requireAuth, async (req, res) => {
  try {
    console.log('🚀 Starting enhanced auto-match process...');
    const { autoMatcher } = await import('../services/autoMatcher');
    
    const result = await autoMatcher.matchAllMeetings();
    
    console.log('🎯 Auto-matching complete:', result);
    
    const message = result.successfulMatches > 0 
      ? `Auto-matching complete: ${result.successfulMatches} meetings linked to contacts (${result.totalProcessed} processed)`
      : `Auto-matching complete: No new matches found (${result.totalProcessed} meetings processed)`;
    
    res.json({
      success: true,
      message,
      ...result
    });
  } catch (error) {
    console.error('❌ Auto-matching error:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Auto-matching failed'
    });
  }
});

// Bulk auto-match specific meetings
router.post('/bulk-match-meetings', requireAuth, async (req, res) => {
  try {
    const { meetingIds } = req.body;
    
    if (!Array.isArray(meetingIds) || meetingIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'meetingIds array is required and must not be empty'
      });
    }

    console.log(`Starting bulk auto-match for ${meetingIds.length} meetings...`);
    const { autoMatcher } = await import('../services/autoMatcher');
    
    const result = await autoMatcher.bulkMatchMeetings(meetingIds);
    
    const message = result.successfulMatches > 0 
      ? `Bulk matching complete: ${result.successfulMatches} meetings linked to contacts (${result.totalProcessed} processed)`
      : `Bulk matching complete: No new matches found (${result.totalProcessed} meetings processed)`;
    
    res.json({
      success: true,
      message,
      ...result
    });
  } catch (error) {
    console.error('Bulk matching error:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Bulk matching failed'
    });
  }
});

// Get matching statistics
router.get('/matching-stats', requireAuth, async (req, res) => {
  try {
    const { autoMatcher } = await import('../services/autoMatcher');
    const stats = await autoMatcher.getMatchingStats();
    
    res.json({
      success: true,
      stats
    });
  } catch (error) {
    console.error('Error fetching matching stats:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to fetch matching statistics'
    });
  }
});

// Get meetings for a specific customer
router.get('/customers/:id/meetings', async (req, res) => {
  try {
    const customerId = parseInt(req.params.id);
    
    // Get meeting links for this customer with transcript data
    const meetingLinks = await db.select({
      id: meetingClientLinks.id,
      meetingId: meetingClientLinks.meetingId,
      relationshipType: meetingClientLinks.relationshipType,
      confidenceScore: meetingClientLinks.confidenceScore,
      matchMethod: meetingClientLinks.matchMethod,
      verifiedByUser: meetingClientLinks.verifiedByUser,
      meeting: {
        id: meetings.id,
        title: meetings.title,
        startTime: meetings.startTime,
        duration: meetings.duration,
        participants: meetings.participants,
        zoomMeetingId: meetings.zoomMeetingId,
      },
      transcript: {
        id: transcripts.id,
        content: transcripts.content,
        rawText: transcripts.rawText,
      }
    })
    .from(meetingClientLinks)
    .innerJoin(meetings, eq(meetingClientLinks.meetingId, meetings.id))
    .leftJoin(transcripts, eq(meetings.id, transcripts.meetingId))
    .where(eq(meetingClientLinks.ghlContactId, customerId))
    .orderBy(desc(meetings.startTime));

    res.json(meetingLinks);
  } catch (error) {
    console.error('Error fetching customer meetings:', error);
    res.status(500).json({ error: 'Failed to fetch meetings' });
  }
});

// Get analysis data for a specific customer
router.get('/customers/:id/analyses', async (req, res) => {
  try {
    const customerId = parseInt(req.params.id);
    
    // Get all analyses for meetings linked to this customer
    const customerAnalyses = await db.select({
      analysisId: salesAnalyses.id,
      meetingId: salesAnalyses.meetingId,
      overallConfidence: salesAnalyses.overallConfidence,
      analysisData: {
        currentChallenges: salesAnalyses.currentChallenges,
        companyValues: salesAnalyses.companyValues,
        roleSpecifications: salesAnalyses.roleSpecifications,
        jobDescription: salesAnalyses.jobDescription,
        talentProfile: salesAnalyses.talentProfile,
        missingInformation: salesAnalyses.missingInformation
      },
      meetingTitle: meetings.title,
      meetingDate: meetings.startTime,
      analyzedAt: salesAnalyses.analyzedAt
    })
    .from(salesAnalyses)
    .innerJoin(meetings, eq(salesAnalyses.meetingId, meetings.id))
    .innerJoin(meetingClientLinks, eq(meetings.id, meetingClientLinks.meetingId))
    .where(eq(meetingClientLinks.ghlContactId, customerId))
    .orderBy(desc(salesAnalyses.analyzedAt));

    res.json(customerAnalyses);
  } catch (error) {
    console.error('Error fetching customer analyses:', error);
    res.status(500).json({ error: 'Failed to fetch analyses' });
  }
});

// Get opportunities for a specific customer
router.get('/customers/:id/opportunities', requireAuth, async (req, res) => {
  try {
    const customerId = parseInt(req.params.id);
    
    // Get all opportunities for this customer from local database
    const customerOpportunities = await db.select({
      id: ghlOpportunities.id,
      ghlOpportunityId: ghlOpportunities.ghlOpportunityId,
      name: ghlOpportunities.name,
      monetaryValue: ghlOpportunities.monetaryValue,
      status: ghlOpportunities.status,
      source: ghlOpportunities.source,
      assignedTo: ghlOpportunities.assignedTo,
      pipelineId: ghlOpportunities.pipelineId,
      pipelineStageId: ghlOpportunities.pipelineStageId,
      expectedCloseDate: ghlOpportunities.expectedCloseDate,
      customFields: ghlOpportunities.customFields,
      locationId: ghlOpportunities.locationId,
      createdAt: ghlOpportunities.createdAt,
      updatedAt: ghlOpportunities.updatedAt
    })
    .from(ghlOpportunities)
    .where(eq(ghlOpportunities.contactId, customerId))
    .orderBy(desc(ghlOpportunities.createdAt));

    res.json(customerOpportunities);
  } catch (error) {
    console.error('Error fetching customer opportunities:', error);
    res.status(500).json({ error: 'Failed to fetch opportunities' });
  }
});

// Get meeting counts for all customers
router.get('/customers/meeting-counts', requireAuth, async (req, res) => {
  try {
    const meetingCounts = await db.select({
      contactId: meetingClientLinks.ghlContactId,
      meetingCount: sql<number>`COUNT(*)`,
    })
    .from(meetingClientLinks)
    .groupBy(meetingClientLinks.ghlContactId);

    res.json(meetingCounts);
  } catch (error) {
    console.error('Error fetching meeting counts:', error);
    res.status(500).json({ error: 'Failed to fetch meeting counts' });
  }
});

// Get meeting details with call types for filtering
router.get('/customers/meeting-details', requireAuth, async (req, res) => {
  try {
    const meetingDetails = await db.select({
      contactId: meetingClientLinks.ghlContactId,
      meetingTitle: meetings.title,
      meetingType: sql<string>`
        CASE 
          WHEN LOWER(${meetings.title}) LIKE '%tradieva%strategy%session%' THEN 'tradieva'
          WHEN LOWER(${meetings.title}) LIKE '%strategy%session%' THEN 'strategy'
          WHEN LOWER(${meetings.title}) LIKE '%discovery%' THEN 'discovery'
          WHEN LOWER(${meetings.title}) LIKE '%follow%up%' OR LOWER(${meetings.title}) LIKE '%followup%' THEN 'follow-up'
          WHEN LOWER(${meetings.title}) LIKE '%kick%off%' OR LOWER(${meetings.title}) LIKE '%kickoff%' THEN 'kickoff'
          WHEN LOWER(${meetings.title}) LIKE '%interview%' THEN 'interview'
          WHEN LOWER(${meetings.title}) LIKE '%consultation%' THEN 'consultation'
          WHEN LOWER(${meetings.title}) LIKE '%demo%' THEN 'demo'
          WHEN LOWER(${meetings.title}) LIKE '%onboarding%' THEN 'onboarding'
          ELSE 'other'
        END
      `,
      meetingId: meetings.id,
      startTime: meetings.startTime
    })
    .from(meetingClientLinks)
    .innerJoin(meetings, eq(meetingClientLinks.meetingId, meetings.id))
    .orderBy(desc(meetings.startTime));

    res.json(meetingDetails);
  } catch (error) {
    console.error('Error fetching meeting details:', error);
    res.status(500).json({ error: 'Failed to fetch meeting details' });
  }
});

// Auto-match customer to meetings by email/name
router.post('/customers/:id/auto-match', async (req, res) => {
  try {
    const customerId = parseInt(req.params.id);
    
    // Get customer details
    const customer = await db.select()
      .from(ghlContacts)
      .where(eq(ghlContacts.id, customerId))
      .limit(1);
      
    if (customer.length === 0) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    
    const contact = customer[0];
    let matchedCount = 0;
    
    // Find meetings by email match
    if (contact.email) {
      const emailMatches = await db.select()
        .from(meetings)
        .where(like(meetings.participants, `%${contact.email}%`));
        
      for (const meeting of emailMatches) {
        // Check if link already exists
        const existingLink = await db.select()
          .from(meetingClientLinks)
          .where(and(
            eq(meetingClientLinks.meetingId, meeting.id),
            eq(meetingClientLinks.ghlContactId, customerId)
          ))
          .limit(1);
          
        if (existingLink.length === 0) {
          await db.insert(meetingClientLinks).values({
            meetingId: meeting.id,
            ghlContactId: customerId,
            relationshipType: 'participant',
            confidenceScore: 95, // High confidence for email match
            matchMethod: 'email',
            verifiedByUser: false,
          });
          matchedCount++;
        }
      }
    }
    
    // Find meetings by name match (if we have both first and last name)
    if (contact.firstName && contact.lastName) {
      const fullName = `${contact.firstName} ${contact.lastName}`;
      const nameMatches = await db.select()
        .from(meetings)  
        .where(like(meetings.participants, `%${fullName}%`));
        
      for (const meeting of nameMatches) {
        // Check if link already exists
        const existingLink = await db.select()
          .from(meetingClientLinks)
          .where(and(
            eq(meetingClientLinks.meetingId, meeting.id),
            eq(meetingClientLinks.ghlContactId, customerId)
          ))
          .limit(1);
          
        if (existingLink.length === 0) {
          await db.insert(meetingClientLinks).values({
            meetingId: meeting.id,
            ghlContactId: customerId,
            relationshipType: 'participant',
            confidenceScore: 70, // Lower confidence for name match
            matchMethod: 'name',
            verifiedByUser: false,
          });
          matchedCount++;
        }
      }
    }
    
    res.json({ 
      success: true, 
      matchedMeetings: matchedCount,
      message: `Successfully matched ${matchedCount} meetings to ${contact.firstName || 'contact'} ${contact.lastName || ''}`
    });
  } catch (error) {
    console.error('Error auto-matching customer:', error);
    res.status(500).json({ error: 'Failed to auto-match meetings' });
  }
});

// Get matching statistics
router.get('/matching-stats', requireAuth, async (req, res) => {
  try {
    const { autoMatcher } = await import('../services/autoMatcher');
    const stats = await autoMatcher.getMatchingStats();
    res.json(stats);
  } catch (error) {
    console.error('Error fetching matching stats:', error);
    res.status(500).json({ error: 'Failed to fetch matching stats' });
  }
});

// Sync transcripts for meetings
router.post('/sync-transcripts', requireAuth, async (req, res) => {
  try {
    const { transcriptService } = await import('../services/transcriptService');
    const result = await transcriptService.syncAllMeetingTranscripts();
    
    res.json({
      success: true,
      message: `Transcript sync completed: ${result.synced} synced, ${result.failed} failed`,
      ...result
    });
  } catch (error) {
    console.error('Transcript sync error:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Transcript sync failed'
    });
  }
});

// Sync transcript for specific meeting
router.post('/meetings/:id/sync-transcript', requireAuth, async (req, res) => {
  try {
    const meetingId = parseInt(req.params.id);
    const { transcriptService } = await import('../services/transcriptService');
    
    const success = await transcriptService.syncTranscriptForMeeting(meetingId);
    
    if (success) {
      res.json({
        success: true,
        message: `Transcript synced successfully for meeting ${meetingId}`
      });
    } else {
      res.status(404).json({
        success: false,
        message: `No transcript available for meeting ${meetingId}`
      });
    }
  } catch (error) {
    console.error('Transcript sync error:', error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Transcript sync failed'
    });
  }
});

// Get GHL calendar events
router.get('/calendar-events', requireAuth, async (req, res) => {
  try {
    const { startTime, endTime, calendarId, userId } = req.query;
    
    if (!startTime || !endTime) {
      return res.status(400).json({
        success: false,
        message: 'startTime and endTime are required'
      });
    }
    
    const result = await ghlService.getCalendarEvents(
      startTime as string,
      endTime as string,
      calendarId as string,
      userId as string
    );
    
    res.json(result);
  } catch (error) {
    console.error('Error fetching calendar events:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch calendar events'
    });
  }
});

// Get specific appointment details
router.get('/appointment/:eventId', requireAuth, async (req, res) => {
  try {
    const { eventId } = req.params;
    
    const result = await ghlService.getAppointment(eventId);
    
    res.json(result);
  } catch (error) {
    console.error('Error fetching appointment:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch appointment details'
    });
  }
});

// Find matching appointments for a meeting
router.post('/find-matching-appointments', requireAuth, async (req, res) => {
  try {
    const { meetingStartTime, meetingEndTime, contactEmail, contactId } = req.body;
    
    if (!meetingStartTime || !meetingEndTime) {
      return res.status(400).json({
        success: false,
        message: 'meetingStartTime and meetingEndTime are required'
      });
    }
    
    const result = await ghlService.findMatchingAppointments(
      new Date(meetingStartTime),
      new Date(meetingEndTime),
      contactEmail,
      contactId
    );
    
    res.json(result);
  } catch (error) {
    console.error('Error finding matching appointments:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to find matching appointments'
    });
  }
});

// Test title-based matching for a specific meeting
router.post('/test-title-match/:meetingId', requireAuth, async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    
    // Get meeting details
    const meeting = await db.select()
      .from(meetings)
      .where(eq(meetings.id, meetingId))
      .limit(1);
      
    if (meeting.length === 0) {
      return res.status(404).json({ error: 'Meeting not found' });
    }
    
    const meetingData = meeting[0];
    
    if (!meetingData.title || !meetingData.startTime) {
      return res.status(400).json({ 
        error: 'Meeting must have title and start time for title-based matching' 
      });
    }
    
    // Test title-based matching
    const endTime = new Date(meetingData.startTime.getTime() + meetingData.duration * 60 * 1000);
    const titleMatch = await ghlService.findContactByTitleMatch(
      meetingData.title,
      new Date(meetingData.startTime),
      endTime
    );
    
    if (titleMatch.success && titleMatch.contact) {
      // Create meeting link if one doesn't exist
      const existingLink = await db.select()
        .from(meetingClientLinks)
        .where(and(
          eq(meetingClientLinks.meetingId, meetingId),
          eq(meetingClientLinks.ghlContactId, parseInt(titleMatch.contact.id))
        ))
        .limit(1);
        
      if (existingLink.length === 0) {
        await db.insert(meetingClientLinks).values({
          meetingId,
          ghlContactId: parseInt(titleMatch.contact.id),
          relationshipType: 'participant',
          confidenceScore: titleMatch.confidence,
          matchMethod: 'title_calendar',
          verifiedByUser: false,
        });
      }
      
      res.json({
        success: true,
        match: {
          contact: titleMatch.contact,
          confidence: titleMatch.confidence,
          method: titleMatch.method,
          message: titleMatch.message
        }
      });
    } else {
      res.json({
        success: false,
        message: titleMatch.message || 'No title-based matches found'
      });
    }
    
  } catch (error) {
    console.error('Error testing title match:', error);
    res.status(500).json({ error: 'Failed to test title matching' });
  }
});

// Update meeting's GHL contact link
router.put('/meetings/:meetingId/contact', requireAuth, async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    const { ghlContactId, verifiedByUser = true } = req.body;
    
    if (!ghlContactId) {
      return res.status(400).json({ error: 'ghlContactId is required' });
    }
    
    // Check if meeting exists
    const meeting = await db.select()
      .from(meetings)
      .where(eq(meetings.id, meetingId))
      .limit(1);
      
    if (meeting.length === 0) {
      return res.status(404).json({ error: 'Meeting not found' });
    }
    
    // Check if GHL contact exists
    const contact = await db.select()
      .from(ghlContacts)
      .where(eq(ghlContacts.id, ghlContactId))
      .limit(1);
      
    if (contact.length === 0) {
      return res.status(404).json({ error: 'GHL contact not found' });
    }
    
    // Update ghlContactId in meetings table
    await db.update(meetings)
      .set({ 
        ghlContactId: ghlContactId,
        updatedAt: new Date() 
      })
      .where(eq(meetings.id, meetingId));
    
    res.json({
      success: true,
      message: 'Meeting contact link updated successfully',
      meetingId,
      ghlContactId,
      verifiedByUser
    });
    
  } catch (error) {
    console.error('Error updating meeting contact link:', error);
    res.status(500).json({ error: 'Failed to update meeting contact link' });
  }
});

// Remove GHL contact link from meeting
router.delete('/meetings/:meetingId/contact', requireAuth, async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    
    // Check if meeting exists
    const meeting = await db.select()
      .from(meetings)
      .where(eq(meetings.id, meetingId))
      .limit(1);
      
    if (meeting.length === 0) {
      return res.status(404).json({ error: 'Meeting not found' });
    }
    
    // Remove ghlContactId from meetings table
    await db.update(meetings)
      .set({ 
        ghlContactId: null,
        updatedAt: new Date() 
      })
      .where(eq(meetings.id, meetingId));
    
    res.json({
      success: true,
      message: 'Meeting contact link removed successfully',
      meetingId
    });
    
  } catch (error) {
    console.error('Error removing meeting contact link:', error);
    res.status(500).json({ error: 'Failed to remove meeting contact link' });
  }
});

// Get meeting's GHL contact
router.get('/meetings/:meetingId/contact', requireAuth, async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    
    // Get meeting with its GHL contact
    const result = await db.select({
      meetingId: meetings.id,
      ghlContactId: meetings.ghlContactId,
      contactInfo: {
        id: ghlContacts.id,
        ghlContactId: ghlContacts.ghlContactId,
        firstName: ghlContacts.firstName,
        lastName: ghlContacts.lastName,
        email: ghlContacts.email,
        phone: ghlContacts.phone,
        companyName: ghlContacts.companyName,
      }
    })
    .from(meetings)
    .leftJoin(ghlContacts, eq(meetings.ghlContactId, ghlContacts.id))
    .where(eq(meetings.id, meetingId))
    .limit(1);
    
    if (result.length === 0) {
      return res.status(404).json({ error: 'Meeting not found' });
    }
    
    res.json({
      meetingId: result[0].meetingId,
      ghlContactId: result[0].ghlContactId,
      contact: result[0].ghlContactId ? result[0].contactInfo : null
    });
    
  } catch (error) {
    console.error('Error fetching meeting contact:', error);
    res.status(500).json({ error: 'Failed to fetch meeting contact' });
  }
});

// Test opportunities endpoints with different patterns
router.post('/test-opportunities/:contactId', async (req, res) => {
  try {
    const { contactId } = req.params;
    
    console.log(`🧪 Testing opportunities endpoints for contact: ${contactId}`);
    
    const results = await ghlService.testOpportunitiesEndpoints(contactId);
    
    console.log(`📊 Test Results Summary:`);
    results.forEach(result => {
      console.log(`   ${result.success ? '✅' : '❌'} ${result.method}`);
    });
    
    res.json({
      contactId,
      results,
      summary: {
        total: results.length,
        successful: results.filter(r => r.success).length,
        failed: results.filter(r => !r.success).length
      }
    });
    
  } catch (error) {
    console.error('Error testing opportunities endpoints:', error);
    res.status(500).json({ 
      error: 'Failed to test opportunities endpoints',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Get opportunities for a specific contact (using working endpoint)
router.get('/contact/:contactId/opportunities', async (req, res) => {
  try {
    const { contactId } = req.params;
    
    console.log(`🎯 Getting opportunities for contact: ${contactId}`);
    
    const opportunities = await ghlService.getContactOpportunities(contactId);
    
    console.log(`📈 Found ${opportunities.length} opportunities for contact ${contactId}`);
    
    res.json({
      contactId,
      opportunities,
      count: opportunities.length
    });
    
  } catch (error) {
    console.error('Error getting contact opportunities:', error);
    res.status(500).json({ 
      error: 'Failed to get contact opportunities',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export default router;