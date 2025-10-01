import { db } from '../db';
import { syncHistory, syncSchedule, type InsertSyncHistory, type InsertSyncSchedule } from '../../shared/schema';
import { eq, and, lt } from 'drizzle-orm';
import { ZoomService } from './zoomService';
import { GHLService } from './ghlService';
import { meetingCleanupService } from './meetingCleanupService';
import { dbHealthChecker } from '../utils/dbHealthCheck';
import { globalSyncProgressTracker } from './syncProgressTracker';
import { storage } from '../storage';
import { getNextScheduledTime, shouldSyncRun, SCHEDULE_CONFIG } from './scheduleUtils';
// Auto-matching service import disabled for performance

interface SyncResult {
  success: boolean;
  itemsProcessed: number;
  itemsAdded: number;
  itemsUpdated: number;
  itemsSkipped: number;
  duration: number;
  errorMessage?: string;
}

export class SyncScheduler {
  private intervals: Map<string, NodeJS.Timeout> = new Map();
  private runningSync: Set<string> = new Set();

  constructor() {
    // Initialize schedules with a delay to ensure database is ready
    setTimeout(() => {
      this.initializeSchedules().catch(error => {
        console.error('Failed to initialize sync schedules:', error);
      });
    }, 2000);
  }

  private async initializeSchedules(): Promise<void> {
    // Set up default schedules if they don't exist
    await this.ensureDefaultSchedules();
    
    // Load existing schedules and start intervals
    const schedules = await db.select().from(syncSchedule).where(eq(syncSchedule.isActive, true));
    
    for (const schedule of schedules) {
      this.startSchedule(schedule);
    }
    
    // Delay initial cleanup to avoid blocking server startup
    // This gives the server time to start listening on port 5000
    setTimeout(async () => {
      console.log('🧹 Running initial meeting cleanup (delayed for server startup)...');
      try {
        await meetingCleanupService.runCleanup();
        console.log('✅ Initial meeting cleanup completed');
      } catch (error) {
        console.error('❌ Initial meeting cleanup failed:', error);
      }
    }, 30000); // Wait 30 seconds after server starts
    
    // Schedule periodic cleanup every 6 hours
    setInterval(async () => {
      console.log('🧹 Running scheduled meeting cleanup...');
      await meetingCleanupService.runCleanup();
    }, 6 * 60 * 60 * 1000);
    
    
  }

  private async ensureDefaultSchedules(): Promise<void> {
    try {
      // Import users schema properly
      const { users } = await import('../../shared/schema');
      const userList = await db.select().from(users).limit(1);
      
      if (userList.length === 0) {
        
        return;
      }
      
      const userId = userList[0].id;
      
      // Check if schedules exist for this user
      const existingSchedules = await db.select().from(syncSchedule).where(eq(syncSchedule.userId, userId));
      
      const defaults: InsertSyncSchedule[] = [
        {
          userId,
          syncType: 'zoom',
          intervalMinutes: SCHEDULE_CONFIG.zoom.intervalMinutes,
          isActive: true,
          nextRunAt: getNextScheduledTime('zoom'), // Next scheduled time based on fixed schedule
        },
        {
          userId,
          syncType: 'ghl',
          intervalMinutes: SCHEDULE_CONFIG.ghl.intervalMinutes,
          isActive: true,
          nextRunAt: getNextScheduledTime('ghl'), // Next scheduled time based on fixed schedule
        },
        {
          userId,
          syncType: 'tasksync',
          intervalMinutes: SCHEDULE_CONFIG.tasksync.intervalMinutes,
          isActive: true,
          nextRunAt: getNextScheduledTime('tasksync'), // Next scheduled time based on fixed schedule
        },
      ];

      for (const defaultSchedule of defaults) {
        const existing = existingSchedules.find(
          s => s.syncType === defaultSchedule.syncType
        );
        
        if (!existing) {
          await db.insert(syncSchedule).values(defaultSchedule);
          
        }
      }
    } catch (error) {
      
    }
  }

  private startSchedule(schedule: typeof syncSchedule.$inferSelect): void {
    const key = `${schedule.userId}-${schedule.syncType}`;
    
    // Clear existing interval if any
    if (this.intervals.has(key)) {
      clearInterval(this.intervals.get(key)!);
    }

    // Check if sync is overdue and run with delay to avoid blocking server startup
    const now = new Date();
    if (schedule.nextRunAt && schedule.nextRunAt <= now) {
      console.log(`⏰ Sync for ${schedule.syncType} is overdue, scheduling to run in 45 seconds...`);
      // Delay overdue syncs to give server time to start properly
      setTimeout(() => {
        console.log(`🔄 Running overdue ${schedule.syncType} sync for user ${schedule.userId}`);
        this.executeSync(schedule.userId, schedule.syncType as 'zoom' | 'ghl' | 'tasksync', 'scheduled')
          .catch(error => {
            console.error('Background sync error:', error);
          });
      }, 45000); // Wait 45 seconds before running overdue syncs
    }

    // Set up the scheduled sync interval
    const interval = setInterval(async () => {
      await this.executeSync(schedule.userId, schedule.syncType as 'zoom' | 'ghl' | 'tasksync', 'scheduled');
    }, schedule.intervalMinutes * 60 * 1000);

    // Store the interval
    this.intervals.set(key, interval);
    
  }

  async executeSync(userId: number, syncType: 'zoom' | 'ghl' | 'tasksync', triggerType: 'manual' | 'scheduled' | 'startup' | 'auto'): Promise<SyncResult> {
    const syncKey = `${userId}-${syncType}`;
    
    // Check database health before starting sync
    const dbHealthy = await dbHealthChecker.checkHealth();
    if (!dbHealthy) {
      
      return {
        success: false,
        itemsProcessed: 0,
        itemsAdded: 0,
        itemsUpdated: 0,
        itemsSkipped: 0,
        duration: 0,
        errorMessage: 'Database connection unavailable'
      };
    }
    
    // Prevent concurrent syncs of the same type
    if (this.runningSync.has(syncKey)) {
      
      return {
        success: false,
        itemsProcessed: 0,
        itemsAdded: 0,
        itemsUpdated: 0,
        itemsSkipped: 0,
        duration: 0,
        errorMessage: 'Sync already in progress'
      };
    }

    const startTime = Date.now();
    this.runningSync.add(syncKey);

    // Create sync history record
    const [historyRecord] = await db.insert(syncHistory).values({
      userId: userId || 1, // Use provided userId or fallback to system user
      syncType,
      status: 'running',
      triggerType,
    }).returning();

    

    // Start progress tracking
    globalSyncProgressTracker.startTracking(userId, syncType as 'zoom' | 'ghl');

    try {
      let result: SyncResult;

      // Add timeout protection to prevent stuck syncs
      const SYNC_TIMEOUT = 30 * 60 * 1000; // 30 minutes timeout
      
      const syncPromise = syncType === 'zoom' 
        ? this.executeZoomSync(userId)
        : syncType === 'ghl'
        ? this.executeGHLSync(userId)
        : syncType === 'tasksync'
        ? this.executeTaskSyncSync(userId)
        : Promise.reject(new Error(`Unknown sync type: ${syncType}`));

      // Create timeout promise
      const timeoutPromise = new Promise<SyncResult>((_, reject) => {
        setTimeout(() => {
          reject(new Error(`${syncType} sync timed out after ${SYNC_TIMEOUT / 1000 / 60} minutes`));
        }, SYNC_TIMEOUT);
      });

      // Race between sync completion and timeout
      result = await Promise.race([syncPromise, timeoutPromise]);

      const duration = Math.floor((Date.now() - startTime) / 1000);

      // Update sync history with results
      await db.update(syncHistory)
        .set({
          status: result.success ? 'completed' : 'failed',
          itemsProcessed: result.itemsProcessed,
          itemsAdded: result.itemsAdded,
          itemsUpdated: result.itemsUpdated,
          itemsSkipped: result.itemsSkipped,
          errorMessage: result.errorMessage,
          completedAt: new Date(),
          duration,
        })
        .where(eq(syncHistory.id, historyRecord.id));

      // Update schedule's last run time and calculate next run based on the actual interval
      const scheduleRecord = await db.select()
        .from(syncSchedule)
        .where(and(
          eq(syncSchedule.userId, userId),
          eq(syncSchedule.syncType, syncType)
        ))
        .limit(1);
      
      const intervalMinutes = scheduleRecord.length > 0 ? scheduleRecord[0].intervalMinutes : (syncType === 'zoom' ? 15 : 30);
      
      const updateData: any = {
        lastRunAt: new Date(),
        nextRunAt: new Date(Date.now() + intervalMinutes * 60 * 1000),
        updatedAt: new Date(),
      };
      
      // Update last sync timestamp if the sync was successful
      if (result.success) {
        updateData.lastSyncTimestamp = new Date();
      }
      
      await db.update(syncSchedule)
        .set(updateData)
        .where(and(
          eq(syncSchedule.userId, userId),
          eq(syncSchedule.syncType, syncType)
        ));

      result.duration = duration;
      
      
      
      // Complete progress tracking
      globalSyncProgressTracker.completeTracking(userId, syncType as 'zoom' | 'ghl', result.success, 
        `Sync completed: ${result.itemsAdded} added, ${result.itemsUpdated} updated`);
      
      return result;

    } catch (error) {
      const duration = Math.floor((Date.now() - startTime) / 1000);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      // Enhanced error logging for debugging
      console.error(`❌ ${syncType} sync failed for user ${userId}:`, {
        error: errorMessage,
        duration: `${duration}s`,
        triggerType,
        timestamp: new Date().toISOString()
      });

      // Check if this was a timeout error
      const isTimeout = errorMessage.includes('timed out');
      const finalErrorMessage = isTimeout 
        ? `${errorMessage} - Process automatically terminated to prevent system issues`
        : errorMessage;

      // Update sync history with error
      await db.update(syncHistory)
        .set({
          status: 'failed',
          errorMessage: finalErrorMessage,
          completedAt: new Date(),
          duration,
        })
        .where(eq(syncHistory.id, historyRecord.id));

      // Log timeout specifically for monitoring
      if (isTimeout) {
        
        globalSyncProgressTracker.addAlert({
          userId,
          syncType: syncType as 'zoom' | 'ghl',
          severity: 'critical',
          title: `${syncType.toUpperCase()} Sync Timeout`,
          message: `Sync timed out after 30 minutes and was automatically terminated`
        });
      }

      // Complete progress tracking with failure
      globalSyncProgressTracker.completeTracking(userId, syncType as 'zoom' | 'ghl', false, finalErrorMessage);

      return {
        success: false,
        itemsProcessed: 0,
        itemsAdded: 0,
        itemsUpdated: 0,
        itemsSkipped: 0,
        duration,
        errorMessage: finalErrorMessage,
      };
    } finally {
      // Always clean up running sync tracking
      this.runningSync.delete(syncKey);
      
    }
  }

  private async executeZoomSync(userId: number): Promise<SyncResult> {
    const zoomService = new ZoomService();
    
    try {
      // Get last sync timestamp for incremental sync
      const scheduleRecord = await db.select()
        .from(syncSchedule)
        .where(and(
          eq(syncSchedule.userId, userId),
          eq(syncSchedule.syncType, 'zoom')
        ))
        .limit(1);
      
      const lastSyncTimestamp = scheduleRecord[0]?.lastSyncTimestamp;
      
      
      
      // Get Zoom credentials from environment
      const accountId = process.env.ZOOM_ACCOUNT_ID;
      const clientId = process.env.ZOOM_CLIENT_ID;
      const clientSecret = process.env.ZOOM_CLIENT_SECRET;
      
      if (!accountId || !clientId || !clientSecret) {
        throw new Error('Zoom credentials not configured');
      }
      
      // Get access token
      const accessToken = await zoomService.getAccessToken(accountId, clientId, clientSecret);
      
      // Get all users in the Zoom account
      const zoomUsers = await zoomService.getUsers(accessToken);
      
      
      let totalItemsAdded = 0;
      let totalItemsUpdated = 0;
      let totalItemsSkipped = 0;
      let totalMeetingsFound = 0;
      
      // Enhanced date range logic to prevent gaps in meeting capture
      let fromDate: string;
      let toDate: string;
      
      if (lastSyncTimestamp) {
        // For incremental sync, always ensure minimum 14-day lookback to catch delayed meetings
        const minLookbackDays = 14;
        const minDate = new Date(Date.now() - minLookbackDays * 24 * 60 * 60 * 1000);
        const syncDate = new Date(lastSyncTimestamp);
        
        // CRITICAL FIX: Use the EARLIER date (further back in time) to ensure no gaps
        fromDate = (syncDate < minDate ? syncDate : minDate).toISOString().split('T')[0];
        
        
      } else {
        // Full sync: get last 45 days for comprehensive coverage
        fromDate = new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
        
      }
      
      // Always set explicit end date for API reliability
      toDate = new Date().toISOString().split('T')[0];
      
      
      // Sync meetings from each Zoom user
      for (const zoomUser of zoomUsers) {
        try {
          
          
          // Get meetings for this specific user with enhanced pagination
          const userMeetings = await zoomService.getMeetingsForUser(accessToken, zoomUser.id, fromDate, toDate);
          totalMeetingsFound += userMeetings.length;
          
          
          
          // Process meetings for this user
          for (const meeting of userMeetings) {
            try {
              
              
              // Check if meeting already exists
              const existingMeeting = await storage.getMeetingByZoomId(meeting.id.toString());
              
              const meetingData = {
                userId: userId,
                zoomUserId: zoomUser.id,
                zoomAccountId: accountId,
                zoomMeetingId: meeting.id.toString(),
                title: meeting.topic,
                startTime: new Date(meeting.start_time),
                duration: meeting.duration,
                status: 'completed' as const,
                participants: meeting.participants?.map(p => ({
                  name: p.name,
                  email: p.user_email || undefined
                })) || []
              };
              
              if (existingMeeting) {
                // Update existing meeting with source user info
                await storage.updateMeeting(existingMeeting.id, meetingData);
                totalItemsUpdated++;
                
                
                // 🆕 Check for missing transcript in existing meeting
                const existingTranscript = await storage.getTranscriptByMeetingId(existingMeeting.id);
                if (!existingTranscript) {
                  
                  this.processTranscriptAsync(existingMeeting.id, meeting.id.toString(), accessToken, zoomService);
                }
              } else {
                // Create new meeting with source user info
                const newMeeting = await storage.createMeeting(meetingData);
                totalItemsAdded++;
                
                
                // 🆕 Process transcript for new meeting
                if (newMeeting) {
                  
                  this.processTranscriptAsync(newMeeting.id, meeting.id.toString(), accessToken, zoomService);
                }
              }
            } catch (error) {
              
              totalItemsSkipped++;
            }
          }
        } catch (error) {
          
          // Continue with other users
        }
      }
      
      
      
      return {
        success: true,
        itemsProcessed: totalMeetingsFound,
        itemsAdded: totalItemsAdded,
        itemsUpdated: totalItemsUpdated,
        itemsSkipped: totalItemsSkipped,
        duration: 0, // Will be set by caller
      };
    } catch (error) {
      throw error;
    }
  }

  // 🆕 Async transcript processing method
  private async processTranscriptAsync(meetingId: number, zoomMeetingId: string, accessToken: string, zoomService: any) {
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

        // Trigger automation for TradieVA sessions
        const { ZoomAutomationIntegration } = await import('./zoomAutomationIntegration');
        await ZoomAutomationIntegration.onTranscriptDownloaded(
          meetingId,
          parsedTranscript
        );

        // Update meeting status
        await storage.updateMeeting(meetingId, { status: 'completed' });
        
      } else {
        
        await storage.updateMeeting(meetingId, { status: 'failed' });
      }
    } catch (error) {
      
      await storage.updateMeeting(meetingId, { status: 'failed' });
    }
  }

  private async executeTaskSyncSync(userId: number): Promise<SyncResult> {
    const { newTaskSyncScheduler } = await import('./newTaskSyncScheduler');
    
    try {
      const result = await newTaskSyncScheduler.performScheduledSync();
      
      return {
        success: result.success,
        itemsProcessed: result.contactsSynced + result.tasksSynced,
        itemsAdded: result.tasksSynced,
        itemsUpdated: result.contactsSynced,
        itemsSkipped: 0,
        duration: 0, // Will be set by caller
        errorMessage: result.errors.length > 0 ? result.errors.join('; ') : undefined
      };
    } catch (error) {
      console.error('[TaskSync] Sync execution failed:', error);
      return {
        success: false,
        itemsProcessed: 0,
        itemsAdded: 0,
        itemsUpdated: 0,
        itemsSkipped: 0,
        duration: 0,
        errorMessage: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  private async executeGHLSync(userId: number): Promise<SyncResult> {
    const ghlService = new GHLService();
    
    try {
      // Get last sync timestamp for incremental sync
      const scheduleRecord = await db.select()
        .from(syncSchedule)
        .where(and(
          eq(syncSchedule.userId, userId),
          eq(syncSchedule.syncType, 'ghl')
        ))
        .limit(1);
      
      const lastSyncTimestamp = scheduleRecord[0]?.lastSyncTimestamp;
      
      
      
      let totalProcessed = 0;
      let totalAdded = 0;
      let totalUpdated = 0;
      
      // Step 1: Sync GHL contacts with incremental option
      
      const contactResult = await ghlService.syncContacts({
        maxContacts: lastSyncTimestamp ? 500 : 2000, // Limit for incremental syncs
        since: lastSyncTimestamp || undefined
      });
      
      totalProcessed += contactResult.totalProcessed || 0;
      totalAdded += contactResult.contactsSynced || 0;
      totalUpdated += contactResult.contactsUpdated || 0;
      
      
      
      // Step 2: Sync GHL opportunities 
      
      const opportunityResult = await ghlService.syncOpportunities({
        maxOpportunities: lastSyncTimestamp ? 1000 : 5000 // Higher limit for opportunities
      });
      
      totalProcessed += opportunityResult.totalProcessed || 0;
      totalAdded += opportunityResult.opportunitiesSynced || 0;
      totalUpdated += opportunityResult.opportunitiesUpdated || 0;
      
      
      
      // Auto-matching runs separately via dedicated service
      // const autoMatcher = new AutoMatcherService();
      // const matchResult = await autoMatcher.runComprehensiveMatching();
      
      return {
        success: contactResult.success && opportunityResult.success,
        itemsProcessed: totalProcessed,
        itemsAdded: totalAdded,
        itemsUpdated: totalUpdated,
        itemsSkipped: 0,
        duration: 0, // Will be set by caller
      };
    } catch (error) {
      throw error;
    }
  }

  async getSyncHistory(userId: number, limit = 50): Promise<typeof syncHistory.$inferSelect[]> {
    const { desc } = await import('drizzle-orm');
    return await db.select()
      .from(syncHistory)
      .where(eq(syncHistory.userId, userId))
      .orderBy(desc(syncHistory.startedAt)) // Most recent first
      .limit(limit);
  }

  async getSyncSchedules(userId: number): Promise<typeof syncSchedule.$inferSelect[]> {
    return await db.select()
      .from(syncSchedule)
      .where(eq(syncSchedule.userId, userId));
  }

  async updateSchedule(
    userId: number, 
    syncType: 'zoom' | 'ghl', 
    intervalMinutes: number, 
    isActive: boolean
  ): Promise<void> {
    await db.update(syncSchedule)
      .set({
        intervalMinutes,
        isActive,
        nextRunAt: isActive ? new Date(Date.now() + intervalMinutes * 60 * 1000) : null,
        updatedAt: new Date(),
      })
      .where(and(
        eq(syncSchedule.userId, userId),
        eq(syncSchedule.syncType, syncType)
      ));

    // Restart the interval with new timing
    if (isActive) {
      const updatedSchedule = await db.select()
        .from(syncSchedule)
        .where(and(
          eq(syncSchedule.userId, userId),
          eq(syncSchedule.syncType, syncType)
        ))
        .limit(1);
      
      if (updatedSchedule.length > 0) {
        this.startSchedule(updatedSchedule[0]);
      }
    } else {
      // Stop the schedule
      const key = `${userId}-${syncType}`;
      if (this.intervals.has(key)) {
        clearInterval(this.intervals.get(key)!);
        this.intervals.delete(key);
      }
    }
  }

  async getNextSyncTimes(userId: number): Promise<{
    zoom?: Date;
    ghl?: Date;
  }> {
    const schedules = await db.select()
      .from(syncSchedule)
      .where(and(
        eq(syncSchedule.userId, userId),
        eq(syncSchedule.isActive, true)
      ));

    const result: { zoom?: Date; ghl?: Date } = {};
    
    for (const schedule of schedules) {
      if (schedule.nextRunAt) {
        result[schedule.syncType as 'zoom' | 'ghl'] = schedule.nextRunAt;
      }
    }

    return result;
  }

  // Manual sync trigger
  async triggerManualSync(userId: number, syncType: string): Promise<SyncResult> {
    if (syncType !== 'zoom' && syncType !== 'ghl' && syncType !== 'tasksync') {
      throw new Error(`Invalid sync type: ${syncType}`);
    }
    return await this.executeSync(userId, syncType as 'zoom' | 'ghl' | 'tasksync', 'manual');
  }

  // Get currently running syncs for a user
  getRunningSyncs(userId: number): Array<{
    userId: number;
    syncType: 'zoom' | 'ghl';
    status: 'running';
    startedAt: Date;
  }> {
    const runningSyncs: Array<{
      userId: number;
      syncType: 'zoom' | 'ghl';
      status: 'running';
      startedAt: Date;
    }> = [];

    // Check both sync types for this user
    ['zoom', 'ghl'].forEach(syncType => {
      const syncKey = `${userId}-${syncType}`;
      if (this.runningSync.has(syncKey)) {
        // Get progress info to get start time
        const progress = globalSyncProgressTracker.getProgress(userId, syncType as 'zoom' | 'ghl');
        runningSyncs.push({
          userId,
          syncType: syncType as 'zoom' | 'ghl',
          status: 'running',
          startedAt: progress?.timestamp || new Date()
        });
      }
    });

    return runningSyncs;
  }

  // Get all currently running syncs across all users
  getAllRunningSyncs(): Array<{
    userId: number;
    syncType: 'zoom' | 'ghl';
    status: 'running';
    startedAt: Date;
  }> {
    const runningSyncs: Array<{
      userId: number;
      syncType: 'zoom' | 'ghl';
      status: 'running';
      startedAt: Date;
    }> = [];

    // Parse all running sync keys
    this.runningSync.forEach(syncKey => {
      const [userIdStr, syncType] = syncKey.split('-');
      const userId = parseInt(userIdStr);
      
      if (!isNaN(userId) && ['zoom', 'ghl'].includes(syncType)) {
        // Get progress info to get start time
        const progress = globalSyncProgressTracker.getProgress(userId, syncType as 'zoom' | 'ghl');
        runningSyncs.push({
          userId,
          syncType: syncType as 'zoom' | 'ghl',
          status: 'running',
          startedAt: progress?.timestamp || new Date()
        });
      }
    });

    return runningSyncs;
  }

  // Cleanup method
  destroy(): void {
    this.intervals.forEach((interval) => {
      clearInterval(interval);
    });
    this.intervals.clear();
    this.runningSync.clear();
  }
}

// Global sync scheduler instance
export const globalSyncScheduler = new SyncScheduler();