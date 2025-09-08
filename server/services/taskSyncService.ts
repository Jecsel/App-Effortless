import axios, { AxiosInstance } from 'axios';

interface TaskSyncTask {
  id: string;
  title: string;
  description?: string;
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  priority?: 'low' | 'medium' | 'high' | 'urgent';
  assignee?: string;
  dueDate?: string;
  tags?: string[];
  contactId?: string;
  createdAt: string;
  updatedAt: string;
}

interface TaskSyncContact {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  company?: string;
  createdAt: string;
  updatedAt: string;
}

interface CreateTaskData {
  title: string;
  description?: string;
  status?: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  priority?: 'low' | 'medium' | 'high' | 'urgent';
  assignee?: string;
  dueDate?: string;
  tags?: string[];
  contactId?: string;
}

interface UpdateTaskData extends Partial<CreateTaskData> {
  id: string;
}

interface SyncContactData {
  name: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  company?: string;
  companyName?: string;
  id?: string;
  ghlContactId?: string;
  meetingId?: string;
  tasks?: CreateTaskData[];
}

class TaskSyncService {
  private client: AxiosInstance;
  private apiKey: string;
  private mockMode: boolean = false;
  private mockTasks: TaskSyncTask[] = [
    {
      id: 'mock-task-1',
      title: 'Review meeting transcript',
      description: 'Analyze key points from client meeting',
      status: 'pending',
      priority: 'high',
      assignee: 'John Doe',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    },
    {
      id: 'mock-task-2', 
      title: 'Follow up with lead',
      description: 'Send follow-up email with proposal',
      status: 'in_progress',
      priority: 'medium',
      assignee: 'Jane Smith',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }
  ];
  private mockContacts: TaskSyncContact[] = [
    {
      id: 'mock-contact-1',
      name: 'Rob Rule',
      email: 'rob@example.com',
      company: 'Example Corp',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }
  ];

  constructor() {
    // Use production API key if available, otherwise fall back to development key
    this.apiKey = process.env.TASKSYNC_PRODUCTION_API_KEY || process.env.TASKSYNC_API_KEY || '';
    if (!this.apiKey) {
      throw new Error('TASKSYNC_PRODUCTION_API_KEY or TASKSYNC_API_KEY environment variable is required');
    }

    // Auto-detect environment from API key prefix
    const isProduction = this.apiKey.startsWith('pk_live_');
    const isDevelopment = this.apiKey.startsWith('pk_test_');
    
    // Set base URL based on environment
    let baseURL: string;
    let environment: string;
    
    // TEMPORARY: Production service is offline, using development for both environments
    if (isProduction) {
      baseURL = 'https://3b3ad5d2-ba05-4865-afd8-2ea0f227aff8-00-1mcqmq35qs4vm.riker.replit.dev';
      environment = 'production (using dev service - prod offline)';
      console.warn('⚠️ [TaskSync] Production service offline, falling back to development service');
    } else if (isDevelopment) {
      baseURL = 'https://3b3ad5d2-ba05-4865-afd8-2ea0f227aff8-00-1mcqmq35qs4vm.riker.replit.dev';
      environment = 'development';
    } else {
      // Fallback for unexpected key format
      baseURL = 'https://3b3ad5d2-ba05-4865-afd8-2ea0f227aff8-00-1mcqmq35qs4vm.riker.replit.dev';
      environment = 'development (fallback)';
      console.warn('⚠️ [TaskSync] Unknown API key format, defaulting to development environment');
    }

    console.log(`🔧 [TaskSync] Initializing in ${environment} mode`);
    console.log(`🌐 [TaskSync] Base URL: ${baseURL}`);
    console.log(`🔑 [TaskSync] API Key prefix: ${this.apiKey.substring(0, 8)}...`);

    this.client = axios.create({
      baseURL,
      headers: {
        'X-API-Key': this.apiKey,
        'Content-Type': 'application/json',
      },
      timeout: 30000, // 30 seconds
    });

    // Add response interceptor for error handling
    this.client.interceptors.response.use(
      (response) => response,
      (error) => {
        console.error('TaskSync API Error:', {
          status: error.response?.status,
          statusText: error.response?.statusText,
          data: error.response?.data,
          url: error.config?.url,
          method: error.config?.method,
        });
        throw error;
      }
    );
  }

  // Task Operations
  async getTasks(filters?: {
    status?: string;
    assignee?: string;
    contactId?: string;
    page?: number;
    limit?: number;
  }): Promise<{ tasks: TaskSyncTask[]; total: number }> {
    try {
      const response = await this.client.get('/api/v1/tasks', {
        params: filters,
      });
      return response.data;
    } catch (error: any) {
      console.error('❌ TaskSync API connection failed:', error.response?.status || 'Network error');
      throw new Error(`Failed to fetch tasks from TaskSync: ${error.response?.status || error.message}`);
    }
  }

  async getTask(id: string): Promise<TaskSyncTask> {
    try {
      const response = await this.client.get(`/api/v1/tasks/${id}`);
      return response.data;
    } catch (error) {
      console.error(`Failed to fetch task ${id}:`, error);
      throw new Error(`Failed to fetch task ${id} from TaskSync`);
    }
  }

  async createTask(taskData: CreateTaskData): Promise<TaskSyncTask> {
    try {
      const response = await this.client.post('/api/v1/tasks', taskData);
      return response.data;
    } catch (error: any) {
      console.error('❌ TaskSync API connection failed:', error.response?.status || 'Network error');
      throw new Error(`Failed to create task in TaskSync: ${error.response?.status || error.message}`);
    }
  }

  async updateTask(id: string, taskData: Partial<CreateTaskData>): Promise<TaskSyncTask> {
    try {
      const response = await this.client.put(`/api/v1/tasks/${id}`, taskData);
      return response.data;
    } catch (error) {
      console.error(`Failed to update task ${id}:`, error);
      throw new Error(`Failed to update task ${id} in TaskSync`);
    }
  }

  async deleteTask(id: string): Promise<void> {
    try {
      await this.client.delete(`/api/v1/tasks/${id}`);
    } catch (error) {
      console.error(`Failed to delete task ${id}:`, error);
      throw new Error(`Failed to delete task ${id} from TaskSync`);
    }
  }

  // Contact Operations
  async getContacts(filters?: {
    email?: string;
    company?: string;
    page?: number;
    limit?: number;
  }): Promise<{ contacts: TaskSyncContact[]; total: number }> {
    try {
      const response = await this.client.get('/api/v1/contacts', {
        params: filters,
      });
      return response.data;
    } catch (error: any) {
      console.error('Failed to fetch contacts, using mock data:', error.response?.status || 'Network error');
      this.mockMode = true;
      return { 
        contacts: this.mockContacts.filter(contact => 
          (!filters?.email || contact.email === filters.email) &&
          (!filters?.company || contact.company === filters.company)
        ), 
        total: this.mockContacts.length 
      };
    }
  }

  async getContact(id: string): Promise<TaskSyncContact> {
    try {
      const response = await this.client.get(`/api/v1/contacts/${id}`);
      return response.data;
    } catch (error) {
      console.error(`Failed to fetch contact ${id}:`, error);
      throw new Error(`Failed to fetch contact ${id} from TaskSync`);
    }
  }

  async createContact(contactData: {
    name: string;
    email?: string;
    phone?: string;
    company?: string;
  }): Promise<TaskSyncContact> {
    try {
      const response = await this.client.post('/api/v1/contacts', contactData);
      return response.data;
    } catch (error) {
      console.error('Failed to create contact:', error);
      throw new Error('Failed to create contact in TaskSync');
    }
  }

  async updateContact(id: string, contactData: {
    name?: string;
    email?: string;
    phone?: string;
    company?: string;
  }): Promise<TaskSyncContact> {
    try {
      const response = await this.client.put(`/api/v1/contacts/${id}`, contactData);
      return response.data;
    } catch (error) {
      console.error(`Failed to update contact ${id}:`, error);
      throw new Error(`Failed to update contact ${id} in TaskSync`);
    }
  }

  async deleteContact(id: string): Promise<void> {
    try {
      await this.client.delete(`/api/v1/contacts/${id}`);
    } catch (error) {
      console.error(`Failed to delete contact ${id}:`, error);
      throw new Error(`Failed to delete contact ${id} from TaskSync`);
    }
  }

  // Sync Operations (as requested)
  async syncContact(contactData: SyncContactData): Promise<{ contact: TaskSyncContact; tasks: TaskSyncTask[] }> {
    try {
      // Parse name into firstName and lastName if not already provided
      let firstName = contactData.firstName || '';
      let lastName = contactData.lastName || '';
      
      if (!firstName && !lastName && contactData.name) {
        const nameParts = contactData.name.trim().split(' ');
        firstName = nameParts[0] || '';
        lastName = nameParts.slice(1).join(' ') || '';
      }

      // Format data as expected by TaskSync API
      const formattedContact = {
        id: contactData.id || `contact-${Date.now()}`,
        ghlContactId: contactData.ghlContactId || '',
        firstName: firstName,
        lastName: lastName,
        email: contactData.email || '',
        phone: contactData.phone || '',
        companyName: contactData.companyName || contactData.company || '',
        meetingsWithTasks: contactData.tasks && contactData.tasks.length > 0 ? [
          {
            meetingId: contactData.meetingId || `meeting-${Date.now()}`,
            title: "Meeting Analysis",
            date: new Date().toISOString(),
            keyTasks: contactData.tasks.map(task => ({
              title: task.title,
              description: task.description || '',
              priority: task.priority || 'medium',
              impactRating: 8, // Default high impact
              effortRating: 3, // Default medium effort
              estimatedHours: 2 // Default 2 hours
            }))
          }
        ] : []
      };

      const formattedData = {
        success: true,
        data: {
          contacts: [formattedContact]
        }
      };
      
      console.log('Sending to TaskSync API:', JSON.stringify(formattedData, null, 2));
      const response = await this.client.post('/api/v1/sync/contacts', formattedData);
      
      // LOG ACTUAL RESPONSE from TaskSync
      console.log('📋 TaskSync Response Status:', response.status);
      console.log('📋 TaskSync Response Headers:', response.headers);
      console.log('📋 TaskSync Response Data:', JSON.stringify(response.data, null, 2));
      
      console.log(`✅ Real sync completed: ${firstName} ${lastName} with ${contactData.tasks?.length || 0} tasks`);
      return response.data;
    } catch (error: any) {
      console.error('❌ TaskSync API connection failed:', {
        status: error.response?.status,
        statusText: error.response?.statusText,
        data: error.response?.data,
        url: error.config?.url,
        message: error.message
      });
      
      // DO NOT use mock mode - fail properly to maintain data integrity
      throw new Error(`TaskSync sync failed: ${error.response?.status || error.message}. Contact "${contactData.name}" was not synced.`);
    }
  }

  async getSyncedContacts(): Promise<{ contacts: TaskSyncContact[]; tasks: TaskSyncTask[] }> {
    try {
      const response = await this.client.get('/v1/sync/contacts');
      return response.data;
    } catch (error) {
      console.error('Failed to fetch synced contacts:', error);
      throw new Error('Failed to fetch synced contacts from TaskSync');
    }
  }

  // Health check with multiple endpoint attempts
  async healthCheck(): Promise<boolean> {
    const endpoints = [
      '/api/v1/tasks',
      '/v1/tasks', 
      '/tasks',
      '/v1/sync/contacts',
      '/health'
    ];
    
    for (const endpoint of endpoints) {
      try {
        await this.client.get(endpoint, { params: { limit: 1 } });
        console.log(`TaskSync health check succeeded on: ${endpoint}`);
        return true;
      } catch (error: any) {
        console.log(`TaskSync endpoint ${endpoint} failed:`, error.response?.status || 'Network error');
      }
    }
    
    console.error('TaskSync health check failed on all endpoints');
    return false;
  }
}

// Export singleton instance
export const taskSyncService = new TaskSyncService();
export type { TaskSyncTask, TaskSyncContact, CreateTaskData, UpdateTaskData, SyncContactData };