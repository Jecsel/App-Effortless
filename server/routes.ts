import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { zoomService } from "./services/zoomService";
import { analysisService } from "./services/analysisService";
import { zoomAccountService } from "./services/zoomAccountService";
import { insertZoomCredentialsSchema, insertServerToServerCredentialsSchema, insertOAuthCredentialsSchema, insertMeetingSchema, insertUserSchema } from "@shared/schema";
import passport, { requireAuth, hashPassword } from "./auth";
import { zoomOAuth } from "./services/zoomOAuth";

export async function registerRoutes(app: Express): Promise<Server> {
  // Authentication endpoints
  app.post("/api/auth/register", async (req, res) => {
    try {
      const validation = insertUserSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ message: "Invalid registration data" });
      }

      const { username, password } = validation.data;

      // Check if user already exists
      const existingUser = await storage.getUserByUsername(username);
      if (existingUser) {
        return res.status(400).json({ message: "Username already exists" });
      }

      // Hash password and create user
      const hashedPassword = await hashPassword(password);
      const user = await storage.createUser({
        username,
        password: hashedPassword
      });

      // Log the user in immediately
      req.login(user, (err) => {
        if (err) {
          return res.status(500).json({ message: "Registration successful but login failed" });
        }
        res.json({ message: "Registration successful", user: { id: user.id, username: user.username } });
      });
    } catch (error) {
      res.status(500).json({ message: "Registration failed" });
    }
  });

  app.post("/api/auth/login", (req, res, next) => {
    passport.authenticate('local', (err: any, user: any, info: any) => {
      if (err) {
        return res.status(500).json({ message: "Authentication error" });
      }
      if (!user) {
        return res.status(401).json({ message: info?.message || "Invalid credentials" });
      }
      req.logIn(user, (err) => {
        if (err) {
          return res.status(500).json({ message: "Login failed" });
        }
        res.json({ 
          message: "Login successful", 
          user: { id: user.id, username: user.username } 
        });
      });
    })(req, res, next);
  });

  app.post("/api/auth/logout", (req, res) => {
    req.logout((err) => {
      if (err) {
        return res.status(500).json({ message: "Logout failed" });
      }
      res.json({ message: "Logout successful" });
    });
  });

  app.get("/api/auth/me", (req: any, res) => {
    if (req.isAuthenticated()) {
      res.json({ user: { id: req.user.id, username: req.user.username } });
    } else {
      res.status(401).json({ message: "Not authenticated" });
    }
  });

  // Zoom OAuth endpoints - Admin only
  app.get("/api/auth/zoom/connect", requireAuth, async (req: any, res) => {
    try {
      if (!zoomOAuth.isConfigured()) {
        return res.status(500).json({ 
          message: "OAuth not configured. Please set ZOOM_CLIENT_ID and ZOOM_CLIENT_SECRET environment variables." 
        });
      }

      // Check if user is authorized super admin
      const user = await storage.getUser(req.user.id);
      if (!user || user.username !== 'effortless@processperfect.com.au') {
        return res.status(403).json({
          message: "Access denied. Account-level Zoom integration is restricted to authorized administrators only."
        });
      }

      // Always use account-level authentication
      const state = `user_${req.user.id}_${Date.now()}_account`;
      const authUrl = zoomOAuth.getAuthUrl(state, true);
      res.json({ authUrl, state });
    } catch (error) {
      console.error('Error generating auth URL:', error);
      res.status(500).json({ message: "Failed to generate authorization URL" });
    }
  });

  app.get("/api/auth/zoom/callback", async (req, res) => {
    try {
      const { code, state, error } = req.query;

      if (error) {
        return res.redirect(`/?error=oauth_denied&message=${encodeURIComponent(error as string)}`);
      }

      if (!code || !state) {
        return res.redirect(`/?error=oauth_error&message=${encodeURIComponent('Missing authorization code or state')}`);
      }

      // Extract user ID and check if account-level
      const stateMatch = (state as string).match(/^user_(\d+)_(.+?)(_account)?$/);
      if (!stateMatch) {
        return res.redirect(`/?error=oauth_error&message=${encodeURIComponent('Invalid state parameter')}`);
      }

      const userId = parseInt(stateMatch[1]);
      const isAccountLevel = (state as string).includes('_account');
      
      // Verify this is still the authorized super admin
      const user = await storage.getUser(userId);
      if (!user || user.username !== 'effortless@processperfect.com.au') {
        return res.redirect(`/?error=oauth_error&message=${encodeURIComponent('Unauthorized access')}`);
      }
      
      // Exchange code for tokens
      const tokenData = await zoomOAuth.exchangeCodeForTokens(code as string);
      
      // Get user info
      const userInfo = await zoomOAuth.getUserInfo(tokenData.access_token);
      
      // Check account permissions (always account-level now)
      const permissions = await zoomOAuth.checkAccountPermissions(tokenData.access_token);
      const isAccountAdmin = permissions.isAdmin;
      const accountId = permissions.accountId || userInfo.account_id;
      
      // Store OAuth credentials - always account-level
      const credentials = {
        userId,
        zoomUserId: userInfo.id,
        zoomAccountId: accountId,
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        tokenExpiry: new Date(Date.now() + tokenData.expires_in * 1000),
        scope: tokenData.scope,
        authType: 'account' as const,
        isAccountAdmin,
      };

      // Check if credentials already exist for this user
      const existing = await storage.getZoomCredentials(userId);
      if (existing) {
        await storage.updateZoomCredentials(userId, credentials);
      } else {
        await storage.createZoomCredentials(credentials);
      }

      res.redirect(`/?success=zoom_connected&message=${encodeURIComponent('Zoom account connected successfully')}`);
    } catch (error) {
      console.error('OAuth callback error:', error);
      res.redirect(`/?error=oauth_error&message=${encodeURIComponent(error instanceof Error ? error.message : 'OAuth failed')}`);
    }
  });

  app.post("/api/auth/zoom/disconnect", requireAuth, async (req: any, res) => {
    try {
      const credentials = await storage.getZoomCredentials(req.user.id);
      
      if (!credentials) {
        return res.status(404).json({ message: "No Zoom connection found" });
      }

      // Revoke the token if it's OAuth
      if (credentials.authType === 'oauth' && credentials.accessToken) {
        try {
          await zoomOAuth.revokeToken(credentials.accessToken);
        } catch (error) {
          console.warn('Failed to revoke token:', error);
          // Continue with local cleanup even if revocation fails
        }
      }

      // Remove credentials from database
      await storage.deleteZoomCredentials(req.user.id);
      
      res.json({ message: "Zoom account disconnected successfully" });
    } catch (error) {
      res.status(500).json({ message: "Failed to disconnect Zoom account" });
    }
  });

  // Zoom credentials endpoints (legacy Server-to-Server) - Admin only
  app.post("/api/zoom/credentials", requireAuth, async (req: any, res) => {
    try {
      // Check if user is authorized super admin
      const user = await storage.getUser(req.user.id);
      if (!user || user.username !== 'effortless@processperfect.com.au') {
        return res.status(403).json({
          message: "Access denied. Server-to-server integration is restricted to authorized administrators only."
        });
      }

      const validation = insertServerToServerCredentialsSchema.safeParse({
        ...req.body,
        authType: 'server_to_server',
        isAccountAdmin: true
      });
      if (!validation.success) {
        return res.status(400).json({ message: "Invalid credentials data" });
      }

      // Test the credentials
      const { accountId, clientId, clientSecret } = validation.data;
      try {
        const accessToken = await zoomService.getAccessToken(accountId, clientId, clientSecret);
        
        // Save credentials with access token for the authenticated user
        const credentialsData = { 
          ...validation.data, 
          userId: req.user.id,
          authType: 'server_to_server' as const
        };
        const credentials = await storage.createZoomCredentials(credentialsData);
        await storage.updateZoomCredentials(req.user.id, {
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

  app.get("/api/zoom/credentials", requireAuth, async (req: any, res) => {
    try {
      const credentials = await storage.getZoomCredentials(req.user.id);
      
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
  app.post("/api/zoom/test", requireAuth, async (req: any, res) => {
    try {
      const credentials = await storage.getZoomCredentials(req.user.id);
      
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

  // Test recording access for a specific meeting
  app.post("/api/zoom/test-recording/:userId/:meetingId", async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      const zoomMeetingId = req.params.meetingId;
      
      const credentials = await storage.getZoomCredentials(userId);
      if (!credentials) {
        return res.status(404).json({ message: "Zoom credentials not found" });
      }

      // Get fresh access token
      let accessToken = credentials.accessToken;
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

      // Test recording access
      try {
        const recordings = await zoomService.getMeetingRecordings(accessToken, zoomMeetingId);
        
        const hasRecordings = recordings.recording_files && recordings.recording_files.length > 0;
        const transcriptFile = recordings.recording_files?.find(
          file => file.recording_type === 'transcript' || file.file_type === 'TRANSCRIPT'
        );

        res.json({
          meetingId: zoomMeetingId,
          hasRecordings,
          recordingCount: recordings.recording_files?.length || 0,
          hasTranscript: !!transcriptFile,
          recordingFiles: recordings.recording_files?.map(file => ({
            type: file.recording_type,
            fileType: file.file_type,
            hasDownloadUrl: !!file.download_url
          })) || [],
          message: hasRecordings 
            ? (transcriptFile ? "Recording and transcript available" : "Recording available but no transcript")
            : "No recordings found for this meeting"
        });

      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : "Unknown error";
        
        if (errorMsg.includes("404")) {
          res.json({
            meetingId: zoomMeetingId,
            hasRecordings: false,
            message: "Meeting has no recordings",
            error: "404 - No recordings found"
          });
        } else if (errorMsg.includes("4711")) {
          res.status(400).json({
            meetingId: zoomMeetingId,
            message: "Missing recording access scope",
            error: errorMsg,
            troubleshooting: "Your Zoom App needs the 'recording:read:admin' scope to access meeting recordings and transcripts."
          });
        } else {
          res.status(400).json({
            meetingId: zoomMeetingId,
            message: "Failed to access recordings",
            error: errorMsg
          });
        }
      }

    } catch (error) {
      res.status(500).json({ 
        message: "Failed to test recording access", 
        error: error instanceof Error ? error.message : "Unknown error" 
      });
    }
  });

  // Download and process transcript for a specific meeting
  app.get("/api/zoom/download-transcript/:userId/:meetingId", async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      const zoomMeetingId = req.params.meetingId;
      
      const credentials = await storage.getZoomCredentials(userId);
      if (!credentials) {
        return res.status(404).json({ message: "Zoom credentials not found" });
      }

      // Get fresh access token
      let accessToken = credentials.accessToken;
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

      // Download transcript
      const transcriptText = await zoomService.getTranscriptForMeeting(accessToken, zoomMeetingId);
      
      if (!transcriptText) {
        return res.status(404).json({ 
          message: "No transcript available for this meeting",
          meetingId: zoomMeetingId 
        });
      }

      // Parse transcript
      const parsedTranscript = zoomService.parseTranscript(transcriptText);

      // Get meeting from database and create transcript if needed
      const meetings = await storage.getMeetings(userId);
      const meeting = meetings.find(m => m.zoomMeetingId === zoomMeetingId);
      if (meeting) {
        // Try to get existing transcript
        const existingTranscript = await storage.getTranscriptByMeetingId(meeting.id);
        if (!existingTranscript) {
          // Transcript doesn't exist, create it
          await storage.createTranscript({
            meetingId: meeting.id,
            content: parsedTranscript,
            rawText: transcriptText,
          });
        }
      }

      res.json({
        meetingId: zoomMeetingId,
        rawText: transcriptText,
        parsed: parsedTranscript,
        wordCount: transcriptText.split(/\s+/).length,
        speakerCount: new Set(parsedTranscript.map(entry => entry.speaker)).size,
        success: true
      });

    } catch (error) {
      res.status(500).json({ 
        message: "Failed to download transcript", 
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

  // Account-level endpoints for admin access (super admin only)
  app.post("/api/account/users/sync", requireAuth, async (req: any, res) => {
    try {
      // Verify super admin access
      const user = await storage.getUser(req.user.id);
      if (!user || user.username !== 'effortless@processperfect.com.au') {
        return res.status(403).json({ message: "Access denied. Admin privileges required." });
      }
    } catch (error) {
      return res.status(500).json({ message: "Failed to verify permissions" });
    }
    try {
      const result = await zoomAccountService.syncAccountUsers(req.user.id);
      if (result.success) {
        res.json({
          message: result.message,
          users: result.users
        });
      } else {
        res.status(400).json({ message: result.message });
      }
    } catch (error) {
      console.error('Error syncing account users:', error);
      res.status(500).json({ message: "Failed to sync account users" });
    }
  });

  app.get("/api/account/users", requireAuth, async (req: any, res) => {
    try {
      // Verify super admin access
      const user = await storage.getUser(req.user.id);
      if (!user || user.username !== 'effortless@processperfect.com.au') {
        return res.status(403).json({ message: "Access denied. Admin privileges required." });
      }
    } catch (error) {
      return res.status(500).json({ message: "Failed to verify permissions" });
    }
    try {
      const result = await zoomAccountService.getAccountUsers(req.user.id);
      if (result.success) {
        res.json({ users: result.users });
      } else {
        res.status(404).json({ message: result.message });
      }
    } catch (error) {
      console.error('Error getting account users:', error);
      res.status(500).json({ message: "Failed to get account users" });
    }
  });

  app.post("/api/account/recordings/sync", requireAuth, async (req: any, res) => {
    try {
      // Verify super admin access
      const user = await storage.getUser(req.user.id);
      if (!user || user.username !== 'effortless@processperfect.com.au') {
        return res.status(403).json({ message: "Access denied. Admin privileges required." });
      }
    } catch (error) {
      return res.status(500).json({ message: "Failed to verify permissions" });
    }
    try {
      const { dateFrom, dateTo } = req.body;
      const result = await zoomAccountService.syncAllUsersRecordings(req.user.id, dateFrom, dateTo);
      if (result.success) {
        res.json({
          message: result.message,
          meetings: result.meetings
        });
      } else {
        res.status(400).json({ message: result.message });
      }
    } catch (error) {
      console.error('Error syncing all users recordings:', error);
      res.status(500).json({ message: "Failed to sync recordings from all users" });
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
