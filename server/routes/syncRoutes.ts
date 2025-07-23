import { Router } from 'express';
import { globalSyncScheduler } from '../services/syncScheduler';
import { db } from '../db';

const router = Router();

// Get sync history for the authenticated user
router.get('/history', async (req, res) => {
  try {
    // Get the first user from database (authenticated user)
    const { users } = await import('../../shared/schema');
    const userList = await db.select().from(users).limit(1);
    const userId = userList.length > 0 ? userList[0].id : 1;
    const limit = parseInt(req.query.limit as string) || 50;
    
    const history = await globalSyncScheduler.getSyncHistory(userId, limit);
    
    res.json({
      history,
      total: history.length
    });
  } catch (error) {
    console.error('Error fetching sync history:', error);
    res.status(500).json({ 
      error: 'Failed to fetch sync history',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Get sync schedules for the authenticated user
router.get('/schedules', async (req, res) => {
  try {
    // Get the first user from database (authenticated user)
    const { users } = await import('../../shared/schema');
    const userList = await db.select().from(users).limit(1);
    const userId = userList.length > 0 ? userList[0].id : 1;
    
    const schedules = await globalSyncScheduler.getSyncSchedules(userId);
    const nextSyncTimes = await globalSyncScheduler.getNextSyncTimes(userId);
    
    res.json({
      schedules,
      nextSyncTimes
    });
  } catch (error) {
    console.error('Error fetching sync schedules:', error);
    res.status(500).json({ 
      error: 'Failed to fetch sync schedules',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Update sync schedule settings
router.put('/schedules/:syncType', async (req, res) => {
  try {
    // Get the first user from database (authenticated user)
    const { users } = await import('../../shared/schema');
    const userList = await db.select().from(users).limit(1);
    const userId = userList.length > 0 ? userList[0].id : 1;
    const { syncType } = req.params;
    const { intervalMinutes, isActive } = req.body;
    
    if (!['zoom', 'ghl'].includes(syncType)) {
      return res.status(400).json({ error: 'Invalid sync type' });
    }
    
    if (typeof intervalMinutes !== 'number' || intervalMinutes < 5) {
      return res.status(400).json({ error: 'Interval must be at least 5 minutes' });
    }
    
    await globalSyncScheduler.updateSchedule(
      userId, 
      syncType as 'zoom' | 'ghl', 
      intervalMinutes, 
      isActive
    );
    
    res.json({ 
      message: `${syncType} sync schedule updated successfully`,
      syncType,
      intervalMinutes,
      isActive
    });
  } catch (error) {
    console.error('Error updating sync schedule:', error);
    res.status(500).json({ 
      error: 'Failed to update sync schedule',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Trigger manual sync
router.post('/trigger/:syncType', async (req, res) => {
  try {
    // Get the first user from database (authenticated user)
    const { users } = await import('../../shared/schema');
    const userList = await db.select().from(users).limit(1);
    const userId = userList.length > 0 ? userList[0].id : 1;
    const { syncType } = req.params;
    
    if (!['zoom', 'ghl'].includes(syncType)) {
      return res.status(400).json({ error: 'Invalid sync type' });
    }
    
    console.log(`🚀 Manual ${syncType} sync triggered by user ${userId}`);
    
    // Start the sync asynchronously and return immediately
    const syncPromise = globalSyncScheduler.triggerManualSync(userId, syncType as 'zoom' | 'ghl');
    
    res.json({ 
      message: `${syncType} sync started`,
      syncType,
      triggerType: 'manual',
      startedAt: new Date().toISOString()
    });
    
    // Let the sync run in the background
    syncPromise.then(result => {
      console.log(`✅ Manual ${syncType} sync completed for user ${userId}:`, result);
    }).catch(error => {
      console.error(`❌ Manual ${syncType} sync failed for user ${userId}:`, error);
    });
    
  } catch (error) {
    console.error('Error triggering manual sync:', error);
    res.status(500).json({ 
      error: 'Failed to trigger sync',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Get sync status (what's currently running)
router.get('/status', async (req, res) => {
  try {
    // Get the first user from database (authenticated user)
    const { users } = await import('../../shared/schema');
    const userList = await db.select().from(users).limit(1);
    const userId = userList.length > 0 ? userList[0].id : 1;
    
    // Get recent history to show current status
    const recentHistory = await globalSyncScheduler.getSyncHistory(userId, 10);
    const nextSyncTimes = await globalSyncScheduler.getNextSyncTimes(userId);
    
    // Check for running syncs
    const runningSyncs = recentHistory.filter(h => h.status === 'running');
    
    // Get last completed syncs
    const lastZoomSync = recentHistory
      .filter(h => h.syncType === 'zoom' && h.status === 'completed')
      .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())[0];
      
    const lastGhlSync = recentHistory
      .filter(h => h.syncType === 'ghl' && h.status === 'completed')
      .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())[0];
    
    res.json({
      runningSyncs,
      lastCompletedSyncs: {
        zoom: lastZoomSync || null,
        ghl: lastGhlSync || null
      },
      nextSyncTimes,
      currentTime: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error fetching sync status:', error);
    res.status(500).json({ 
      error: 'Failed to fetch sync status',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Get sync statistics
router.get('/stats', async (req, res) => {
  try {
    // Get the first user from database (authenticated user)
    const { users } = await import('../../shared/schema');
    const userList = await db.select().from(users).limit(1);
    const userId = userList.length > 0 ? userList[0].id : 1;
    const days = parseInt(req.query.days as string) || 7;
    
    const history = await globalSyncScheduler.getSyncHistory(userId, 1000); // Get more records for stats
    
    // Filter by date range
    const cutoffDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const recentHistory = history.filter(h => new Date(h.startedAt) > cutoffDate);
    
    // Calculate statistics
    const zoomStats = recentHistory.filter(h => h.syncType === 'zoom');
    const ghlStats = recentHistory.filter(h => h.syncType === 'ghl');
    
    const calculateStats = (records: typeof history) => ({
      totalRuns: records.length,
      successfulRuns: records.filter(r => r.status === 'completed').length,
      failedRuns: records.filter(r => r.status === 'failed').length,
      totalItemsProcessed: records.reduce((sum, r) => sum + (r.itemsProcessed || 0), 0),
      totalItemsAdded: records.reduce((sum, r) => sum + (r.itemsAdded || 0), 0),
      totalItemsUpdated: records.reduce((sum, r) => sum + (r.itemsUpdated || 0), 0),
      averageDuration: records.length > 0 
        ? Math.round(records.reduce((sum, r) => sum + (r.duration || 0), 0) / records.length)
        : 0,
      successRate: records.length > 0 
        ? Math.round((records.filter(r => r.status === 'completed').length / records.length) * 100)
        : 0
    });
    
    res.json({
      period: `${days} days`,
      zoom: calculateStats(zoomStats),
      ghl: calculateStats(ghlStats),
      overall: calculateStats(recentHistory)
    });
  } catch (error) {
    console.error('Error fetching sync statistics:', error);
    res.status(500).json({ 
      error: 'Failed to fetch sync statistics',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export default router;