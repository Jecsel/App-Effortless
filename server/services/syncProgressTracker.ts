import { EventEmitter } from 'events';

export interface SyncProgress {
  userId: number;
  syncType: 'zoom' | 'ghl';
  status: 'starting' | 'running' | 'completed' | 'failed';
  stage: string;
  progress: number; // 0-100
  currentItem?: string;
  totalItems?: number;
  processedItems?: number;
  eta?: number; // estimated time remaining in seconds
  message?: string;
  timestamp: Date;
}

export interface SyncAlert {
  id: string;
  userId: number;
  syncType: 'zoom' | 'ghl';
  severity: 'critical' | 'warning' | 'info';
  title: string;
  message: string;
  timestamp: Date;
  acknowledged: boolean;
}

class SyncProgressTracker extends EventEmitter {
  private activeProgress: Map<string, SyncProgress> = new Map();
  private alerts: SyncAlert[] = [];

  // Start tracking progress for a sync
  startTracking(userId: number, syncType: 'zoom' | 'ghl'): void {
    const key = `${userId}-${syncType}`;
    const progress: SyncProgress = {
      userId,
      syncType,
      status: 'starting',
      stage: 'Initializing sync process...',
      progress: 0,
      timestamp: new Date()
    };

    this.activeProgress.set(key, progress);
    this.emit('progress', progress);
    console.log(`📊 Started tracking ${syncType} sync progress for user ${userId}`);
  }

  // Update progress for a sync
  updateProgress(
    userId: number, 
    syncType: 'zoom' | 'ghl',
    updates: Partial<SyncProgress>
  ): void {
    const key = `${userId}-${syncType}`;
    const current = this.activeProgress.get(key);
    
    if (!current) {
      console.warn(`⚠️ No active progress tracking for ${key}`);
      return;
    }

    const updated: SyncProgress = {
      ...current,
      ...updates,
      timestamp: new Date()
    };

    this.activeProgress.set(key, updated);
    this.emit('progress', updated);
    
    // Log significant progress milestones
    if (updated.progress !== undefined && updated.progress % 25 === 0) {
      console.log(`📊 ${syncType} sync ${updated.progress}% complete for user ${userId}: ${updated.stage}`);
    }
  }

  // Complete tracking for a sync
  completeTracking(
    userId: number, 
    syncType: 'zoom' | 'ghl',
    success: boolean,
    finalMessage?: string
  ): void {
    const key = `${userId}-${syncType}`;
    const current = this.activeProgress.get(key);
    
    if (current) {
      const final: SyncProgress = {
        ...current,
        status: success ? 'completed' : 'failed',
        progress: success ? 100 : current.progress,
        stage: finalMessage || (success ? 'Sync completed successfully' : 'Sync failed'),
        timestamp: new Date()
      };

      this.activeProgress.set(key, final);
      this.emit('progress', final);
      
      // Clean up after a delay
      setTimeout(() => {
        this.activeProgress.delete(key);
      }, 30000); // Keep final status for 30 seconds
    }

    console.log(`📊 Completed tracking ${syncType} sync for user ${userId}: ${success ? 'SUCCESS' : 'FAILED'}`);
  }

  // Get current progress for a sync
  getProgress(userId: number, syncType: 'zoom' | 'ghl'): SyncProgress | null {
    const key = `${userId}-${syncType}`;
    return this.activeProgress.get(key) || null;
  }

  // Get all active progress
  getAllProgress(): SyncProgress[] {
    return Array.from(this.activeProgress.values());
  }

  // Add an alert
  addAlert(alert: Omit<SyncAlert, 'id' | 'timestamp' | 'acknowledged'>): string {
    const id = `alert-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const fullAlert: SyncAlert = {
      ...alert,
      id,
      timestamp: new Date(),
      acknowledged: false
    };

    this.alerts.unshift(fullAlert); // Add to beginning
    
    // Keep only last 100 alerts
    if (this.alerts.length > 100) {
      this.alerts = this.alerts.slice(0, 100);
    }

    this.emit('alert', fullAlert);
    
    console.log(`🚨 ${alert.severity.toUpperCase()} ALERT: ${alert.title} - ${alert.message}`);
    
    return id;
  }

  // Acknowledge an alert
  acknowledgeAlert(alertId: string): boolean {
    const alert = this.alerts.find(a => a.id === alertId);
    if (alert) {
      alert.acknowledged = true;
      this.emit('alertAcknowledged', alert);
      return true;
    }
    return false;
  }

  // Get alerts
  getAlerts(onlyUnacknowledged = false): SyncAlert[] {
    return onlyUnacknowledged 
      ? this.alerts.filter(a => !a.acknowledged)
      : this.alerts;
  }

  // Clear old alerts
  clearOldAlerts(olderThanHours = 24): number {
    const cutoff = new Date(Date.now() - olderThanHours * 60 * 60 * 1000);
    const initialCount = this.alerts.length;
    this.alerts = this.alerts.filter(a => a.timestamp > cutoff);
    const removed = initialCount - this.alerts.length;
    
    if (removed > 0) {
      console.log(`🧹 Cleaned up ${removed} old alerts (older than ${olderThanHours}h)`);
    }
    
    return removed;
  }

  // Generate automatic alerts for sync issues
  checkSyncHealth(): void {
    const now = new Date();
    const stuckThreshold = 35 * 60 * 1000; // 35 minutes

    // Check for stuck syncs
    for (const [key, progress] of Array.from(this.activeProgress.entries())) {
      const runtime = now.getTime() - progress.timestamp.getTime();
      
      if (progress.status === 'running' && runtime > stuckThreshold) {
        this.addAlert({
          userId: progress.userId,
          syncType: progress.syncType,
          severity: 'critical',
          title: `${progress.syncType.toUpperCase()} Sync Stuck`,
          message: `Sync has been running for ${Math.floor(runtime / 60000)} minutes without updates. May require manual intervention.`
        });
      }
    }
  }
}

// Global progress tracker instance
export const globalSyncProgressTracker = new SyncProgressTracker();

// Health monitoring - check every 5 minutes
setInterval(() => {
  globalSyncProgressTracker.checkSyncHealth();
  globalSyncProgressTracker.clearOldAlerts();
}, 5 * 60 * 1000);