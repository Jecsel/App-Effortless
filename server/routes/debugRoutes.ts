import { Router } from 'express';
import { automationDebugLogger } from '../services/automationDebugLogger';
import { logger } from '../services/productionLogger';
import { db } from '../db';
import { meetings, transcripts, analyses, analysisShareLinks, syncHistory } from '@shared/schema';
import { eq, desc, and, gte, sql, count } from 'drizzle-orm';

const router = Router();

// Get debug logs with filtering
router.get('/api/debug/logs', async (req, res) => {
  try {
    const { category, level, component, limit = 100, since } = req.query;
    
    const logs = automationDebugLogger.getDebugLogs({
      category: category as string,
      level: level as string,
      component: component as string,
      limit: parseInt(limit as string),
      since: since ? new Date(since as string) : undefined
    });

    res.json({
      success: true,
      logs,
      count: logs.length
    });
  } catch (error: any) {
    logger.error('Failed to fetch debug logs', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Get error patterns
router.get('/api/debug/errors', async (req, res) => {
  try {
    const patterns = automationDebugLogger.getErrorPatterns();
    const critical = automationDebugLogger.getCriticalErrors();
    
    res.json({
      success: true,
      patterns,
      critical,
      totalPatterns: patterns.length,
      totalCritical: critical.length
    });
  } catch (error: any) {
    logger.error('Failed to fetch error patterns', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Get performance statistics
router.get('/api/debug/performance', async (req, res) => {
  try {
    const stats = automationDebugLogger.getPerformanceStats();
    
    // Sort by average duration
    const sorted = Object.entries(stats)
      .sort(([, a], [, b]) => b.avg - a.avg)
      .reduce((acc, [key, value]) => {
        acc[key] = value;
        return acc;
      }, {} as typeof stats);
    
    res.json({
      success: true,
      stats: sorted,
      totalOperations: Object.keys(stats).length
    });
  } catch (error: any) {
    logger.error('Failed to fetch performance stats', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Get system health status
router.get('/api/debug/health', async (req, res) => {
  try {
    const health = await automationDebugLogger.getSystemHealth();
    
    // Additional health checks
    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 3600000);
    const oneDayAgo = new Date(now.getTime() - 86400000);
    
    // Check recent sync activity
    const [recentSyncs] = await db
      .select({ count: count() })
      .from(syncHistory)
      .where(gte(syncHistory.startedAt, oneHourAgo));
    
    // Check recent analyses
    const [recentAnalyses] = await db
      .select({ count: count() })
      .from(analyses)
      .where(gte(analyses.createdAt, oneDayAgo));
    
    // Check TradieVA sessions
    const [tradieVASessions] = await db
      .select({ count: count() })
      .from(meetings)
      .where(
        and(
          sql`${meetings.title} ILIKE '%tradieva%'`,
          gte(meetings.createdAt, oneDayAgo)
        )
      );
    
    res.json({
      success: true,
      ...health,
      additionalMetrics: {
        recentSyncs: recentSyncs?.count || 0,
        recentAnalyses: recentAnalyses?.count || 0,
        tradieVASessions: tradieVASessions?.count || 0,
        timestamp: now.toISOString()
      }
    });
  } catch (error: any) {
    logger.error('Failed to fetch system health', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Get automation statistics
router.get('/api/debug/automation-stats', async (req, res) => {
  try {
    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 86400000);
    const oneWeekAgo = new Date(now.getTime() - 604800000);
    
    // Get meeting statistics
    const [totalMeetings] = await db
      .select({ count: count() })
      .from(meetings);
    
    const [recentMeetings] = await db
      .select({ count: count() })
      .from(meetings)
      .where(gte(meetings.createdAt, oneDayAgo));
    
    // Get transcript statistics
    const [totalTranscripts] = await db
      .select({ count: count() })
      .from(transcripts);
    
    const [recentTranscripts] = await db
      .select({ count: count() })
      .from(transcripts)
      .where(gte(transcripts.createdAt, oneDayAgo));
    
    // Get analysis statistics
    const [totalAnalyses] = await db
      .select({ count: count() })
      .from(analyses);
    
    const [completedAnalyses] = await db
      .select({ count: count() })
      .from(analyses)
      .where(sql`${analyses.sentimentScore} IS NOT NULL`);
    
    // Get shared link statistics
    const [totalSharedLinks] = await db
      .select({ count: count() })
      .from(analysisShareLinks);
    
    const [activeSharedLinks] = await db
      .select({ count: count() })
      .from(analysisShareLinks)
      .where(gte(analysisShareLinks.expiresAt, now));
    
    res.json({
      success: true,
      meetings: {
        total: totalMeetings?.count || 0,
        recent24h: recentMeetings?.count || 0
      },
      transcripts: {
        total: totalTranscripts?.count || 0,
        recent24h: recentTranscripts?.count || 0
      },
      analyses: {
        total: totalAnalyses?.count || 0,
        completed: completedAnalyses?.count || 0,
        completionRate: totalAnalyses?.count 
          ? Math.round((completedAnalyses?.count || 0) / totalAnalyses.count * 100) 
          : 0
      },
      sharedLinks: {
        total: totalSharedLinks?.count || 0,
        active: activeSharedLinks?.count || 0
      },
      timestamp: now.toISOString()
    });
  } catch (error: any) {
    logger.error('Failed to fetch automation stats', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Export logs for analysis
router.get('/api/debug/export', async (req, res) => {
  try {
    const exportData = automationDebugLogger.exportLogs();
    
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="debug-logs-${Date.now()}.json"`);
    res.send(exportData);
  } catch (error: any) {
    logger.error('Failed to export debug logs', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Clear debug logs (development only)
router.post('/api/debug/clear', async (req, res) => {
  try {
    if (process.env.NODE_ENV === 'production') {
      return res.status(403).json({ 
        success: false, 
        error: 'Cannot clear logs in production' 
      });
    }
    
    automationDebugLogger.clearLogs();
    logger.info('Debug logs cleared');
    
    res.json({ 
      success: true, 
      message: 'Debug logs cleared' 
    });
  } catch (error: any) {
    logger.error('Failed to clear debug logs', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Trigger test logs for debugging
router.post('/api/debug/test', async (req, res) => {
  try {
    if (process.env.NODE_ENV === 'production') {
      return res.status(403).json({ 
        success: false, 
        error: 'Test logs disabled in production' 
      });
    }
    
    // Generate test logs for each category
    automationDebugLogger.logZoomSync('test_sync', { 
      meetingId: 12345, 
      topic: 'Test Meeting' 
    }, true);
    
    automationDebugLogger.logAIAnalysis('personal_profile', 'name', {
      analysisId: 1,
      meetingId: 12345,
      confidence: 0.95
    }, 250);
    
    automationDebugLogger.logWorkflowStep('TestComponent', 'test_action', {
      step: 1,
      status: 'testing'
    });
    
    automationDebugLogger.logDatabaseOperation('SELECT', 'meetings', true, 45);
    
    automationDebugLogger.logError('TestComponent', 'test_error', 
      new Error('This is a test error'));
    
    res.json({ 
      success: true, 
      message: 'Test logs generated' 
    });
  } catch (error: any) {
    logger.error('Failed to generate test logs', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

export default router;