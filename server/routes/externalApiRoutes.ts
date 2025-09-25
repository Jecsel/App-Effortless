import { Router, Request } from 'express';
import { db } from '../db';
import { 
  meetings, 
  meetingClientLinks, 
  ghlContacts, 
  sharedAnalysisWorkflowSubmissions,
  salesAnalyses,
  apiKeyUsage 
} from '../../shared/schema';
import { eq, and, desc, inArray, or, isNotNull, sql } from 'drizzle-orm';
import { requireApiKey } from '../apiKeyAuth';

// Extend Request to include apiKey
interface AuthenticatedRequest extends Request {
  apiKey?: {
    id: string;
    name: string;
    permissions: string[];
  };
}

const router = Router();

/**
 * GET /api/external/meetings/:meetingId/tasks-and-contacts
 * Returns key tasks and associated GHL contacts for a specific meeting
 * Requires API key authentication with 'meetings:metadata:read' permission
 */
router.get('/meetings/:meetingId/tasks-and-contacts', 
  requireApiKey(['meetings:metadata:read'] as any), 
  async (req: AuthenticatedRequest, res) => {
    try {
      const { meetingId } = req.params;
      const numericMeetingId = parseInt(meetingId);
      
      if (isNaN(numericMeetingId)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid meeting ID format'
        });
      }


      // Fetch meeting details
      const meeting = await db.select({
        id: meetings.id,
        title: meetings.title,
        startTime: meetings.startTime,
        duration: meetings.duration,
        participants: meetings.participants,
        zoomMeetingId: meetings.zoomMeetingId
      })
      .from(meetings)
      .where(eq(meetings.id, numericMeetingId))
      .limit(1);

      if (!meeting || meeting.length === 0) {
        return res.status(404).json({
          success: false,
          error: 'Meeting not found'
        });
      }

      // Fetch key tasks from shared analysis workflow submissions
      const analysisSubmission = await db.select({
        id: sharedAnalysisWorkflowSubmissions.id,
        keyTasks: sharedAnalysisWorkflowSubmissions.keyTasks,
        startedAt: sharedAnalysisWorkflowSubmissions.startedAt,
        lastModifiedAt: sharedAnalysisWorkflowSubmissions.lastModifiedAt,
        completionStatus: sharedAnalysisWorkflowSubmissions.stepCompletionStatus
      })
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.meetingId, numericMeetingId))
      .orderBy(desc(sharedAnalysisWorkflowSubmissions.startedAt))
      .limit(1);

      // Fetch contact links for this meeting
      const links = await db.select()
        .from(meetingClientLinks)
        .where(eq(meetingClientLinks.meetingId, numericMeetingId));

      // Fetch contacts for these links
      const contactIds = links.map(link => link.ghlContactId);
      let contacts: any[] = [];
      
      if (contactIds.length > 0) {
        contacts = await db.select()
          .from(ghlContacts)
          .where(inArray(ghlContacts.id, contactIds));
      }

      // Parse key tasks if they exist
      let keyTasks = null;
      if (analysisSubmission && analysisSubmission.length > 0 && analysisSubmission[0].keyTasks) {
        keyTasks = analysisSubmission[0].keyTasks;
      }

      // Prepare response
      const response = {
        success: true,
        data: {
          meeting: meeting[0],
          keyTasks: keyTasks || { 
            keyTasks: [], 
            talentWorkHours: null, 
            talentWorkTimezone: null 
          },
          ghlContacts: contacts.map(contact => {
            const link = links.find(l => l.ghlContactId === contact.id);
            return {
              ...contact,
              linkInfo: link ? {
                id: link.id,
                relationshipType: link.relationshipType,
                confidenceScore: link.confidenceScore,
                matchMethod: link.matchMethod,
                verifiedByUser: link.verifiedByUser
              } : null
            };
          }),
          analysisInfo: analysisSubmission && analysisSubmission.length > 0 ? {
            id: analysisSubmission[0].id,
            completionStatus: analysisSubmission[0].completionStatus,
            startedAt: analysisSubmission[0].startedAt,
            lastModifiedAt: analysisSubmission[0].lastModifiedAt
          } : null
        }
      };

      res.json(response);
    } catch (error) {
      console.error('Error fetching meeting tasks and contacts:', error);
      

      res.status(500).json({
        success: false,
        error: 'Failed to fetch meeting tasks and contacts'
      });
    }
  }
);

/**
 * GET /api/external/meetings/by-zoom-id/:zoomMeetingId/tasks-and-contacts
 * Returns key tasks and associated GHL contacts for a meeting by Zoom Meeting ID
 * Requires API key authentication with 'meetings:metadata:read' permission
 */
router.get('/meetings/by-zoom-id/:zoomMeetingId/tasks-and-contacts',
  requireApiKey(['meetings:metadata:read'] as any),
  async (req: AuthenticatedRequest, res) => {
    try {
      const { zoomMeetingId } = req.params;
      

      // Find meeting by Zoom ID
      const meeting = await db.select({
        id: meetings.id,
        title: meetings.title,
        startTime: meetings.startTime,
        duration: meetings.duration,
        participants: meetings.participants,
        zoomMeetingId: meetings.zoomMeetingId
      })
      .from(meetings)
      .where(eq(meetings.zoomMeetingId, zoomMeetingId))
      .limit(1);

      if (!meeting || meeting.length === 0) {
        return res.status(404).json({
          success: false,
          error: 'Meeting not found with the provided Zoom Meeting ID'
        });
      }

      const numericMeetingId = meeting[0].id;

      // Fetch key tasks from shared analysis workflow submissions
      const analysisSubmission = await db.select({
        id: sharedAnalysisWorkflowSubmissions.id,
        keyTasks: sharedAnalysisWorkflowSubmissions.keyTasks,
        startedAt: sharedAnalysisWorkflowSubmissions.startedAt,
        lastModifiedAt: sharedAnalysisWorkflowSubmissions.lastModifiedAt,
        completionStatus: sharedAnalysisWorkflowSubmissions.stepCompletionStatus
      })
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.meetingId, numericMeetingId))
      .orderBy(desc(sharedAnalysisWorkflowSubmissions.startedAt))
      .limit(1);

      // Fetch contact links for this meeting
      const links = await db.select()
        .from(meetingClientLinks)
        .where(eq(meetingClientLinks.meetingId, numericMeetingId));

      // Fetch contacts for these links
      const contactIds = links.map(link => link.ghlContactId);
      let contacts: any[] = [];
      
      if (contactIds.length > 0) {
        contacts = await db.select()
          .from(ghlContacts)
          .where(inArray(ghlContacts.id, contactIds));
      }

      // Parse key tasks if they exist
      let keyTasks = null;
      if (analysisSubmission && analysisSubmission.length > 0 && analysisSubmission[0].keyTasks) {
        keyTasks = analysisSubmission[0].keyTasks;
      }

      // Prepare response
      const response = {
        success: true,
        data: {
          meeting: meeting[0],
          keyTasks: keyTasks || { 
            keyTasks: [], 
            talentWorkHours: null, 
            talentWorkTimezone: null 
          },
          ghlContacts: contacts.map(contact => {
            const link = links.find(l => l.ghlContactId === contact.id);
            return {
              ...contact,
              linkInfo: link ? {
                id: link.id,
                relationshipType: link.relationshipType,
                confidenceScore: link.confidenceScore,
                matchMethod: link.matchMethod,
                verifiedByUser: link.verifiedByUser
              } : null
            };
          }),
          analysisInfo: analysisSubmission && analysisSubmission.length > 0 ? {
            id: analysisSubmission[0].id,
            completionStatus: analysisSubmission[0].completionStatus,
            startedAt: analysisSubmission[0].startedAt,
            lastModifiedAt: analysisSubmission[0].lastModifiedAt
          } : null
        }
      };

      res.json(response);
    } catch (error) {
      console.error('Error fetching meeting tasks and contacts by Zoom ID:', error);
      

      res.status(500).json({
        success: false,
        error: 'Failed to fetch meeting tasks and contacts'
      });
    }
  }
);

/**
 * GET /api/external/contacts
 * Returns all GHL contacts with their associated tasks from meetings
 * Requires API key authentication with 'contacts:read' permission
 * Query parameters:
 * - withTasksOnly=true: Returns only contacts that have meetings with tasks
 */
router.get('/contacts',
  requireApiKey(['contacts:read'] as any),
  async (req: AuthenticatedRequest, res) => {
    try {
      const { withTasksOnly } = req.query;
      const onlyWithTasks = withTasksOnly === 'true';

      if (onlyWithTasks) {
        // Query 1: Find contacts that have meetings with tasks through meetingClientLinks (existing logic)
        const contactsWithTasksThroughMeetings = await db.select({
          id: ghlContacts.id,
          ghlContactId: ghlContacts.ghlContactId,
          firstName: ghlContacts.firstName,
          lastName: ghlContacts.lastName,
          email: ghlContacts.email,
          phone: ghlContacts.phone,
          companyName: ghlContacts.companyName,
          tags: ghlContacts.tags,
          meetingId: meetings.id,
          meetingTitle: meetings.title,
          meetingDate: meetings.startTime,
          keyTasks: sharedAnalysisWorkflowSubmissions.keyTasks,
          taskList: salesAnalyses.taskList,
        })
        .from(ghlContacts)
        .innerJoin(meetingClientLinks, eq(ghlContacts.id, meetingClientLinks.ghlContactId))
        .innerJoin(meetings, eq(meetingClientLinks.meetingId, meetings.id))
        .leftJoin(sharedAnalysisWorkflowSubmissions, eq(meetings.id, sharedAnalysisWorkflowSubmissions.meetingId))
        .leftJoin(salesAnalyses, eq(meetings.id, salesAnalyses.meetingId))
        .where(
          or(
            // Has non-empty key tasks in shared analysis
            and(
              isNotNull(sharedAnalysisWorkflowSubmissions.keyTasks),
              sql`json_array_length(${sharedAnalysisWorkflowSubmissions.keyTasks}) > 0`
            ),
            // Has non-empty task list in sales analysis
            and(
              isNotNull(salesAnalyses.taskList),
              sql`json_array_length(${salesAnalyses.taskList}) > 0`
            )
          )
        )
        .orderBy(ghlContacts.lastName, ghlContacts.firstName);

        // Query 2: Find contacts that have tasks directly in sharedAnalysisWorkflowSubmissions (via email match)
        const contactsWithTasksDirectly = await db.select({
          id: ghlContacts.id,
          ghlContactId: ghlContacts.ghlContactId,
          firstName: ghlContacts.firstName,
          lastName: ghlContacts.lastName,
          email: ghlContacts.email,
          phone: ghlContacts.phone,
          companyName: ghlContacts.companyName,
          tags: ghlContacts.tags,
          meetingId: meetings.id,
          meetingTitle: meetings.title,
          meetingDate: meetings.startTime,
          keyTasks: sharedAnalysisWorkflowSubmissions.keyTasks,
          submissionEmail: sharedAnalysisWorkflowSubmissions.email,
        })
        .from(ghlContacts)
        .innerJoin(
          sharedAnalysisWorkflowSubmissions,
          and(
            eq(ghlContacts.email, sharedAnalysisWorkflowSubmissions.email),
            isNotNull(sharedAnalysisWorkflowSubmissions.keyTasks),
            sql`json_array_length(${sharedAnalysisWorkflowSubmissions.keyTasks}) > 0`
          )
        )
        .innerJoin(meetings, eq(sharedAnalysisWorkflowSubmissions.meetingId, meetings.id))
        .orderBy(ghlContacts.lastName, ghlContacts.firstName);

        // Combine results and group by contact to avoid duplicates
        const contactMap = new Map();
        
        // Process contacts from Query 1 (through meetingClientLinks)
        contactsWithTasksThroughMeetings.forEach(contact => {
          const contactId = contact.id;
          if (!contactMap.has(contactId)) {
            contactMap.set(contactId, {
              id: contact.id,
              ghlContactId: contact.ghlContactId,
              firstName: contact.firstName,
              lastName: contact.lastName,
              email: contact.email,
              phone: contact.phone,
              companyName: contact.companyName,
              tags: contact.tags,
              meetingsWithTasks: []
            });
          }
          
          // Add meeting info with tasks
          const meetingWithTasks = {
            meetingId: contact.meetingId,
            title: contact.meetingTitle,
            date: contact.meetingDate,
            keyTasks: contact.keyTasks || contact.taskList || null,
            source: 'meetingClientLinks'
          };
          
          contactMap.get(contactId).meetingsWithTasks.push(meetingWithTasks);
        });

        // Process contacts from Query 2 (direct email match)
        contactsWithTasksDirectly.forEach(contact => {
          const contactId = contact.id;
          if (!contactMap.has(contactId)) {
            contactMap.set(contactId, {
              id: contact.id,
              ghlContactId: contact.ghlContactId,
              firstName: contact.firstName,
              lastName: contact.lastName,
              email: contact.email,
              phone: contact.phone,
              companyName: contact.companyName,
              tags: contact.tags,
              meetingsWithTasks: []
            });
          }
          
          // Check if this meeting was already added from Query 1
          const existingMeetings = contactMap.get(contactId).meetingsWithTasks;
          const alreadyHasMeeting = existingMeetings.some(m => m.meetingId === contact.meetingId);
          
          if (!alreadyHasMeeting) {
            // Add meeting info with tasks
            const meetingWithTasks = {
              meetingId: contact.meetingId,
              title: contact.meetingTitle,
              date: contact.meetingDate,
              keyTasks: contact.keyTasks || null,
              source: 'directEmailMatch'
            };
            
            contactMap.get(contactId).meetingsWithTasks.push(meetingWithTasks);
          }
        });

        const contacts = Array.from(contactMap.values());

        res.json({
          success: true,
          data: {
            totalContacts: contacts.length,
            filterApplied: 'withTasksOnly',
            contacts: contacts
          }
        });

      } else {
        // Return all contacts (original functionality)
        const allContacts = await db.select({
          id: ghlContacts.id,
          ghlContactId: ghlContacts.ghlContactId,
          firstName: ghlContacts.firstName,
          lastName: ghlContacts.lastName,
          email: ghlContacts.email,
          phone: ghlContacts.phone,
          companyName: ghlContacts.companyName,
          tags: ghlContacts.tags,
        })
        .from(ghlContacts)
        .orderBy(ghlContacts.lastName, ghlContacts.firstName);

        res.json({
          success: true,
          data: {
            totalContacts: allContacts.length,
            filterApplied: 'none',
            contacts: allContacts
          }
        });
      }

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
 * GET /api/external/contacts/:ghlContactId/all-tasks
 * Returns all key tasks from all meetings associated with a GHL contact
 * Requires API key authentication with 'contacts:read' permission
 */
router.get('/contacts/:ghlContactId/all-tasks',
  requireApiKey(['contacts:read'] as any),
  async (req: AuthenticatedRequest, res) => {
    try {
      const { ghlContactId } = req.params;
      

      // Find the contact
      const contact = await db.select()
        .from(ghlContacts)
        .where(eq(ghlContacts.ghlContactId, ghlContactId))
        .limit(1);

      if (!contact || contact.length === 0) {
        return res.status(404).json({
          success: false,
          error: 'Contact not found'
        });
      }

      const contactRecord = contact[0];

      // Find all meetings linked to this contact
      const linkedMeetings = await db.select({
        meetingId: meetingClientLinks.meetingId,
        relationshipType: meetingClientLinks.relationshipType,
        confidenceScore: meetingClientLinks.confidenceScore,
        meeting: {
          id: meetings.id,
          title: meetings.title,
          startTime: meetings.startTime,
          duration: meetings.duration,
          zoomMeetingId: meetings.zoomMeetingId
        }
      })
      .from(meetingClientLinks)
      .innerJoin(meetings, eq(meetingClientLinks.meetingId, meetings.id))
      .where(eq(meetingClientLinks.ghlContactId, contactRecord.id))
      .orderBy(desc(meetings.startTime));

      // Fetch key tasks for all linked meetings
      const meetingIds = linkedMeetings.map(lm => lm.meetingId);
      
      let allTasks: any[] = [];
      
      if (meetingIds.length > 0) {
        const submissions = await db.select({
          meetingId: sharedAnalysisWorkflowSubmissions.meetingId,
          keyTasks: sharedAnalysisWorkflowSubmissions.keyTasks,
          startedAt: sharedAnalysisWorkflowSubmissions.startedAt,
          completionStatus: sharedAnalysisWorkflowSubmissions.stepCompletionStatus
        })
        .from(sharedAnalysisWorkflowSubmissions)
        .where(
          inArray(sharedAnalysisWorkflowSubmissions.meetingId, meetingIds)
        );

        // Organize tasks by meeting
        allTasks = linkedMeetings.map(lm => {
          const submission = submissions.find(s => s.meetingId === lm.meetingId);
          return {
            meeting: lm.meeting,
            keyTasks: submission?.keyTasks || null,
            analysisDate: submission?.startedAt || null,
            completionStatus: submission?.completionStatus || null
          };
        }).filter(item => item.keyTasks !== null);
      }

      const response = {
        success: true,
        data: {
          contact: {
            id: contactRecord.id,
            ghlContactId: contactRecord.ghlContactId,
            firstName: contactRecord.firstName,
            lastName: contactRecord.lastName,
            email: contactRecord.email,
            phone: contactRecord.phone,
            companyName: contactRecord.companyName
          },
          totalMeetings: linkedMeetings.length,
          meetingsWithTasks: allTasks.length,
          allTasksByMeeting: allTasks
        }
      };

      res.json(response);
    } catch (error) {
      console.error('Error fetching contact tasks:', error);
      

      res.status(500).json({
        success: false,
        error: 'Failed to fetch contact tasks'
      });
    }
  }
);

/**
 * POST /api/external/task-sync/trigger
 * Manually trigger a TaskSync synchronization
 * Requires API key authentication with 'task-sync:trigger' permission
 */
router.post('/task-sync/trigger',
  requireApiKey(['task-sync:trigger'] as any),
  async (req: AuthenticatedRequest, res) => {
    try {
      const { taskSyncScheduler } = await import('../services/taskSyncScheduler');
      
      console.log('📲 [TaskSync] External API trigger initiated');
      
      // Perform the sync
      const result = await taskSyncScheduler.performManualSync();
      
      if (result.success) {
        res.json({
          success: true,
          message: 'TaskSync synchronization completed successfully',
          summary: {
            contactsSynced: result.contactsSynced,
            tasksSynced: result.tasksSynced,
            timestamp: new Date().toISOString()
          }
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'TaskSync synchronization completed with errors',
          errors: result.errors,
          summary: {
            contactsSynced: result.contactsSynced,
            tasksSynced: result.tasksSynced,
            timestamp: new Date().toISOString()
          }
        });
      }
    } catch (error) {
      console.error('[TaskSync] External API trigger error:', error);
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to trigger TaskSync synchronization'
      });
    }
  }
);

export default router;