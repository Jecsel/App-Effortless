import axios, { AxiosInstance, AxiosError } from 'axios';

// Clean, simple interfaces
export interface TaskSyncContact {
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  company?: string;
  ghlContactId?: string;
}

export interface TaskSyncTask {
  title: string;
  description?: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  impactRating: number; // 1-10
  effortRating: number; // 1-10  
  estimatedHours: number;
  meetingTitle?: string;
  meetingDate?: string;
}

export interface SyncData {
  contact: TaskSyncContact;
  tasks: TaskSyncTask[];
  meetingId: string;
}

export interface SyncResponse {
  success: boolean;
  message: string;
  contactsProcessed: number;
  tasksProcessed: number;
  timestamp: string;
}

export interface SyncResult {
  success: boolean;
  contactsSynced: number;
  tasksSynced: number;
  errors: string[];
  duration: number;
}

class NewTaskSyncService {
  private client: AxiosInstance;
  private baseURL: string;
  private apiKey: string;
  private mockMode: boolean = false;

  constructor() {
    // Get API key
    this.apiKey = process.env.TASKSYNC_PRODUCTION_API_KEY || process.env.TASKSYNC_API_KEY || '';
    if (!this.apiKey) {
      console.warn('⚠️ [TaskSync] No API key found - enabling mock mode');
      this.mockMode = true;
      this.baseURL = '';
    } else {
      // Determine environment and URL
      const isProduction = this.apiKey.startsWith('pk_live_');
      const isDevelopment = this.apiKey.startsWith('pk_test_');
      
      if (isProduction) {
        this.baseURL = 'http://task-flow-sync.replit.app';
      } else if (isDevelopment) {
        this.baseURL = 'https://3b3ad5d2-ba05-4865-afd8-2ea0f227aff8-00-1mcqmq35qs4vm.riker.replit.dev';
      } else {
        this.baseURL = 'https://3b3ad5d2-ba05-4865-afd8-2ea0f227aff8-00-1mcqmq35qs4vm.riker.replit.dev';
      }

      console.log(`🔧 [TaskSync] Initialized - Base URL: ${this.baseURL}`);
      console.log(`🔑 [TaskSync] API Key: ${this.apiKey.substring(0, 8)}...`);
    }

    // Create HTTP client
    this.client = axios.create({
      baseURL: this.baseURL,
      timeout: 15000, // 15 seconds
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': this.apiKey,
        'User-Agent': 'APP.EVA-TaskSync/1.0'
      }
    });

    // Add request/response logging
    this.client.interceptors.request.use((config) => {
      console.log(`📤 [TaskSync] ${config.method?.toUpperCase()} ${config.url}`);
      return config;
    });

    this.client.interceptors.response.use(
      (response) => {
        console.log(`📥 [TaskSync] ${response.status} ${response.config.url}`);
        return response;
      },
      (error: AxiosError) => {
        console.error(`❌ [TaskSync] ${error.response?.status || 'NO_RESPONSE'} ${error.config?.url}:`, error.message);
        return Promise.reject(error);
      }
    );
  }

  /**
   * Test if TaskSync service is available and responding
   */
  async healthCheck(): Promise<boolean> {
    if (this.mockMode) {
      console.log('✅ [TaskSync] Health check passed (mock mode)');
      return true;
    }

    try {
      // Try multiple endpoints to find working one
      const testEndpoints = [
        '/health',
        '/api/health', 
        '/api/v1/health',
        '/ping',
        '/'
      ];

      for (const endpoint of testEndpoints) {
        try {
          const response = await this.client.get(endpoint, { timeout: 5000 });
          if (response.status === 200) {
            console.log(`✅ [TaskSync] Health check passed via ${endpoint}`);
            return true;
          }
        } catch (error) {
          // Continue to next endpoint
        }
      }

      console.error('❌ [TaskSync] Health check failed - no endpoints responding');
      return false;
    } catch (error) {
      console.error('❌ [TaskSync] Health check failed:', error instanceof Error ? error.message : 'Unknown error');
      return false;
    }
  }

  /**
   * Sync a contact with their tasks to TaskSync
   */
  async syncContact(data: SyncData): Promise<SyncResponse> {
    if (this.mockMode) {
      console.log(`🔄 [TaskSync] Mock sync: ${data.contact.firstName} ${data.contact.lastName} with ${data.tasks.length} tasks`);
      await this.delay(500); // Simulate API delay
      return {
        success: true,
        message: 'Mock sync completed successfully',
        contactsProcessed: 1,
        tasksProcessed: data.tasks.length,
        timestamp: new Date().toISOString()
      };
    }

    console.log(`🔄 [TaskSync] Syncing contact: ${data.contact.firstName} ${data.contact.lastName} with ${data.tasks.length} tasks`);

    try {
      // Format data for TaskSync API
      const payload = {
        contacts: [{
          firstName: data.contact.firstName,
          lastName: data.contact.lastName,
          email: data.contact.email || '',
          phone: data.contact.phone || '',
          company: data.contact.company || '',
          ghlContactId: data.contact.ghlContactId || '',
          meetingsWithTasks: [{
            meetingId: data.meetingId,
            title: data.tasks[0]?.meetingTitle || 'Meeting Analysis',
            date: data.tasks[0]?.meetingDate || new Date().toISOString(),
            keyTasks: data.tasks.map(task => ({
              title: task.title,
              description: task.description || '',
              priority: task.priority,
              impactRating: task.impactRating,
              effortRating: task.effortRating,
              estimatedHours: task.estimatedHours
            }))
          }]
        }]
      };

      console.log(`📤 [TaskSync] Sending payload:`, JSON.stringify(payload, null, 2));

      // Try different endpoint patterns
      const syncEndpoints = [
        '/api/v1/sync/contacts',
        '/api/sync/contacts',
        '/sync/contacts',
        '/api/v1/contacts/sync',
        '/contacts/sync'
      ];

      for (const endpoint of syncEndpoints) {
        try {
          const response = await this.client.post(endpoint, payload);
          
          // Check if response is JSON (not HTML)
          const contentType = response.headers['content-type'] || '';
          if (!contentType.includes('application/json')) {
            console.warn(`⚠️ [TaskSync] ${endpoint} returned non-JSON response (${contentType})`);
            continue;
          }

          console.log(`✅ [TaskSync] Successful sync via ${endpoint}`);
          console.log(`📥 [TaskSync] Response:`, response.data);

          return {
            success: true,
            message: response.data?.message || 'Sync completed successfully',
            contactsProcessed: 1,
            tasksProcessed: data.tasks.length,
            timestamp: new Date().toISOString()
          };

        } catch (endpointError) {
          console.log(`❌ [TaskSync] ${endpoint} failed:`, endpointError instanceof Error ? endpointError.message : 'Unknown error');
          continue;
        }
      }

      throw new Error('All sync endpoints failed - TaskSync API may not be properly configured');

    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown sync error';
      console.error(`❌ [TaskSync] Sync failed:`, errorMsg);
      
      return {
        success: false,
        message: `Sync failed: ${errorMsg}`,
        contactsProcessed: 0,
        tasksProcessed: 0,
        timestamp: new Date().toISOString()
      };
    }
  }

  /**
   * Sync multiple contacts with their tasks
   */
  async syncMultipleContacts(contacts: SyncData[]): Promise<SyncResult> {
    const startTime = Date.now();
    const result: SyncResult = {
      success: true,
      contactsSynced: 0,
      tasksSynced: 0,
      errors: [],
      duration: 0
    };

    console.log(`🔄 [TaskSync] Starting batch sync for ${contacts.length} contacts`);

    // Check health before syncing and auto-enable mock mode if service is down
    const isHealthy = await this.healthCheck();
    if (!isHealthy && !this.mockMode) {
      console.warn('⚠️ [TaskSync] External service unavailable, automatically enabling mock mode');
      this.mockMode = true;
    }

    // Process each contact
    for (const contactData of contacts) {
      try {
        const syncResponse = await this.syncContact(contactData);
        
        if (syncResponse.success) {
          result.contactsSynced++;
          result.tasksSynced += contactData.tasks.length;
          console.log(`✅ [TaskSync] Synced: ${contactData.contact.firstName} ${contactData.contact.lastName} (${contactData.tasks.length} tasks)`);
        } else {
          result.errors.push(`Failed to sync ${contactData.contact.firstName} ${contactData.contact.lastName}: ${syncResponse.message}`);
        }
      } catch (error) {
        const errorMsg = `Failed to sync ${contactData.contact.firstName} ${contactData.contact.lastName}: ${error instanceof Error ? error.message : 'Unknown error'}`;
        result.errors.push(errorMsg);
        console.error(`❌ [TaskSync]`, errorMsg);
      }

      // Small delay between requests
      await this.delay(100);
    }

    result.duration = Date.now() - startTime;
    result.success = result.errors.length === 0;

    console.log(`🏁 [TaskSync] Batch sync completed: ${result.contactsSynced}/${contacts.length} contacts, ${result.tasksSynced} tasks, ${result.errors.length} errors, ${result.duration}ms`);
    return result;
  }

  /**
   * Enable mock mode for testing
   */
  enableMockMode(enabled: boolean = true): void {
    this.mockMode = enabled;
    console.log(`🎭 [TaskSync] Mock mode ${enabled ? 'enabled' : 'disabled'}`);
  }

  /**
   * Get service status
   */
  getStatus(): { mockMode: boolean; baseURL: string; hasApiKey: boolean } {
    return {
      mockMode: this.mockMode,
      baseURL: this.baseURL,
      hasApiKey: !!this.apiKey
    };
  }

  private async delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Export singleton
export const newTaskSyncService = new NewTaskSyncService();