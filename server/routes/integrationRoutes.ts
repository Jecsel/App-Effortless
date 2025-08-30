import { Router } from "express";
import { requireAuthOrApiKey, requireAuthOrAnyApiKeyPermission, type HybridAuthRequest } from "../hybridAuth";
import { storage } from "../storage";
import { db } from "../db";
import { salesAnalyses, meetings, meetingClientLinks, ghlContacts, ghlOpportunities, analysisShareLinks } from "../../shared/schema";
import { eq, sql, desc, and, gt } from "drizzle-orm";

const router = Router();

// Sales Analysis Integration Endpoints

/**
 * GET /api/integration/meetings/:id/analysis
 * Get sales analysis data for a specific meeting
 * Requires: meetings:analysis:read permission OR valid user session
 */
router.get('/meetings/:id/analysis', 
  requireAuthOrApiKey('meetings:analysis:read'), 
  async (req: HybridAuthRequest, res) => {
    try {
      const meetingId = parseInt(req.params.id);
      
      if (isNaN(meetingId)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid meeting ID'
        });
      }
      
      // Get sales analysis for the meeting
      const analysis = await db.select()
        .from(salesAnalyses)
        .where(eq(salesAnalyses.meetingId, meetingId))
        .limit(1);
      
      if (analysis.length === 0) {
        return res.status(404).json({
          success: false,
          error: 'No analysis found for this meeting'
        });
      }
      
      // Get meeting metadata
      const meeting = await db.select({
        id: meetings.id,
        title: meetings.title,
        startTime: meetings.startTime,
        duration: meetings.duration,
        participants: meetings.participants
      })
      .from(meetings)
      .where(eq(meetings.id, meetingId))
      .limit(1);
      
      res.json({
        success: true,
        data: {
          analysis: analysis[0],
          meeting: meeting[0] || null,
          meta: {
            endpoint: '/api/integration/meetings/:id/analysis',
            authMethod: req.isApiKeyAuth ? 'api_key' : 'session',
            timestamp: new Date().toISOString()
          }
        }
      });
      
    } catch (error) {
      console.error('Error fetching meeting analysis:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch meeting analysis'
      });
    }
  }
);

/**
 * GET /api/integration/meetings/:id/links
 * Get meeting-contact relationship data
 * Requires: meetings:links:read permission OR valid user session
 */
router.get('/meetings/:id/links', 
  requireAuthOrApiKey('meetings:links:read'), 
  async (req: HybridAuthRequest, res) => {
    try {
      const meetingId = parseInt(req.params.id);
      
      if (isNaN(meetingId)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid meeting ID'
        });
      }
      
      // Get contact links for the meeting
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
      .where(eq(meetingClientLinks.meetingId, meetingId));
      
      res.json({
        success: true,
        data: {
          meetingId,
          links,
          totalLinks: links.length,
          meta: {
            endpoint: '/api/integration/meetings/:id/links',
            authMethod: req.isApiKeyAuth ? 'api_key' : 'session',
            timestamp: new Date().toISOString()
          }
        }
      });
      
    } catch (error) {
      console.error('Error fetching meeting links:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch meeting links'
      });
    }
  }
);

// GHL Contact Integration Endpoints

/**
 * GET /api/integration/contacts
 * Get GHL contacts with optional search and pagination
 * Requires: contacts:read OR contacts:search permission OR valid user session
 */
router.get('/contacts', 
  requireAuthOrAnyApiKeyPermission('contacts:read', 'contacts:search'), 
  async (req: HybridAuthRequest, res) => {
    try {
      const { search, limit = '100', offset = '0' } = req.query;
      const limitNum = Math.min(parseInt(limit as string) || 100, 500); // Max 500 records
      const offsetNum = parseInt(offset as string) || 0;
      
      // Build and execute query with optional search filter
      let contacts;
      if (search && typeof search === 'string' && search.trim()) {
        const searchTerm = `%${search.trim().toLowerCase()}%`;
        contacts = await db.select({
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
          updatedAt: ghlContacts.updatedAt
        })
        .from(ghlContacts)
        .where(sql`(
          LOWER(${ghlContacts.firstName}) LIKE ${searchTerm} OR
          LOWER(${ghlContacts.lastName}) LIKE ${searchTerm} OR
          LOWER(${ghlContacts.email}) LIKE ${searchTerm} OR
          LOWER(${ghlContacts.companyName}) LIKE ${searchTerm} OR
          ${ghlContacts.phone} LIKE ${searchTerm}
        )`)
        .limit(limitNum)
        .offset(offsetNum);
      } else {
        contacts = await db.select({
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
          updatedAt: ghlContacts.updatedAt
        })
        .from(ghlContacts)
        .limit(limitNum)
        .offset(offsetNum);
      }
      
      // Get total count for pagination info
      const totalQuery = search && typeof search === 'string' && search.trim() 
        ? db.select({ count: sql<number>`COUNT(*)` }).from(ghlContacts).where(sql`(
            LOWER(${ghlContacts.firstName}) LIKE ${'%' + search.trim().toLowerCase() + '%'} OR
            LOWER(${ghlContacts.lastName}) LIKE ${'%' + search.trim().toLowerCase() + '%'} OR
            LOWER(${ghlContacts.email}) LIKE ${'%' + search.trim().toLowerCase() + '%'} OR
            LOWER(${ghlContacts.companyName}) LIKE ${'%' + search.trim().toLowerCase() + '%'} OR
            ${ghlContacts.phone} LIKE ${'%' + search.trim().toLowerCase() + '%'}
          )`)
        : db.select({ count: sql<number>`COUNT(*)` }).from(ghlContacts);
      
      const totalResult = await totalQuery;
      const total = totalResult[0]?.count || 0;
      
      res.json({
        success: true,
        data: {
          contacts,
          pagination: {
            limit: limitNum,
            offset: offsetNum,
            total,
            hasMore: offsetNum + limitNum < total
          },
          meta: {
            endpoint: '/api/integration/contacts',
            authMethod: req.isApiKeyAuth ? 'api_key' : 'session',
            searchTerm: search || null,
            timestamp: new Date().toISOString()
          }
        }
      });
      
    } catch (error) {
      console.error('Error fetching contacts:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch contacts'
      });
    }
  }
);

/**
 * GET /api/integration/contacts/:id/analyses
 * Get analyses linked to a specific contact/customer
 * Requires: contacts:analyses:read permission OR valid user session
 */
router.get('/contacts/:id/analyses', 
  requireAuthOrApiKey('contacts:analyses:read'), 
  async (req: HybridAuthRequest, res) => {
    try {
      const contactId = parseInt(req.params.id);
      
      if (isNaN(contactId)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid contact ID'
        });
      }
      
      // Get all analyses for meetings linked to this contact
      const analyses = await db.select({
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
      .where(eq(meetingClientLinks.ghlContactId, contactId))
      .orderBy(desc(salesAnalyses.analyzedAt));
      
      res.json({
        success: true,
        data: {
          contactId,
          analyses,
          totalAnalyses: analyses.length,
          meta: {
            endpoint: '/api/integration/contacts/:id/analyses',
            authMethod: req.isApiKeyAuth ? 'api_key' : 'session',
            timestamp: new Date().toISOString()
          }
        }
      });
      
    } catch (error) {
      console.error('Error fetching contact analyses:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch contact analyses'
      });
    }
  }
);

// GHL Opportunities Integration Endpoints

/**
 * GET /api/integration/opportunities
 * Get GHL opportunities with optional pagination
 * Requires: opportunities:read permission OR valid user session
 */
router.get('/opportunities', 
  requireAuthOrApiKey('opportunities:read'), 
  async (req: HybridAuthRequest, res) => {
    try {
      const { limit = '50', offset = '0', status } = req.query;
      const limitNum = Math.min(parseInt(limit as string) || 50, 200); // Max 200 records
      const offsetNum = parseInt(offset as string) || 0;
      
      // Build and execute query with optional status filter
      let opportunities;
      if (status && typeof status === 'string') {
        opportunities = await db.select({
          id: ghlOpportunities.id,
          ghlOpportunityId: ghlOpportunities.ghlOpportunityId,
          name: ghlOpportunities.name,
          monetaryValue: ghlOpportunities.monetaryValue,
          status: ghlOpportunities.status,
          pipelineStageId: ghlOpportunities.pipelineStageId,
          contactId: ghlOpportunities.contactId,
          expectedCloseDate: ghlOpportunities.expectedCloseDate,
          createdAt: ghlOpportunities.createdAt,
          updatedAt: ghlOpportunities.updatedAt
        })
        .from(ghlOpportunities)
        .where(eq(ghlOpportunities.status, status))
        .limit(limitNum)
        .offset(offsetNum);
      } else {
        opportunities = await db.select({
          id: ghlOpportunities.id,
          ghlOpportunityId: ghlOpportunities.ghlOpportunityId,
          name: ghlOpportunities.name,
          monetaryValue: ghlOpportunities.monetaryValue,
          status: ghlOpportunities.status,
          pipelineStageId: ghlOpportunities.pipelineStageId,
          contactId: ghlOpportunities.contactId,
          expectedCloseDate: ghlOpportunities.expectedCloseDate,
          createdAt: ghlOpportunities.createdAt,
          updatedAt: ghlOpportunities.updatedAt
        })
        .from(ghlOpportunities)
        .limit(limitNum)
        .offset(offsetNum);
      }
      
      // Get total count
      const totalQuery = status && typeof status === 'string'
        ? db.select({ count: sql<number>`COUNT(*)` }).from(ghlOpportunities).where(eq(ghlOpportunities.status, status))
        : db.select({ count: sql<number>`COUNT(*)` }).from(ghlOpportunities);
      
      const totalResult = await totalQuery;
      const total = totalResult[0]?.count || 0;
      
      res.json({
        success: true,
        data: {
          opportunities,
          pagination: {
            limit: limitNum,
            offset: offsetNum,
            total,
            hasMore: offsetNum + limitNum < total
          },
          meta: {
            endpoint: '/api/integration/opportunities',
            authMethod: req.isApiKeyAuth ? 'api_key' : 'session',
            statusFilter: status || null,
            timestamp: new Date().toISOString()
          }
        }
      });
      
    } catch (error) {
      console.error('Error fetching opportunities:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch opportunities'
      });
    }
  }
);

// System Statistics Integration Endpoints

/**
 * GET /api/integration/stats/system
 * Get system-wide statistics and metrics
 * Requires: stats:system:read permission OR valid user session
 */
router.get('/stats/system', 
  requireAuthOrApiKey('stats:system:read'), 
  async (req: HybridAuthRequest, res) => {
    try {
      // Get various system statistics
      const [meetingCount, analysisCount, contactCount, opportunityCount] = await Promise.all([
        db.select({ count: sql<number>`COUNT(*)` }).from(meetings),
        db.select({ count: sql<number>`COUNT(*)` }).from(salesAnalyses),
        db.select({ count: sql<number>`COUNT(*)` }).from(ghlContacts),
        db.select({ count: sql<number>`COUNT(*)` }).from(ghlOpportunities)
      ]);
      
      // Get recent activity counts (last 30 days)
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      
      const [recentMeetings, recentAnalyses] = await Promise.all([
        db.select({ count: sql<number>`COUNT(*)` })
          .from(meetings)
          .where(sql`${meetings.startTime} >= ${thirtyDaysAgo}`),
        db.select({ count: sql<number>`COUNT(*)` })
          .from(salesAnalyses)
          .where(sql`${salesAnalyses.analyzedAt} >= ${thirtyDaysAgo}`)
      ]);
      
      const stats = {
        totals: {
          meetings: meetingCount[0]?.count || 0,
          analyses: analysisCount[0]?.count || 0,
          contacts: contactCount[0]?.count || 0,
          opportunities: opportunityCount[0]?.count || 0
        },
        recent30Days: {
          meetings: recentMeetings[0]?.count || 0,
          analyses: recentAnalyses[0]?.count || 0
        },
        systemInfo: {
          uptime: process.uptime(),
          nodeVersion: process.version,
          platform: process.platform
        }
      };
      
      res.json({
        success: true,
        data: {
          stats,
          meta: {
            endpoint: '/api/integration/stats/system',
            authMethod: req.isApiKeyAuth ? 'api_key' : 'session',
            timestamp: new Date().toISOString(),
            generatedAt: new Date().toISOString()
          }
        }
      });
      
    } catch (error) {
      console.error('Error fetching system stats:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch system statistics'
      });
    }
  }
);

export default router;