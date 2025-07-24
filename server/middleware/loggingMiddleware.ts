import { Request, Response, NextFunction } from 'express';
import { logger } from '../services/productionLogger';

// Enhanced request logging with detailed context
export function enhancedRequestLogger(req: Request, res: Response, next: NextFunction) {
  const startTime = Date.now();
  const requestId = Math.random().toString(36).substr(2, 9);
  
  // Add request ID to request object
  (req as any).requestId = requestId;
  res.setHeader('X-Request-ID', requestId);

  // Log request details
  logger.info('Request started', {
    method: req.method,
    url: req.url,
    userAgent: req.get('User-Agent'),
    ip: req.ip || req.connection.remoteAddress,
    contentType: req.get('Content-Type'),
    contentLength: req.get('Content-Length'),
    headers: {
      authorization: req.get('Authorization') ? '[REDACTED]' : undefined,
      'x-forwarded-for': req.get('X-Forwarded-For'),
      'x-real-ip': req.get('X-Real-IP'),
    },
    query: Object.keys(req.query).length > 0 ? req.query : undefined,
    body: req.method !== 'GET' && req.body ? 
      sanitizeBody(req.body) : undefined
  }, req);

  // Override response methods to capture response data
  const originalSend = res.send;
  const originalJson = res.json;
  const originalEnd = res.end;

  let responseBody: any;

  res.send = function(body: any) {
    responseBody = body;
    return originalSend.call(this, body);
  };

  res.json = function(body: any) {
    responseBody = body;
    return originalJson.call(this, body);
  };

  res.end = function(chunk?: any, encoding?: any) {
    const duration = Date.now() - startTime;
    
    // Log response details
    logger.info('Request completed', {
      method: req.method,
      url: req.url,
      statusCode: res.statusCode,
      statusMessage: res.statusMessage,
      duration: `${duration}ms`,
      contentType: res.get('Content-Type'),
      contentLength: res.get('Content-Length'),
      responseSize: chunk ? (typeof chunk === 'string' ? chunk.length : Buffer.byteLength(chunk)) : 0,
      userId: (req as any).user?.id,
      sessionId: req.sessionID,
    }, req);

    // Log slow requests
    if (duration > 1000) {
      logger.warn('Slow request detected', {
        method: req.method,
        url: req.url,
        duration: `${duration}ms`,
        statusCode: res.statusCode
      }, req);
    }

    // Log error responses
    if (res.statusCode >= 400) {
      logger.error('Error response', undefined, {
        method: req.method,
        url: req.url,
        statusCode: res.statusCode,
        statusMessage: res.statusMessage,
        duration: `${duration}ms`,
        responseBody: sanitizeResponseBody(responseBody)
      }, req);
    }

    return originalEnd.call(this, chunk, encoding);
  };

  next();
}

// Database operation logging middleware
export function logDatabaseOperation(operation: string, table: string) {
  return function(target: any, propertyName: string, descriptor: PropertyDescriptor) {
    const method = descriptor.value;

    descriptor.value = async function(...args: any[]) {
      const startTime = Date.now();
      const req = args.find(arg => arg && arg.method && arg.url); // Find request object

      try {
        const result = await method.apply(this, args);
        const duration = Date.now() - startTime;
        
        logger.logDatabaseOperation(operation, table, duration, true, req);
        
        return result;
      } catch (error) {
        const duration = Date.now() - startTime;
        
        logger.logDatabaseOperation(operation, table, duration, false, req);
        logger.error(`Database ${operation} failed on ${table}`, error as Error, {
          operation,
          table,
          duration: `${duration}ms`
        }, req);
        
        throw error;
      }
    };
  };
}

// API call logging middleware
export function logApiCall(service: string) {
  return function(target: any, propertyName: string, descriptor: PropertyDescriptor) {
    const method = descriptor.value;

    descriptor.value = async function(...args: any[]) {
      const startTime = Date.now();
      const req = args.find(arg => arg && arg.method && arg.url);
      
      // Extract URL from arguments
      const url = args.find(arg => typeof arg === 'string' && (arg.startsWith('http') || arg.startsWith('/')));
      const httpMethod = args.find(arg => ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'].includes(arg));

      try {
        const result = await method.apply(this, args);
        const duration = Date.now() - startTime;
        
        logger.logApiCall(service, url || 'unknown', httpMethod || 'unknown', 200, duration, req);
        
        return result;
      } catch (error: any) {
        const duration = Date.now() - startTime;
        const statusCode = error.response?.status || error.status || 500;
        
        logger.logApiCall(service, url || 'unknown', httpMethod || 'unknown', statusCode, duration, req);
        logger.error(`${service} API call failed`, error, {
          service,
          url,
          method: httpMethod,
          statusCode,
          duration: `${duration}ms`
        }, req);
        
        throw error;
      }
    };
  };
}

// WebSocket connection logging
export function logWebSocketConnection(connectionId: string, event: string, context?: Record<string, any>) {
  logger.logWebSocketEvent(event, connectionId, context);
}

// Error boundary logging
export function logErrorBoundary(error: Error, errorInfo: any, context?: Record<string, any>) {
  logger.critical('Error boundary caught error', error, {
    errorInfo,
    ...context
  });
}

// Performance monitoring
export function performanceMonitor(threshold: number = 1000) {
  return function(target: any, propertyName: string, descriptor: PropertyDescriptor) {
    const method = descriptor.value;

    descriptor.value = async function(...args: any[]) {
      const startTime = Date.now();
      const req = args.find(arg => arg && arg.method && arg.url);

      try {
        const result = await method.apply(this, args);
        const duration = Date.now() - startTime;
        
        if (duration > threshold) {
          logger.warn(`Performance warning: ${propertyName} took ${duration}ms`, {
            method: propertyName,
            duration: `${duration}ms`,
            threshold: `${threshold}ms`
          }, req);
        }
        
        return result;
      } catch (error) {
        logger.error(`Method ${propertyName} failed`, error as Error, {
          method: propertyName
        }, req);
        throw error;
      }
    };
  };
}

// Utility functions
function sanitizeBody(body: any): any {
  if (!body) return undefined;
  
  const sanitized = { ...body };
  
  // Remove sensitive fields
  const sensitiveFields = ['password', 'token', 'secret', 'key', 'auth'];
  sensitiveFields.forEach(field => {
    if (sanitized[field]) {
      sanitized[field] = '[REDACTED]';
    }
  });
  
  return sanitized;
}

function sanitizeResponseBody(body: any): any {
  if (!body) return undefined;
  
  // Limit response body size in logs
  const bodyStr = typeof body === 'string' ? body : JSON.stringify(body);
  if (bodyStr.length > 1000) {
    return `${bodyStr.substring(0, 1000)}... [TRUNCATED]`;
  }
  
  return body;
}