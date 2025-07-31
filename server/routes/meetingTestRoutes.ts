// Meeting testing and debugging routes
import express from 'express';
import { db } from '../db';
import { meetings, transcripts, analysisShareLinks, meetingClientLinks } from '../../shared/schema';
import { eq, desc, and, sql } from 'drizzle-orm';
import { MeetingDebugger, debuggedMeetingOperation, debugMeeting, debugMeetingError } from '../utils/meetingDebugger';
import { SharedAnalysisLogger } from '../utils/logger';

const router = express.Router();

// Test specific meeting functionality
router.get('/test-meeting/:meetingId', async (req, res) => {
  const meetingId = parseInt(req.params.meetingId);
  
  if (isNaN(meetingId)) {
    return res.status(400).json({ error: 'Invalid meeting ID' });
  }

  try {
    const result = await debuggedMeetingOperation(
      meetingId,
      'comprehensive_meeting_test',
      async () => {
        // Step 1: Fetch meeting details
        debugMeeting(meetingId, 'fetch_meeting', 'database');
        const meeting = await db.select().from(meetings)
          .where(eq(meetings.id, meetingId))
          .limit(1);

        if (meeting.length === 0) {
          throw new Error(`Meeting ${meetingId} not found`);
        }

        const meetingData = meeting[0];
        debugMeeting(meetingId, 'meeting_found', 'validation', {
          title: meetingData.title,
          duration: meetingData.duration,
          participantCount: meetingData.participants?.length || 0
        });

        // Step 2: Check transcript availability
        debugMeeting(meetingId, 'fetch_transcript', 'database');
        const transcript = await db.select().from(transcripts)
          .where(eq(transcripts.meetingId, meetingId))
          .limit(1);

        const hasTranscript = transcript.length > 0;
        debugMeeting(meetingId, 'transcript_check', 'validation', {
          hasTranscript,
          transcriptLength: hasTranscript ? transcript[0].content?.length || 0 : 0
        });

        // Step 3: Check analysis links
        debugMeeting(meetingId, 'fetch_analysis_links', 'database');
        const analysisLinks = await db.select().from(analysisShareLinks)
          .where(eq(analysisShareLinks.meetingId, meetingId));

        debugMeeting(meetingId, 'analysis_links_check', 'validation', {
          linkCount: analysisLinks.length,
          statuses: analysisLinks.map(link => link.analysisStatus)
        });

        // Step 4: Check client links
        debugMeeting(meetingId, 'fetch_client_links', 'database');
        const clientLinks = await db.select().from(meetingClientLinks)
          .where(eq(meetingClientLinks.meetingId, meetingId));

        debugMeeting(meetingId, 'client_links_check', 'validation', {
          clientLinkCount: clientLinks.length
        });

        // Step 5: Test API endpoints
        const apiTests = {
          meetingDetails: `/api/meetings/${meetingId}`,
          transcript: `/api/meetings/${meetingId}/transcript`,
          analysis: `/api/sales-analysis/meetings/${meetingId}/sales-analysis`,
          shareAnalysis: `/api/share-analysis/meetings/${meetingId}`
        };

        return {
          meetingId,
          meeting: meetingData,
          transcript: hasTranscript ? {
            available: true,
            length: transcript[0].content?.length || 0,
            contentType: Array.isArray(transcript[0].content) ? 'structured' : 'text'
          } : { available: false },
          analysisLinks: {
            count: analysisLinks.length,
            statuses: analysisLinks.map(link => ({
              shareToken: link.shareToken,
              status: link.analysisStatus,
              startedAt: link.analysisStartedAt,
              completedAt: link.analysisCompletedAt
            }))
          },
          clientLinks: {
            count: clientLinks.length
          },
          apiEndpoints: apiTests,
          debugSummary: MeetingDebugger.getDebugSummary(meetingId)
        };
      }
    );

    res.json({
      success: true,
      meetingTest: result
    });

  } catch (error) {
    const errorId = debugMeetingError(meetingId, 'meeting_test', error as Error, 'high');
    
    res.status(500).json({
      success: false,
      error: 'Meeting test failed',
      errorId,
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

// Get debug summary for a meeting
router.get('/debug/:meetingId', async (req, res) => {
  const meetingId = parseInt(req.params.meetingId);
  
  if (isNaN(meetingId)) {
    return res.status(400).json({ error: 'Invalid meeting ID' });
  }

  try {
    const summary = MeetingDebugger.getDebugSummary(meetingId);
    
    res.json({
      success: true,
      meetingId,
      debugSummary: summary
    });
  } catch (error) {
    SharedAnalysisLogger.error('Failed to get debug summary', error, { meetingId });
    res.status(500).json({
      success: false,
      error: 'Failed to get debug summary'
    });
  }
});

// Clear debug data for a meeting
router.post('/debug/:meetingId/clear', async (req, res) => {
  const meetingId = parseInt(req.params.meetingId);
  
  if (isNaN(meetingId)) {
    return res.status(400).json({ error: 'Invalid meeting ID' });
  }

  try {
    MeetingDebugger.clearMeetingDebugData(meetingId);
    
    res.json({
      success: true,
      message: `Debug data cleared for meeting ${meetingId}`
    });
  } catch (error) {
    SharedAnalysisLogger.error('Failed to clear debug data', error, { meetingId });
    res.status(500).json({
      success: false,
      error: 'Failed to clear debug data'
    });
  }
});

// Test multiple meetings
router.post('/test-batch', async (req, res) => {
  const { meetingIds, userId } = req.body;
  
  if (!Array.isArray(meetingIds) || meetingIds.length === 0) {
    return res.status(400).json({ error: 'Invalid meeting IDs array' });
  }

  const results = [];
  const errors = [];

  for (const meetingId of meetingIds) {
    try {
      const testResult = await debuggedMeetingOperation(
        meetingId,
        'batch_meeting_test',
        async () => {
          const meeting = await db.select().from(meetings)
            .where(eq(meetings.id, meetingId))
            .limit(1);

          if (meeting.length === 0) {
            throw new Error(`Meeting ${meetingId} not found`);
          }

          const transcript = await db.select().from(transcripts)
            .where(eq(transcripts.meetingId, meetingId))
            .limit(1);

          return {
            meetingId,
            title: meeting[0].title,
            hasTranscript: transcript.length > 0,
            status: meeting[0].status
          };
        }
      );

      results.push(testResult);
    } catch (error) {
      const errorId = debugMeetingError(meetingId, 'batch_test', error as Error);
      errors.push({
        meetingId,
        error: error instanceof Error ? error.message : String(error),
        errorId
      });
    }
  }

  res.json({
    success: true,
    results,
    errors,
    summary: {
      tested: meetingIds.length,
      successful: results.length,
      failed: errors.length
    }
  });
});

// Get meeting system health
router.get('/health', async (req, res) => {
  try {
    debugMeeting(0, 'system_health_check', 'monitoring');
    
    // Check database connectivity
    const dbTest = await db.select({ count: sql`count(*)` }).from(meetings);
    
    // Check recent meeting activity
    const recentMeetings = await db.select().from(meetings)
      .orderBy(desc(meetings.startTime))
      .limit(10);
    
    // Check analysis status distribution
    const analysisStats = await db
      .select({
        status: analysisShareLinks.analysisStatus,
        count: sql`count(*)`
      })
      .from(analysisShareLinks)
      .groupBy(analysisShareLinks.analysisStatus);

    const health = {
      database: {
        connected: true,
        totalMeetings: parseInt(dbTest[0].count as string)
      },
      recentActivity: {
        recentMeetingsCount: recentMeetings.length,
        lastMeetingTime: recentMeetings[0]?.startTime || null
      },
      analysisSystem: {
        statusDistribution: analysisStats.reduce((acc, stat) => {
          if (stat.status && stat.count) {
            acc[stat.status] = parseInt(stat.count as string);
          }
          return acc;
        }, {} as Record<string, number>)
      },
      timestamp: new Date().toISOString()
    };

    res.json({
      success: true,
      health
    });

  } catch (error) {
    SharedAnalysisLogger.error('Health check failed', error);
    res.status(500).json({
      success: false,
      error: 'Health check failed',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

export default router;