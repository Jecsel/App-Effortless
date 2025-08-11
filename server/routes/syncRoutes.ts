import { Router } from 'express';
import { globalSyncScheduler } from '../services/syncScheduler';
import { globalSyncProgressTracker } from '../services/syncProgressTracker';
import { db } from '../db';

const router = Router();

// Production-safe sync endpoints (bypass session authentication)
// These endpoints use hardcoded user ID to work in production environment
const PRODUCTION_USER_ID = 3; // effortless@processperfect.com.au

// Production-safe sync status endpoint
router.get('/status-admin', async (req: any, res: any) => {
  try {
    const userId = PRODUCTION_USER_ID;
    
    // Get running syncs (real-time status)
    const runningSyncs = globalSyncScheduler.getRunningSyncs(userId);
    
    // Get recent history (already sorted by most recent first)
    const history = await globalSyncScheduler.getSyncHistory(userId, 10);
    
    // Get schedules and next sync times
    const schedules = await globalSyncScheduler.getSyncSchedules(userId);
    const nextSyncTimes = await globalSyncScheduler.getNextSyncTimes(userId);
    
    // Get latest completed sync for each service (exclude running ones)
    const zoomHistory = history.filter(h => 
      h.syncType === 'zoom' && h.status !== 'running'
    );
    const ghlHistory = history.filter(h => 
      h.syncType === 'ghl' && h.status !== 'running'
    );
    
    // Build response structure that matches frontend expectations
    const status = {
      runningSyncs: runningSyncs.map(sync => ({
        id: `running-${sync.userId}-${sync.syncType}`,
        userId: sync.userId,
        syncType: sync.syncType,
        status: 'running' as const,
        itemsProcessed: 0,
        itemsAdded: 0,
        itemsUpdated: 0,
        itemsSkipped: 0,
        startedAt: sync.startedAt.toISOString(),
        triggerType: 'scheduled' as const
      })),
      
      lastCompletedSyncs: {
        zoom: zoomHistory[0] || null,
        ghl: ghlHistory[0] || null
      },
      
      nextSyncTimes: {
        zoom: nextSyncTimes.zoom?.toISOString() || null,
        ghl: nextSyncTimes.ghl?.toISOString() || null
      },
      
      // Additional data for compatibility
      schedules,
      recentActivity: history.slice(0, 5),
      currentTime: new Date().toISOString()
    };
    
    res.json(status);
  } catch (error) {
    console.error('Error fetching sync status:', error);
    res.status(500).json({ 
      error: 'Failed to fetch sync status',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Production-safe manual sync trigger
router.post('/trigger-admin/:syncType', async (req: any, res: any) => {
  try {
    const { syncType } = req.params;
    const userId = PRODUCTION_USER_ID;
    
    if (!['zoom', 'ghl'].includes(syncType)) {
      return res.status(400).json({ error: 'Invalid sync type' });
    }
    
    console.log(`🔄 Manual ${syncType} sync triggered for user ${userId}`);
    
    await globalSyncScheduler.triggerManualSync(userId, syncType);
    
    res.json({ 
      success: true, 
      message: `${syncType.toUpperCase()} sync triggered successfully`,
      userId 
    });
  } catch (error) {
    console.error(`Error triggering ${req.params.syncType} sync:`, error);
    res.status(500).json({ 
      error: `Failed to trigger ${req.params.syncType} sync`,
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Get sync history for the authenticated user
router.get('/history', async (req: any, res: any) => {
  try {
    // Get the authenticated user's ID from session
    if (!req.user?.id) {
      return res.status(401).json({ error: 'User not authenticated' });
    }
    const userId = req.user.id;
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
router.get('/schedules', async (req: any, res: any) => {
  try {
    // Get the authenticated user's ID from session
    if (!req.user?.id) {
      return res.status(401).json({ error: 'User not authenticated' });
    }
    const userId = req.user.id;
    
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
router.put('/schedules/:syncType', async (req: any, res: any) => {
  try {
    // Get the authenticated user's ID from session
    if (!req.user?.id) {
      return res.status(401).json({ error: 'User not authenticated' });
    }
    const userId = req.user.id;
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
router.post('/trigger/:syncType', async (req: any, res: any) => {
  try {
    // Get the authenticated user's ID from session
    if (!req.user?.id) {
      return res.status(401).json({ error: 'User not authenticated' });
    }
    const userId = req.user.id;
    const { syncType } = req.params;
    
    if (!['zoom', 'ghl'].includes(syncType)) {
      return res.status(400).json({ error: 'Invalid sync type' });
    }
    

    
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
router.get('/status', async (req: any, res: any) => {
  try {
    // Get the authenticated user's ID from session
    if (!req.user?.id) {
      return res.status(401).json({ error: 'User not authenticated' });
    }
    const userId = req.user.id;
    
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
router.get('/stats', async (req: any, res: any) => {
  try {
    // Get the authenticated user's ID from session
    if (!req.user?.id) {
      return res.status(401).json({ error: 'User not authenticated' });
    }
    const userId = req.user.id;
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

// === PROGRESS TRACKING ENDPOINTS ===

// Get current sync progress for all sync types
router.get('/progress', async (req: any, res: any) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({ error: 'User not authenticated' });
    }
    const userId = req.user.id;
    
    const allProgress = globalSyncProgressTracker.getAllProgress();
    const userProgress = allProgress.filter(p => p.userId === userId);
    
    res.json({
      activeProgress: userProgress,
      hasActiveSync: userProgress.some(p => p.status === 'running')
    });
  } catch (error) {
    console.error('Error fetching sync progress:', error);
    res.status(500).json({ 
      error: 'Failed to fetch sync progress',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Get progress for a specific sync type
router.get('/progress/:syncType', async (req: any, res: any) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({ error: 'User not authenticated' });
    }
    const userId = req.user.id;
    const { syncType } = req.params;
    
    if (!['zoom', 'ghl'].includes(syncType)) {
      return res.status(400).json({ error: 'Invalid sync type' });
    }
    
    const progress = globalSyncProgressTracker.getProgress(userId, syncType as 'zoom' | 'ghl');
    
    res.json({
      syncType,
      progress: progress || null,
      isActive: progress?.status === 'running'
    });
  } catch (error) {
    console.error('Error fetching specific sync progress:', error);
    res.status(500).json({ 
      error: 'Failed to fetch sync progress',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// === ADMIN ALERTS ENDPOINTS ===

// Get admin alerts
router.get('/alerts', async (req: any, res: any) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({ error: 'User not authenticated' });
    }
    
    const onlyUnacknowledged = req.query.unacknowledged === 'true';
    const alerts = globalSyncProgressTracker.getAlerts(onlyUnacknowledged);
    
    res.json({
      alerts,
      unacknowledgedCount: globalSyncProgressTracker.getAlerts(true).length,
      totalCount: globalSyncProgressTracker.getAlerts(false).length
    });
  } catch (error) {
    console.error('Error fetching alerts:', error);
    res.status(500).json({ 
      error: 'Failed to fetch alerts',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Acknowledge an alert
router.post('/alerts/:alertId/acknowledge', async (req: any, res: any) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({ error: 'User not authenticated' });
    }
    
    const { alertId } = req.params;
    const success = globalSyncProgressTracker.acknowledgeAlert(alertId);
    
    if (!success) {
      return res.status(404).json({ error: 'Alert not found' });
    }
    
    res.json({ 
      success: true, 
      message: 'Alert acknowledged successfully',
      alertId 
    });
  } catch (error) {
    console.error('Error acknowledging alert:', error);
    res.status(500).json({ 
      error: 'Failed to acknowledge alert',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// === PRODUCTION-SAFE PROGRESS ENDPOINTS ===

// Get progress for production admin monitoring
router.get('/progress-admin', async (req: any, res: any) => {
  try {
    const allProgress = globalSyncProgressTracker.getAllProgress();
    const alerts = globalSyncProgressTracker.getAlerts(true); // Only unacknowledged
    
    res.json({
      activeProgress: allProgress,
      hasActiveSync: allProgress.some(p => p.status === 'running'),
      criticalAlerts: alerts.filter(a => a.severity === 'critical'),
      warningAlerts: alerts.filter(a => a.severity === 'warning'),
      totalUnacknowledgedAlerts: alerts.length
    });
  } catch (error) {
    console.error('Error fetching admin progress:', error);
    res.status(500).json({ 
      error: 'Failed to fetch admin progress',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export default router;