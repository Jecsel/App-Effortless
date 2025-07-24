import { Router } from 'express';
import { db } from '../db';
import { meetingClientLinks, ghlContacts, opportunityMappings } from '../../shared/schema';
import { eq, inArray } from 'drizzle-orm';

const router = Router();

// Batch endpoint for meeting links - fixes N+1 query problem
router.get('/meetings/links', async (req, res) => {
  try {
    const { meetingIds } = req.query;
    
    if (!meetingIds) {
      return res.status(400).json({ error: 'Meeting IDs are required' });
    }

    const ids = Array.isArray(meetingIds) 
      ? meetingIds.map(id => parseInt(id as string))
      : [parseInt(meetingIds as string)];

    // Get all meeting links in one query
    const links = await db
      .select({
        meetingId: meetingClientLinks.meetingId,
        id: meetingClientLinks.id,
        contactId: meetingClientLinks.contactId,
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
      .leftJoin(ghlContacts, eq(meetingClientLinks.contactId, ghlContacts.id))
      .where(inArray(meetingClientLinks.meetingId, ids));

    // Get opportunity links in one query
    const opportunityLinks = await db
      .select({
        meetingId: opportunityMappings.meetingId,
        id: opportunityMappings.id,
        opportunityId: opportunityMappings.opportunityId,
        confidenceScore: opportunityMappings.confidenceScore,
        mappingMethod: opportunityMappings.mappingMethod,
        verifiedByUser: opportunityMappings.verifiedByUser
      })
      .from(opportunityMappings)
      .where(inArray(opportunityMappings.meetingId, ids));

    // Group results by meetingId
    const result: Record<number, any> = {};
    
    for (const id of ids) {
      result[id] = {
        links: links.filter(link => link.meetingId === id),
        opportunityLinks: opportunityLinks.filter(link => link.meetingId === id)
      };
    }

    res.json(result);
  } catch (error) {
    console.error('Error fetching batch meeting links:', error);
    res.status(500).json({ error: 'Failed to fetch meeting links' });
  }
});

// Batch endpoint for meeting participants
router.get('/meetings/participants', async (req, res) => {
  try {
    const { meetingIds } = req.query;
    
    if (!meetingIds) {
      return res.status(400).json({ error: 'Meeting IDs are required' });
    }

    const ids = Array.isArray(meetingIds) 
      ? meetingIds.map(id => parseInt(id as string))
      : [parseInt(meetingIds as string)];

    // This would require adding a participants table to the schema
    // For now, return empty participants for each meeting
    const result: Record<number, any[]> = {};
    for (const id of ids) {
      result[id] = [];
    }

    res.json(result);
  } catch (error) {
    console.error('Error fetching batch meeting participants:', error);
    res.status(500).json({ error: 'Failed to fetch meeting participants' });
  }
});

export { router as batchRoutes };