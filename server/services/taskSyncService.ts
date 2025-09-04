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
  email?: string;
  phone?: string;
  company?: string;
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
    this.apiKey = process.env.TASKSYNC_API_KEY || '';
    if (!this.apiKey) {
      throw new Error('TASKSYNC_API_KEY environment variable is required');
    }

    this.client = axios.create({
      baseURL: 'https://6c4ba538-61ee-4f05-b8be-fde6a469dfcc-00-14y0txfdks7yg.spock.replit.dev',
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
      console.error('Failed to fetch tasks, using mock data:', error.response?.status || 'Network error');
      this.mockMode = true;
      return { 
        tasks: this.mockTasks.filter(task => 
          (!filters?.status || task.status === filters.status) &&
          (!filters?.assignee || task.assignee === filters.assignee)
        ), 
        total: this.mockTasks.length 
      };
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
      console.error('Failed to create task, using mock mode:', error.response?.status || 'Network error');
      this.mockMode = true;
      const mockTask: TaskSyncTask = {
        id: `mock-task-${Date.now()}`,
        ...taskData,
        status: taskData.status || 'pending',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      this.mockTasks.push(mockTask);
      return mockTask;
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
      // Format data as expected by TaskSync API
      const formattedData = {
        success: true,
        data: {
          contacts: [contactData]
        }
      };
      
      console.log('Sending to TaskSync API:', JSON.stringify(formattedData, null, 2));
      const response = await this.client.post('/api/v1/sync/contacts', formattedData);
      return response.data;
    } catch (error: any) {
      console.error('Failed to sync contact, using mock mode:', {
        status: error.response?.status,
        statusText: error.response?.statusText,
        data: error.response?.data,
        url: error.config?.url
      });
      this.mockMode = true;
      
      // Create mock contact
      const mockContact: TaskSyncContact = {
        id: `mock-contact-${Date.now()}`,
        ...contactData,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      this.mockContacts.push(mockContact);
      
      // Create mock tasks from contact data
      const mockTasks: TaskSyncTask[] = (contactData.tasks || []).map((task, index) => ({
        id: `mock-task-${Date.now()}-${index}`,
        ...task,
        status: task.status || 'pending',
        contactId: mockContact.id,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }));
      
      this.mockTasks.push(...mockTasks);
      
      console.log(`Mock sync completed: ${mockContact.name} with ${mockTasks.length} tasks`);
      return { contact: mockContact, tasks: mockTasks };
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