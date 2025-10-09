// Debug routes for TaskSync investigation
import { Router } from "express";
import { db } from "../db";
import { eq, desc } from "drizzle-orm";
import { sharedAnalysisWorkflowSubmissions, analysisShareLinks, meetings, ghlContacts, meetingClientLinks } from "@shared/schema";

const router = Router();

// Test TaskSync connectivity and configuration
router.get("/api/debug/tasksync/health", async (req, res) => {
  try {
    const { newTaskSyncService } = await import("../services/newTaskSyncService");
    
    // Check environment detection
    const isProductionEnv = process.env.NODE_ENV === 'production' || 
                          process.env.REPL_ID !== undefined;
    const detectedEnv = isProductionEnv ? 'PRODUCTION' : 'DEVELOPMENT';
    
    // Check which API key should be used based on environment
    const expectedKeyVar = isProductionEnv ? 'TASKSYNC_PRODUCTION_API_KEY' : 'TASKSYNC_API_KEY';
    const actualApiKey = process.env[expectedKeyVar] || '';
    
    // Check what key is actually being used (fallback logic)
    const apiKey = process.env.TASKSYNC_API_KEY || process.env.TASKSYNC_PRODUCTION_API_KEY || '';
    const keyType = apiKey.startsWith('pk_live_') ? 'PRODUCTION' : apiKey.startsWith('pk_test_') ? 'DEVELOPMENT' : 'UNKNOWN';
    const keyPresent = apiKey.length > 0;
    
    console.log(`🔍 [TaskSync Debug] Environment: ${detectedEnv}`);
    console.log(`🔍 [TaskSync Debug] Expected Key Var: ${expectedKeyVar}`);
    console.log(`🔍 [TaskSync Debug] API Key Type: ${keyType}, Present: ${keyPresent}`);
    console.log(`🔍 [TaskSync Debug] First 8 chars: ${apiKey.substring(0, 8)}...`);
    
    // Perform health check
    const isHealthy = await newTaskSyncService.healthCheck();
    
    res.json({
      success: true,
      environment: {
        detected: detectedEnv,
        nodeEnv: process.env.NODE_ENV || 'not set',
        hasReplId: process.env.REPL_ID !== undefined,
        expectedKeyVar: expectedKeyVar
      },
      config: {
        apiKeyPresent: keyPresent,
        apiKeyType: keyType,
        apiKeyPrefix: apiKey.substring(0, 8),
        correctKeySelected: actualApiKey.length > 0
      },
      healthCheck: isHealthy,
      timestamp: new Date().toISOString()
    });
  } catch (error: any) {
    console.error('❌ [TaskSync Debug] Health check failed:', error);
    res.status(500).json({
      success: false,
      error: error?.message || 'Unknown error',
      timestamp: new Date().toISOString()
    });
  }
});

// Test sync with sample data
router.post("/api/debug/tasksync/test-sync", async (req, res) => {
  try {
    const { newTaskSyncService } = await import("../services/newTaskSyncService");
    
    // Create test data
    const testData = {
      meetingId: '99999', // Changed to string
      contact: {
        id: 'test-' + Date.now(),
        firstName: 'Test',
        lastName: 'User',
        email: 'test@example.com',
        phone: '+1234567890',
        companyName: 'Test Company',
        ghlContactId: ''
      },
      tasks: [
        {
          id: 'task-1',
          title: 'Test Task 1',
          description: 'This is a test task',
          priority: 'high' as const,
          impactRating: 9,
          effortRating: 3,
          estimatedHours: 2
        }
      ]
    };
    
    console.log('🧪 [TaskSync Debug] Starting test sync with data:', JSON.stringify(testData, null, 2));
    
    // Attempt sync
    const syncResult = await newTaskSyncService.syncContact(testData);
    
    console.log('🧪 [TaskSync Debug] Sync result:', syncResult);
    
    res.json({
      success: true,
      testData,
      syncResult,
      timestamp: new Date().toISOString()
    });
  } catch (error: any) {
    console.error('❌ [TaskSync Debug] Test sync failed:', error);
    res.status(500).json({
      success: false,
      error: error?.message || 'Unknown error',
      details: error?.response?.data || null,
      timestamp: new Date().toISOString()
    });
  }
});

// Test sync with real submission data
router.post("/api/debug/tasksync/real-sync/:token", async (req, res) => {
  try {
    const { token } = req.params;
    
    console.log(`🔍 [TaskSync Debug] Starting real sync test for token: ${token}`);
    
    // Get submission data
    const submission = await db
      .select()
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token))
      .limit(1);
    
    if (submission.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Submission not found',
        timestamp: new Date().toISOString()
      });
    }
    
    const submissionData = submission[0];
    const meetingId = submissionData.meetingId || 0;
    
    console.log(`🔍 [TaskSync Debug] Found submission:`, {
      token,
      meetingId,
      hasKeyTasks: !!submissionData.keyTasks,
      keyTasksCount: submissionData.keyTasks?.length || 0,
      fullName: submissionData.fullName,
      email: submissionData.email
    });
    
    // Use TaskSync service directly
    const { newTaskSyncService } = await import("../services/newTaskSyncService");
    
    // Get GHL contact ID if linked
    const linkedContact = await db
      .select({
        ghlContactId: ghlContacts.ghlContactId,
        firstName: ghlContacts.firstName,
        lastName: ghlContacts.lastName,
        company: ghlContacts.companyName,
      })
      .from(meetingClientLinks)
      .leftJoin(
        ghlContacts,
        eq(meetingClientLinks.ghlContactId, ghlContacts.id),
      )
      .where(eq(meetingClientLinks.meetingId, meetingId))
      .orderBy(desc(meetingClientLinks.confidenceScore))
      .limit(1);
    
    // Prepare contact data
    const firstName = linkedContact[0]?.firstName || submissionData.fullName?.split(" ")[0] || "";
    const lastName = linkedContact[0]?.lastName || submissionData.fullName?.split(" ").slice(1).join(" ") || "";
    
    const syncData = {
      meetingId: meetingId.toString(), // Convert to string
      contact: {
        id: `workflow-${token}-${Date.now()}`,
        ghlContactId: linkedContact[0]?.ghlContactId || "",
        firstName: firstName,
        lastName: lastName,
        email: submissionData.email || "",
        phone: submissionData.mobile || "",
        companyName: linkedContact[0]?.company || submissionData.companyName || "",
      },
      tasks: [],
    };
    
    // Prepare tasks from keyTasks array
    if (submissionData.keyTasks && Array.isArray(submissionData.keyTasks)) {
      syncData.tasks = submissionData.keyTasks.map((task: any, index: number) => ({
        id: `task-${index + 1}`,
        title: task.task || task.title || "Untitled Task",
        description: task.explanation || task.description || "",
        priority: "medium" as const,
        impactRating: 8,
        effortRating: 3,
        estimatedHours: 2,
      }));
    }
    
    // Attempt sync
    console.log(`🚀 [TaskSync Debug] Syncing with data:`, JSON.stringify(syncData, null, 2));
    const syncResult = await newTaskSyncService.syncContact(syncData);
    
    console.log(`🎯 [TaskSync Debug] Sync result:`, syncResult);
    
    res.json({
      success: true,
      submission: {
        token,
        meetingId,
        fullName: submissionData.fullName,
        email: submissionData.email,
        keyTasksCount: submissionData.keyTasks?.length || 0
      },
      syncResult,
      timestamp: new Date().toISOString()
    });
  } catch (error: any) {
    console.error('❌ [TaskSync Debug] Real sync failed:', error);
    res.status(500).json({
      success: false,
      error: error?.message || 'Unknown error',
      details: error?.response?.data || null,
      timestamp: new Date().toISOString()
    });
  }
});

export default router;