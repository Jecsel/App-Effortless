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
    // Check if we're in Replit development environment
    // REPLIT_DEV_DOMAIN only exists in development, not in production
    const isReplitDev = process.env.REPLIT_DEV_DOMAIN !== undefined;
    
    // Check if this is a published production app (has .replit.app domain)
    const isPublishedApp = process.env.REPL_ID !== undefined && !isReplitDev;
    
    // Determine environment: production if NODE_ENV says so OR if it's a published app
    const isProductionEnv = process.env.NODE_ENV === 'production' || isPublishedApp;
    
    // In development (including Replit dev), always use development settings
    const useProductionSettings = isProductionEnv && !isReplitDev;
    
    // Select API key based on environment
    if (useProductionSettings) {
      this.apiKey = process.env.TASKSYNC_PRODUCTION_API_KEY || '';
      console.log(`🚀 [TaskSync] Running in PRODUCTION environment`);
    } else {
      // Use development key when in development OR Replit dev
      this.apiKey = process.env.TASKSYNC_API_KEY || '';
      console.log(`🔧 [TaskSync] Running in DEVELOPMENT environment (Replit dev: ${isReplitDev})`);
    }
    
    if (!this.apiKey) {
      console.warn(`⚠️ [TaskSync] No API key found for ${useProductionSettings ? 'production' : 'development'} - enabling mock mode`);
      this.mockMode = true;
      this.baseURL = '';
    } else {
      // Detect environment based on API key format
      const isProductionKey = this.apiKey.startsWith('pk_live_');
      const isDevelopmentKey = this.apiKey.startsWith('pk_test_');
      
      // In Replit dev, always use development URL regardless of key
      if (isReplitDev) {
        // Force development URL when in Replit dev environment
        this.baseURL = 'https://6c4ba538-61ee-4f05-b8be-fde6a469dfcc-00-14y0txfdks7yg.spock.replit.dev';
        console.log(`✅ [TaskSync] FORCED DEVELOPMENT MODE (Replit Dev) - Syncing to development Task management`);
        console.log(`📍 [TaskSync] Base URL: ${this.baseURL}`);
      } else if (isProductionKey && useProductionSettings) {
        // Production URL for production key in production environment
        this.baseURL = 'https://task-flow-sync.replit.app';
        console.log(`✅ [TaskSync] Using PRODUCTION API key (pk_live_) - Syncing to production Task management`);
        console.log(`📍 [TaskSync] Base URL: ${this.baseURL}`);
      } else if (isDevelopmentKey || !useProductionSettings) {
        // Development URL for development key or non-production environment
        this.baseURL = 'https://6c4ba538-61ee-4f05-b8be-fde6a469dfcc-00-14y0txfdks7yg.spock.replit.dev';
        console.log(`✅ [TaskSync] Using DEVELOPMENT settings - Syncing to development Task management`);
        console.log(`📍 [TaskSync] Base URL: ${this.baseURL}`);
      } else {
        // Default to development if we can't determine
        console.warn(`⚠️ [TaskSync] Unknown API key format - defaulting to development URL`);
        this.baseURL = 'https://6c4ba538-61ee-4f05-b8be-fde6a469dfcc-00-14y0txfdks7yg.spock.replit.dev';
      }

      console.log(`🔑 [TaskSync] API Key: ${this.apiKey.substring(0, 8)}...`);
      console.log(`🌍 [TaskSync] Environment Details:`, {
        isReplitDev,
        isPublishedApp,
        isProductionEnv,
        useProductionSettings,
        hasReplitDevDomain: !!process.env.REPLIT_DEV_DOMAIN,
        nodeEnv: process.env.NODE_ENV
      });
    }

    // Create HTTP client
    this.client = axios.create({
      baseURL: this.baseURL.endsWith('/') ? this.baseURL.slice(0, -1) : this.baseURL,
      timeout: 15000, // 15 seconds
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': this.apiKey,
        'User-Agent': 'APP.EVA-TaskSync/1.0'
      },
      // Force HTTPS and proper URL resolution
      proxy: false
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
    // No mock mode - real sync only
    if (this.mockMode) {
      throw new Error('Mock mode is disabled - only real TaskSync API calls are allowed');
    }

    console.log(`🔄 [TaskSync] Syncing contact: ${data.contact.firstName} ${data.contact.lastName} with ${data.tasks.length} tasks`);

    try {
      // Format data for TaskSync API (expects success/data wrapper)
      const payload = {
        success: true,
        data: {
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
        }
      };

      console.log(`📤 [TaskSync] Sending payload:`, JSON.stringify(payload, null, 2));

      // First, try contact-specific endpoint if GHL contact ID is available
      if (data.contact.ghlContactId) {
        const contactEndpoint = `/contact/${data.contact.ghlContactId}`;
        console.log(`🎯 [TaskSync] Attempting primary sync to contact-specific endpoint: ${contactEndpoint}`);
        
        try {
          const response = await this.client.post(contactEndpoint, payload);
          
          // Check if response is JSON (not HTML)
          const contentType = response.headers['content-type'] || '';
          if (contentType.includes('application/json')) {
            console.log(`✅ [TaskSync] Successful sync via contact-specific endpoint: ${contactEndpoint}`);
            console.log(`📥 [TaskSync] Response:`, response.data);

            return {
              success: true,
              message: response.data?.message || 'Sync completed successfully (contact-specific)',
              contactsProcessed: 1,
              tasksProcessed: data.tasks.length,
              timestamp: new Date().toISOString()
            };
          } else {
            console.warn(`⚠️ [TaskSync] Contact endpoint returned non-JSON response, falling back to general endpoints`);
          }
        } catch (contactError) {
          const error = contactError as AxiosError;
          if (error.response?.status === 404) {
            console.warn(`⚠️ [TaskSync] Contact not found at ${contactEndpoint}, falling back to general sync`);
          } else {
            console.warn(`⚠️ [TaskSync] Contact-specific sync failed: ${error.message}, falling back to general sync`);
          }
        }
      }

      // Fallback: Try general sync endpoints
      console.log(`🔄 [TaskSync] Attempting fallback sync to general endpoints`);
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

          console.log(`✅ [TaskSync] Successful sync via fallback endpoint: ${endpoint}`);
          console.log(`📥 [TaskSync] Response:`, response.data);

          return {
            success: true,
            message: response.data?.message || 'Sync completed successfully (fallback)',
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

    // Check health before syncing
    const isHealthy = await this.healthCheck();
    if (!isHealthy) {
      result.success = false;
      result.errors.push('TaskSync service is not available');
      result.duration = Date.now() - startTime;
      console.error('❌ [TaskSync] Service is not available - sync failed');
      return result;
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
   * Mock mode is disabled - no mock data allowed
   */
  enableMockMode(enabled: boolean = true): void {
    console.error('❌ [TaskSync] Mock mode is disabled - real sync only');
    this.mockMode = false; // Always false, no mock mode allowed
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