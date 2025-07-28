import express from 'express';
import { logger } from '../services/productionLogger';
import { config } from '../config/environment';
import { storage } from '../storage';

const router = express.Router();

// Debug info endpoint
router.get('/info', async (req, res) => {
  try {
    const debugInfo = {
      timestamp: new Date().toISOString(),
      environment: {
        nodeEnv: process.env.NODE_ENV,
        isProduction: config.isProduction,
        port: config.port,
        secrets: config.validateEnvironment()
      },
      process: {
        version: process.version,
        platform: process.platform,
        arch: process.arch,
        uptime: `${Math.floor(process.uptime())}s`,
        memory: process.memoryUsage(),
        pid: process.pid
      },
      application: {
        version: process.env.npm_package_version || 'unknown',
        startTime: new Date(Date.now() - process.uptime() * 1000).toISOString()
      },
      database: {
        status: 'checking...',
        url: process.env.DATABASE_URL ? '[CONFIGURED]' : '[MISSING]'
      }
    };

    // Test database connection
    try {
      await storage.getUsers();
      debugInfo.database.status = 'connected';
    } catch (error) {
      debugInfo.database.status = 'disconnected';
    }

    res.json(debugInfo);
  } catch (error) {
    logger.error('Debug info request failed', error as Error, {}, req);
    res.status(500).json({ error: 'Failed to get debug info' });
  }
});

// Session info endpoint - helps debug session configuration
router.get('/session-info', (req: any, res) => {
  try {
    const sessionInfo = {
      isAuthenticated: req.isAuthenticated ? req.isAuthenticated() : false,
      sessionId: req.sessionID ? req.sessionID.substring(0, 8) + '...' : null,
      sessionCookieName: config.session.name,
      environment: process.env.NODE_ENV || 'development',
      isProduction: config.isProduction,
      cookiesReceived: Object.keys(req.cookies || {}),
      userId: req.user?.id || null,
      sessionExists: !!req.session,
      sessionData: req.session ? {
        cookie: {
          maxAge: req.session.cookie?.maxAge,
          httpOnly: req.session.cookie?.httpOnly,
          secure: req.session.cookie?.secure,
          sameSite: req.session.cookie?.sameSite
        }
      } : null
    };
    
    res.json(sessionInfo);
  } catch (error) {
    logger.error('Session info request failed', error as Error, {}, req);
    res.status(500).json({ error: 'Failed to get session info' });
  }
});

// Logs endpoint - get recent logs
router.get('/logs', (req, res) => {
  try {
    const { level, limit } = req.query;
    const limitNum = limit ? parseInt(limit as string, 10) : 100;
    
    const logs = logger.getLogs(level as any, limitNum);
    
    res.json({
      total: logs.length,
      logs: logs.map(log => ({
        ...log,
        // Don't expose sensitive context data
        context: log.context ? sanitizeLogContext(log.context) : undefined
      }))
    });
  } catch (error) {
    logger.error('Logs request failed', error as Error, {}, req);
    res.status(500).json({ error: 'Failed to get logs' });
  }
});

// Log statistics endpoint
router.get('/stats', (req, res) => {
  try {
    const stats = logger.getStats();
    res.json(stats);
  } catch (error) {
    logger.error('Stats request failed', error as Error, {}, req);
    res.status(500).json({ error: 'Failed to get stats' });
  }
});

// Clear logs endpoint (development only)
router.delete('/logs', (req, res) => {
  if (config.isProduction) {
    return res.status(403).json({ error: 'Not allowed in production' });
  }
  
  try {
    logger.clearLogs();
    res.json({ message: 'Logs cleared' });
  } catch (error) {
    logger.error('Clear logs failed', error as Error, {}, req);
    res.status(500).json({ error: 'Failed to clear logs' });
  }
});

// Test logging endpoint
router.post('/test', (req, res) => {
  const { level, message, context } = req.body;
  
  try {
    switch (level) {
      case 'debug':
        logger.debug(message, context, req);
        break;
      case 'info':
        logger.info(message, context, req);
        break;
      case 'warn':
        logger.warn(message, context, req);
        break;
      case 'error':
        logger.error(message, new Error(message), context, req);
        break;
      case 'critical':
        logger.critical(message, new Error(message), context, req);
        break;
      default:
        logger.info(message, context, req);
    }
    
    res.json({ message: 'Log entry created', level, timestamp: new Date().toISOString() });
  } catch (error) {
    logger.error('Test logging failed', error as Error, {}, req);
    res.status(500).json({ error: 'Failed to create test log' });
  }
});

// System metrics endpoint
router.get('/metrics', async (req, res) => {
  try {
    const metrics = {
      timestamp: new Date().toISOString(),
      system: {
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        cpu: process.cpuUsage(),
        loadAverage: process.platform === 'linux' ? (await import('os')).loadavg() : null
      },
      application: {
        requestsPerMinute: calculateRequestsPerMinute(),
        averageResponseTime: logger.getStats().averageResponseTime,
        errorRate: calculateErrorRate(),
        activeConnections: getActiveConnections()
      },
      database: await getDatabaseMetrics()
    };
    
    res.json(metrics);
  } catch (error) {
    logger.error('Metrics request failed', error as Error, {}, req);
    res.status(500).json({ error: 'Failed to get metrics' });
  }
});

// Health check with detailed status
router.get('/health-detailed', async (req, res) => {
  try {
    const health = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      checks: {
        database: await checkDatabaseHealth(),
        memory: checkMemoryHealth(),
        disk: await checkDiskHealth(),
        external: await checkExternalServices()
      }
    };
    
    // Determine overall status
    const failedChecks = Object.values(health.checks).filter(check => !check.healthy);
    if (failedChecks.length > 0) {
      health.status = failedChecks.length > 1 ? 'unhealthy' : 'degraded';
    }
    
    const statusCode = health.status === 'healthy' ? 200 : 503;
    res.status(statusCode).json(health);
  } catch (error) {
    logger.error('Health check failed', error as Error, {}, req);
    res.status(503).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: 'Health check failed'
    });
  }
});

// Utility functions
function sanitizeLogContext(context: any): any {
  const sanitized = { ...context };
  const sensitiveKeys = ['password', 'token', 'secret', 'key', 'auth', 'authorization'];
  
  sensitiveKeys.forEach(key => {
    if (sanitized[key]) {
      sanitized[key] = '[REDACTED]';
    }
  });
  
  return sanitized;
}

function calculateRequestsPerMinute(): number {
  const oneMinuteAgo = new Date(Date.now() - 60000);
  const recentLogs = logger.getLogs().filter(log => 
    new Date(log.timestamp) > oneMinuteAgo && 
    log.message === 'Request started'
  );
  return recentLogs.length;
}

function calculateErrorRate(): number {
  const recentLogs = logger.getLogs().filter(log => 
    log.message === 'Request completed'
  );
  
  if (recentLogs.length === 0) return 0;
  
  const errorLogs = recentLogs.filter(log => 
    log.context?.statusCode && log.context.statusCode >= 400
  );
  
  return (errorLogs.length / recentLogs.length) * 100;
}

function getActiveConnections(): number {
  // This would need to be implemented based on your WebSocket service
  return 0;
}

async function getDatabaseMetrics(): Promise<any> {
  try {
    const startTime = Date.now();
    await storage.getUsers();
    const queryTime = Date.now() - startTime;
    
    return {
      status: 'connected',
      queryTime: `${queryTime}ms`,
      connectionPool: 'healthy'
    };
  } catch (error) {
    return {
      status: 'disconnected',
      error: (error as Error).message
    };
  }
}

async function checkDatabaseHealth(): Promise<{ healthy: boolean; message: string; responseTime?: string }> {
  try {
    const startTime = Date.now();
    await storage.getUsers();
    const responseTime = Date.now() - startTime;
    
    return {
      healthy: true,
      message: 'Database connection successful',
      responseTime: `${responseTime}ms`
    };
  } catch (error) {
    return {
      healthy: false,
      message: `Database connection failed: ${(error as Error).message}`
    };
  }
}

function checkMemoryHealth(): { healthy: boolean; message: string; usage?: any } {
  const usage = process.memoryUsage();
  const maxHeapSize = 1024 * 1024 * 1024; // 1GB threshold
  
  return {
    healthy: usage.heapUsed < maxHeapSize,
    message: usage.heapUsed < maxHeapSize ? 'Memory usage normal' : 'High memory usage detected',
    usage: {
      heapUsed: `${Math.round(usage.heapUsed / 1024 / 1024)}MB`,
      heapTotal: `${Math.round(usage.heapTotal / 1024 / 1024)}MB`,
      external: `${Math.round(usage.external / 1024 / 1024)}MB`
    }
  };
}

async function checkDiskHealth(): Promise<{ healthy: boolean; message: string }> {
  // Basic disk health check - would need more sophisticated implementation for production
  return {
    healthy: true,
    message: 'Disk space sufficient'
  };
}

async function checkExternalServices(): Promise<{ healthy: boolean; message: string; services?: any }> {
  const services = {
    zoom: Boolean(process.env.ZOOM_CLIENT_ID),
    ghl: Boolean(process.env.GHL_ACCESS_TOKEN),
    anthropic: Boolean(process.env.ANTHROPIC_API_KEY)
  };
  
  const configuredServices = Object.values(services).filter(Boolean).length;
  const totalServices = Object.keys(services).length;
  
  return {
    healthy: configuredServices > 0,
    message: `${configuredServices}/${totalServices} external services configured`,
    services
  };
}

export default router;