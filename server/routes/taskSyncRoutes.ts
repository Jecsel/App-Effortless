import { Router } from 'express';
import { taskSyncService } from '../services/taskSyncService';
import type { CreateTaskData } from '../services/taskSyncService';
import { requireAuth } from '../auth';
import * as Sentry from '@sentry/node';

const router = Router();

// Apply authentication to all routes
router.use(requireAuth);

// Health check endpoint
router.get('/health', async (req, res) => {
  try {
    const isHealthy = await taskSyncService.healthCheck();
    res.json({ 
      status: isHealthy ? 'healthy' : 'unhealthy',
      service: 'TaskSync',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    Sentry.captureException(error, {
      tags: { component: 'TaskSync', action: 'health_check' }
    });
    res.status(500).json({ 
      status: 'error', 
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Task endpoints
router.get('/tasks', async (req, res) => {
  try {
    const { status, assignee, contactId, page, limit } = req.query;
    
    const filters = {
      ...(status && { status: status as string }),
      ...(assignee && { assignee: assignee as string }),
      ...(contactId && { contactId: contactId as string }),
      ...(page && { page: parseInt(page as string) }),
      ...(limit && { limit: parseInt(limit as string) }),
    };

    const result = await taskSyncService.getTasks(filters);
    res.json(result);
  } catch (error) {
    Sentry.captureException(error, {
      tags: { component: 'TaskSync', action: 'get_tasks' },
      user: { id: (req as any).user?.id?.toString() }
    });
    res.status(500).json({ 
      error: error instanceof Error ? error.message : 'Failed to fetch tasks'
    });
  }
});

router.get('/tasks/:id', async (req, res) => {
  try {
    const task = await taskSyncService.getTask(req.params.id);
    res.json(task);
  } catch (error) {
    Sentry.captureException(error, {
      tags: { component: 'TaskSync', action: 'get_task' },
      user: { id: (req as any).user?.id?.toString() },
      extra: { taskId: req.params.id }
    });
    
    if (error instanceof Error && error.message.includes('404')) {
      res.status(404).json({ error: 'Task not found' });
    } else {
      res.status(500).json({ 
        error: error instanceof Error ? error.message : 'Failed to fetch task'
      });
    }
  }
});

router.post('/tasks', async (req, res) => {
  try {
    const taskData: CreateTaskData = req.body;
    
    // Basic validation
    if (!taskData.title || taskData.title.trim() === '') {
      return res.status(400).json({ error: 'Task title is required' });
    }

    const task = await taskSyncService.createTask(taskData);
    res.status(201).json(task);
  } catch (error) {
    Sentry.captureException(error, {
      tags: { component: 'TaskSync', action: 'create_task' },
      user: { id: (req as any).user?.id?.toString() },
      extra: { taskData: req.body }
    });
    res.status(500).json({ 
      error: error instanceof Error ? error.message : 'Failed to create task'
    });
  }
});

router.put('/tasks/:id', async (req, res) => {
  try {
    const taskData = req.body;
    const task = await taskSyncService.updateTask(req.params.id, taskData);
    res.json(task);
  } catch (error) {
    Sentry.captureException(error, {
      tags: { component: 'TaskSync', action: 'update_task' },
      user: { id: (req as any).user?.id?.toString() },
      extra: { taskId: req.params.id, taskData: req.body }
    });
    
    if (error instanceof Error && error.message.includes('404')) {
      res.status(404).json({ error: 'Task not found' });
    } else {
      res.status(500).json({ 
        error: error instanceof Error ? error.message : 'Failed to update task'
      });
    }
  }
});

router.delete('/tasks/:id', async (req, res) => {
  try {
    await taskSyncService.deleteTask(req.params.id);
    res.status(204).send();
  } catch (error) {
    Sentry.captureException(error, {
      tags: { component: 'TaskSync', action: 'delete_task' },
      user: { id: (req as any).user?.id?.toString() },
      extra: { taskId: req.params.id }
    });
    
    if (error instanceof Error && error.message.includes('404')) {
      res.status(404).json({ error: 'Task not found' });
    } else {
      res.status(500).json({ 
        error: error instanceof Error ? error.message : 'Failed to delete task'
      });
    }
  }
});

// Contact endpoints
router.get('/contacts', async (req, res) => {
  try {
    const { email, company, page, limit } = req.query;
    
    const filters = {
      ...(email && { email: email as string }),
      ...(company && { company: company as string }),
      ...(page && { page: parseInt(page as string) }),
      ...(limit && { limit: parseInt(limit as string) }),
    };

    const result = await taskSyncService.getContacts(filters);
    res.json(result);
  } catch (error) {
    Sentry.captureException(error, {
      tags: { component: 'TaskSync', action: 'get_contacts' },
      user: { id: (req as any).user?.id?.toString() }
    });
    res.status(500).json({ 
      error: error instanceof Error ? error.message : 'Failed to fetch contacts'
    });
  }
});

router.get('/contacts/:id', async (req, res) => {
  try {
    const contact = await taskSyncService.getContact(req.params.id);
    res.json(contact);
  } catch (error) {
    Sentry.captureException(error, {
      tags: { component: 'TaskSync', action: 'get_contact' },
      user: { id: (req as any).user?.id?.toString() },
      extra: { contactId: req.params.id }
    });
    
    if (error instanceof Error && error.message.includes('404')) {
      res.status(404).json({ error: 'Contact not found' });
    } else {
      res.status(500).json({ 
        error: error instanceof Error ? error.message : 'Failed to fetch contact'
      });
    }
  }
});

router.post('/contacts', async (req, res) => {
  try {
    const contactData = req.body;
    
    // Basic validation
    if (!contactData.name || contactData.name.trim() === '') {
      return res.status(400).json({ error: 'Contact name is required' });
    }

    const contact = await taskSyncService.createContact(contactData);
    res.status(201).json(contact);
  } catch (error) {
    Sentry.captureException(error, {
      tags: { component: 'TaskSync', action: 'create_contact' },
      user: { id: (req as any).user?.id?.toString() },
      extra: { contactData: req.body }
    });
    res.status(500).json({ 
      error: error instanceof Error ? error.message : 'Failed to create contact'
    });
  }
});

router.put('/contacts/:id', async (req, res) => {
  try {
    const contactData = req.body;
    const contact = await taskSyncService.updateContact(req.params.id, contactData);
    res.json(contact);
  } catch (error) {
    Sentry.captureException(error, {
      tags: { component: 'TaskSync', action: 'update_contact' },
      user: { id: (req as any).user?.id?.toString() },
      extra: { contactId: req.params.id, contactData: req.body }
    });
    
    if (error instanceof Error && error.message.includes('404')) {
      res.status(404).json({ error: 'Contact not found' });
    } else {
      res.status(500).json({ 
        error: error instanceof Error ? error.message : 'Failed to update contact'
      });
    }
  }
});

router.delete('/contacts/:id', async (req, res) => {
  try {
    await taskSyncService.deleteContact(req.params.id);
    res.status(204).send();
  } catch (error) {
    Sentry.captureException(error, {
      tags: { component: 'TaskSync', action: 'delete_contact' },
      user: { id: (req as any).user?.id?.toString() },
      extra: { contactId: req.params.id }
    });
    
    if (error instanceof Error && error.message.includes('404')) {
      res.status(404).json({ error: 'Contact not found' });
    } else {
      res.status(500).json({ 
        error: error instanceof Error ? error.message : 'Failed to delete contact'
      });
    }
  }
});

// Sync endpoints (as requested)
router.post('/sync/contacts', async (req, res) => {
  try {
    const syncData = req.body;
    
    // Basic validation
    if (!syncData.name || syncData.name.trim() === '') {
      return res.status(400).json({ error: 'Contact name is required for sync' });
    }

    const result = await taskSyncService.syncContact(syncData);
    res.status(201).json(result);
  } catch (error) {
    Sentry.captureException(error, {
      tags: { component: 'TaskSync', action: 'sync_contact' },
      user: { id: (req as any).user?.id?.toString() },
      extra: { syncData: req.body }
    });
    res.status(500).json({ 
      error: error instanceof Error ? error.message : 'Failed to sync contact'
    });
  }
});

router.get('/sync/contacts', async (req, res) => {
  try {
    const result = await taskSyncService.getSyncedContacts();
    res.json(result);
  } catch (error) {
    Sentry.captureException(error, {
      tags: { component: 'TaskSync', action: 'get_synced_contacts' },
      user: { id: (req as any).user?.id?.toString() }
    });
    res.status(500).json({ 
      error: error instanceof Error ? error.message : 'Failed to fetch synced contacts'
    });
  }
});

export default router;