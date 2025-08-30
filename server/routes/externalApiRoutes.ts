import { Router, Request } from 'express';
import { db } from '../db';
import { 
  meetings, 
  meetingClientLinks, 
  ghlContacts, 
  sharedAnalysisWorkflowSubmissions,
  apiKeyUsage 
} from '../../shared/schema';
import { eq, and, desc, inArray } from 'drizzle-orm';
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
        createdAt: sharedAnalysisWorkflowSubmissions.createdAt,
        updatedAt: sharedAnalysisWorkflowSubmissions.updatedAt,
        completionStatus: sharedAnalysisWorkflowSubmissions.stepCompletionStatus
      })
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.meetingId, numericMeetingId))
      .orderBy(desc(sharedAnalysisWorkflowSubmissions.createdAt))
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
            createdAt: analysisSubmission[0].createdAt,
            updatedAt: analysisSubmission[0].updatedAt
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
        createdAt: sharedAnalysisWorkflowSubmissions.createdAt,
        updatedAt: sharedAnalysisWorkflowSubmissions.updatedAt,
        completionStatus: sharedAnalysisWorkflowSubmissions.stepCompletionStatus
      })
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.meetingId, numericMeetingId))
      .orderBy(desc(sharedAnalysisWorkflowSubmissions.createdAt))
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
            createdAt: analysisSubmission[0].createdAt,
            updatedAt: analysisSubmission[0].updatedAt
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
 */
router.get('/contacts',
  requireApiKey(['contacts:read'] as any),
  async (req: AuthenticatedRequest, res) => {
    try {
      // Fetch all contacts
      const contacts = await db.select()
        .from(ghlContacts)
        .orderBy(ghlContacts.lastName, ghlContacts.firstName);

      // For each contact, fetch their linked meetings and tasks
      const contactsWithTasks = await Promise.all(
        contacts.map(async (contact) => {
          // Find all meetings linked to this contact
          const linkedMeetings = await db.select({
            meetingId: meetingClientLinks.meetingId,
            relationshipType: meetingClientLinks.relationshipType,
            confidenceScore: meetingClientLinks.confidenceScore,
            meetingTitle: meetings.title,
            meetingStartTime: meetings.startTime,
            meetingDuration: meetings.duration,
            meetingZoomId: meetings.zoomMeetingId
          })
          .from(meetingClientLinks)
          .innerJoin(meetings, eq(meetingClientLinks.meetingId, meetings.id))
          .where(eq(meetingClientLinks.ghlContactId, contact.id))
          .orderBy(desc(meetings.startTime));

          // Fetch key tasks for all linked meetings
          const meetingIds = linkedMeetings.map(lm => lm.meetingId);
          
          let tasksByMeeting: any[] = [];
          
          if (meetingIds.length > 0) {
            const submissions = await db.select({
              meetingId: sharedAnalysisWorkflowSubmissions.meetingId,
              keyTasks: sharedAnalysisWorkflowSubmissions.keyTasks,
              createdAt: sharedAnalysisWorkflowSubmissions.createdAt,
              completionStatus: sharedAnalysisWorkflowSubmissions.stepCompletionStatus
            })
            .from(sharedAnalysisWorkflowSubmissions)
            .where(
              inArray(sharedAnalysisWorkflowSubmissions.meetingId, meetingIds)
            );

            // Organize tasks by meeting
            tasksByMeeting = linkedMeetings.map(lm => {
              const submission = submissions.find(s => s.meetingId === lm.meetingId);
              return {
                meeting: {
                  id: lm.meetingId,
                  title: lm.meetingTitle,
                  startTime: lm.meetingStartTime,
                  duration: lm.meetingDuration,
                  zoomMeetingId: lm.meetingZoomId
                },
                relationshipType: lm.relationshipType,
                confidenceScore: lm.confidenceScore,
                keyTasks: submission?.keyTasks || null,
                analysisDate: submission?.createdAt || null,
                completionStatus: submission?.completionStatus || null
              };
            }).filter(item => item.keyTasks !== null);
          }

          return {
            id: contact.id,
            ghlContactId: contact.ghlContactId,
            firstName: contact.firstName,
            lastName: contact.lastName,
            email: contact.email,
            phone: contact.phone,
            companyName: contact.companyName,
            tags: contact.tags,
            totalMeetings: linkedMeetings.length,
            meetingsWithTasks: tasksByMeeting.length,
            tasksByMeeting: tasksByMeeting
          };
        })
      );

      // Filter to only include contacts with tasks if requested
      const withTasksOnly = req.query.withTasksOnly === 'true';
      const filteredContacts = withTasksOnly 
        ? contactsWithTasks.filter(c => c.meetingsWithTasks > 0)
        : contactsWithTasks;

      const response = {
        success: true,
        data: {
          totalContacts: filteredContacts.length,
          contactsWithTasks: filteredContacts.filter(c => c.meetingsWithTasks > 0).length,
          contacts: filteredContacts
        }
      };

      res.json(response);
    } catch (error) {
      console.error('Error fetching all contacts with tasks:', error);
      
      res.status(500).json({
        success: false,
        error: 'Failed to fetch contacts with tasks'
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
          createdAt: sharedAnalysisWorkflowSubmissions.createdAt,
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
            analysisDate: submission?.createdAt || null,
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

export default router;