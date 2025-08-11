import { Router } from 'express';
import { storage } from '../storage';
import { ZoomService } from '../services/zoomService';

const router = Router();

// Simple auth middleware
const requireAuth = (req: any, res: any, next: any) => {
  if (!req.user) {
    return res.status(401).json({ error: 'User not authenticated' });
  }
  next();
};

// Bulk transcript processing endpoint
router.post('/bulk-process', requireAuth, async (req: any, res) => {
  try {
    const userId = req.user.id;
    const { limit = 50, forceReprocess = false } = req.body;

    console.log(`🔄 Starting bulk transcript processing (limit: ${limit}, force: ${forceReprocess})`);
    
    // Get Zoom credentials from environment
    const accountId = process.env.ZOOM_ACCOUNT_ID;
    const clientId = process.env.ZOOM_CLIENT_ID;
    const clientSecret = process.env.ZOOM_CLIENT_SECRET;
    
    if (!accountId || !clientId || !clientSecret) {
      return res.status(400).json({ message: "Zoom credentials not configured" });
    }

    const zoomService = new ZoomService();
    const accessToken = await zoomService.getAccessToken(accountId, clientId, clientSecret);
    
    // Get meetings without transcripts
    const meetings = await storage.getMeetingsWithoutTranscripts(userId, limit);
    
    console.log(`📝 Found ${meetings.length} meetings without transcripts`);
    
    let processed = 0;
    let successful = 0;
    let failed = 0;
    const results = [];
    
    for (const meeting of meetings) {
      try {
        console.log(`📝 Processing: ${meeting.title} (ID: ${meeting.zoomMeetingId})`);
        
        const transcriptText = await zoomService.getTranscriptForMeeting(accessToken, meeting.zoomMeetingId || '');
        
        if (transcriptText) {
          const parsedTranscript = zoomService.parseTranscript(transcriptText);
          
          await storage.createTranscript({
            meetingId: meeting.id,
            content: parsedTranscript,
            rawText: transcriptText,
          });
          
          await storage.updateMeeting(meeting.id, { status: 'completed' });
          
          successful++;
          results.push({
            meetingId: meeting.id,
            title: meeting.title,
            status: 'success',
            transcriptLength: transcriptText.length
          });
          
          console.log(`✅ Success: ${meeting.title}`);
        } else {
          await storage.updateMeeting(meeting.id, { status: 'failed' });
          failed++;
          results.push({
            meetingId: meeting.id,
            title: meeting.title,
            status: 'no_recording',
            error: 'No transcript available'
          });
          
          console.log(`❌ No transcript: ${meeting.title}`);
        }
        
        processed++;
        
        // Add small delay to avoid rate limiting
        await new Promise(resolve => setTimeout(resolve, 100));
        
      } catch (error) {
        failed++;
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        
        await storage.updateMeeting(meeting.id, { status: 'failed' });
        
        results.push({
          meetingId: meeting.id,
          title: meeting.title,
          status: 'error',
          error: errorMessage
        });
        
        console.error(`💥 Error processing ${meeting.title}:`, errorMessage);
      }
    }
    
    console.log(`📊 Bulk processing complete: ${successful} successful, ${failed} failed`);
    
    res.json({
      message: `Processed ${processed} meetings: ${successful} successful, ${failed} failed`,
      results,
      summary: {
        processed,
        successful,
        failed,
        remaining: Math.max(0, meetings.length - processed)
      }
    });
    
  } catch (error) {
    console.error('Bulk transcript processing error:', error);
    res.status(500).json({ 
      message: "Failed to process transcripts", 
      error: error instanceof Error ? error.message : "Unknown error" 
    });
  }
});

// Get transcript processing status
router.get('/status', requireAuth, async (req: any, res) => {
  try {
    const userId = req.user.id;
    const user = await storage.getUser(userId);
    
    // Get comprehensive statistics
    const stats = await storage.getTranscriptStats(userId, user?.role);
    
    res.json(stats);
  } catch (error) {
    console.error('Failed to get transcript status:', error);
    res.status(500).json({ message: "Failed to get status" });
  }
});

// Manual single transcript processing
router.post('/process/:meetingId', requireAuth, async (req: any, res) => {
  try {
    const { meetingId } = req.params;
    const userId = req.user.id;
    
    const meeting = await storage.getMeetingById(parseInt(meetingId));
    if (!meeting) {
      return res.status(404).json({ message: "Meeting not found" });
    }
    
    // Verify user has access to this meeting
    const user = await storage.getUser(userId);
    if (meeting.userId !== userId && user?.role !== 'admin') {
      return res.status(403).json({ message: "Access denied" });
    }
    
    console.log(`📝 Manual transcript processing for: ${meeting.title}`);
    
    // Get Zoom credentials
    const accountId = process.env.ZOOM_ACCOUNT_ID;
    const clientId = process.env.ZOOM_CLIENT_ID;
    const clientSecret = process.env.ZOOM_CLIENT_SECRET;
    
    if (!accountId || !clientId || !clientSecret) {
      return res.status(400).json({ message: "Zoom credentials not configured" });
    }

    const zoomService = new ZoomService();
    const accessToken = await zoomService.getAccessToken(accountId, clientId, clientSecret);
    
    const transcriptText = await zoomService.getTranscriptForMeeting(accessToken, meeting.zoomMeetingId || '');
    
    if (!transcriptText) {
      await storage.updateMeeting(meeting.id, { status: 'failed' });
      return res.status(404).json({ 
        message: "No transcript available for this meeting",
        meetingId: meeting.zoomMeetingId 
      });
    }
    
    // Check if transcript already exists
    const existingTranscript = await storage.getTranscriptByMeetingId(meeting.id);
    if (existingTranscript) {
      return res.status(409).json({ 
        message: "Transcript already exists for this meeting",
        transcriptId: existingTranscript.id
      });
    }
    
    const parsedTranscript = zoomService.parseTranscript(transcriptText);
    
    const transcript = await storage.createTranscript({
      meetingId: meeting.id,
      content: parsedTranscript,
      rawText: transcriptText,
    });
    
    await storage.updateMeeting(meeting.id, { status: 'completed' });
    
    console.log(`✅ Manual transcript processing successful: ${meeting.title}`);
    
    res.json({
      message: "Transcript processed successfully",
      meetingId: meeting.id,
      transcriptId: transcript.id,
      transcriptLength: transcriptText.length,
      entriesCount: parsedTranscript.length
    });
    
  } catch (error) {
    console.error('Manual transcript processing error:', error);
    res.status(500).json({ 
      message: "Failed to process transcript", 
      error: error instanceof Error ? error.message : "Unknown error" 
    });
  }
});

export { router as transcriptProcessingRoutes };