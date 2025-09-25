import { Router } from 'express';
import { taskSyncService } from '../services/taskSyncService';
import type { CreateTaskData } from '../services/taskSyncService';
import { requireAuth } from '../auth';
import * as Sentry from '@sentry/node';
import axios from 'axios';

const router = Router();

// Test endpoint without auth (placed before requireAuth middleware)
router.post('/test-sync', async (req, res) => {
  try {
    // Fetch all contacts with tasks from our external API
    const response = await axios.get('http://localhost:5000/api/external/contacts?withTasksOnly=true', {
      headers: {
        'Authorization': `Bearer ${process.env.API_KEY || 'eva_live_ab9e9e63a06871a00e195112bdd78ac84f9fd0ed12378b6787cd7bebce739891'}`
      }
    });

    const contacts = response.data.data.contacts;
    const syncResults = [];
    let successCount = 0;
    let errorCount = 0;

    // Test with first contact only
    const testContact = contacts[0];
    if (testContact) {
      try {
        // Transform our contact format to TaskSync format with new structure
        const syncData = {
          name: `${testContact.firstName} ${testContact.lastName}`.trim(),
          firstName: testContact.firstName,
          lastName: testContact.lastName,
          email: testContact.email,
          phone: testContact.phone,
          company: testContact.companyName,
          companyName: testContact.companyName,
          id: testContact.id?.toString(),
          ghlContactId: testContact.ghlContactId,
          meetingId: undefined,
          tasks: []
        };

        // Extract tasks from first meeting
        if (testContact.meetingsWithTasks && testContact.meetingsWithTasks[0]) {
          const meeting = testContact.meetingsWithTasks[0];
          syncData.meetingId = meeting.id?.toString() || meeting.meetingId || `meeting-${Date.now()}`;
          
          if (meeting.keyTasks && Array.isArray(meeting.keyTasks)) {
            // DEBUG: Log task count before processing
            console.log(`[TaskSyncRoutes] Processing ${meeting.keyTasks.length} tasks from meeting ${meeting.id || meeting.meetingId}`);
            const meetingTasks = meeting.keyTasks.map((task: any) => ({
              title: task.title || task,
              description: task.description || `Task from meeting: ${meeting.title}`,
              status: 'pending' as const,
              priority: task.priority || 'medium'
            }));
            (syncData.tasks as any[]).push(...meetingTasks);
          }
        }

        const result = await taskSyncService.syncContact(syncData);
        syncResults.push({
          contact: syncData.name,
          email: syncData.email,
          tasksCount: syncData.tasks.length,
          success: true,
          result
        });
        successCount++;
      } catch (error) {
        syncResults.push({
          contact: `${testContact.firstName} ${testContact.lastName}`.trim(),
          email: testContact.email,
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
        errorCount++;
      }
    }

    res.json({
      success: true,
      test: true,
      summary: {
        totalContacts: 1,
        syncedContacts: successCount,
        errors: errorCount,
        message: `Test sync completed: ${successCount} contact synced to TaskSync`
      },
      details: syncResults
    });
  } catch (error) {
    console.error('Test sync error:', error);
    res.status(500).json({ 
      success: false,
      test: true,
      error: error instanceof Error ? error.message : 'Failed to test sync'
    });
  }
});

// Apply authentication to all other routes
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

    // VALIDATION: Don't sync contacts with 0 tasks
    if (!syncData.tasks || !Array.isArray(syncData.tasks) || syncData.tasks.length === 0) {
      return res.status(400).json({ 
        error: 'Contact must have at least 1 task to sync',
        message: 'Contacts with 0 tasks are not synced to TaskSync' 
      });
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

// Sync all contacts with tasks from our system to TaskSync
router.post('/sync-all-contacts', async (req, res) => {
  try {
    // Fetch all contacts with tasks from our external API
    const response = await axios.get('http://localhost:5000/api/external/contacts?withTasksOnly=true', {
      headers: {
        'Authorization': `Bearer ${process.env.API_KEY || 'eva_live_ab9e9e63a06871a00e195112bdd78ac84f9fd0ed12378b6787cd7bebce739891'}`
      }
    });

    const contacts = response.data.data.contacts;
    const syncResults = [];
    let successCount = 0;
    let errorCount = 0;

    for (const contact of contacts) {
      try {
        // Transform our contact format to TaskSync format
        const syncData = {
          name: `${contact.firstName} ${contact.lastName}`.trim(),
          email: contact.email,
          phone: contact.phone,
          company: contact.companyName,
          tasks: []
        };

        // Extract all tasks from all meetings
        for (const meeting of contact.meetingsWithTasks) {
          if (meeting.keyTasks && Array.isArray(meeting.keyTasks) && meeting.keyTasks.length > 0) {
            const meetingTasks = meeting.keyTasks.map((task: any) => ({
              title: task.title || task,
              description: task.description || `Task from meeting: ${meeting.title}`,
              status: 'pending' as const,
              priority: task.priority || 'medium',
              estimatedHours: task.estimatedHours || null,
              meetingId: meeting.meetingId,
              meetingTitle: meeting.title,
              meetingDate: meeting.date
            }));
            (syncData.tasks as any[]).push(...meetingTasks);
          }
        }

        // Only sync contacts that have tasks
        if (syncData.tasks.length > 0) {
          const result = await taskSyncService.syncContact(syncData);
          syncResults.push({
            contact: syncData.name,
            email: syncData.email,
            tasksCount: syncData.tasks.length,
            success: true,
            result
          });
          successCount++;
        }
      } catch (error) {
        syncResults.push({
          contact: `${contact.firstName} ${contact.lastName}`.trim(),
          email: contact.email,
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
        errorCount++;
      }
    }

    res.json({
      success: true,
      summary: {
        totalContacts: contacts.length,
        syncedContacts: successCount,
        errors: errorCount,
        message: `Successfully synced ${successCount} contacts with tasks to TaskSync`
      },
      details: syncResults
    });
  } catch (error) {
    Sentry.captureException(error, {
      tags: { component: 'TaskSync', action: 'sync_all_contacts' },
      user: { id: (req as any).user?.id?.toString() }
    });
    res.status(500).json({ 
      error: error instanceof Error ? error.message : 'Failed to sync all contacts'
    });
  }
});

// Manual sync trigger endpoint
router.post('/manual-sync', requireAuth, async (req, res) => {
  try {
    const { taskSyncScheduler } = await import('../services/taskSyncScheduler');
    
    console.log('📲 [TaskSync] Manual sync triggered by user');
    
    // Perform manual sync
    const result = await taskSyncScheduler.performManualSync();
    
    if (result.success) {
      res.json({
        success: true,
        message: `Manual sync completed successfully`,
        contactsSynced: result.contactsSynced,
        tasksSynced: result.tasksSynced
      });
    } else {
      res.status(500).json({
        success: false,
        message: 'Manual sync failed',
        errors: result.errors
      });
    }
  } catch (error) {
    console.error('[TaskSync] Manual sync error:', error);
    Sentry.captureException(error, {
      tags: { component: 'TaskSync', action: 'manual_sync' },
      user: { id: (req as any).user?.id?.toString() }
    });
    res.status(500).json({ 
      success: false,
      error: error instanceof Error ? error.message : 'Failed to trigger manual sync'
    });
  }
});

// Get sync status endpoint
router.get('/sync-status', requireAuth, async (req, res) => {
  try {
    const { taskSyncScheduler } = await import('../services/taskSyncScheduler');
    
    const syncInfo = await taskSyncScheduler.getLastSyncInfo();
    
    res.json({
      lastSync: syncInfo.lastSync,
      nextScheduled: syncInfo.nextScheduled,
      intervalMinutes: 30
    });
  } catch (error) {
    Sentry.captureException(error, {
      tags: { component: 'TaskSync', action: 'get_sync_status' },
      user: { id: (req as any).user?.id?.toString() }
    });
    res.status(500).json({ 
      error: error instanceof Error ? error.message : 'Failed to get sync status'
    });
  }
});

export default router;