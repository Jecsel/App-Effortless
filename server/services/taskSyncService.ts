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

class TaskSyncService {
  private client: AxiosInstance;
  private apiKey: string;

  constructor() {
    this.apiKey = process.env.TASKSYNC_API_KEY || '';
    if (!this.apiKey) {
      throw new Error('TASKSYNC_API_KEY environment variable is required');
    }

    this.client = axios.create({
      baseURL: 'https://task-sync-api.replit.app',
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
    } catch (error) {
      console.error('Failed to fetch tasks:', error);
      throw new Error('Failed to fetch tasks from TaskSync');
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
    } catch (error) {
      console.error('Failed to create task:', error);
      throw new Error('Failed to create task in TaskSync');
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
    } catch (error) {
      console.error('Failed to fetch contacts:', error);
      throw new Error('Failed to fetch contacts from TaskSync');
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

  // Health check
  async healthCheck(): Promise<boolean> {
    try {
      await this.client.get('/api/v1/tasks', { params: { limit: 1 } });
      return true;
    } catch (error) {
      console.error('TaskSync health check failed:', error);
      return false;
    }
  }
}

// Export singleton instance
export const taskSyncService = new TaskSyncService();
export type { TaskSyncTask, TaskSyncContact, CreateTaskData, UpdateTaskData };