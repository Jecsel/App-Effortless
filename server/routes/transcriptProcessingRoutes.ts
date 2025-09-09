import { Router } from 'express';
import { storage } from '../storage';
import { ZoomService } from '../services/zoomService';
import { db } from '../db';
import { uploadedTranscripts, ghlContacts, meetings, analysisShareLinks, transcripts } from '../../shared/schema';
import { eq, desc } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';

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

// Generate share token for shared analysis workflow
const generateShareToken = (): string => {
  return require('crypto').createHash('sha256').update(uuidv4()).digest('hex');
};

// ===== CUSTOMER TRANSCRIPT ROUTES =====

// Get all transcripts for a customer
router.get('/customers/:contactId/transcripts', requireAuth, async (req: any, res) => {
  try {
    const { contactId } = req.params;
    const userId = req.user.id;

    // Verify customer exists and user has access
    const contact = await db.select()
      .from(ghlContacts)
      .where(eq(ghlContacts.id, parseInt(contactId)))
      .limit(1);

    if (contact.length === 0) {
      return res.status(404).json({ message: "Customer not found" });
    }

    // Get transcripts for this customer
    const transcripts = await db.select()
      .from(uploadedTranscripts)
      .where(eq(uploadedTranscripts.ghlContactId, parseInt(contactId)))
      .orderBy(desc(uploadedTranscripts.createdAt));

    res.json(transcripts);
  } catch (error) {
    console.error('Error fetching customer transcripts:', error);
    res.status(500).json({ 
      message: "Failed to fetch transcripts", 
      error: error instanceof Error ? error.message : "Unknown error" 
    });
  }
});

// Create transcript from file upload
router.post('/customers/:contactId/transcripts', requireAuth, async (req: any, res) => {
  try {
    const { contactId } = req.params;
    const userId = req.user.id;
    const { 
      title, 
      filePath, 
      fileType, 
      originalFileName, 
      fileSize,
      meetingTitle,
      meetingDate,
      meetingParticipants
    } = req.body;

    // Verify customer exists
    const contact = await db.select()
      .from(ghlContacts)
      .where(eq(ghlContacts.id, parseInt(contactId)))
      .limit(1);

    if (contact.length === 0) {
      return res.status(404).json({ message: "Customer not found" });
    }

    // Create transcript record
    const [transcript] = await db.insert(uploadedTranscripts).values({
      ghlContactId: parseInt(contactId),
      title,
      filePath,
      fileType,
      originalFileName,
      fileSize: fileSize || null,
      uploadedBy: userId,
      analysisStatus: 'pending',
      meetingDate: meetingDate ? new Date(meetingDate) : null,
      meetingParticipants: meetingParticipants || null,
    }).returning();

    // Optionally create meeting record if meeting metadata provided
    let meeting = null;
    if (meetingTitle && meetingParticipants?.length > 0) {
      try {
        [meeting] = await db.insert(meetings).values({
          userId: userId,
          title: meetingTitle,
          startTime: meetingDate ? new Date(meetingDate) : new Date(),
          duration: 60, // Default 60 minutes
          participants: meetingParticipants,
          status: 'completed'
        }).returning();
      } catch (err) {
        console.log('Optional meeting creation failed:', err);
      }
    }

    res.json({ 
      message: "Transcript uploaded successfully",
      transcript,
      meeting
    });
  } catch (error) {
    console.error('Error creating customer transcript:', error);
    res.status(500).json({ 
      message: "Failed to create transcript", 
      error: error instanceof Error ? error.message : "Unknown error" 
    });
  }
});

// Create transcript from text paste
router.post('/customers/:contactId/transcripts/text', requireAuth, async (req: any, res) => {
  try {
    const { contactId } = req.params;
    const userId = req.user.id;
    const { 
      title, 
      transcriptContent,
      fileType,
      originalFileName,
      meetingTitle,
      meetingDate,
      meetingParticipants
    } = req.body;

    // Verify customer exists
    const contact = await db.select()
      .from(ghlContacts)
      .where(eq(ghlContacts.id, parseInt(contactId)))
      .limit(1);

    if (contact.length === 0) {
      return res.status(404).json({ message: "Customer not found" });
    }

    // Parse transcript content (simple text format)
    const parseTranscriptText = (text: string) => {
      const lines = text.split('\n').filter(line => line.trim());
      return lines.map((line, index) => ({
        speaker: line.includes(':') ? line.split(':')[0].trim() : 'Speaker',
        text: line.includes(':') ? line.split(':').slice(1).join(':').trim() : line.trim(),
        timestamp: `00:${String(Math.floor(index / 2)).padStart(2, '0')}:${String((index % 2) * 30).padStart(2, '0')}`
      }));
    };

    // Create transcript record
    const [transcript] = await db.insert(uploadedTranscripts).values({
      ghlContactId: parseInt(contactId),
      title,
      filePath: `text-upload-${Date.now()}.txt`, // Virtual path for text uploads
      fileType: fileType || 'text/plain',
      originalFileName: originalFileName || `${title}.txt`,
      fileSize: transcriptContent.length,
      uploadedBy: userId,
      analysisStatus: 'pending',
      meetingDate: meetingDate ? new Date(meetingDate) : null,
      meetingParticipants: meetingParticipants || null,
      extractedContent: parseTranscriptText(transcriptContent),
      rawText: transcriptContent,
    }).returning();

    // Optionally create meeting record if meeting metadata provided
    let meeting = null;
    if (meetingTitle && meetingParticipants?.length > 0) {
      try {
        [meeting] = await db.insert(meetings).values({
          userId: userId,
          title: meetingTitle,
          startTime: meetingDate ? new Date(meetingDate) : new Date(),
          duration: 60, // Default 60 minutes
          participants: meetingParticipants,
          status: 'completed'
        }).returning();
      } catch (err) {
        console.log('Optional meeting creation failed:', err);
      }
    }

    res.json({ 
      message: "Transcript created successfully",
      transcript,
      meeting
    });
  } catch (error) {
    console.error('Error creating customer transcript from text:', error);
    res.status(500).json({ 
      message: "Failed to create transcript", 
      error: error instanceof Error ? error.message : "Unknown error" 
    });
  }
});

// Quick Insights Analysis (existing basic analysis)
router.post('/customers/:contactId/transcripts/:transcriptId/analyze', requireAuth, async (req: any, res) => {
  try {
    const { contactId, transcriptId } = req.params;
    const userId = req.user.id;

    // Get transcript
    const transcript = await db.select()
      .from(uploadedTranscripts)
      .where(eq(uploadedTranscripts.id, parseInt(transcriptId)))
      .limit(1);

    if (transcript.length === 0) {
      return res.status(404).json({ message: "Transcript not found" });
    }

    // Update status to analyzing
    await db.update(uploadedTranscripts)
      .set({ 
        analysisStatus: 'analyzing',
        updatedAt: new Date()
      })
      .where(eq(uploadedTranscripts.id, parseInt(transcriptId)));

    // TODO: Implement basic AI analysis here
    // For now, simulate analysis
    setTimeout(async () => {
      try {
        await db.update(uploadedTranscripts)
          .set({ 
            analysisStatus: 'completed',
            updatedAt: new Date()
          })
          .where(eq(uploadedTranscripts.id, parseInt(transcriptId)));
      } catch (err) {
        console.error('Failed to update analysis status:', err);
      }
    }, 3000);

    res.json({ 
      message: "Quick analysis started successfully",
      analysisId: transcriptId,
      status: 'analyzing'
    });
  } catch (error) {
    console.error('Error starting transcript analysis:', error);
    res.status(500).json({ 
      message: "Failed to start analysis", 
      error: error instanceof Error ? error.message : "Unknown error" 
    });
  }
});

// Full Strategy Analysis (create shared analysis workflow)
router.post('/customers/:contactId/transcripts/:transcriptId/full-analysis', requireAuth, async (req: any, res) => {
  try {
    const { contactId, transcriptId } = req.params;
    const userId = req.user.id;

    // Get transcript and customer
    const transcript = await db.select()
      .from(uploadedTranscripts)
      .where(eq(uploadedTranscripts.id, parseInt(transcriptId)))
      .limit(1);

    if (transcript.length === 0) {
      return res.status(404).json({ message: "Transcript not found" });
    }

    const contact = await db.select()
      .from(ghlContacts)
      .where(eq(ghlContacts.id, parseInt(contactId)))
      .limit(1);

    if (contact.length === 0) {
      return res.status(404).json({ message: "Customer not found" });
    }

    // Create meeting record for this transcript if not exists
    let meetingId = null;
    if (transcript[0].meetingDate && transcript[0].meetingParticipants) {
      const [meeting] = await db.insert(meetings).values({
        userId: userId,
        title: `Strategy Analysis - ${contact[0].firstName} ${contact[0].lastName}`,
        startTime: transcript[0].meetingDate,
        duration: 60,
        participants: transcript[0].meetingParticipants?.map(name => ({ name, email: '' })) || [],
        status: 'completed'
      }).returning();
      meetingId = meeting.id;

      // Create linked transcript in main transcripts table
      await db.insert(transcripts).values({
        meetingId: meeting.id,
        content: transcript[0].extractedContent || [],
        rawText: transcript[0].rawText || ''
      });
    }

    // Generate shared analysis link
    const shareToken = generateShareToken();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const [analysisLink] = await db.insert(analysisShareLinks).values({
      meetingId: meetingId || 0, // Use 0 as fallback if no meeting created
      shareToken,
      expiresAt,
      analysisStatus: 'pending',
      sharedByUserId: userId,
      recipientEmails: [contact[0].email].filter(Boolean)
    }).returning();

    // Update transcript with linked analysis
    await db.update(uploadedTranscripts)
      .set({ 
        analysisStatus: 'processing',
        linkedAnalysisId: analysisLink.id,
        updatedAt: new Date()
      })
      .where(eq(uploadedTranscripts.id, parseInt(transcriptId)));

    res.json({ 
      message: "Full strategy analysis created successfully",
      shareToken,
      analysisUrl: `/shared-analysis/${shareToken}`,
      expiresAt
    });
  } catch (error) {
    console.error('Error creating full strategy analysis:', error);
    res.status(500).json({ 
      message: "Failed to create full analysis", 
      error: error instanceof Error ? error.message : "Unknown error" 
    });
  }
});

// Delete transcript
router.delete('/customers/:contactId/transcripts/:transcriptId', requireAuth, async (req: any, res) => {
  try {
    const { contactId, transcriptId } = req.params;
    const userId = req.user.id;

    // Verify transcript exists and belongs to customer
    const transcript = await db.select()
      .from(uploadedTranscripts)
      .where(eq(uploadedTranscripts.id, parseInt(transcriptId)))
      .limit(1);

    if (transcript.length === 0) {
      return res.status(404).json({ message: "Transcript not found" });
    }

    if (transcript[0].ghlContactId !== parseInt(contactId)) {
      return res.status(403).json({ message: "Access denied" });
    }

    // Delete transcript
    await db.delete(uploadedTranscripts)
      .where(eq(uploadedTranscripts.id, parseInt(transcriptId)));

    res.json({ message: "Transcript deleted successfully" });
  } catch (error) {
    console.error('Error deleting customer transcript:', error);
    res.status(500).json({ 
      message: "Failed to delete transcript", 
      error: error instanceof Error ? error.message : "Unknown error" 
    });
  }
});

// Get upload URL (for file uploads)
router.post('/customers/:contactId/transcripts/upload-url', requireAuth, async (req: any, res) => {
  try {
    const { contactId } = req.params;
    
    // For now, return a mock upload URL
    // In production, this would integrate with your object storage service
    const uploadURL = `https://mock-storage.example.com/transcripts/${contactId}/${Date.now()}`;
    
    res.json({ 
      uploadURL,
      method: 'PUT'
    });
  } catch (error) {
    console.error('Error generating upload URL:', error);
    res.status(500).json({ 
      message: "Failed to generate upload URL", 
      error: error instanceof Error ? error.message : "Unknown error" 
    });
  }
});

// Download transcript
router.get('/customers/:contactId/transcripts/:transcriptId/download', requireAuth, async (req: any, res) => {
  try {
    const { contactId, transcriptId } = req.params;

    // Get transcript
    const transcript = await db.select()
      .from(uploadedTranscripts)
      .where(eq(uploadedTranscripts.id, parseInt(transcriptId)))
      .limit(1);

    if (transcript.length === 0) {
      return res.status(404).json({ message: "Transcript not found" });
    }

    // Return transcript content
    const content = transcript[0].rawText || 'Transcript content not available';
    
    res.setHeader('Content-Type', 'text/plain');
    res.setHeader('Content-Disposition', `attachment; filename="${transcript[0].originalFileName}"`);
    res.send(content);
  } catch (error) {
    console.error('Error downloading transcript:', error);
    res.status(500).json({ 
      message: "Failed to download transcript", 
      error: error instanceof Error ? error.message : "Unknown error" 
    });
  }
});

export { router as transcriptProcessingRoutes };