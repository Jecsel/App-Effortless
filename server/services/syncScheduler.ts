import { db } from '../db';
import { syncHistory, syncSchedule, type InsertSyncHistory, type InsertSyncSchedule } from '../../shared/schema';
import { eq, and, lt } from 'drizzle-orm';
import { ZoomService } from './zoomService';
import { GHLService } from './ghlService';
import { dbHealthChecker } from '../utils/dbHealthCheck';
// import { AutoMatcherService } from './autoMatcher'; // TODO: Fix import path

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
    console.log('🔄 Initializing sync schedules...');
    
    // Set up default schedules if they don't exist
    await this.ensureDefaultSchedules();
    
    // Load existing schedules and start intervals
    const schedules = await db.select().from(syncSchedule).where(eq(syncSchedule.isActive, true));
    
    for (const schedule of schedules) {
      this.startSchedule(schedule);
    }
    
    console.log(`✅ Initialized ${schedules.length} sync schedules`);
  }

  private async ensureDefaultSchedules(): Promise<void> {
    try {
      // Import users schema properly
      const { users } = await import('../../shared/schema');
      const userList = await db.select().from(users).limit(1);
      
      if (userList.length === 0) {
        console.log('⚠️ No users found, skipping sync schedule initialization');
        return;
      }
      
      const userId = userList[0].id;
      
      // Check if schedules exist for this user
      const existingSchedules = await db.select().from(syncSchedule).where(eq(syncSchedule.userId, userId));
      
      const defaults: InsertSyncSchedule[] = [
        {
          userId,
          syncType: 'zoom',
          intervalMinutes: 15,
          isActive: true,
          nextRunAt: new Date(Date.now() + 15 * 60 * 1000), // 15 minutes from now
        },
        {
          userId,
          syncType: 'ghl',
          intervalMinutes: 30,
          isActive: true,
          nextRunAt: new Date(Date.now() + 30 * 60 * 1000), // 30 minutes from now
        },
      ];

      for (const defaultSchedule of defaults) {
        const existing = existingSchedules.find(
          s => s.syncType === defaultSchedule.syncType
        );
        
        if (!existing) {
          await db.insert(syncSchedule).values(defaultSchedule);
          console.log(`📅 Created default ${defaultSchedule.syncType} schedule for user ${userId}`);
        }
      }
    } catch (error) {
      console.error('Error ensuring default schedules:', error);
    }
  }

  private startSchedule(schedule: typeof syncSchedule.$inferSelect): void {
    const key = `${schedule.userId}-${schedule.syncType}`;
    
    // Clear existing interval if any
    if (this.intervals.has(key)) {
      clearInterval(this.intervals.get(key)!);
    }

    // Check if sync is overdue and run immediately
    const now = new Date();
    if (schedule.nextRunAt && schedule.nextRunAt <= now) {
      console.log(`🚨 ${schedule.syncType} sync is overdue for user ${schedule.userId}, running immediately`);
      // Run overdue sync immediately but don't await it
      this.executeSync(schedule.userId, schedule.syncType as 'zoom' | 'ghl', 'scheduled')
        .catch(error => console.error(`Failed overdue sync:`, error));
    }

    const interval = setInterval(async () => {
      await this.executeSync(schedule.userId, schedule.syncType as 'zoom' | 'ghl', 'scheduled');
    }, schedule.intervalMinutes * 60 * 1000);

    this.intervals.set(key, interval);
    console.log(`⏰ Started ${schedule.syncType} sync every ${schedule.intervalMinutes} minutes for user ${schedule.userId}`);
  }

  async executeSync(userId: number, syncType: 'zoom' | 'ghl', triggerType: 'manual' | 'scheduled' | 'startup'): Promise<SyncResult> {
    const syncKey = `${userId}-${syncType}`;
    
    // Check database health before starting sync
    const dbHealthy = await dbHealthChecker.checkHealth();
    if (!dbHealthy) {
      console.log(`❌ Database unhealthy, skipping ${syncType} sync for user ${userId}`);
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
      console.log(`⚠️ ${syncType} sync already running for user ${userId}, skipping`);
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
      userId,
      syncType,
      status: 'running',
      triggerType,
    }).returning();

    console.log(`🚀 Starting ${syncType} sync for user ${userId} (${triggerType})`);

    try {
      let result: SyncResult;

      if (syncType === 'zoom') {
        result = await this.executeZoomSync(userId);
      } else if (syncType === 'ghl') {
        result = await this.executeGHLSync(userId);
      } else {
        throw new Error(`Unknown sync type: ${syncType}`);
      }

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
      
      console.log(`✅ ${syncType} sync completed for user ${userId}: ${result.itemsAdded} added, ${result.itemsUpdated} updated, ${result.itemsSkipped} skipped in ${duration}s`);
      
      return result;

    } catch (error) {
      const duration = Math.floor((Date.now() - startTime) / 1000);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';

      // Update sync history with error
      await db.update(syncHistory)
        .set({
          status: 'failed',
          errorMessage,
          completedAt: new Date(),
          duration,
        })
        .where(eq(syncHistory.id, historyRecord.id));

      console.error(`❌ ${syncType} sync failed for user ${userId}:`, errorMessage);

      return {
        success: false,
        itemsProcessed: 0,
        itemsAdded: 0,
        itemsUpdated: 0,
        itemsSkipped: 0,
        duration,
        errorMessage,
      };
    } finally {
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
      
      console.log(`📹 Starting ${lastSyncTimestamp ? 'incremental' : 'full'} Zoom sync for user ${userId}${lastSyncTimestamp ? ` since ${lastSyncTimestamp.toISOString()}` : ''}`);
      
      // Get Zoom credentials from environment
      const accountId = process.env.ZOOM_ACCOUNT_ID;
      const clientId = process.env.ZOOM_CLIENT_ID;
      const clientSecret = process.env.ZOOM_CLIENT_SECRET;
      
      if (!accountId || !clientId || !clientSecret) {
        throw new Error('Zoom credentials not configured');
      }
      
      // Get access token and fetch meetings
      const accessToken = await zoomService.getAccessToken(accountId, clientId, clientSecret);
      
      // For incremental sync, only fetch meetings from last sync date
      const fromDate = lastSyncTimestamp ? lastSyncTimestamp.toISOString().split('T')[0] : undefined;
      const meetings = await zoomService.getMeetings(accessToken, fromDate);
      
      console.log(`📹 Found ${meetings.length} ${lastSyncTimestamp ? 'new/updated' : ''} meetings from Zoom`);
      
      // TODO: Process and store meetings in database
      // For now, return basic metrics
      return {
        success: true,
        itemsProcessed: meetings.length,
        itemsAdded: 0, // Would track new meetings
        itemsUpdated: 0, // Would track updated meetings
        itemsSkipped: 0,
        duration: 0, // Will be set by caller
      };
    } catch (error) {
      throw error;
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
      
      console.log(`🔄 Starting ${lastSyncTimestamp ? 'incremental' : 'full'} GHL sync for user ${userId}${lastSyncTimestamp ? ` since ${lastSyncTimestamp.toISOString()}` : ''}`);
      
      // Sync GHL contacts with incremental option
      const contactResult = await ghlService.syncContacts({
        maxContacts: lastSyncTimestamp ? 500 : 2000, // Limit for incremental syncs
        since: lastSyncTimestamp || undefined
      });
      
      // TODO: Add auto-matching after contact sync
      // const autoMatcher = new AutoMatcherService();
      // const matchResult = await autoMatcher.runComprehensiveMatching();
      
      return {
        success: contactResult.success,
        itemsProcessed: contactResult.totalProcessed || 0,
        itemsAdded: contactResult.contactsSynced || 0,
        itemsUpdated: contactResult.contactsUpdated || 0,
        itemsSkipped: 0,
        duration: 0, // Will be set by caller
      };
    } catch (error) {
      throw error;
    }
  }

  async getSyncHistory(userId: number, limit = 50): Promise<typeof syncHistory.$inferSelect[]> {
    return await db.select()
      .from(syncHistory)
      .where(eq(syncHistory.userId, userId))
      .orderBy(syncHistory.startedAt)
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
    if (syncType !== 'zoom' && syncType !== 'ghl') {
      throw new Error(`Invalid sync type: ${syncType}`);
    }
    return await this.executeSync(userId, syncType as 'zoom' | 'ghl', 'manual');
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