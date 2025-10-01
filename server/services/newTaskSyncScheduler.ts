import { newTaskSyncService, SyncData, SyncResult, TaskSyncTask } from './newTaskSyncService';
import { db } from '../db';
import { sharedAnalysisWorkflowSubmissions, syncHistory } from '../../shared/schema';
import { eq, and, isNotNull, desc } from 'drizzle-orm';
import axios from 'axios';

class NewTaskSyncScheduler {
  private syncInProgress: boolean = false;
  private lastSyncTime: Date | null = null;

  /**
   * Get contacts with tasks from our internal API
   */
  private async getContactsWithTasks(): Promise<SyncData[]> {
    try {
      console.log('📊 [TaskSync] Fetching contacts with tasks...');
      
      const response = await axios.get('http://localhost:5000/api/external/contacts?withTasksOnly=true', {
        headers: {
          'Authorization': `Bearer ${process.env.API_KEY || 'eva_live_ab9e9e63a06871a00e195112bdd78ac84f9fd0ed12378b6787cd7bebce739891'}`
        },
        timeout: 10000
      });

      if (!response.data?.data?.contacts) {
        throw new Error('No contacts data received from internal API');
      }

      const contacts = response.data.data.contacts;
      console.log(`📊 [TaskSync] Found ${contacts.length} contacts from internal API`);

      // Transform to our SyncData format
      const syncContacts: SyncData[] = [];

      for (const contact of contacts) {
        // Skip contacts with no tasks
        const allTasks: TaskSyncTask[] = [];
        
        for (const meeting of contact.meetingsWithTasks || []) {
          if (meeting.keyTasks && Array.isArray(meeting.keyTasks) && meeting.keyTasks.length > 0) {
            const meetingTasks = meeting.keyTasks.map((task: any) => ({
              title: task.title || task.task || 'Untitled Task',
              description: task.description || `Task from meeting: ${meeting.title}`,
              priority: (task.priority || 'medium') as 'low' | 'medium' | 'high' | 'urgent',
              impactRating: task.impactRating || 8,
              effortRating: task.effortRating || 3,
              estimatedHours: task.estimatedHours || 2,
              meetingTitle: meeting.title,
              meetingDate: meeting.date
            }));
            allTasks.push(...meetingTasks);
          }
        }

        // Only include contacts with tasks
        if (allTasks.length > 0) {
          syncContacts.push({
            contact: {
              firstName: contact.firstName || '',
              lastName: contact.lastName || '',
              email: contact.email,
              phone: contact.phone,
              company: contact.companyName,
              ghlContactId: contact.ghlContactId
            },
            tasks: allTasks,
            meetingId: contact.meetingsWithTasks?.[0]?.meetingId || `meeting-${Date.now()}`
          });

          console.log(`✅ [TaskSync] Prepared: ${contact.firstName} ${contact.lastName} (${allTasks.length} tasks)`);
        }
      }

      console.log(`📊 [TaskSync] Prepared ${syncContacts.length} contacts for sync (filtered out contacts with 0 tasks)`);
      return syncContacts;

    } catch (error) {
      console.error('❌ [TaskSync] Failed to fetch contacts:', error instanceof Error ? error.message : 'Unknown error');
      throw error;
    }
  }

  /**
   * Perform manual sync triggered by user
   */
  async performManualSync(userId?: number): Promise<SyncResult> {
    if (this.syncInProgress) {
      console.log('⚠️ [TaskSync] Sync already in progress, skipping manual sync');
      return {
        success: false,
        contactsSynced: 0,
        tasksSynced: 0,
        errors: ['Sync already in progress'],
        duration: 0
      };
    }

    console.log('🚀 [TaskSync] Starting manual sync...');
    return await this.performSync('manual', userId);
  }

  /**
   * Perform scheduled sync (runs every 30 minutes)
   */
  async performScheduledSync(): Promise<SyncResult> {
    if (this.syncInProgress) {
      console.log('⚠️ [TaskSync] Sync already in progress, skipping scheduled sync');
      return {
        success: false,
        contactsSynced: 0,
        tasksSynced: 0,
        errors: ['Sync already in progress'],
        duration: 0
      };
    }

    console.log('⏰ [TaskSync] Starting scheduled sync...');
    return await this.performSync('scheduled');
  }

  /**
   * Core sync logic
   */
  private async performSync(triggerType: 'manual' | 'scheduled' | 'auto', userId?: number): Promise<SyncResult> {
    this.syncInProgress = true;
    const startTime = Date.now();

    try {
      // Get contacts with tasks
      const contactsToSync = await this.getContactsWithTasks();

      if (contactsToSync.length === 0) {
        console.log('ℹ️ [TaskSync] No contacts with tasks found, sync completed');
        const result: SyncResult = {
          success: true,
          contactsSynced: 0,
          tasksSynced: 0,
          errors: [],
          duration: Date.now() - startTime
        };
        
        await this.logSyncHistory(triggerType, true, 0, 0, undefined, userId);
        return result;
      }

      // Perform sync via TaskSync service
      console.log(`🔄 [TaskSync] Syncing ${contactsToSync.length} contacts...`);
      const result = await newTaskSyncService.syncMultipleContacts(contactsToSync);

      // Log result
      await this.logSyncHistory(
        triggerType, 
        result.success, 
        result.contactsSynced, 
        result.tasksSynced, 
        result.errors.length > 0 ? result.errors.join('; ') : undefined,
        userId
      );

      this.lastSyncTime = new Date();
      
      console.log(`🏁 [TaskSync] Sync completed: ${result.contactsSynced} contacts, ${result.tasksSynced} tasks, ${result.duration}ms`);
      return result;

    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown sync error';
      console.error(`❌ [TaskSync] Sync failed:`, errorMsg);
      
      const result: SyncResult = {
        success: false,
        contactsSynced: 0,
        tasksSynced: 0,
        errors: [errorMsg],
        duration: Date.now() - startTime
      };

      await this.logSyncHistory(triggerType, false, 0, 0, errorMsg, userId);
      return result;

    } finally {
      this.syncInProgress = false;
    }
  }

  /**
   * Log sync activity to database
   */
  private async logSyncHistory(
    triggerType: string, 
    success: boolean, 
    contactsSynced: number, 
    tasksSynced: number, 
    error?: string,
    userId?: number
  ): Promise<void> {
    try {
      await db.insert(syncHistory).values({
        userId: userId || 1, // Default to user ID 1 if not provided
        syncType: 'tasksync',
        status: success ? 'completed' : 'failed',
        itemsProcessed: contactsSynced,
        itemsAdded: contactsSynced,
        itemsUpdated: 0,
        itemsSkipped: 0,
        errorMessage: error || null,
        startedAt: new Date(),
        completedAt: success ? new Date() : null,
        duration: 0,
        triggerType: triggerType
      });
    } catch (logError) {
      console.error('❌ [TaskSync] Failed to log sync history:', logError);
    }
  }

  /**
   * Get sync status
   */
  async getSyncStatus(): Promise<{
    lastSync: string | null;
    syncInProgress: boolean;
    serviceStatus: ReturnType<typeof newTaskSyncService.getStatus>;
  }> {
    return {
      lastSync: this.lastSyncTime?.toISOString() || null,
      syncInProgress: this.syncInProgress,
      serviceStatus: newTaskSyncService.getStatus()
    };
  }

  /**
   * Enable/disable mock mode for testing
   */
  enableMockMode(enabled: boolean = true): void {
    newTaskSyncService.enableMockMode(enabled);
    console.log(`🎭 [TaskSync] Scheduler mock mode ${enabled ? 'enabled' : 'disabled'}`);
  }
}

// Export singleton
export const newTaskSyncScheduler = new NewTaskSyncScheduler();