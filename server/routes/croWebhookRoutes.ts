import { Router } from 'express';
import { requireAuth } from '../auth';
import { webhookService } from '../services/webhookService';
import { storage } from '../storage';

const croWebhookRoutes = Router();

// Send meeting transcript to CRO Bot webhook
croWebhookRoutes.post('/api/cro-webhook/send/:meetingId', requireAuth, async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    
    // Check if meeting exists and user has access
    const meeting = await storage.getMeetingById(meetingId);
    if (!meeting) {
      return res.status(404).json({ error: 'Meeting not found' });
    }
    
    // Check user permission (either owner or admin)
    const user = req.user as any;
    if (meeting.userId !== user.id && user.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    // Send to webhook - pass the host to determine environment
    const host = req.get('host') || '';
    const result = await webhookService.sendMeetingToWebhook(meetingId, host);
    
    res.json({
      success: true,
      webhookLog: result,
      chatUrl: result.responseData?.chatUrl
    });
  } catch (error: any) {
    console.error('[CROWebhookRoutes] Error sending webhook:', error);
    res.status(500).json({ 
      error: error.message || 'Failed to send webhook' 
    });
  }
});

// Get webhook logs for a meeting
croWebhookRoutes.get('/api/cro-webhook/logs/:meetingId', requireAuth, async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    
    // Check if meeting exists and user has access
    const meeting = await storage.getMeetingById(meetingId);
    if (!meeting) {
      return res.status(404).json({ error: 'Meeting not found' });
    }
    
    // Check user permission
    const user = req.user as any;
    if (meeting.userId !== user.id && user.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    // Get webhook logs
    const logs = await storage.getWebhookLogsByMeetingId(meetingId);
    
    res.json({
      success: true,
      logs: logs
    });
  } catch (error: any) {
    console.error('[CROWebhookRoutes] Error getting webhook logs:', error);
    res.status(500).json({ 
      error: error.message || 'Failed to get webhook logs' 
    });
  }
});

// Retry a failed webhook
croWebhookRoutes.post('/api/cro-webhook/retry/:logId', requireAuth, async (req, res) => {
  try {
    const logId = parseInt(req.params.logId);
    
    // Check if log exists
    const webhookLog = await storage.getWebhookLogById(logId);
    if (!webhookLog) {
      return res.status(404).json({ error: 'Webhook log not found' });
    }
    
    // Check if meeting exists and user has access
    const meeting = await storage.getMeetingById(webhookLog.meetingId);
    if (!meeting) {
      return res.status(404).json({ error: 'Meeting not found' });
    }
    
    // Check user permission
    const user = req.user as any;
    if (meeting.userId !== user.id && user.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    // Retry webhook - pass the host to determine environment
    const host = req.get('host') || '';
    const result = await webhookService.retryWebhook(logId, host);
    
    res.json({
      success: true,
      webhookLog: result,
      chatUrl: result.responseData?.chatUrl
    });
  } catch (error: any) {
    console.error('[CROWebhookRoutes] Error retrying webhook:', error);
    res.status(500).json({ 
      error: error.message || 'Failed to retry webhook' 
    });
  }
});

// Get all webhook logs (admin only)
croWebhookRoutes.get('/api/cro-webhook/logs', requireAuth, async (req, res) => {
  try {
    const user = req.user as any;
    
    // Check if user is admin
    if (user.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }
    
    const limit = parseInt(req.query.limit as string) || 100;
    
    // Get webhook logs
    const logs = await storage.getWebhookLogs(limit);
    
    res.json({
      success: true,
      logs: logs
    });
  } catch (error: any) {
    console.error('[CROWebhookRoutes] Error getting all webhook logs:', error);
    res.status(500).json({ 
      error: error.message || 'Failed to get webhook logs' 
    });
  }
});

// Health check endpoint for CRO Bot webhook
croWebhookRoutes.get('/api/cro-webhook/health', async (req, res) => {
  try {
    const host = req.get('host') || '';
    const webhookHealth = await webhookService.checkWebhookHealth(host);
    
    res.json({
      success: true,
      status: webhookHealth.status,
      details: webhookHealth.details,
      lastCheck: new Date().toISOString()
    });
  } catch (error: any) {
    console.error('[CROWebhookRoutes] Error checking webhook health:', error);
    res.status(500).json({ 
      success: false,
      status: 'error',
      error: error.message || 'Failed to check webhook health' 
    });
  }
});

export default croWebhookRoutes;