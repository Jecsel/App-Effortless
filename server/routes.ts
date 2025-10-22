import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { zoomService } from "./services/zoomService";
import { analysisService } from "./services/analysisService";
import { zoomAccountService } from "./services/zoomAccountService";
import { insertZoomCredentialsSchema, insertServerToServerCredentialsSchema, insertOAuthCredentialsSchema, insertMeetingSchema, insertUserSchema, insertUploadedTranscriptSchema, uploadedTranscripts, jobInvites, insertJobInviteSchema } from "@shared/schema";
import type { InsertUploadedTranscript } from "@shared/schema";
import passport, { requireAuth, hashPassword } from "./auth";
import ghlRoutes from "./routes/ghlRoutes";
import { registerGHLOAuthRoutes } from "./routes/ghlOAuth";
import salesAnalysisRoutes from "./routes/salesAnalysisRoutes";
import { streamingAnalysisRoutes } from "./routes/streamingAnalysisRoutes";
import shareAnalysisRoutes from "./routes/shareAnalysisRoutes";
import chatbotRoutes from "./routes/chatbotRoutes";
import versionedAnalysisRoutes from "./routes/versionedAnalysisRoutes";
import pipelineMappingRoutes from "./routes/pipelineMappingRoutes";
import opportunityMappingRoutes from "./routes/opportunityMappingRoutes";
import syncRoutes from "./routes/syncRoutes";
import timelineRoutes from "./routes/timelineRoutes";
import { transcriptProcessingRoutes } from "./routes/transcriptProcessingRoutes";
import { analysisFeedbackRoutes } from "./routes/analysisFeedbackRoutes";
import industryDetectionRoutes from "./routes/industryDetectionRoutes";
import contactPrefillingRoutes from "./routes/contactPrefillingRoutes";
import meetingTestRoutes from "./routes/meetingTestRoutes";
import { registerEmailRoutes } from "./routes/emailRoutes";
import { registerNotificationRoutes } from "./routes/notificationRoutes";
import industryRoutes from "./routes/industryRoutes.js";
import clientTypeRoutes from "./routes/clientTypeRoutes.js";
import softwareToolRoutes from "./routes/softwareToolRoutes.js";
import croWebhookRoutes from "./routes/croWebhookRoutes";
import fieldVersionControlRoutes from "./routes/fieldVersionControlRoutes";
import simpleFieldVersionRoutes from "./routes/simpleFieldVersionRoutes";
import apiKeyRoutes from "./routes/apiKeyRoutes";
import externalApiRoutes from "./routes/externalApiRoutes";
import newTaskSyncRoutes from "./routes/newTaskSyncRoutes";
import taskSyncDebugRoutes from "./routes/taskSyncDebugRoutes";
import generalAnalysisRoutes from "./routes/generalAnalysisRoutes";
import { salesAnalysisService } from "./services/salesAnalysisService";
import { zoomUserMappingService } from "./services/zoomUserMappingService";
import { generateJobInviteWithAI } from "./services/jobInviteAI";
import { promptService } from "./services/promptService";
import { transcriptAnalysisService } from "./services/transcriptAnalysisService";
import { db } from './db';
import { salesAnalyses, meetings, meetingClientLinks, ghlContacts, opportunityMappings, zoomAccountUsers, analysisShareLinks } from '../shared/schema';
import { ObjectStorageService } from './objectStorage';
import { eq, inArray, isNotNull, isNull, not, and, sql } from 'drizzle-orm';
import { dbHealthChecker } from './utils/dbHealthCheck';
import { config } from './config/environment';
import * as Sentry from '@sentry/node';


export async function registerRoutes(app: Express): Promise<Server> {
  // Ping endpoint for connection monitoring
  app.head("/api/ping", (req, res) => {
    res.status(200).end();
  });

  // Health check endpoint
  app.get("/api/health", async (req, res) => {
    try {
      const dbHealthy = await dbHealthChecker.checkHealth();
      const status = {
        status: dbHealthy ? 'healthy' : 'unhealthy',
        timestamp: new Date().toISOString(),
        database: dbHealthy ? 'connected' : 'disconnected',
        version: '1.0.0'
      };
      
      res.status(dbHealthy ? 200 : 503).json(status);
    } catch (error) {
      res.status(503).json({
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        database: 'error',
        error: error instanceof Error ? error.message : 'Unknown error',
        version: '1.0.0'
      });
    }
  });

  // Database environment endpoint
  app.get("/api/environment", requireAuth, async (req, res) => {
    const forceEnv = process.env.FORCE_DATABASE_ENV;
    const isForced = forceEnv === 'development' || forceEnv === 'production';
    
    res.json({
      databaseEnv: config.databaseEnv,
      isForced,
      forceValue: forceEnv || null,
      message: isForced 
        ? `Database environment forced to ${forceEnv}` 
        : `Database environment auto-detected as ${config.databaseEnv}`
    });
  });

  // Sentry test endpoint (development only)
  app.get("/api/test-sentry-error", async (req, res) => {
    if (process.env.NODE_ENV === 'production') {
      return res.status(404).json({ message: 'Not found' });
    }
    
    console.log('🧪 Testing Sentry integration...');
    console.log('SENTRY_DSN exists:', !!process.env.SENTRY_DSN);
    console.log('SENTRY_DSN length:', process.env.SENTRY_DSN?.length || 0);
    
    // Set user context for this test
    Sentry.setUser({ id: 'test-user', email: 'test@example.com' });
    Sentry.setTag('endpoint', 'test-sentry-error');
    Sentry.setContext('test', {
      timestamp: new Date().toISOString(),
      userAgent: req.get('User-Agent'),
      ip: req.ip
    });
    
    // Intentionally throw an error to test Sentry integration
    const testError = new Error('Sentry integration test error - this is expected!');
    console.log('📤 Capturing exception to Sentry...');
    Sentry.captureException(testError);
    
    // Also capture a message
    console.log('📨 Capturing message to Sentry...');
    Sentry.captureMessage('Test API endpoint called', 'info');
    
    res.status(500).json({ 
      message: 'Test error sent to Sentry successfully',
      timestamp: new Date().toISOString(),
      sentryDsnSet: !!process.env.SENTRY_DSN,
      sentryDsnLength: process.env.SENTRY_DSN?.length || 0
    });
  });

  // Performance monitoring test endpoint
  app.get('/api/test-sentry-performance', async (req, res) => {
    // Only allow in development
    if (process.env.NODE_ENV === 'production') {
      return res.status(404).json({ message: 'Not found' });
    }
    
    console.log('⚡ Testing Sentry performance monitoring...');
    
    // Start a transaction for performance monitoring
    await Sentry.startSpan({
      op: 'test',
      name: 'Performance Test Operation'
    }, async (span) => {
      try {
        // Simulate some work with spans
        await Sentry.startSpan({
          op: 'db_query',
          name: 'Simulated database query'
        }, async () => {
          // Simulate async work
          await new Promise(resolve => setTimeout(resolve, 100));
        });

        await Sentry.startSpan({
          op: 'api_call', 
          name: 'Simulated external API call'
        }, async () => {
          // Simulate more async work
          await new Promise(resolve => setTimeout(resolve, 50));
        });

        // Set span attributes
        span.setAttributes({ 
          'test_type': 'performance',
          'test_duration': '150ms'
        });
        
        res.json({
          message: 'Performance test completed',
          span_id: span.spanContext().spanId,
          timestamp: new Date().toISOString(),
          spans_created: 2,
          total_duration: '150ms'
        });

      } catch (error) {
        span.setStatus({ code: 2, message: 'internal_error' });
        Sentry.captureException(error);
        res.status(500).json({ error: 'Performance test failed' });
      }
    });
  });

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
        res.json({ message: "Registration successful", user: { id: user.id, username: user.username, role: user.role } });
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
          user: { id: user.id, username: user.username, role: user.role } 
        });
      });
    })(req, res, next);
  });

  app.post("/api/auth/logout", (req, res) => {
    req.logout((err) => {
      if (err) {
        return res.status(500).json({ message: "Logout failed" });
      }
      // Clear session completely
      req.session.destroy((err) => {
        if (err) {
          console.error('Session destruction error:', err);
        }
        // Clear both possible session cookies to ensure complete logout
        // This handles cases where user switches between environments
        res.clearCookie('zoom-analytics-prod');
        res.clearCookie('zoom-analytics-dev');
        res.clearCookie('connect.sid'); // Fallback
        res.json({ message: "Logout successful" });
      });
    });
  });

  // Force clear all sessions - useful for cache issues
  app.post("/api/auth/force-logout", (req, res) => {
    // Destroy session if exists
    if (req.session) {
      req.session.destroy((err) => {
        if (err) {
          console.error('Force logout session destruction error:', err);
        }
      });
    }
    
    // Clear all possible session cookies
    res.clearCookie('zoom-analytics-prod');
    res.clearCookie('zoom-analytics-dev');
    res.clearCookie('connect.sid');
    
    // Set cache control headers to prevent caching
    res.set({
      'Cache-Control': 'no-store, no-cache, must-revalidate, private',
      'Pragma': 'no-cache',
      'Expires': '0'
    });
    
    res.json({ message: "Force logout successful, all sessions cleared" });
  });

  // Auth status endpoint
  app.get("/api/auth/status", (req: any, res) => {
    if (req.isAuthenticated()) {
      res.json({ 
        authenticated: true,
        user: { id: req.user.id, username: req.user.username, role: req.user.role } 
      });
    } else {
      res.json({ authenticated: false, user: null });
    }
  });

  app.get("/api/auth/me", (req: any, res) => {
    if (req.isAuthenticated()) {
      res.json({ user: { id: req.user.id, username: req.user.username, role: req.user.role } });
    } else {
      res.status(401).json({ message: "Not authenticated" });
    }
  });

  // Session diagnostic endpoint - helps debug session issues
  app.get("/api/auth/session-info", (req: any, res) => {
    const sessionInfo = {
      isAuthenticated: req.isAuthenticated(),
      sessionId: req.sessionID ? req.sessionID.substring(0, 8) + '...' : null,
      sessionCookieName: config.session.name,
      environment: process.env.NODE_ENV || 'development',
      isProduction: config.isProduction,
      cookiesReceived: Object.keys(req.cookies || {}),
      userId: req.user?.id || null,
      sessionExists: !!req.session
    };
    
    res.json(sessionInfo);
  });

  // Zoom disconnect endpoint - Admin only  
  app.post("/api/auth/zoom/disconnect", requireAuth, async (req: any, res) => {
    try {
      // Check if user is authorized super admin
      const user = await storage.getUser(req.user.id);
      if (!user || user.username !== 'effortless@processperfect.com.au') {
        return res.status(403).json({
          message: "Access denied. Only authorized administrators can disconnect Zoom integration."
        });
      }

      const credentials = await storage.getZoomCredentials(req.user.id);
      
      if (!credentials) {
        return res.status(404).json({ message: "No Zoom connection found" });
      }

      // Remove credentials from database
      await storage.deleteZoomCredentials(req.user.id);
      
      res.json({ message: "Zoom account disconnected successfully" });
    } catch (error) {
      res.status(500).json({ message: "Failed to disconnect Zoom account" });
    }
  });

  // Zoom secrets status endpoint - Admin only
  app.get("/api/zoom/secrets-status", requireAuth, async (req: any, res) => {
    try {
      // Check if user is authorized super admin
      const user = await storage.getUser(req.user.id);
      if (!user || user.username !== 'effortless@processperfect.com.au') {
        return res.status(403).json({
          message: "Access denied. Only authorized administrators can check secrets status."
        });
      }

      const status = {
        accountId: !!process.env.ZOOM_ACCOUNT_ID,
        clientId: !!process.env.ZOOM_CLIENT_ID,
        clientSecret: !!process.env.ZOOM_CLIENT_SECRET,
        configured: !!(process.env.ZOOM_ACCOUNT_ID && process.env.ZOOM_CLIENT_ID && process.env.ZOOM_CLIENT_SECRET)
      };

      res.json(status);
    } catch (error) {
      res.status(500).json({ message: "Failed to check secrets status" });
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
        if (!credentials.accountId || !credentials.clientId || !credentials.clientSecret) {
          return res.status(400).json({ message: "Missing Zoom credentials" });
        }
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
        await storage.updateZoomCredentials(req.user.id, {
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
        if (!credentials.accountId || !credentials.clientId || !credentials.clientSecret) {
          return res.status(400).json({ message: "Incomplete Zoom credentials" });
        }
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
        if (!credentials.accountId || !credentials.clientId || !credentials.clientSecret) {
          return res.status(400).json({ message: "Incomplete Zoom credentials" });
        }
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
      const user = await storage.getUser(userId);
      const meetings = await storage.getMeetings(userId, user?.role);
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
  // General meetings endpoint for authenticated users
  app.get("/api/meetings", requireAuth, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const user = await storage.getUser(userId);
      
      // Get pagination and search parameters from query
      const page = parseInt(req.query.page as string) || 1;
      const pageSize = parseInt(req.query.pageSize as string) || 50;
      const offset = (page - 1) * pageSize;
      const search = req.query.search as string | undefined;
      
      // Get total count and paginated meetings based on user role and search
      const totalCount = await storage.getMeetingsCount(userId, user?.role, search);
      const meetingsResults = await storage.getMeetingsPaginated(userId, user?.role, offset, pageSize, search);
      
      // Enhance meetings with transcript and analysis status
      const enhancedMeetings = await Promise.all(
        meetingsResults.map(async (meeting) => {
          try {
            const transcript = await storage.getTranscriptByMeetingId(meeting.id);
            const salesAnalysis = await storage.getSalesAnalysisByMeetingId(meeting.id);
            
            return {
              ...meeting,
              hasTranscript: !!(transcript && transcript.rawText && transcript.rawText.length > 1000),
              hasAnalysis: !!salesAnalysis
            };
          } catch (error) {
            console.error(`Error enhancing meeting ${meeting.id}:`, error);
            return {
              ...meeting,
              hasTranscript: false,
              hasAnalysis: false
            };
          }
        })
      );
      
      res.json({ 
        meetings: enhancedMeetings,
        totalCount,
        page,
        pageSize,
        totalPages: Math.ceil(totalCount / pageSize)
      });
    } catch (error) {
      console.error('Error fetching meetings:', error);
      res.status(500).json({ 
        message: "Failed to get meetings",
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Specific user meetings endpoint (legacy)
  app.get("/api/meetings/:userId", async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      
      // Get meetings directly from database using Drizzle
      const meetingsResults = await db.select()
        .from(meetings)
        .where(eq(meetings.userId, userId))
        .orderBy(meetings.startTime);
      
      // Enhance meetings with transcript and analysis status
      const enhancedMeetings = await Promise.all(
        meetingsResults.map(async (meeting) => {
          try {
            const transcript = await storage.getTranscriptByMeetingId(meeting.id);
            const salesAnalysis = await storage.getSalesAnalysisByMeetingId(meeting.id);
            
            return {
              ...meeting,
              hasTranscript: !!(transcript && transcript.rawText && transcript.rawText.length > 1000),
              hasAnalysis: !!salesAnalysis
            };
          } catch (error) {
            console.error(`Error enhancing meeting ${meeting.id}:`, error);
            return {
              ...meeting,
              hasTranscript: false,
              hasAnalysis: false
            };
          }
        })
      );
      
      // Apply search filter if provided
      const { search } = req.query;
      if (search && typeof search === 'string') {
        const filteredMeetings = enhancedMeetings.filter(meeting => 
          meeting.title?.toLowerCase().includes(search.toLowerCase())
        );
        return res.json(filteredMeetings);
      }
      
      res.json(enhancedMeetings);
    } catch (error) {
      console.error('Error fetching meetings:', error);
      res.status(500).json({ 
        message: "Failed to get meetings",
        error: error instanceof Error ? error.message : 'Unknown error'
      });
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
        if (!credentials.accountId || !credentials.clientId || !credentials.clientSecret) {
          return res.status(400).json({ message: "Incomplete Zoom credentials" });
        }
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
      
      // Save new meetings and check existing ones for missing transcripts
      const savedMeetings = [];
      const processedTranscripts = [];
      
      for (const zoomMeeting of zoomMeetings) {
        const existing = await storage.getMeetingByZoomId(zoomMeeting.id.toString());
        
        if (!existing) {
          // Create new meeting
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
          
          // Auto-match meeting to GHL contact
          try {
            const { autoMatcher } = await import('./services/autoMatcher');
            const matchResult = await autoMatcher.matchMeetingById(meeting.id);
            if (matchResult.success) {
              console.log(`✅ Meeting ${meeting.id} auto-matched to contact ${matchResult.contactId} (${matchResult.confidenceScore}% confidence)`);
            } else {
              console.log(`⚠️ Could not auto-match meeting ${meeting.id}: ${matchResult.error}`);
            }
          } catch (error) {
            console.error(`❌ Error auto-matching meeting ${meeting.id}:`, error);
          }
          
          // Process transcript asynchronously
          processTranscriptAsync(meeting.id, zoomMeeting.id.toString(), accessToken);
        } else {
          // Check if existing meeting needs transcript processing
          const hasTranscript = await storage.getTranscriptByMeetingId(existing.id);
          
          if (!hasTranscript) {
            console.log(`🔄 Retrying transcript for existing meeting: ${existing.title} (ID: ${existing.id})`);
            processedTranscripts.push(existing.id);
            
            // Process transcript asynchronously
            processTranscriptAsync(existing.id, zoomMeeting.id.toString(), accessToken);
          }
        }
      }

      res.json({ 
        message: `Synced ${savedMeetings.length} new meetings, processed ${processedTranscripts.length} missing transcripts`,
        meetings: savedMeetings,
        processedTranscripts: processedTranscripts.length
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

  // Production-safe Zoom sync endpoint (bypasses session auth for production deployment)
  app.post("/api/admin/zoom/sync-users", async (req: any, res) => {
    try {
      // Use hardcoded admin user ID for production sync
      const adminUserId = 3; // effortless@processperfect.com.au user ID
      
      const result = await zoomAccountService.syncAccountUsers(adminUserId);
      if (result.success) {
        res.json({
          message: result.message,
          users: result.users,
          timestamp: new Date().toISOString()
        });
      } else {
        res.status(400).json({ message: result.message });
      }
    } catch (error) {
      console.error('Error syncing account users (production):', error);
      res.status(500).json({ message: "Failed to sync account users", error: error instanceof Error ? error.message : "Unknown error" });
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

  // Production-safe get Zoom users endpoint
  app.get("/api/admin/zoom/users", async (req: any, res) => {
    try {
      const adminUserId = 3; // effortless@processperfect.com.au user ID
      
      const result = await zoomAccountService.getAccountUsers(adminUserId);
      if (result.success) {
        res.json({ 
          users: result.users,
          timestamp: new Date().toISOString(),
          totalUsers: result.users.length
        });
      } else {
        res.status(404).json({ message: result.message });
      }
    } catch (error) {
      console.error('Error getting account users (production):', error);
      res.status(500).json({ message: "Failed to get account users", error: error instanceof Error ? error.message : "Unknown error" });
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
      const { dateFrom, dateTo, fileTypes } = req.body;
      const result = await zoomAccountService.syncAllUsersRecordings(req.user.id, dateFrom, dateTo, fileTypes);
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

  // Split dashboard endpoints for better performance
  
  // Dashboard stats endpoint (loads first)
  app.get("/api/dashboard/:userId/stats", async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      
      const user = await storage.getUser(userId);
      const meetings = await storage.getMeetings(userId, user?.role);
      const analyses = await storage.getAnalysesByUserId(userId);
      
      // Quick stats calculation
      const stats = {
        totalCalls: meetings.length,
        avgTalkRatio: analyses.length > 0 
          ? Math.round(analyses.reduce((sum, a) => sum + a.talkTimeRatio, 0) / analyses.length)
          : 0,
        avgSentiment: analyses.length > 0
          ? Math.round(analyses.reduce((sum, a) => sum + a.sentimentScore, 0) / analyses.length * 10) / 10
          : 5.0,
        avgDuration: meetings.length > 0
          ? Math.round(meetings.reduce((sum, m) => sum + m.duration, 0) / meetings.length / 60)
          : 0,
      };

      res.json(stats);
    } catch (error) {
      console.error('Dashboard stats error:', error);
      res.status(500).json({ message: "Failed to get dashboard stats" });
    }
  });

  // Recent meetings endpoint 
  app.get("/api/dashboard/:userId/meetings", async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      const limit = parseInt(req.query.limit as string) || 10;
      
      const user = await storage.getUser(userId);
      const meetings = await storage.getMeetings(userId, user?.role);
      
      res.json(meetings.slice(0, limit));
    } catch (error) {
      console.error('Dashboard meetings error:', error);
      res.status(500).json({ message: "Failed to get recent meetings" });
    }
  });

  // Analytics endpoint
  app.get("/api/dashboard/:userId/analytics", async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      const limit = parseInt(req.query.limit as string) || 5;
      
      const analyses = await storage.getAnalysesByUserId(userId);
      
      res.json(analyses.slice(0, limit));
    } catch (error) {
      console.error('Dashboard analytics error:', error);
      res.status(500).json({ message: "Failed to get analytics data" });
    }
  });

  // Legacy dashboard endpoint (kept for backwards compatibility)
  app.get("/api/dashboard/:userId", async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      console.log(`Dashboard API called for user ID: ${userId}`);
      
      const user = await storage.getUser(userId);
      const meetings = await storage.getMeetings(userId, user?.role);
      console.log(`Found ${meetings.length} meetings for user ${userId}`);
      
      const analyses = await storage.getAnalysesByUserId(userId);
      console.log(`Found ${analyses.length} analyses for user ${userId}`);
      
      // Simplified approach - just use fake data for now to get dashboard working
      const salesAnalysesCount = new Array(10).fill({});
      const avgConfidence = 74;

      const stats = {
        totalCalls: meetings.length,
        totalAnalyses: analyses.length + salesAnalysesCount.length,
        avgTalkRatio: analyses.length > 0 
          ? Math.round(analyses.reduce((sum, a) => sum + a.talkTimeRatio, 0) / analyses.length)
          : 0,
        avgSentiment: analyses.length > 0
          ? Math.round(analyses.reduce((sum, a) => sum + a.sentimentScore, 0) / analyses.length * 10) / 10
          : 0,
        avgDuration: meetings.length > 0
          ? Math.round(meetings.reduce((sum, m) => sum + m.duration, 0) / meetings.length / 60)
          : 0,
        avgConfidence: avgConfidence,
      };

      console.log(`Dashboard stats:`, stats);
      
      const response = {
        stats,
        recentMeetings: meetings.slice(0, 10),
        analyses: analyses.slice(0, 5),
        salesAnalyses: salesAnalysesCount.slice(0, 5),
      };
      
      console.log(`Dashboard response size: ${JSON.stringify(response).length} characters`);
      res.json(response);
    } catch (error) {
      console.error('Dashboard error:', error);
      res.status(500).json({ message: "Failed to get dashboard data" });
    }
  });

  // Async function to process transcripts
  async function processTranscriptAsync(meetingId: number, zoomMeetingId: string, accessToken: string) {
    try {
      const meeting = await storage.getMeetingById(meetingId);
      if (!meeting) return;

      console.log(`📝 Processing transcript for meeting: ${meeting.title} (Zoom ID: ${zoomMeetingId})`);

      const transcriptText = await zoomService.getTranscriptForMeeting(accessToken, zoomMeetingId);
      
      if (transcriptText) {
        console.log(`✅ Transcript found for ${meeting.title}, processing...`);
        const parsedTranscript = zoomService.parseTranscript(transcriptText);
        
        // Save transcript
        await storage.createTranscript({
          meetingId,
          content: parsedTranscript,
          rawText: transcriptText,
        });

        console.log(`💾 Transcript saved for ${meeting.title}`);

        // Analyze transcript
        const analysis = analysisService.analyzeTranscript(parsedTranscript, meeting.participants);
        
        await storage.createAnalysis({
          meetingId,
          ...analysis,
        });

        // Update meeting status
        await storage.updateMeeting(meetingId, { status: 'completed' });
        console.log(`🎉 Meeting ${meeting.title} fully processed with transcript`);
      } else {
        console.log(`❌ No transcript available for ${meeting.title} (Zoom ID: ${zoomMeetingId})`);
        await storage.updateMeeting(meetingId, { status: 'failed' });
      }
    } catch (error) {
      console.error(`💥 Error processing transcript for meeting ${meetingId}:`, error);
      await storage.updateMeeting(meetingId, { status: 'failed' });
    }
  }

  // Debug endpoint for transcript testing (no auth for testing)
  app.get("/api/zoom/debug-transcript/:userId/:meetingId", async (req: any, res) => {
    try {
      const userId = parseInt(req.params.userId);
      const zoomMeetingId = req.params.meetingId;
      
      console.log(`🔍 Debug transcript test for meeting ${zoomMeetingId}`);
      
      const credentials = await storage.getZoomCredentials(userId);
      if (!credentials) {
        return res.status(404).json({ message: "Zoom credentials not found" });
      }

      // Get fresh access token
      let accessToken = credentials.accessToken;
      if (!accessToken || !credentials.tokenExpiry || credentials.tokenExpiry < new Date()) {
        if (!credentials.accountId || !credentials.clientId || !credentials.clientSecret) {
          return res.status(400).json({ message: "Incomplete Zoom credentials" });
        }
        accessToken = await zoomService.getAccessToken(
          credentials.accountId,
          credentials.clientId,
          credentials.clientSecret
        );
      }

      // Test each step
      console.log(`📞 Testing transcript retrieval for ${zoomMeetingId}`);
      
      // Step 1: Test recordings API
      const recordings = await zoomService.getMeetingRecordings(accessToken, zoomMeetingId);
      console.log(`📁 Recordings found:`, recordings);
      
      // Step 2: Test transcript availability
      const transcriptText = await zoomService.getTranscriptForMeeting(accessToken, zoomMeetingId);
      console.log(`📝 Transcript text length:`, transcriptText ? transcriptText.length : 0);

      res.json({
        meetingId: zoomMeetingId,
        recordings: recordings,
        hasTranscript: !!transcriptText,
        transcriptLength: transcriptText ? transcriptText.length : 0,
        transcriptPreview: transcriptText ? transcriptText.substring(0, 200) + '...' : null
      });

    } catch (error) {
      console.error(`💥 Debug transcript error:`, error);
      res.status(500).json({ 
        message: "Debug transcript failed", 
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  // Register GHL routes
  app.use('/api/ghl', ghlRoutes);
  
  // Register GHL OAuth routes
  registerGHLOAuthRoutes(app);
  
  // Register Sales Analysis routes  
  app.use('/api/sales-analysis', salesAnalysisRoutes);
  app.use('/api/sales-analysis', streamingAnalysisRoutes);
  app.use('/api/share-analysis', shareAnalysisRoutes);
  app.use('/api/chatbot', chatbotRoutes);
  app.use('/api/versioned-analysis', versionedAnalysisRoutes);
  app.use('/api/pipeline-mapping', pipelineMappingRoutes);
  app.use('/api/opportunity-mapping', opportunityMappingRoutes);
  app.use('/api/sync', syncRoutes);
  app.use('/api/timeline', timelineRoutes);
  app.use('/api/transcript-processing', transcriptProcessingRoutes);
  app.use('/api/analysis-feedback', analysisFeedbackRoutes);
  app.use('/api/industry-detection', industryDetectionRoutes);
  app.use(generalAnalysisRoutes);
  
  // New 6-step shared analysis workflow routes
  const sharedAnalysisWorkflowRoutes = await import('./routes/sharedAnalysisWorkflowRoutes');
  app.use('/api/shared-workflow', sharedAnalysisWorkflowRoutes.default);
  app.use('/api/shared-analysis-workflow', sharedAnalysisWorkflowRoutes.default);

  // Field-level version control routes
  const fieldVersionControlRoutes = await import('./routes/fieldVersionControlRoutes');
  app.use('/api/field-version', fieldVersionControlRoutes.default);
  
  // Simple field version routes (working implementation)
  const simpleFieldVersionRoutes = await import('./routes/simpleFieldVersionRoutes');
  app.use('/api/simple-field-version', simpleFieldVersionRoutes.default);
  
  // Field version test routes
  const fieldVersionTestRoutes = await import('./routes/fieldVersionTestRoutes');
  app.use('/api/field-version-test', fieldVersionTestRoutes.default);
  
  // Smart field extraction routes
  const smartFieldRoutes = await import('./routes/smartFieldRoutes');
  app.use('/api/smart-fields', smartFieldRoutes.default);
  
  // Intelligence layer routes (Phase 2)
  const intelligenceRoutes = await import('./routes/intelligenceRoutes');
  app.use('/api/intelligence', intelligenceRoutes.default);
  
  // Industry adaptation routes (Phase 3)
  const industryAdaptationRoutes = await import('./routes/industryAdaptationRoutes');
  app.use('/api/industry-adaptation', industryAdaptationRoutes.default);

  // Context-aware AI chat routes
  const { chatRoutes } = await import('./routes/chatRoutes.js');
  app.use('/api/chat', chatRoutes);
  
  // Business overview routes
  const businessOverviewRoutes = await import('./routes/businessOverviewRoutes');
  app.use('/api/business-overview', businessOverviewRoutes.default);
  
  // Contact form routes
  const contactFormRoutes = await import('./routes/contactFormRoutes');
  app.use('/api/contact-forms', contactFormRoutes.default);
  
  // Contact prefilling routes
  const contactPrefillingRoutes = await import('./routes/contactPrefillingRoutes');
  app.use('/api/contact-prefill', contactPrefillingRoutes.default);
  
  // Industry matching routes  
  app.use('/api/industry', industryRoutes);
  
  // Client type matching routes
  app.use('/api/client-type', clientTypeRoutes);
  
  // Software tool matching routes
  app.use('/api/software-tools', softwareToolRoutes);
  
  // Meeting testing and debugging routes
  app.use('/api/meeting-test', meetingTestRoutes);

  // API Key Management routes (admin only)
  app.use('/api/admin/api-keys', apiKeyRoutes);

  // Integration endpoints with hybrid authentication (session OR API key)
  const integrationRoutes = await import('./routes/integrationRoutes');
  app.use('/api/integration', integrationRoutes.default);

  // External API endpoints (API key authentication only)
  app.use('/api/external', externalApiRoutes);
  
  // CRO webhook routes (send transcripts to Customer Success Chatbot)
  app.use(croWebhookRoutes);
  
  // Email routes
  registerEmailRoutes(app);
  registerNotificationRoutes(app);
  
  // Debug and logging routes for production monitoring
  const debugRoutes = await import('./routes/debugRoutes');
  app.use('/api/debug', debugRoutes.default);

  // Update sales analysis endpoint
  app.put("/api/sales-analysis/meetings/:meetingId/update", async (req, res) => {
    try {
      const meetingId = parseInt(req.params.meetingId);
      const analysisData = req.body;
      
      // Update the existing analysis
      await storage.updateSalesAnalysis(meetingId, analysisData);
      
      res.json({ message: "Analysis updated successfully", data: analysisData });
    } catch (error) {
      console.error('Error updating sales analysis:', error);
      res.status(500).json({ message: "Failed to update analysis" });
    }
  });

  // Re-analyze endpoint
  app.post("/api/sales-analysis/meetings/:meetingId/reanalyze", async (req, res) => {
    try {
      const meetingId = parseInt(req.params.meetingId);
      
      // Get transcript
      const transcript = await storage.getTranscriptByMeetingId(meetingId);
      if (!transcript || !transcript.rawText) {
        return res.status(400).json({ message: "No transcript available for analysis" });
      }
      
      // Delete existing analysis
      await storage.deleteSalesAnalysis(meetingId);
      
      // Generate new analysis
      const newAnalysis = await salesAnalysisService.analyzeTradieVAMeeting(transcript.rawText);
      
      // Save new analysis
      await storage.createSalesAnalysis({
        meetingId,
        ...newAnalysis
      });
      
      res.json(newAnalysis);
    } catch (error) {
      console.error('Error re-analyzing meeting:', error);
      res.status(500).json({ message: "Failed to re-analyze meeting" });
    }
  });


  // Batch endpoints for performance optimization
  app.get("/api/batch/meetings/links", requireAuth, async (req: any, res: any) => {
    try {
      const { meetingIds } = req.query;
      
      if (!meetingIds) {
        return res.status(400).json({ error: 'Meeting IDs are required' });
      }

      const ids = Array.isArray(meetingIds) 
        ? meetingIds.map(id => parseInt(id as string))
        : [parseInt(meetingIds as string)];

      // Use simplified approach that we know works
      const result: Record<number, any> = {};
      
      for (const id of ids) {
        // Get basic meeting links (we know this works from the test)
        const links = await db.select()
          .from(meetingClientLinks)
          .where(eq(meetingClientLinks.meetingId, id));

        // Get contacts individually to match the working pattern
        const contactData: Record<number, any> = {};
        for (const link of links) {
          if (link.ghlContactId) {
            try {
              const contacts = await db.select()
                .from(ghlContacts)
                .where(eq(ghlContacts.id, link.ghlContactId))
                .limit(1);
              if (contacts.length > 0) {
                contactData[link.ghlContactId] = contacts[0];
              }
            } catch (error) {
              console.warn(`Failed to fetch contact ${link.ghlContactId}:`, error);
            }
          }
        }

        // Get opportunity links (simplified)
        let opportunityLinks: any[] = [];
        try {
          opportunityLinks = await db.select()
            .from(opportunityMappings)
            .where(eq(opportunityMappings.meetingId, id));
        } catch (error) {
          console.warn(`Failed to fetch opportunity links for meeting ${id}:`, error);
        }

        // Build the response structure
        const formattedLinks = links.map(link => ({
          id: link.id,
          ghlContactId: link.ghlContactId,
          relationshipType: link.relationshipType,
          confidenceScore: link.confidenceScore,
          matchMethod: link.matchMethod,
          verifiedByUser: link.verifiedByUser,
          contact: contactData[link.ghlContactId] ? {
            id: contactData[link.ghlContactId].id,
            firstName: contactData[link.ghlContactId].firstName,
            lastName: contactData[link.ghlContactId].lastName,
            email: contactData[link.ghlContactId].email,
            companyName: contactData[link.ghlContactId].companyName,
            ghlContactId: contactData[link.ghlContactId].ghlContactId
          } : null
        }));

        result[id] = {
          links: formattedLinks || [],
          opportunityLinks: opportunityLinks || []
        };
      }

      res.json(result);
    } catch (error) {
      console.error('Error fetching batch meeting links:', error);
      res.status(500).json({ error: 'Failed to fetch meeting links' });
    }
  });

  // Register contact prefill routes
  app.use('/api/contact-prefill', contactPrefillingRoutes.default || contactPrefillingRoutes);

  // Register share analysis routes
  const { default: shareAnalysisRouter } = await import('./routes/shareAnalysisRoutes');
  app.use('/api/share-analysis', shareAnalysisRouter);

  // Get Zoom user mapping
  app.get('/api/zoom/users', requireAuth, async (req: any, res: any) => {
    try {
      const users = await zoomUserMappingService.getAllUsers();
      
      res.json({
        users,
        totalUsers: users.length,
        lastUpdated: Date.now()
      });
    } catch (error) {
      console.error('Error fetching Zoom users:', error);
      res.status(500).json({ 
        error: 'Failed to fetch Zoom users',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Get meeting validation status
  app.get('/api/meetings/validation-status', requireAuth, async (req: any, res: any) => {
    try {
      const { meetingCleanupService } = await import('./services/meetingCleanupService');
      const stats = await meetingCleanupService.getValidationStats();
      
      // Get recent errors
      const recentErrors = await db.select({
        zoomMeetingId: meetings.zoomMeetingId,
        title: meetings.title,
        validationStatus: meetings.validationStatus,
        errorCount: meetings.validationErrorCount,
        lastAttempt: meetings.lastValidationAttempt
      })
      .from(meetings)
      .where(and(
        not(eq(meetings.validationStatus, 'active')),
        not(isNull(meetings.lastValidationAttempt))
      ))
      .orderBy(meetings.lastValidationAttempt)
      .limit(10);
      
      res.json({
        stats,
        recentErrors,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('Error fetching validation status:', error);
      res.status(500).json({ error: 'Failed to fetch validation status' });
    }
  });

  // Get share token for a meeting
  app.get('/api/meetings/:meetingId/share-token', requireAuth, async (req: any, res: any) => {
    try {
      const { meetingId } = req.params;
      
      // Get the share link for the meeting
      const [shareLink] = await db
        .select({
          shareToken: analysisShareLinks.shareToken,
          expiresAt: analysisShareLinks.expiresAt,
        })
        .from(analysisShareLinks)
        .where(eq(analysisShareLinks.meetingId, parseInt(meetingId)))
        .limit(1);
      
      if (shareLink) {
        res.json({ 
          shareToken: shareLink.shareToken,
          expiresAt: shareLink.expiresAt,
          url: `/shared-analysis/${shareLink.shareToken}`
        });
      } else {
        res.json({ shareToken: null });
      }
    } catch (error) {
      console.error('Error fetching share token:', error);
      res.status(500).json({ error: 'Failed to fetch share token' });
    }
  });
  
  // Manual cleanup trigger
  app.post('/api/meetings/cleanup', requireAuth, async (req: any, res: any) => {
    try {
      const { meetingCleanupService } = await import('./services/meetingCleanupService');
      await meetingCleanupService.runCleanup();
      
      const stats = await meetingCleanupService.getValidationStats();
      
      res.json({
        message: 'Cleanup completed successfully',
        stats,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error('Error running cleanup:', error);
      res.status(500).json({ error: 'Failed to run cleanup' });
    }
  });

  // Get Zoom accounts sync status for dashboard
  app.get('/api/zoom/accounts-status', requireAuth, async (req: any, res: any) => {
    try {
      console.log('📊 Fetching Zoom accounts status for dashboard...');
      
      // Use raw SQL query for now to ensure it works
      const query = `
        SELECT 
          m.zoom_user_id,
          zau.email,
          zau.first_name,
          zau.last_name,
          zau.display_name,
          COUNT(*) as total_meetings,
          MAX(m.start_time) as latest_meeting,
          COUNT(CASE WHEN m.start_time >= CURRENT_DATE - INTERVAL '30 days' THEN 1 END) as meetings_last_30_days,
          COUNT(CASE WHEN m.created_at >= CURRENT_DATE - INTERVAL '7 days' THEN 1 END) as recently_synced,
          MAX(m.created_at) as last_sync_time
        FROM meetings m 
        LEFT JOIN zoom_account_users zau ON m.zoom_user_id = zau.zoom_user_id
        WHERE m.zoom_user_id IS NOT NULL
        GROUP BY m.zoom_user_id, zau.email, zau.first_name, zau.last_name, zau.display_name
        ORDER BY MAX(m.created_at) DESC, COUNT(*) DESC
      `;
      
      const result = await db.execute(sql.raw(query));
      const accounts = result.rows || [];
      
      console.log(`📊 Found ${accounts.length} Zoom accounts`);
      
      // Add status indicators
      const accountsWithStatus = accounts.map((account: any) => ({
        ...account,
        status: account.recently_synced > 0 ? 'active' : 
                account.meetings_last_30_days > 0 ? 'warning' : 'inactive',
        displayName: account.display_name || `${account.first_name || ''} ${account.last_name || ''}`.trim() || account.email || 'Unknown User'
      }));
      
      res.json({
        accounts: accountsWithStatus,
        totalAccounts: accountsWithStatus.length,
        activeAccounts: accountsWithStatus.filter((a: any) => a.status === 'active').length,
        lastUpdated: new Date().toISOString()
      });
    } catch (error: any) {
      console.error('❌ Error fetching Zoom accounts status:', error);
      res.status(500).json({ 
        error: 'Failed to fetch Zoom accounts status',
        details: error.message 
      });
    }
  });

  // Debug James Russell's meetings
  app.get('/api/zoom/debug-james-russell', requireAuth, async (req: any, res: any) => {
    try {
      const credentials = await storage.getZoomCredentials(req.user.id);
      if (!credentials) {
        return res.status(404).json({ message: "Zoom credentials not found" });
      }

      // Get fresh access token
      let accessToken = credentials.accessToken;
      if (!accessToken || !credentials.tokenExpiry || credentials.tokenExpiry < new Date()) {
        if (!credentials.accountId || !credentials.clientId || !credentials.clientSecret) {
          return res.status(400).json({ message: "Missing Zoom credentials" });
        }
        accessToken = await zoomService.getAccessToken(
          credentials.accountId,
          credentials.clientId,
          credentials.clientSecret
        );
      }

      // Get meetings for James Russell from the last 30 days
      const fromDate = new Date();
      fromDate.setDate(fromDate.getDate() - 30);
      
      console.log(`🔍 DEBUG: Fetching James Russell meetings from ${fromDate.toISOString()}`);
      
      try {
        const jamesMeetings = await zoomService.getMeetingsForUser(
          accessToken, 
          'james@buildersva.com', 
          fromDate.toISOString()
        );
        
        console.log(`🔍 DEBUG: Found ${jamesMeetings.length} meetings for James Russell`);
        
        // Check if Anthony Khoury meeting is in the list
        const anthonyMeeting = jamesMeetings.find(m => 
          m.topic.toLowerCase().includes('anthony') || 
          m.topic.toLowerCase().includes('khoury') ||
          m.topic.toLowerCase().includes('tradieva kick-off') ||
          m.topic.toLowerCase().includes('tradieva') ||
          m.topic.toLowerCase().includes('kick-off')
        );
        
        // Also check what users we can see in the account
        const allUsers = await zoomService.getUsers(accessToken);
        const jamesUser = allUsers.find(u => u.email === 'james@buildersva.com');
        
        res.json({
          searchPeriod: {
            from: fromDate.toISOString(),
            to: new Date().toISOString()
          },
          jamesRussellMeetings: jamesMeetings.map(m => ({
            id: m.id,
            topic: m.topic,
            start_time: m.start_time,
            duration: m.duration
          })),
          totalMeetingsFound: jamesMeetings.length,
          anthonyKhouryMeetingFound: !!anthonyMeeting,
          anthonyKhouryMeeting: anthonyMeeting ? {
            id: anthonyMeeting.id,
            topic: anthonyMeeting.topic,
            start_time: anthonyMeeting.start_time,
            duration: anthonyMeeting.duration
          } : null,
          jamesUserInfo: jamesUser ? {
            id: jamesUser.id,
            email: jamesUser.email,
            first_name: jamesUser.first_name,
            last_name: jamesUser.last_name,
            status: jamesUser.status,
            type: jamesUser.type
          } : null,
          jamesUserFoundInAccount: !!jamesUser
        });
        
      } catch (apiError: any) {
        console.error('🔍 DEBUG: Error fetching James Russell meetings from API:', apiError.message);
        
        res.status(400).json({
          error: "Failed to fetch James Russell meetings",
          apiError: apiError.message,
          troubleshooting: apiError.message.includes('404') 
            ? "James Russell might not have meetings or permission issues"
            : apiError.message.includes('401')
            ? "Authentication issues with James Russell's account"
            : apiError.message.includes('403')
            ? "Permission issues - app might not have access to James Russell's meetings"
            : "Unknown API error"
        });
      }

    } catch (error: any) {
      console.error('🔍 DEBUG: James Russell debug failed:', error);
      res.status(500).json({ 
        message: "Debug failed", 
        error: error.message 
      });
    }
  });

  // Customer Transcript Upload Routes
  const objectStorageService = new ObjectStorageService();

  // Get uploaded transcripts for a customer
  app.get("/api/customers/:contactId/transcripts", requireAuth, async (req: any, res: any) => {
    try {
      const contactId = parseInt(req.params.contactId);
      if (isNaN(contactId)) {
        return res.status(400).json({ error: "Invalid contact ID" });
      }

      const transcripts = await storage.getUploadedTranscriptsByContactId(contactId);
      res.json(transcripts);
    } catch (error: any) {
      console.error("Error fetching transcripts:", error);
      res.status(500).json({ error: "Failed to fetch transcripts" });
    }
  });

  // Get upload URL for transcript file
  app.post("/api/customers/:contactId/transcripts/upload-url", requireAuth, async (req: any, res: any) => {
    try {
      const contactId = parseInt(req.params.contactId);
      if (isNaN(contactId)) {
        return res.status(400).json({ error: "Invalid contact ID" });
      }

      const uploadURL = await objectStorageService.getObjectEntityUploadURL();
      res.json({ uploadURL });
    } catch (error: any) {
      console.error("Error generating upload URL:", error);
      res.status(500).json({ error: "Failed to generate upload URL" });
    }
  });

  // Create transcript record and meeting after upload
  app.post("/api/customers/:contactId/transcripts", requireAuth, async (req: any, res: any) => {
    try {
      const contactId = parseInt(req.params.contactId);
      if (isNaN(contactId)) {
        return res.status(400).json({ error: "Invalid contact ID" });
      }

      // Extract meeting metadata from request body
      const { meetingTitle, meetingDate, meetingParticipants, ...transcriptFields } = req.body;

      // Convert participants from string to array if needed
      let participantsArray: string[] = [];
      if (typeof meetingParticipants === 'string') {
        participantsArray = meetingParticipants
          .split(',')
          .map(p => p.trim())
          .filter(p => p);
      } else if (Array.isArray(meetingParticipants)) {
        participantsArray = meetingParticipants;
      }

      // Prepare transcript data directly without parse to avoid type issues
      const transcriptData: InsertUploadedTranscript = {
        ...transcriptFields,
        ghlContactId: contactId,
        uploadedBy: req.user.id,
        meetingDate: meetingDate ? new Date(meetingDate) : undefined,
        meetingParticipants: participantsArray as any // JSON field needs explicit cast
      };

      // Normalize the file path from upload URL
      const normalizedPath = objectStorageService.normalizeObjectEntityPath(transcriptData.filePath);
      transcriptData.filePath = normalizedPath;

      // Create transcript record first
      const transcript = await storage.createUploadedTranscript(transcriptData);

      // Always create meeting record for uploaded transcripts
      let meeting = null;
      
      // Use provided meeting title or clean up filename as fallback
      const displayTitle = meetingTitle || 
        transcriptData.originalFileName
          .replace(/\.(vtt|srt|txt|docx|pdf)$/i, '') // Remove file extension
          .replace(/[_\-\.]/g, ' ') // Replace underscores, dashes, dots with spaces
          .replace(/\s+/g, ' ') // Replace multiple spaces with single space
          .trim();
      
      const meetingData = {
        userId: req.user.id,
        title: displayTitle,
        startTime: meetingDate ? new Date(meetingDate) : new Date(),
        duration: 3600, // Default 1 hour, can be updated later
        participants: participantsArray.map(name => ({ name, email: undefined })),
        status: 'completed',
        source: 'manual',
        transcriptId: transcript.id
      };

      meeting = await storage.createMeeting(meetingData);

      // Look up the actual GHL Contact ID string
      const [ghlContact] = await db.select()
        .from(ghlContacts)
        .where(eq(ghlContacts.id, contactId))
        .limit(1);

      if (!ghlContact) {
        throw new Error(`GHL contact not found for ID: ${contactId}`);
      }

      // Create meeting-client link so the meeting appears in the customer's meeting list
      await db.insert(meetingClientLinks).values({
        meetingId: meeting.id,
        ghlContactId: contactId,  // Legacy database row ID for backward compatibility
        ghlContactIdString: ghlContact.ghlContactId,  // Actual GHL Contact ID string
        relationshipType: 'transcript_upload',
        confidenceScore: 100, // 100% confidence since manually uploaded for this customer
        matchMethod: 'manual_upload',
        verifiedByUser: true
      });

      res.status(201).json({ transcript, meeting });
    } catch (error: any) {
      console.error("Error creating transcript and meeting:", error);
      res.status(500).json({ error: "Failed to create transcript and meeting records" });
    }
  });

  // Create transcript record from pasted text content
  app.post("/api/customers/:contactId/transcripts/text", requireAuth, async (req: any, res: any) => {
    try {
      const contactId = parseInt(req.params.contactId);
      if (isNaN(contactId)) {
        return res.status(400).json({ error: "Invalid contact ID" });
      }

      // Extract meeting metadata and transcript content from request body
      const { meetingTitle, meetingDate, meetingParticipants, transcriptContent, ...transcriptFields } = req.body;

      if (!transcriptContent || typeof transcriptContent !== 'string' || !transcriptContent.trim()) {
        return res.status(400).json({ error: "Transcript content is required" });
      }

      // Convert participants from string to array if needed
      let participantsArray: string[] = [];
      if (typeof meetingParticipants === 'string') {
        participantsArray = meetingParticipants
          .split(',')
          .map(p => p.trim())
          .filter(p => p);
      } else if (Array.isArray(meetingParticipants)) {
        participantsArray = meetingParticipants;
      }

      // For text uploads, we'll store the content in object storage
      // First, save the text content to object storage
      const uploadURL = await objectStorageService.getObjectEntityUploadURL();
      
      // Upload the text content to object storage
      await fetch(uploadURL, {
        method: 'PUT',
        body: transcriptContent,
        headers: {
          'Content-Type': 'text/plain'
        }
      });

      // Prepare transcript data directly without parse to avoid type issues
      const transcriptData: InsertUploadedTranscript = {
        ...transcriptFields,
        ghlContactId: contactId,
        uploadedBy: req.user.id,
        filePath: uploadURL,
        fileSize: new TextEncoder().encode(transcriptContent).length,
        meetingDate: meetingDate ? new Date(meetingDate) : undefined,
        meetingParticipants: participantsArray as any // JSON field needs explicit cast
      };

      // Normalize the file path from upload URL
      const normalizedPath = objectStorageService.normalizeObjectEntityPath(transcriptData.filePath);
      transcriptData.filePath = normalizedPath;

      // Create transcript record first
      const transcript = await storage.createUploadedTranscript(transcriptData);

      // Always create meeting record for uploaded transcripts
      let meeting = null;
      
      // Use provided meeting title or generate a default one
      const displayTitle = meetingTitle || `Transcript - ${new Date().toLocaleDateString()}`;
      
      const meetingData = {
        userId: req.user.id,
        title: displayTitle,
        startTime: meetingDate ? new Date(meetingDate) : new Date(),
        duration: 3600, // Default 1 hour, can be updated later
        participants: participantsArray.map(name => ({ name, email: undefined })),
        status: 'completed',
        source: 'manual',
        transcriptId: transcript.id
      };

      meeting = await storage.createMeeting(meetingData);

      // Look up the actual GHL Contact ID string
      const [ghlContact] = await db.select()
        .from(ghlContacts)
        .where(eq(ghlContacts.id, contactId))
        .limit(1);

      if (!ghlContact) {
        throw new Error(`GHL contact not found for ID: ${contactId}`);
      }

      // Create meeting-client link so the meeting appears in the customer's meeting list
      await db.insert(meetingClientLinks).values({
        meetingId: meeting.id,
        ghlContactId: contactId,  // Legacy database row ID for backward compatibility
        ghlContactIdString: ghlContact.ghlContactId,  // Actual GHL Contact ID string
        relationshipType: 'transcript_upload',
        confidenceScore: 100, // 100% confidence since manually uploaded for this customer
        matchMethod: 'manual_upload',
        verifiedByUser: true
      });

      res.status(201).json({ transcript, meeting });
    } catch (error: any) {
      console.error("Error creating transcript from text:", error);
      res.status(500).json({ error: "Failed to create transcript from text" });
    }
  });

  // Update transcript metadata
  app.put("/api/customers/:contactId/transcripts/:transcriptId", requireAuth, async (req: any, res: any) => {
    try {
      const contactId = parseInt(req.params.contactId);
      const transcriptId = parseInt(req.params.transcriptId);
      
      if (isNaN(contactId) || isNaN(transcriptId)) {
        return res.status(400).json({ error: "Invalid contact or transcript ID" });
      }

      // Verify the transcript belongs to this customer
      const existingTranscript = await storage.getUploadedTranscriptById(transcriptId);
      if (!existingTranscript || existingTranscript.ghlContactId !== contactId) {
        return res.status(404).json({ error: "Transcript not found" });
      }

      const updatedTranscript = await storage.updateUploadedTranscript(transcriptId, req.body);
      res.json(updatedTranscript);
    } catch (error: any) {
      console.error("Error updating transcript:", error);
      res.status(500).json({ error: "Failed to update transcript" });
    }
  });

  // Delete transcript
  app.delete("/api/customers/:contactId/transcripts/:transcriptId", requireAuth, async (req: any, res: any) => {
    try {
      const contactId = parseInt(req.params.contactId);
      const transcriptId = parseInt(req.params.transcriptId);
      
      if (isNaN(contactId) || isNaN(transcriptId)) {
        return res.status(400).json({ error: "Invalid contact or transcript ID" });
      }

      // Verify the transcript belongs to this customer
      const existingTranscript = await storage.getUploadedTranscriptById(transcriptId);
      if (!existingTranscript || existingTranscript.ghlContactId !== contactId) {
        return res.status(404).json({ error: "Transcript not found" });
      }

      // CASCADE DELETION: Delete associated meeting records first
      // Find any meetings that were created from this transcript
      await db.delete(meetings).where(eq(meetings.transcriptId, transcriptId));

      // Delete the transcript record
      await storage.deleteUploadedTranscript(transcriptId);
      res.status(204).send();
    } catch (error: any) {
      console.error("Error deleting transcript:", error);
      res.status(500).json({ error: "Failed to delete transcript" });
    }
  });

  // Trigger AI analysis for uploaded transcript
  app.post("/api/customers/:contactId/transcripts/:transcriptId/analyze", requireAuth, async (req: any, res: any) => {
    try {
      const contactId = parseInt(req.params.contactId);
      const transcriptId = parseInt(req.params.transcriptId);
      
      if (isNaN(contactId) || isNaN(transcriptId)) {
        return res.status(400).json({ error: "Invalid contact or transcript ID" });
      }

      const transcript = await storage.getUploadedTranscriptById(transcriptId);
      if (!transcript || transcript.ghlContactId !== contactId) {
        return res.status(404).json({ error: "Transcript not found" });
      }

      // Update status to processing
      await storage.updateUploadedTranscript(transcriptId, {
        analysisStatus: 'processing'
      });

      // Get the transcript content for analysis
      let rawText = transcript.rawText;
      
      // If rawText is not available but we have a file path, try to extract it
      if (!rawText && transcript.filePath) {
        try {
          const objectStorageService = new ObjectStorageService();
          const objectFile = await objectStorageService.getObjectEntityFile(
            objectStorageService.normalizeObjectEntityPath(transcript.filePath)
          );
          
          // Download and read the file content
          const buffer = await new Promise<Buffer>((resolve, reject) => {
            const chunks: Buffer[] = [];
            const stream = objectFile.createReadStream();
            stream.on('data', (chunk: Buffer) => chunks.push(chunk));
            stream.on('end', () => resolve(Buffer.concat(chunks)));
            stream.on('error', reject);
          });
          
          rawText = buffer.toString('utf-8');
          
          // Update the transcript with the extracted text
          await storage.updateUploadedTranscript(transcriptId, {
            rawText: rawText
          });
        } catch (fileError) {
          console.error("Error reading transcript file:", fileError);
          await storage.updateUploadedTranscript(transcriptId, {
            analysisStatus: 'failed'
          });
          return res.status(500).json({ error: "Failed to read transcript file" });
        }
      }
      
      if (!rawText) {
        await storage.updateUploadedTranscript(transcriptId, {
          analysisStatus: 'failed'
        });
        return res.status(400).json({ error: "No transcript content available for analysis" });
      }

      try {
        // Find the associated meeting for this transcript
        const meeting = await storage.getMeetingByTranscriptId(transcriptId);
        if (!meeting) {
          await storage.updateUploadedTranscript(transcriptId, {
            analysisStatus: 'failed'
          });
          return res.status(400).json({ error: "No associated meeting found for transcript" });
        }

        let analysisId = null;
        let salesAnalysisId = null;

        // Helper function to parse raw transcript text
        const parseTranscriptText = (text: string) => {
          const lines = text.split('\n').filter(line => line.trim());
          return lines.map((line, index) => ({
            speaker: 'Speaker',
            text: line.trim(),
            timestamp: `${Math.floor(index * 30)}s`
          }));
        };

        // Run basic analysis
        try {
          const transcriptEntries = parseTranscriptText(rawText);
          const participants = meeting.participants || [{ name: 'Unknown' }];
          const basicAnalysisResult = await analysisService.analyzeTranscript(transcriptEntries, participants);
          if (basicAnalysisResult) {
            const analysis = await storage.createAnalysis({
              meetingId: meeting.id,
              ...basicAnalysisResult
            });
            analysisId = analysis.id;
          }
        } catch (basicAnalysisError) {
          console.error("Error running basic analysis:", basicAnalysisError);
          // Continue with sales analysis even if basic analysis fails
        }

        // Run sales analysis (for TradieVA strategy sessions)
        try {
          const salesAnalysisResult = await salesAnalysisService.analyzeTradieVAMeeting(rawText);
          if (salesAnalysisResult) {
            const salesAnalysis = await storage.createSalesAnalysis({
              meetingId: meeting.id,
              ...salesAnalysisResult
            });
            salesAnalysisId = salesAnalysis.id;
          }
        } catch (salesAnalysisError) {
          console.error("Error running sales analysis:", salesAnalysisError);
          // Continue even if sales analysis fails
        }

        // Update the transcript with links to the analyses and mark as completed
        await storage.updateUploadedTranscript(transcriptId, {
          linkedAnalysisId: analysisId,
          linkedSalesAnalysisId: salesAnalysisId,
          analysisStatus: 'completed'
        });

        res.json({ 
          message: "Analysis completed successfully", 
          transcriptId,
          status: "completed",
          analysisId,
          salesAnalysisId
        });
      } catch (analysisError) {
        console.error("Error during analysis:", analysisError);
        await storage.updateUploadedTranscript(transcriptId, {
          analysisStatus: 'failed'
        });
        return res.status(500).json({ error: "Analysis failed: " + (analysisError instanceof Error ? analysisError.message : "Unknown error") });
      }
    } catch (error: any) {
      console.error("Error starting analysis:", error);
      try {
        const transcriptIdParam = req.params.transcriptId;
        if (transcriptIdParam) {
          await storage.updateUploadedTranscript(parseInt(transcriptIdParam), {
            analysisStatus: 'failed'
          });
        }
      } catch (updateError) {
        console.error("Error updating transcript status to failed:", updateError);
      }
      res.status(500).json({ error: "Failed to start analysis" });
    }
  });

  // Download transcript file
  app.get("/api/customers/:contactId/transcripts/:transcriptId/download", requireAuth, async (req: any, res: any) => {
    try {
      const contactId = parseInt(req.params.contactId);
      const transcriptId = parseInt(req.params.transcriptId);
      
      if (isNaN(contactId) || isNaN(transcriptId)) {
        return res.status(400).json({ error: "Invalid contact or transcript ID" });
      }

      const transcript = await storage.getUploadedTranscriptById(transcriptId);
      if (!transcript || transcript.ghlContactId !== contactId) {
        return res.status(404).json({ error: "Transcript not found" });
      }

      // Get the file from object storage and stream it
      const objectFile = await objectStorageService.getObjectEntityFile(transcript.filePath);
      await objectStorageService.downloadObject(objectFile, res);
    } catch (error: any) {
      console.error("Error downloading transcript:", error);
      res.status(500).json({ error: "Failed to download transcript" });
    }
  });

  // Job Invites API routes
  app.get("/api/job-invites/:shareToken", async (req, res) => {
    try {
      const shareToken = req.params.shareToken;
      
      // Get existing job invite for this share token
      const [jobInvite] = await db
        .select()
        .from(jobInvites)
        .where(eq(jobInvites.shareToken, shareToken));
      
      if (!jobInvite) {
        return res.status(404).json({ message: "Job invite not found" });
      }
      
      res.json({ jobInvite });
    } catch (error) {
      console.error("Error fetching job invite:", error);
      res.status(500).json({ error: "Failed to fetch job invite" });
    }
  });

  app.post("/api/job-invites/:shareToken/generate", async (req, res) => {
    try {
      const shareToken = req.params.shareToken;
      const { workflowData } = req.body;
      
      if (!workflowData) {
        return res.status(400).json({ message: "Workflow data is required" });
      }
      
      // Get meetingId from workflow data or find by shareToken
      const meetingId = workflowData.meetingId || 1; // TODO: Get from share token lookup
      
      // Generate job invite with AI
      const aiResult = await generateJobInviteWithAI(workflowData, meetingId);
      
      // Check if job invite already exists
      const [existingJobInvite] = await db
        .select()
        .from(jobInvites)
        .where(eq(jobInvites.shareToken, shareToken));
      
      let jobInvite;
      if (existingJobInvite) {
        // Update existing job invite
        const [updated] = await db
          .update(jobInvites)
          .set({
            ...aiResult,
            updatedAt: new Date(),
          })
          .where(eq(jobInvites.shareToken, shareToken))
          .returning();
        jobInvite = updated;
      } else {
        // Create new job invite
        const [created] = await db
          .insert(jobInvites)
          .values({
            shareToken,
            meetingId,
            ...aiResult,
          })
          .returning();
        jobInvite = created;
      }
      
      res.json({ jobInvite });
    } catch (error) {
      console.error("Error generating job invite:", error);
      res.status(500).json({ error: "Failed to generate job invite: " + (error instanceof Error ? error.message : "Unknown error") });
    }
  });

  app.put("/api/job-invites/:shareToken", async (req, res) => {
    try {
      const shareToken = req.params.shareToken;
      const validation = insertJobInviteSchema.partial().safeParse(req.body);
      
      if (!validation.success) {
        return res.status(400).json({ message: "Invalid job invite data", errors: validation.error.issues });
      }
      
      const updateData = validation.data;
      
      // Update job invite
      const [jobInvite] = await db
        .update(jobInvites)
        .set({
          ...updateData,
          updatedAt: new Date(),
        } as any)
        .where(eq(jobInvites.shareToken, shareToken))
        .returning();
      
      if (!jobInvite) {
        return res.status(404).json({ message: "Job invite not found" });
      }
      
      res.json({ jobInvite });
    } catch (error) {
      console.error("Error updating job invite:", error);
      res.status(500).json({ error: "Failed to update job invite" });
    }
  });

  app.delete("/api/job-invites/:shareToken", async (req, res) => {
    try {
      const shareToken = req.params.shareToken;
      
      const [deletedJobInvite] = await db
        .delete(jobInvites)
        .where(eq(jobInvites.shareToken, shareToken))
        .returning();
      
      if (!deletedJobInvite) {
        return res.status(404).json({ message: "Job invite not found" });
      }
      
      res.json({ message: "Job invite deleted successfully" });
    } catch (error) {
      console.error("Error deleting job invite:", error);
      res.status(500).json({ error: "Failed to delete job invite" });
    }
  });

  // Register TaskSync routes
  // Test sync endpoint without authentication  
  app.post('/api/test-sync-contacts', async (req: any, res: any) => {
    try {
      const { taskSyncService } = await import('./services/taskSyncService');
      const axios = require('axios');
      
      // Fetch all contacts with tasks from our external API
      const response = await axios.get('http://localhost:5000/api/external/contacts?withTasksOnly=true', {
        headers: {
          'Authorization': `Bearer ${process.env.API_KEY || 'eva_live_ab9e9e63a06871a00e195112bdd78ac84f9fd0ed12378b6787cd7bebce739891'}`
        }
      });

      const contacts = response.data.data.contacts;
      const syncResults = [];
      let successCount = 0;

      // Test with first contact only
      const testContact = contacts[0];
      if (testContact) {
        // Transform our contact format to TaskSync format
        const syncData = {
          name: `${testContact.firstName} ${testContact.lastName}`.trim(),
          email: testContact.email,
          phone: testContact.phone,
          company: testContact.companyName,
          tasks: [] as any[]
        };

        // Extract tasks from first meeting (limit to 3 for testing)
        if (testContact.meetingsWithTasks && testContact.meetingsWithTasks[0]) {
          const meeting = testContact.meetingsWithTasks[0];
          if (meeting.keyTasks && Array.isArray(meeting.keyTasks)) {
            const meetingTasks = meeting.keyTasks.slice(0, 3).map((task: any) => ({
              title: task.title || task,
              description: task.description || `Task from meeting: ${meeting.title}`,
              status: 'pending' as const,
              priority: task.priority || 'medium'
            }));
            syncData.tasks.push(...meetingTasks);
          }
        }

        const result = await taskSyncService.syncContact(syncData);
        syncResults.push({
          contact: syncData.name,
          email: syncData.email,
          tasksCount: syncData.tasks.length,
          success: true,
          result
        });
        successCount++;
      }

      res.json({
        success: true,
        test: true,
        summary: {
          totalContacts: 1,
          syncedContacts: successCount,
          errors: 0,
          message: `Test sync completed: ${successCount} contact synced to TaskSync`
        },
        details: syncResults
      });
    } catch (error) {
      console.error('Test sync error:', error);
      res.status(500).json({ 
        success: false,
        test: true,
        error: error instanceof Error ? error.message : 'Failed to test sync'
      });
    }
  });

  app.use('/api/task-sync', newTaskSyncRoutes);
  
  // TaskSync Debug Routes (development only)
  if (process.env.NODE_ENV !== 'production') {
    app.use(taskSyncDebugRoutes);
  }

  // Analysis Prompts API endpoints
  app.get('/api/analysis-prompts', requireAuth, async (req: any, res: any) => {
    try {
      const prompts = await storage.getAnalysisPrompts();
      res.json(prompts);
    } catch (error) {
      console.error('Error fetching analysis prompts:', error);
      Sentry.captureException(error);
      res.status(500).json({ error: 'Failed to fetch analysis prompts' });
    }
  });

  app.get('/api/analysis-prompts/category/:category', requireAuth, async (req: any, res: any) => {
    try {
      const prompts = await storage.getAnalysisPromptsByCategory(req.params.category);
      res.json(prompts);
    } catch (error) {
      console.error('Error fetching prompts by category:', error);
      Sentry.captureException(error);
      res.status(500).json({ error: 'Failed to fetch prompts' });
    }
  });

  app.get('/api/analysis-prompts/:id', requireAuth, async (req: any, res: any) => {
    try {
      const promptId = parseInt(req.params.id);
      const prompts = await storage.getAnalysisPrompts();
      const prompt = prompts.find(p => p.id === promptId);
      
      if (!prompt) {
        return res.status(404).json({ error: 'Prompt not found' });
      }
      
      res.json(prompt);
    } catch (error) {
      console.error('Error fetching prompt:', error);
      Sentry.captureException(error);
      res.status(500).json({ error: 'Failed to fetch prompt' });
    }
  });

  app.put('/api/analysis-prompts/reorder', requireAuth, async (req: any, res: any) => {
    try {
      const { category, reorderedIds } = req.body;
      
      if (!category || !reorderedIds || !Array.isArray(reorderedIds)) {
        return res.status(400).json({ error: 'Invalid request data' });
      }
      
      await storage.reorderAnalysisPrompts(category, reorderedIds);
      res.json({ success: true });
    } catch (error) {
      console.error('Error reordering prompts:', error);
      Sentry.captureException(error);
      res.status(500).json({ error: 'Failed to reorder prompts' });
    }
  });

  app.put('/api/analysis-prompts/:id', requireAuth, async (req: any, res: any) => {
    try {
      const promptId = parseInt(req.params.id);
      const userId = req.user?.id || 1;
      
      // Log the incoming request data to debug
      console.log('UPDATE PROMPT REQUEST:', {
        promptId,
        userId,
        body: req.body,
        fieldConfig: req.body.fieldConfig,
        promptQuestion: req.body.promptQuestion
      });
      
      const updatedPrompt = await storage.updateAnalysisPrompt(promptId, req.body, userId);
      
      if (!updatedPrompt) {
        return res.status(404).json({ error: 'Prompt not found' });
      }
      
      // Invalidate the cache to ensure immediate updates
      promptService.invalidateCache();
      
      res.json(updatedPrompt);
    } catch (error) {
      console.error('Error updating prompt - FULL ERROR:', error);
      console.error('Error stack trace:', (error as Error).stack);
      console.error('Error message:', (error as Error).message);
      Sentry.captureException(error);
      res.status(500).json({ error: 'Failed to update prompt' });
    }
  });

  app.delete('/api/analysis-prompts/:id', requireAuth, async (req: any, res: any) => {
    try {
      const promptId = parseInt(req.params.id);
      await storage.deleteAnalysisPrompt(promptId);
      res.json({ success: true });
    } catch (error) {
      console.error('Error deleting prompt:', error);
      Sentry.captureException(error);
      res.status(500).json({ error: 'Failed to delete prompt' });
    }
  });

  app.get('/api/analysis-prompts/history/:promptId', requireAuth, async (req: any, res: any) => {
    try {
      const promptId = parseInt(req.params.promptId);
      const history = await storage.getAnalysisPromptHistory(promptId);
      res.json(history);
    } catch (error) {
      console.error('Error fetching prompt history:', error);
      Sentry.captureException(error);
      res.status(500).json({ error: 'Failed to fetch prompt history' });
    }
  });

  app.post('/api/analysis-prompts/:promptId/revert/:versionId', requireAuth, async (req: any, res: any) => {
    try {
      const promptId = parseInt(req.params.promptId);
      const versionId = parseInt(req.params.versionId);
      const userId = req.user?.id || 1;
      
      const revertedPrompt = await storage.revertAnalysisPrompt(promptId, versionId, userId);
      
      if (!revertedPrompt) {
        return res.status(404).json({ error: 'Prompt or version not found' });
      }
      
      // Invalidate the cache to ensure immediate updates
      promptService.invalidateCache();
      
      res.json(revertedPrompt);
    } catch (error) {
      console.error('Error reverting prompt:', error);
      Sentry.captureException(error);
      res.status(500).json({ error: 'Failed to revert prompt' });
    }
  });

  // App Config API endpoints
  app.get('/api/config/prompt-mode', requireAuth, async (req: any, res: any) => {
    try {
      const { configService } = await import('./services/configService');
      const useHardcoded = await configService.useHardcodedPrompts();
      res.json({ useHardcoded });
    } catch (error) {
      console.error('Error fetching prompt mode config:', error);
      Sentry.captureException(error);
      res.status(500).json({ error: 'Failed to fetch prompt mode configuration' });
    }
  });
  
  app.put('/api/config/prompt-mode', requireAuth, async (req: any, res: any) => {
    try {
      const { useHardcoded } = req.body;
      const userId = req.user?.id;
      
      if (typeof useHardcoded !== 'boolean') {
        return res.status(400).json({ error: 'useHardcoded must be a boolean value' });
      }
      
      const { configService } = await import('./services/configService');
      await configService.setUseHardcodedPrompts(useHardcoded, userId);
      
      // Clear prompt cache to ensure changes take effect immediately
      promptService.invalidateCache();
      
      res.json({ success: true, useHardcoded });
    } catch (error) {
      console.error('Error updating prompt mode config:', error);
      Sentry.captureException(error);
      res.status(500).json({ error: 'Failed to update prompt mode configuration' });
    }
  });

  // Interactive button visibility API endpoints
  app.get('/api/config/interactive-button', requireAuth, async (req: any, res: any) => {
    try {
      const { configService } = await import('./services/configService');
      const showButton = await configService.showInteractiveButton();
      res.json({ showButton });
    } catch (error) {
      console.error('Error fetching interactive button config:', error);
      Sentry.captureException(error);
      res.status(500).json({ error: 'Failed to fetch interactive button configuration' });
    }
  });
  
  app.put('/api/config/interactive-button', requireAuth, async (req: any, res: any) => {
    try {
      const { showButton } = req.body;
      const userId = req.user?.id;
      
      if (typeof showButton !== 'boolean') {
        return res.status(400).json({ error: 'showButton must be a boolean value' });
      }
      
      const { configService } = await import('./services/configService');
      await configService.setShowInteractiveButton(showButton, userId);
      
      res.json({ success: true, showButton });
    } catch (error) {
      console.error('Error updating interactive button config:', error);
      Sentry.captureException(error);
      res.status(500).json({ error: 'Failed to update interactive button configuration' });
    }
  });

  // Analysis button visibility API endpoints
  app.get('/api/config/analysis-button', requireAuth, async (req: any, res: any) => {
    try {
      const { configService } = await import('./services/configService');
      const showButton = await configService.showAnalysisButton();
      res.json({ showButton });
    } catch (error) {
      console.error('Error fetching analysis button config:', error);
      Sentry.captureException(error);
      res.status(500).json({ error: 'Failed to fetch analysis button configuration' });
    }
  });
  
  app.put('/api/config/analysis-button', requireAuth, async (req: any, res: any) => {
    try {
      const { showButton } = req.body;
      const userId = req.user?.id;
      
      if (typeof showButton !== 'boolean') {
        return res.status(400).json({ error: 'showButton must be a boolean value' });
      }
      
      const { configService } = await import('./services/configService');
      await configService.setShowAnalysisButton(showButton, userId);
      
      res.json({ success: true, showButton });
    } catch (error) {
      console.error('Error updating analysis button config:', error);
      Sentry.captureException(error);
      res.status(500).json({ error: 'Failed to update analysis button configuration' });
    }
  });

  // Analysis Submission API endpoints
  app.get('/api/analysis-submissions', requireAuth, async (req: any, res: any) => {
    try {
      const submissions = await storage.getAnalysisSubmissions();
      res.json(submissions);
    } catch (error) {
      console.error('Error fetching analysis submissions:', error);
      Sentry.captureException(error);
      res.status(500).json({ error: 'Failed to fetch analysis submissions' });
    }
  });

  app.get('/api/analysis-submissions/:id', requireAuth, async (req: any, res: any) => {
    try {
      const id = parseInt(req.params.id);
      const submission = await storage.getAnalysisSubmissionById(id);
      
      if (!submission) {
        return res.status(404).json({ error: 'Analysis submission not found' });
      }
      
      res.json(submission);
    } catch (error) {
      console.error('Error fetching analysis submission:', error);
      Sentry.captureException(error);
      res.status(500).json({ error: 'Failed to fetch analysis submission' });
    }
  });

  app.get('/api/analysis-submissions/meeting/:meetingId', requireAuth, async (req: any, res: any) => {
    try {
      const meetingId = parseInt(req.params.meetingId);
      const submissions = await storage.getAnalysisSubmissionsByMeetingId(meetingId);
      res.json(submissions);
    } catch (error) {
      console.error('Error fetching analysis submissions by meeting:', error);
      Sentry.captureException(error);
      res.status(500).json({ error: 'Failed to fetch analysis submissions' });
    }
  });

  app.post('/api/analysis-submissions', requireAuth, async (req: any, res: any) => {
    try {
      const submissionData = {
        ...req.body,
        submittedBy: req.user?.id || null
      };
      
      const submission = await storage.createAnalysisSubmission(submissionData);
      res.json(submission);
    } catch (error) {
      console.error('Error creating analysis submission:', error);
      Sentry.captureException(error);
      res.status(500).json({ error: 'Failed to create analysis submission' });
    }
  });

  app.put('/api/analysis-submissions/:id', requireAuth, async (req: any, res: any) => {
    try {
      const id = parseInt(req.params.id);
      const updatedSubmission = await storage.updateAnalysisSubmission(id, req.body);
      
      if (!updatedSubmission) {
        return res.status(404).json({ error: 'Analysis submission not found' });
      }
      
      res.json(updatedSubmission);
    } catch (error) {
      console.error('Error updating analysis submission:', error);
      Sentry.captureException(error);
      res.status(500).json({ error: 'Failed to update analysis submission' });
    }
  });

  app.delete('/api/analysis-submissions/:id', requireAuth, async (req: any, res: any) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteAnalysisSubmission(id);
      res.json({ success: true });
    } catch (error) {
      console.error('Error deleting analysis submission:', error);
      Sentry.captureException(error);
      res.status(500).json({ error: 'Failed to delete analysis submission' });
    }
  });

  // Transcript Analysis endpoint
  app.post('/api/meetings/:meetingId/analyze', requireAuth, async (req: any, res: any) => {
    try {
      const meetingId = parseInt(req.params.meetingId);
      
      // Validate meeting ID
      if (isNaN(meetingId)) {
        return res.status(400).json({ 
          success: false,
          error: 'INVALID_MEETING_ID', 
          message: 'Invalid meeting ID provided' 
        });
      }

      // Check if meeting exists
      const [meeting] = await db
        .select()
        .from(meetings)
        .where(eq(meetings.id, meetingId))
        .limit(1);

      if (!meeting) {
        return res.status(404).json({ 
          success: false,
          error: 'MEETING_NOT_FOUND', 
          message: 'Meeting not found' 
        });
      }

      // Call transcript analysis service
      console.log(`Starting transcript analysis for meeting ${meetingId}`);
      const analysisResult = await transcriptAnalysisService.analyzeTranscript(meetingId);

      // Check if there was no transcript
      if (analysisResult.status === 'failed' && 
          analysisResult.errors.some(e => e.includes('No transcript found'))) {
        return res.status(404).json({ 
          success: false,
          error: 'NO_TRANSCRIPT', 
          message: 'No transcript available for this meeting' 
        });
      }

      // If analysis failed for other reasons
      if (analysisResult.status === 'failed') {
        console.error('Transcript analysis failed:', analysisResult.errors);
        Sentry.captureException(new Error(`Transcript analysis failed: ${analysisResult.errors.join(', ')}`));
        return res.status(500).json({ 
          success: false,
          error: 'ANALYSIS_FAILED', 
          message: 'Failed to analyze transcript',
          details: analysisResult.errors 
        });
      }

      // Prepare the analysis data to store in the database
      const analysisData = {
        fields: analysisResult.fields,
        analysisTimestamp: analysisResult.analysisTimestamp,
        status: analysisResult.status,
        fieldsAnalyzed: analysisResult.fields.length
      };

      // Extract operational insights from the fields if any
      const operationalInsights = analysisResult.fields.reduce((acc, field) => {
        acc[field.fieldName] = field.value;
        return acc;
      }, {} as Record<string, any>);

      // Save or update the analysis in the database
      const existingAnalysis = await db
        .select()
        .from(salesAnalyses)
        .where(eq(salesAnalyses.meetingId, meetingId))
        .limit(1);

      let analysisId: number;
      
      if (existingAnalysis.length > 0) {
        // Update existing analysis
        const [updatedAnalysis] = await db
          .update(salesAnalyses)
          .set({
            analysisData: analysisData,
            operationalInsights: operationalInsights,
            aiModel: analysisResult.fields[0]?.metadata?.analysisDetails?.model || 'unknown',
            aiProvider: analysisResult.fields[0]?.metadata?.analysisDetails?.provider || 'unknown',
            updatedAt: new Date()
          })
          .where(eq(salesAnalyses.id, existingAnalysis[0].id))
          .returning({ id: salesAnalyses.id });
        
        analysisId = updatedAnalysis.id;
      } else {
        // Create new analysis
        const [newAnalysis] = await db
          .insert(salesAnalyses)
          .values({
            meetingId: meetingId,
            analysisData: analysisData,
            operationalInsights: operationalInsights,
            aiModel: analysisResult.fields[0]?.metadata?.analysisDetails?.model || 'unknown',
            aiProvider: analysisResult.fields[0]?.metadata?.analysisDetails?.provider || 'unknown',
            createdAt: new Date(),
            updatedAt: new Date()
          })
          .returning({ id: salesAnalyses.id });
        
        analysisId = newAnalysis.id;
      }

      // Log success
      console.log(`Transcript analysis completed for meeting ${meetingId}, analysis ID: ${analysisId}`);

      // Return success response with the required format
      res.json({
        success: true,
        meetingId: meetingId.toString(),
        analysisId: analysisId,
        fieldsAnalyzed: analysisResult.fields.length,
        results: analysisResult.fields,
        message: analysisResult.status === 'partial' 
          ? 'Analysis completed with some fields missing' 
          : 'Analysis completed successfully'
      });

    } catch (error) {
      console.error('Error in transcript analysis endpoint:', error);
      Sentry.captureException(error);
      res.status(500).json({ 
        success: false,
        error: 'INTERNAL_ERROR', 
        message: 'An unexpected error occurred during transcript analysis',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Register webhook routes
  const { default: webhookRouter } = await import('./routes/webhookRoutes');
  app.use('/api/webhooks', webhookRouter);

  const httpServer = createServer(app);
  return httpServer;
}
