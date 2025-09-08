import { Router } from 'express';
import { newTaskSyncScheduler } from '../services/newTaskSyncScheduler';
import { newTaskSyncService } from '../services/newTaskSyncService';
import { requireAuth } from '../auth';
import * as Sentry from '@sentry/node';

const router = Router();

// Apply authentication to all routes
router.use(requireAuth);

// Health check endpoint
router.get('/health', async (req, res) => {
  try {
    const isHealthy = await newTaskSyncService.healthCheck();
    const status = newTaskSyncService.getStatus();
    
    res.json({ 
      status: isHealthy ? 'healthy' : 'unhealthy',
      service: 'TaskSync-New',
      serviceStatus: status,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    Sentry.captureException(error, {
      tags: { component: 'TaskSync-New', action: 'health_check' }
    });
    res.status(500).json({ 
      status: 'error', 
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Manual sync trigger endpoint
router.post('/manual-sync', async (req, res) => {
  try {
    console.log('📲 [TaskSync-New] Manual sync triggered by user');
    
    const userId = (req as any).user?.id;
    const result = await newTaskSyncScheduler.performManualSync(userId);
    
    if (result.success) {
      res.json({
        success: true,
        message: `Manual sync completed successfully in ${result.duration}ms`,
        contactsSynced: result.contactsSynced,
        tasksSynced: result.tasksSynced,
        duration: result.duration
      });
    } else {
      res.status(500).json({
        success: false,
        message: `Manual sync failed after ${result.duration}ms`,
        contactsSynced: result.contactsSynced,
        tasksSynced: result.tasksSynced,
        errors: result.errors,
        duration: result.duration
      });
    }
  } catch (error) {
    console.error('[TaskSync-New] Manual sync error:', error);
    Sentry.captureException(error, {
      tags: { component: 'TaskSync-New', action: 'manual_sync' },
      user: { id: (req as any).user?.id?.toString() }
    });
    res.status(500).json({ 
      success: false,
      error: error instanceof Error ? error.message : 'Failed to trigger manual sync'
    });
  }
});

// Get sync status endpoint
router.get('/sync-status', async (req, res) => {
  try {
    const status = await newTaskSyncScheduler.getSyncStatus();
    
    res.json({
      lastSync: status.lastSync,
      syncInProgress: status.syncInProgress,
      serviceStatus: status.serviceStatus,
      intervalMinutes: 30
    });
  } catch (error) {
    Sentry.captureException(error, {
      tags: { component: 'TaskSync-New', action: 'get_sync_status' },
      user: { id: (req as any).user?.id?.toString() }
    });
    res.status(500).json({ 
      error: error instanceof Error ? error.message : 'Failed to get sync status'
    });
  }
});

// Enable/disable mock mode for testing
router.post('/mock-mode', async (req, res) => {
  try {
    const { enabled } = req.body;
    
    if (typeof enabled !== 'boolean') {
      return res.status(400).json({ error: 'enabled parameter must be a boolean' });
    }
    
    newTaskSyncScheduler.enableMockMode(enabled);
    
    res.json({
      success: true,
      message: `Mock mode ${enabled ? 'enabled' : 'disabled'}`,
      mockMode: enabled
    });
  } catch (error) {
    Sentry.captureException(error, {
      tags: { component: 'TaskSync-New', action: 'mock_mode' },
      user: { id: (req as any).user?.id?.toString() }
    });
    res.status(500).json({ 
      error: error instanceof Error ? error.message : 'Failed to set mock mode'
    });
  }
});

// Test sync with single contact
router.post('/test-sync', async (req, res) => {
  try {
    console.log('🧪 [TaskSync-New] Test sync triggered');
    
    // Enable mock mode for test
    const originalMockMode = newTaskSyncService.getStatus().mockMode;
    newTaskSyncService.enableMockMode(true);
    
    try {
      const result = await newTaskSyncScheduler.performManualSync((req as any).user?.id);
      
      res.json({
        success: true,
        test: true,
        message: `Test sync completed in ${result.duration}ms`,
        result: {
          contactsSynced: result.contactsSynced,
          tasksSynced: result.tasksSynced,
          errors: result.errors,
          duration: result.duration
        }
      });
    } finally {
      // Restore original mock mode
      newTaskSyncService.enableMockMode(originalMockMode);
    }
  } catch (error) {
    console.error('[TaskSync-New] Test sync error:', error);
    res.status(500).json({ 
      success: false,
      test: true,
      error: error instanceof Error ? error.message : 'Test sync failed'
    });
  }
});

export default router;