import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { zoomService } from "./services/zoomService";
import { analysisService } from "./services/analysisService";
import { insertZoomCredentialsSchema, insertMeetingSchema } from "@shared/schema";

export async function registerRoutes(app: Express): Promise<Server> {
  // Zoom credentials endpoints
  app.post("/api/zoom/credentials", async (req, res) => {
    try {
      const validation = insertZoomCredentialsSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ message: "Invalid credentials data" });
      }

      // Test the credentials
      const { accountId, clientId, clientSecret } = validation.data;
      try {
        const accessToken = await zoomService.getAccessToken(accountId, clientId, clientSecret);
        
        // Save credentials with access token
        const credentials = await storage.createZoomCredentials(validation.data);
        await storage.updateZoomCredentials(credentials.userId, {
          accessToken,
          tokenExpiry: new Date(Date.now() + 3600 * 1000), // 1 hour
        });

        res.json({ message: "Credentials saved and verified successfully" });
      } catch (error) {
        console.error('Zoom credentials test failed:', error);
        res.status(400).json({ message: "Invalid Zoom credentials. Please check your Account ID, Client ID, and Client Secret." });
      }
    } catch (error) {
      res.status(500).json({ message: "Failed to save credentials" });
    }
  });

  app.get("/api/zoom/credentials/:userId", async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      const credentials = await storage.getZoomCredentials(userId);
      
      if (!credentials) {
        return res.status(404).json({ message: "Credentials not found" });
      }

      // Don't expose sensitive data
      const { clientSecret, accessToken, ...safeCredentials } = credentials;
      res.json(safeCredentials);
    } catch (error) {
      res.status(500).json({ message: "Failed to get credentials" });
    }
  });

  // Test Zoom connection and scopes
  app.post("/api/zoom/test/:userId", async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      const credentials = await storage.getZoomCredentials(userId);
      
      if (!credentials) {
        return res.status(404).json({ message: "Zoom credentials not found" });
      }

      // Get a fresh access token
      let accessToken;
      try {
        accessToken = await zoomService.getAccessToken(
          credentials.accountId,
          credentials.clientId,
          credentials.clientSecret
        );
      } catch (error) {
        return res.status(400).json({ 
          message: "Failed to get access token", 
          error: error instanceof Error ? error.message : "Unknown error",
          troubleshooting: "Please verify your Account ID, Client ID, and Client Secret are correct."
        });
      }

      // Test the token by calling the user profile endpoint
      try {
        const response = await fetch('https://api.zoom.us/v2/users/me', {
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
        });

        if (!response.ok) {
          const errorText = await response.text();
          return res.status(400).json({ 
            message: "Access token is invalid", 
            error: errorText,
            troubleshooting: "Please verify your Zoom App credentials and ensure the app is activated."
          });
        }

        const userData = await response.json();

        // Test meeting access specifically
        const meetingResponse = await fetch('https://api.zoom.us/v2/users/me/meetings?type=past&page_size=1', {
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
        });

        if (!meetingResponse.ok) {
          const meetingError = await meetingResponse.text();
          let errorData;
          try {
            errorData = JSON.parse(meetingError);
          } catch {
            return res.status(400).json({ 
              message: "Cannot access meetings", 
              error: meetingError 
            });
          }
          
          if (errorData.code === 4711) {
            return res.status(400).json({ 
              message: "Missing required scopes for meeting access", 
              error: errorData.message,
              troubleshooting: "Your Zoom App needs the following scopes: 'meeting:read:list_meetings' and 'meeting:read:list_meetings:admin'. Please add these scopes in your Zoom Marketplace app configuration and reactivate the app."
            });
          }
          
          return res.status(400).json({ 
            message: "Cannot access meetings", 
            error: meetingError 
          });
        }

        // Update stored credentials with fresh token
        await storage.updateZoomCredentials(userId, {
          accessToken,
          tokenExpiry: new Date(Date.now() + 3600 * 1000),
        });

        res.json({ 
          message: "Zoom connection successful!", 
          user: {
            email: userData.email,
            display_name: userData.display_name,
            account_id: userData.account_id
          },
          scopes_verified: true
        });

      } catch (error) {
        res.status(500).json({ 
          message: "Failed to test connection", 
          error: error instanceof Error ? error.message : "Unknown error" 
        });
      }

    } catch (error) {
      res.status(500).json({ 
        message: "Failed to test Zoom connection", 
        error: error instanceof Error ? error.message : "Unknown error" 
      });
    }
  });

  // Meeting endpoints
  app.get("/api/meetings/:userId", async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      const meetings = await storage.getMeetings(userId);
      res.json(meetings);
    } catch (error) {
      res.status(500).json({ message: "Failed to get meetings" });
    }
  });

  app.post("/api/meetings/sync/:userId", async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      const credentials = await storage.getZoomCredentials(userId);
      
      if (!credentials) {
        return res.status(404).json({ message: "Zoom credentials not found" });
      }

      let accessToken = credentials.accessToken;
      
      // Refresh token if expired
      if (!accessToken || !credentials.tokenExpiry || credentials.tokenExpiry < new Date()) {
        accessToken = await zoomService.getAccessToken(
          credentials.accountId,
          credentials.clientId,
          credentials.clientSecret
        );
        
        await storage.updateZoomCredentials(userId, {
          accessToken,
          tokenExpiry: new Date(Date.now() + 3600 * 1000),
        });
      }

      // Get meetings from last 30 days
      const fromDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      const toDate = new Date().toISOString().split('T')[0];
      
      const zoomMeetings = await zoomService.getMeetings(accessToken, fromDate, toDate);
      
      // Save new meetings
      const savedMeetings = [];
      for (const zoomMeeting of zoomMeetings) {
        const existing = await storage.getMeetingByZoomId(zoomMeeting.id.toString());
        
        if (!existing) {
          const meeting = await storage.createMeeting({
            userId,
            zoomMeetingId: zoomMeeting.id.toString(),
            title: zoomMeeting.topic,
            startTime: new Date(zoomMeeting.start_time),
            duration: zoomMeeting.duration * 60, // convert to seconds
            participants: zoomMeeting.participants || [],
            status: 'analyzing',
          });
          
          savedMeetings.push(meeting);
          
          // Process transcript asynchronously
          processTranscriptAsync(meeting.id, zoomMeeting.id.toString(), accessToken);
        }
      }

      res.json({ 
        message: `Synced ${savedMeetings.length} new meetings`,
        meetings: savedMeetings 
      });
    } catch (error) {
      console.error('Sync error:', error);
      res.status(500).json({ message: "Failed to sync meetings" });
    }
  });

  // Transcript endpoints
  app.get("/api/transcripts/:meetingId", async (req, res) => {
    try {
      const meetingId = parseInt(req.params.meetingId);
      const transcript = await storage.getTranscriptByMeetingId(meetingId);
      
      if (!transcript) {
        return res.status(404).json({ message: "Transcript not found" });
      }

      res.json(transcript);
    } catch (error) {
      res.status(500).json({ message: "Failed to get transcript" });
    }
  });

  // Analysis endpoints
  app.get("/api/analysis/:meetingId", async (req, res) => {
    try {
      const meetingId = parseInt(req.params.meetingId);
      const analysis = await storage.getAnalysisByMeetingId(meetingId);
      
      if (!analysis) {
        return res.status(404).json({ message: "Analysis not found" });
      }

      res.json(analysis);
    } catch (error) {
      res.status(500).json({ message: "Failed to get analysis" });
    }
  });

  app.get("/api/dashboard/:userId", async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      const meetings = await storage.getMeetings(userId);
      const analyses = await storage.getAnalysesByUserId(userId);

      const stats = {
        totalCalls: meetings.length,
        avgTalkRatio: analyses.length > 0 
          ? Math.round(analyses.reduce((sum, a) => sum + a.talkTimeRatio, 0) / analyses.length)
          : 0,
        avgSentiment: analyses.length > 0
          ? Math.round(analyses.reduce((sum, a) => sum + a.sentimentScore, 0) / analyses.length * 10) / 10
          : 0,
        avgDuration: meetings.length > 0
          ? Math.round(meetings.reduce((sum, m) => sum + m.duration, 0) / meetings.length / 60)
          : 0,
      };

      res.json({
        stats,
        recentMeetings: meetings.slice(0, 10),
        analyses: analyses.slice(0, 5),
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to get dashboard data" });
    }
  });

  // Async function to process transcripts
  async function processTranscriptAsync(meetingId: number, zoomMeetingId: string, accessToken: string) {
    try {
      const meeting = await storage.getMeetingById(meetingId);
      if (!meeting) return;

      const transcriptText = await zoomService.getTranscriptForMeeting(accessToken, zoomMeetingId);
      
      if (transcriptText) {
        const parsedTranscript = zoomService.parseTranscript(transcriptText);
        
        // Save transcript
        await storage.createTranscript({
          meetingId,
          content: parsedTranscript,
          rawText: transcriptText,
        });

        // Analyze transcript
        const analysis = analysisService.analyzeTranscript(parsedTranscript, meeting.participants);
        
        await storage.createAnalysis({
          meetingId,
          ...analysis,
        });

        // Update meeting status
        await storage.updateMeeting(meetingId, { status: 'completed' });
      } else {
        await storage.updateMeeting(meetingId, { status: 'failed' });
      }
    } catch (error) {
      console.error('Error processing transcript:', error);
      await storage.updateMeeting(meetingId, { status: 'failed' });
    }
  }

  const httpServer = createServer(app);
  return httpServer;
}
