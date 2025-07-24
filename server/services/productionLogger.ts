import { Request, Response } from 'express';
import { config } from '../config/environment';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'critical';

interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  context?: Record<string, any>;
  userId?: number;
  sessionId?: string;
  requestId?: string;
  method?: string;
  url?: string;
  statusCode?: number;
  duration?: number;
  stack?: string;
}

class ProductionLogger {
  private logs: LogEntry[] = [];
  private maxLogs = 1000;
  private isProduction = config.isProduction;
  
  private createLogEntry(
    level: LogLevel,
    message: string,
    context?: Record<string, any>,
    req?: Request
  ): LogEntry {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      context,
      requestId: req?.headers['x-request-id'] as string || this.generateRequestId(),
    };

    if (req) {
      entry.method = req.method;
      entry.url = req.url;
      entry.userId = (req as any).user?.id;
      entry.sessionId = req.sessionID;
    }

    return entry;
  }

  private generateRequestId(): string {
    return Math.random().toString(36).substr(2, 9);
  }

  private safeStringify(obj: any): string {
    try {
      return JSON.stringify(obj, (key, value) => {
        // Handle circular references and non-serializable objects
        if (key === 'req' || key === 'res' || key === 'socket' || key === 'parser') {
          return '[Object]';
        }
        if (typeof value === 'object' && value !== null) {
          if (value.constructor.name === 'Socket' || 
              value.constructor.name === 'HTTPParser' ||
              value.constructor.name === 'IncomingMessage' ||
              value.constructor.name === 'ServerResponse') {
            return '[Object]';
          }
        }
        return value;
      }, 2);
    } catch (error) {
      return '[Unable to serialize]';
    }
  }

  private addLog(entry: LogEntry) {
    this.logs.push(entry);
    
    // Keep only the most recent logs
    if (this.logs.length > this.maxLogs) {
      this.logs = this.logs.slice(-this.maxLogs);
    }

    // Console output based on environment
    this.outputToConsole(entry);
  }

  private outputToConsole(entry: LogEntry) {
    const timestamp = entry.timestamp;
    const prefix = `[${timestamp}] [${entry.level.toUpperCase()}]`;
    const message = `${prefix} ${entry.message}`;
    
    const contextStr = entry.context ? 
      `\n  Context: ${this.safeStringify(entry.context)}` : '';
    const requestStr = entry.requestId ? 
      `\n  Request: ${entry.method} ${entry.url} (ID: ${entry.requestId})` : '';
    const userStr = entry.userId ? 
      `\n  User: ${entry.userId}` : '';
    
    const fullMessage = `${message}${contextStr}${requestStr}${userStr}`;

    switch (entry.level) {
      case 'debug':
        if (!this.isProduction) console.debug(fullMessage);
        break;
      case 'info':
        console.info(fullMessage);
        break;
      case 'warn':
        console.warn(fullMessage);
        break;
      case 'error':
      case 'critical':
        console.error(fullMessage);
        if (entry.stack) {
          console.error('Stack trace:', entry.stack);
        }
        break;
    }
  }

  // Public logging methods
  debug(message: string, context?: Record<string, any>, req?: Request) {
    const entry = this.createLogEntry('debug', message, context, req);
    this.addLog(entry);
  }

  info(message: string, context?: Record<string, any>, req?: Request) {
    const entry = this.createLogEntry('info', message, context, req);
    this.addLog(entry);
  }

  warn(message: string, context?: Record<string, any>, req?: Request) {
    const entry = this.createLogEntry('warn', message, context, req);
    this.addLog(entry);
  }

  error(message: string, error?: Error, context?: Record<string, any>, req?: Request) {
    const entry = this.createLogEntry('error', message, {
      ...context,
      error: error?.message,
      stack: error?.stack
    }, req);
    
    if (error?.stack) {
      entry.stack = error.stack;
    }
    
    this.addLog(entry);
  }

  critical(message: string, error?: Error, context?: Record<string, any>, req?: Request) {
    const entry = this.createLogEntry('critical', message, {
      ...context,
      error: error?.message,
      stack: error?.stack
    }, req);
    
    if (error?.stack) {
      entry.stack = error.stack;
    }
    
    this.addLog(entry);
  }

  // Performance logging
  startTimer(name: string, req?: Request): () => void {
    const startTime = Date.now();
    const requestId = req?.headers['x-request-id'] as string || this.generateRequestId();
    
    this.debug(`Timer started: ${name}`, { requestId }, req);
    
    return () => {
      const duration = Date.now() - startTime;
      this.info(`Timer completed: ${name}`, { 
        duration: `${duration}ms`,
        requestId 
      }, req);
    };
  }

  // Request logging middleware
  requestLogger() {
    return (req: Request, res: Response, next: Function) => {
      const startTime = Date.now();
      const requestId = this.generateRequestId();
      
      // Add request ID to headers
      req.headers['x-request-id'] = requestId;
      res.setHeader('X-Request-ID', requestId);

      // Log incoming request
      this.info('Incoming request', {
        method: req.method,
        url: req.url,
        userAgent: req.get('User-Agent'),
        ip: req.ip,
        requestId
      });

      // Override res.end to log response
      const originalEnd = res.end;
      res.end = function(chunk?: any, encoding?: any): any {
        const duration = Date.now() - startTime;
        
        logger.info('Request completed', {
          method: req.method,
          url: req.url,
          statusCode: res.statusCode,
          duration: `${duration}ms`,
          requestId
        });

        return originalEnd.call(this, chunk, encoding);
      };

      next();
    };
  }

  // Database operation logging
  logDatabaseOperation(operation: string, table: string, duration: number, success: boolean, req?: Request) {
    const message = `Database ${operation} on ${table}`;
    
    if (success) {
      this.info(message, {
        operation,
        table,
        duration: `${duration}ms`,
        success
      }, req);
    } else {
      this.error(message, undefined, {
        operation,
        table,
        duration: `${duration}ms`,
        success
      }, req);
    }
  }

  // WebSocket logging
  logWebSocketEvent(event: string, connectionId: string, context?: Record<string, any>) {
    this.info(`WebSocket ${event}`, {
      connectionId,
      ...context
    });
  }

  // API integration logging
  logApiCall(service: string, endpoint: string, method: string, statusCode: number, duration: number, req?: Request) {
    const message = `${service} API call`;
    const context = {
      service,
      endpoint,
      method,
      statusCode,
      duration: `${duration}ms`
    };
    
    if (statusCode >= 400) {
      this.error(message, undefined, context, req);
    } else {
      this.info(message, context, req);
    }
  }

  // Get logs for debugging
  getLogs(level?: LogLevel, limit?: number): LogEntry[] {
    let filteredLogs = level ? 
      this.logs.filter(log => log.level === level) : 
      this.logs;
    
    if (limit) {
      filteredLogs = filteredLogs.slice(-limit);
    }
    
    return filteredLogs;
  }

  // Get log statistics
  getStats(): Record<string, any> {
    const stats = {
      total: this.logs.length,
      byLevel: {} as Record<LogLevel, number>,
      recentErrors: this.logs
        .filter(log => log.level === 'error' || log.level === 'critical')
        .slice(-10),
      topErrors: this.getTopErrors(),
      averageResponseTime: this.getAverageResponseTime()
    };

    // Count by level
    this.logs.forEach(log => {
      stats.byLevel[log.level] = (stats.byLevel[log.level] || 0) + 1;
    });

    return stats;
  }

  private getTopErrors(): Array<{ message: string; count: number }> {
    const errorCounts: Record<string, number> = {};
    
    this.logs
      .filter(log => log.level === 'error' || log.level === 'critical')
      .forEach(log => {
        errorCounts[log.message] = (errorCounts[log.message] || 0) + 1;
      });

    return Object.entries(errorCounts)
      .map(([message, count]) => ({ message, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
  }

  private getAverageResponseTime(): number {
    const responseTimes = this.logs
      .filter(log => log.duration)
      .map(log => log.duration!);
    
    if (responseTimes.length === 0) return 0;
    
    return responseTimes.reduce((sum, time) => sum + time, 0) / responseTimes.length;
  }

  // Clear logs
  clearLogs() {
    this.logs = [];
    this.info('Logs cleared');
  }
}

export const logger = new ProductionLogger();