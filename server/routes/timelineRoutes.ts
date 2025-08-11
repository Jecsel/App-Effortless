import { Router } from 'express';
import { timelineService } from '../services/timelineService';
import { globalSyncScheduler } from '../services/syncScheduler';
import { getNextScheduledTime, SCHEDULE_CONFIG } from '../services/scheduleUtils';

const router = Router();

// Production-safe timeline endpoints (bypass session authentication)
const PRODUCTION_USER_ID = 3; // effortless@processperfect.com.au

/**
 * Get timeline status for today
 */
router.get('/today', async (req: any, res: any) => {
  try {
    const userId = PRODUCTION_USER_ID;
    const today = new Date();
    
    const timelineStatus = await timelineService.getTimelineStatus(today, userId);
    const nextSyncTimes = timelineService.getNextSyncTimes();
    const runningSyncs = await timelineService.getCurrentRunningSyncs(userId);
    
    res.json({
      date: today.toISOString(),
      timeSlots: timelineStatus,
      nextSyncTimes: {
        ghl: nextSyncTimes.ghl.toISOString(),
        zoom: nextSyncTimes.zoom.toISOString()
      },
      runningSyncs,
      scheduleConfig: SCHEDULE_CONFIG
    });
  } catch (error) {
    console.error('Error fetching today timeline:', error);
    res.status(500).json({ 
      error: 'Failed to fetch timeline status',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * Get timeline status for a specific date
 */
router.get('/date/:date', async (req: any, res: any) => {
  try {
    const userId = PRODUCTION_USER_ID;
    const dateParam = req.params.date;
    const date = new Date(dateParam);
    
    if (isNaN(date.getTime())) {
      return res.status(400).json({ error: 'Invalid date format' });
    }
    
    const timelineStatus = await timelineService.getTimelineStatus(date, userId);
    
    res.json({
      date: date.toISOString(),
      timeSlots: timelineStatus,
      scheduleConfig: SCHEDULE_CONFIG
    });
  } catch (error) {
    console.error('Error fetching date timeline:', error);
    res.status(500).json({ 
      error: 'Failed to fetch timeline status',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * Get timeline status for a date range
 */
router.get('/range', async (req: any, res: any) => {
  try {
    const userId = PRODUCTION_USER_ID;
    const { startDate, endDate } = req.query;
    
    if (!startDate || !endDate) {
      return res.status(400).json({ error: 'startDate and endDate query parameters required' });
    }
    
    const start = new Date(startDate as string);
    const end = new Date(endDate as string);
    
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return res.status(400).json({ error: 'Invalid date format' });
    }
    
    const timelineStatus = await timelineService.getTimelineStatusRange(start, end, userId);
    
    res.json({
      startDate: start.toISOString(),
      endDate: end.toISOString(),
      timeSlots: timelineStatus,
      totalSlots: timelineStatus.length,
      scheduleConfig: SCHEDULE_CONFIG
    });
  } catch (error) {
    console.error('Error fetching range timeline:', error);
    res.status(500).json({ 
      error: 'Failed to fetch timeline status range',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * Get sync statistics for the last N days
 */
router.get('/stats/:days', async (req: any, res: any) => {
  try {
    const userId = PRODUCTION_USER_ID;
    const days = parseInt(req.params.days);
    
    if (isNaN(days) || days < 1 || days > 30) {
      return res.status(400).json({ error: 'Days must be a number between 1 and 30' });
    }
    
    const statistics = await timelineService.getSyncStatistics(days, userId);
    
    res.json(statistics);
  } catch (error) {
    console.error('Error fetching sync statistics:', error);
    res.status(500).json({ 
      error: 'Failed to fetch sync statistics',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * Manual sync trigger that respects the fixed schedule
 */
router.post('/trigger/:syncType', async (req: any, res: any) => {
  try {
    const { syncType } = req.params;
    const userId = PRODUCTION_USER_ID;
    
    if (!['zoom', 'ghl'].includes(syncType)) {
      return res.status(400).json({ error: 'Invalid sync type' });
    }
    
    console.log(`🔄 Manual ${syncType} sync triggered for user ${userId} (timeline-based)`);
    
    // Trigger manual sync
    await globalSyncScheduler.triggerManualSync(userId, syncType);
    
    // Calculate next scheduled run time
    const nextScheduled = getNextScheduledTime(syncType as 'ghl' | 'zoom');
    
    res.json({ 
      success: true, 
      message: `${syncType.toUpperCase()} sync triggered successfully`,
      nextScheduledRun: nextScheduled.toISOString(),
      userId,
      triggerType: 'manual'
    });
  } catch (error) {
    console.error(`Error triggering ${req.params.syncType} sync:`, error);
    res.status(500).json({ 
      error: `Failed to trigger ${req.params.syncType} sync`,
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * Get next sync times for both sync types
 */
router.get('/next-sync-times', async (req: any, res: any) => {
  try {
    const nextSyncTimes = timelineService.getNextSyncTimes();
    
    res.json({
      ghl: {
        nextRun: nextSyncTimes.ghl.toISOString(),
        intervalMinutes: SCHEDULE_CONFIG.ghl.intervalMinutes,
        displayName: SCHEDULE_CONFIG.ghl.displayName
      },
      zoom: {
        nextRun: nextSyncTimes.zoom.toISOString(),
        intervalMinutes: SCHEDULE_CONFIG.zoom.intervalMinutes,
        displayName: SCHEDULE_CONFIG.zoom.displayName
      },
      currentTime: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error fetching next sync times:', error);
    res.status(500).json({ 
      error: 'Failed to fetch next sync times',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * Get current running syncs
 */
router.get('/running', async (req: any, res: any) => {
  try {
    const userId = PRODUCTION_USER_ID;
    const runningSyncs = await timelineService.getCurrentRunningSyncs(userId);
    
    res.json({
      runningSyncs,
      count: runningSyncs.length
    });
  } catch (error) {
    console.error('Error fetching running syncs:', error);
    res.status(500).json({ 
      error: 'Failed to fetch running syncs',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export default router;