import { taskSyncService } from './taskSyncService';
import { db } from '../db';
import { sharedAnalysisWorkflowSubmissions, syncHistory } from '../../shared/schema';
import { eq, desc, and, isNotNull } from 'drizzle-orm';
import axios from 'axios';

// Determine API URL based on environment
const getApiBaseUrl = (): string => {
  // Check if running in production (Replit specific)
  if (process.env.REPL_ID || process.env.NODE_ENV === 'production') {
    return 'https://task-flow-sync.replit.app';
  }
  // Default to localhost for development
  return 'http://localhost:5000';
};

const API_BASE_URL = getApiBaseUrl();
console.log(`[TaskSync] Using API base URL: ${API_BASE_URL}`);

interface SyncResult {
  success: boolean;
  contactsSynced: number;
  tasksSynced: number;
  errors: string[];
}

class TaskSyncScheduler {
  private syncInProgress: boolean = false;
  private lastSyncTime: Date | null = null;

  /**
   * Sync when new key tasks are created/updated
   */
  async syncOnKeyTaskUpdate(meetingId: number): Promise<void> {
    console.log(`🔄 [TaskSync] Triggering sync for meeting ${meetingId} due to new key tasks`);
    
    try {
      // Get the analysis data with key tasks
      const submission = await db
        .select()
        .from(sharedAnalysisWorkflowSubmissions)
        .where(eq(sharedAnalysisWorkflowSubmissions.meetingId, meetingId))
        .limit(1);

      if (!submission.length || !submission[0].keyTasks || !Array.isArray(submission[0].keyTasks) || submission[0].keyTasks.length === 0) {
        console.log('[TaskSync] No key tasks found or empty task list - skipping sync');
        return;
      }

      const keyTasks = submission[0].keyTasks as any[];
      const contactData = submission[0];

      // Transform to TaskSync format
      const syncData = {
        name: contactData.fullName || 'Unknown Contact',
        email: contactData.email || '',
        phone: contactData.mobile || '',
        company: contactData.website || '',
        tasks: keyTasks.map((task: any) => ({
          title: task.task || task.title || 'Untitled Task',
          description: task.description || `Meeting ID: ${meetingId}`,
          status: 'pending' as const,
          priority: task.priority || 'medium',
          dueDate: task.deadline || undefined,
          tags: ['meeting-analysis', `meeting-${meetingId}`]
        }))
      };

      // Sync to TaskSync
      const result = await taskSyncService.syncContact(syncData);
      console.log(`✅ [TaskSync] Synced ${syncData.tasks.length} tasks for ${syncData.name}`);

      // Log to sync history
      await this.logSyncHistory('key_task_trigger', true, 1, syncData.tasks.length);
    } catch (error) {
      console.error('[TaskSync] Sync on key task update failed:', error);
      await this.logSyncHistory('key_task_trigger', false, 0, 0, error instanceof Error ? error.message : 'Unknown error');
    }
  }

  /**
   * Scheduled sync - runs every 30 minutes
   */
  async performScheduledSync(): Promise<SyncResult> {
    if (this.syncInProgress) {
      console.log('[TaskSync] Sync already in progress, skipping...');
      return { success: false, contactsSynced: 0, tasksSynced: 0, errors: ['Sync already in progress'] };
    }

    console.log('🔄 [TaskSync] Starting scheduled sync...');
    this.syncInProgress = true;
    const startTime = Date.now();
    const result: SyncResult = {
      success: false,
      contactsSynced: 0,
      tasksSynced: 0,
      errors: []
    };

    try {
      // Check if API_KEY is configured
      if (!process.env.API_KEY) {
        const errorMsg = 'API_KEY environment variable is not set. Cannot perform sync without authentication.';
        console.error(`❌ [TaskSync] ${errorMsg}`);
        result.errors.push(errorMsg);
        throw new Error(errorMsg);
      }

      // Fetch contacts with tasks from our system
      const response = await axios.get(`${API_BASE_URL}/api/external/contacts?withTasksOnly=true`, {
        headers: {
          'Authorization': `Bearer ${process.env.API_KEY}`
        }
      });

      if (!response.data?.data?.contacts) {
        throw new Error('No contacts data received');
      }

      const contacts = response.data.data.contacts;
      console.log(`[TaskSync] Found ${contacts.length} contacts to sync`);

      // Process each contact
      for (const contact of contacts) {
        console.log(`🔄 Processing contact: ${contact.firstName} ${contact.lastName} (${contact.email})`);
        try {
          const syncData = {
            name: `${contact.firstName} ${contact.lastName}`.trim(),
            email: contact.email,
            phone: contact.phone,
            company: contact.companyName,
            tasks: []
          };

          // Extract tasks from all meetings
          for (const meeting of contact.meetingsWithTasks || []) {
            if (meeting.keyTasks && Array.isArray(meeting.keyTasks) && meeting.keyTasks.length > 0) {
              const meetingTasks = meeting.keyTasks.map((task: any) => ({
                // Handle both 'text' (from shared analysis) and 'title' (from sales analysis) fields
                title: task.text || task.title || (typeof task === 'string' ? task : 'Untitled Task'),
                description: task.description || `Task from meeting: ${meeting.title}`,
                priority: task.priority || 'medium',
                impactRating: task.impactRating || 8, // Default high impact
                effortRating: task.effortRating || 3, // Default medium effort
                estimatedHours: task.estimatedHours || 2 // Default 2 hours
              }));
              (syncData.tasks as any[]).push(...meetingTasks);
            }
          }

          // SKIP CONTACT: Don't sync contacts with 0 tasks
          if (!syncData.tasks || (syncData.tasks as any[]).length === 0) {
            console.log(`⏭️ [TaskSync] Skipping ${syncData.name} - no tasks to sync`);
            continue;
          }

          // Only sync contacts with tasks
          try {
            const syncResult = await taskSyncService.syncContact(syncData);
            
            // VERIFY SYNC SUCCESS: Check TaskSync's actual response format
            if (syncResult && (syncResult as any).success && (syncResult as any).processedContacts > 0) {
              result.contactsSynced++;
              result.tasksSynced += (syncData.tasks as any[]).length;
              console.log(`✅ Successfully synced: ${syncData.name} with ${(syncData.tasks as any[]).length} tasks (TaskSync: ${(syncResult as any).processedContacts} contacts, ${(syncResult as any).processedTasks} tasks processed)`);
            } else {
              const errorMsg = `TaskSync failed to process ${syncData.name}: ${JSON.stringify(syncResult)}`;
              console.error(`⚠️ ${errorMsg}`);
              result.errors.push(errorMsg);
            }
          } catch (syncError) {
            const errorMsg = `Failed to sync contact ${syncData.name}: ${syncError instanceof Error ? syncError.message : 'Unknown error'}`;
            console.error(`❌ ${errorMsg}`);
            result.errors.push(errorMsg);
            // Do NOT increment counters - this contact was not actually synced
          }
        } catch (contactError) {
          const errorMsg = `Failed to sync contact ${contact.firstName || ''} ${contact.lastName || ''}: ${contactError}`;
          console.error(errorMsg);
          result.errors.push(errorMsg);
        }
      }

      result.success = result.errors.length === 0;
      const duration = Date.now() - startTime;
      
      if (result.success && result.contactsSynced > 0) {
        console.log(`✅ [TaskSync] Scheduled sync completed successfully in ${duration}ms`);
        console.log(`   Contacts synced: ${result.contactsSynced}`);
        console.log(`   Tasks synced: ${result.tasksSynced}`);
      } else if (result.contactsSynced === 0 && result.errors.length === 0) {
        console.log(`⚠️  [TaskSync] No contacts with tasks found to sync`);
      } else {
        console.log(`❌ [TaskSync] Sync completed with errors in ${duration}ms`);
        console.log(`   Contacts synced: ${result.contactsSynced}`);
        console.log(`   Tasks synced: ${result.tasksSynced}`);
        console.log(`   Errors: ${result.errors.length}`);
      }
      
      await this.logSyncHistory('scheduled', result.success, result.contactsSynced, result.tasksSynced, result.errors.join('; '));
      this.lastSyncTime = new Date();
    } catch (error) {
      console.error('[TaskSync] Scheduled sync failed:', error);
      result.errors.push(error instanceof Error ? error.message : 'Unknown error');
      await this.logSyncHistory('scheduled', false, 0, 0, error instanceof Error ? error.message : 'Unknown error');
    } finally {
      this.syncInProgress = false;
    }

    return result;
  }

  /**
   * Manual sync trigger
   */
  async performManualSync(): Promise<SyncResult> {
    console.log('🔄 [TaskSync] Manual sync triggered');
    const result = await this.performScheduledSync();
    
    // Update sync type in history
    if (result.success) {
      await this.logSyncHistory('manual', result.success, result.contactsSynced, result.tasksSynced);
    }
    
    return result;
  }

  /**
   * Log sync history
   */
  private async logSyncHistory(
    syncType: string, 
    success: boolean, 
    contactsSynced: number, 
    tasksSynced: number, 
    errorMessage?: string
  ): Promise<void> {
    try {
      await db.insert(syncHistory).values({
        userId: 1, // System user for TaskSync operations
        syncType: `tasksync_${syncType}`,
        status: success ? 'completed' : 'failed',
        triggerType: syncType,
        startedAt: new Date(),
        completedAt: new Date(),
        itemsProcessed: contactsSynced + tasksSynced,
        itemsAdded: tasksSynced,
        itemsUpdated: contactsSynced,
        itemsSkipped: 0,
        errorMessage: errorMessage || null
      });
    } catch (error) {
      console.error('[TaskSync] Failed to log sync history:', error);
    }
  }

  /**
   * Get last sync information
   */
  async getLastSyncInfo(): Promise<{ lastSync: Date | null; nextScheduled: Date }> {
    const lastSync = await db
      .select()
      .from(syncHistory)
      .where(eq(syncHistory.syncType, 'tasksync_scheduled'))
      .orderBy(desc(syncHistory.startedAt))
      .limit(1);

    const nextScheduled = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes from now
    
    return {
      lastSync: lastSync.length > 0 ? lastSync[0].startedAt : null,
      nextScheduled
    };
  }
}

export const taskSyncScheduler = new TaskSyncScheduler();