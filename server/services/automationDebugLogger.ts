import { logger } from './productionLogger';
import { db } from '../db';
import { meetings, transcripts, analyses, analysisShareLinks } from '@shared/schema';
import { eq, desc, and, gte, isNotNull, sql } from 'drizzle-orm';

export interface DebugLogEntry {
  timestamp: string;
  category: 'zoom_sync' | 'ai_analysis' | 'database' | 'workflow' | 'error' | 'performance' | 'communication';
  level: 'debug' | 'info' | 'warn' | 'error' | 'critical';
  component: string;
  action: string;
  message: string;
  metadata?: Record<string, any>;
  userId?: number;
  meetingId?: number;
  analysisId?: number;
  duration?: number;
  success?: boolean;
  errorStack?: string;
}

class AutomationDebugLogger {
  private debugLogs: DebugLogEntry[] = [];
  private maxDebugLogs = 5000;
  private errorPatterns: Map<string, number> = new Map();
  private performanceMetrics: Map<string, number[]> = new Map();
  private criticalErrors: DebugLogEntry[] = [];
  
  // Enable debug mode for development
  private debugMode = process.env.NODE_ENV !== 'production' || process.env.DEBUG_MODE === 'true';

  private addDebugLog(entry: DebugLogEntry) {
    this.debugLogs.unshift(entry);
    
    // Keep only recent logs
    if (this.debugLogs.length > this.maxDebugLogs) {
      this.debugLogs = this.debugLogs.slice(0, this.maxDebugLogs);
    }

    // Track error patterns
    if (entry.level === 'error' || entry.level === 'critical') {
      const pattern = `${entry.component}:${entry.action}`;
      this.errorPatterns.set(pattern, (this.errorPatterns.get(pattern) || 0) + 1);
      
      if (entry.level === 'critical') {
        this.criticalErrors.push(entry);
      }
    }

    // Track performance metrics
    if (entry.duration !== undefined) {
      const key = `${entry.component}:${entry.action}`;
      if (!this.performanceMetrics.has(key)) {
        this.performanceMetrics.set(key, []);
      }
      this.performanceMetrics.get(key)!.push(entry.duration);
    }

    // Log to production logger
    this.logToProduction(entry);
  }

  private logToProduction(entry: DebugLogEntry) {
    const context = {
      category: entry.category,
      component: entry.component,
      action: entry.action,
      ...entry.metadata,
      userId: entry.userId,
      meetingId: entry.meetingId,
      analysisId: entry.analysisId,
      duration: entry.duration,
      success: entry.success
    };

    switch (entry.level) {
      case 'debug':
        if (this.debugMode) {
          logger.debug(`[${entry.category}] ${entry.message}`, context);
        }
        break;
      case 'info':
        logger.info(`[${entry.category}] ${entry.message}`, context);
        break;
      case 'warn':
        logger.warn(`[${entry.category}] ${entry.message}`, context);
        break;
      case 'error':
        logger.error(`[${entry.category}] ${entry.message}`, 
          entry.errorStack ? new Error(entry.errorStack) : undefined, context);
        break;
      case 'critical':
        logger.critical(`[${entry.category}] ${entry.message}`, 
          entry.errorStack ? new Error(entry.errorStack) : undefined, context);
        break;
    }
  }

  // Zoom Sync Logging
  logZoomSync(action: string, metadata: Record<string, any>, success: boolean = true) {
    this.addDebugLog({
      timestamp: new Date().toISOString(),
      category: 'zoom_sync',
      level: success ? 'info' : 'error',
      component: 'ZoomService',
      action,
      message: `Zoom sync ${action}: ${success ? 'Success' : 'Failed'}`,
      metadata,
      success,
      meetingId: metadata.meetingId,
      userId: metadata.userId
    });
  }

  logZoomSyncBatch(processed: number, total: number, failed: number, duration: number) {
    this.addDebugLog({
      timestamp: new Date().toISOString(),
      category: 'zoom_sync',
      level: failed > 0 ? 'warn' : 'info',
      component: 'ZoomService',
      action: 'batch_sync',
      message: `Batch sync: ${processed}/${total} meetings (${failed} failed)`,
      metadata: { processed, total, failed },
      duration,
      success: failed === 0
    });
  }

  // AI Analysis Logging
  logAIAnalysis(step: string, fieldName: string, metadata: Record<string, any>, duration?: number) {
    this.addDebugLog({
      timestamp: new Date().toISOString(),
      category: 'ai_analysis',
      level: 'info',
      component: 'AIWorkflowAnalyzer',
      action: `analyze_${step}`,
      message: `AI Analysis: ${step} - ${fieldName}`,
      metadata: { ...metadata, fieldName },
      analysisId: metadata.analysisId,
      meetingId: metadata.meetingId,
      duration,
      success: true
    });
  }

  logAIAnalysisError(step: string, error: Error, metadata: Record<string, any>) {
    this.addDebugLog({
      timestamp: new Date().toISOString(),
      category: 'ai_analysis',
      level: 'error',
      component: 'AIWorkflowAnalyzer',
      action: `analyze_${step}_error`,
      message: `AI Analysis failed: ${step} - ${error.message}`,
      metadata,
      analysisId: metadata.analysisId,
      meetingId: metadata.meetingId,
      errorStack: error.stack,
      success: false
    });
  }

  // Workflow Logging
  logWorkflowStep(component: string, action: string, metadata: Record<string, any>, level: 'info' | 'debug' = 'info') {
    this.addDebugLog({
      timestamp: new Date().toISOString(),
      category: 'workflow',
      level,
      component,
      action,
      message: `${component}: ${action}`,
      metadata,
      meetingId: metadata.meetingId,
      analysisId: metadata.analysisId,
      userId: metadata.userId,
      success: true
    });
  }

  // Database Operation Logging
  logDatabaseOperation(operation: string, table: string, success: boolean, duration: number, metadata?: Record<string, any>) {
    this.addDebugLog({
      timestamp: new Date().toISOString(),
      category: 'database',
      level: success ? 'debug' : 'error',
      component: 'Database',
      action: `${operation}_${table}`,
      message: `DB ${operation} on ${table}: ${success ? 'Success' : 'Failed'}`,
      metadata: { table, operation, ...metadata },
      duration,
      success
    });
  }

  // Error Tracking
  logError(component: string, action: string, error: Error, metadata?: Record<string, any>) {
    this.addDebugLog({
      timestamp: new Date().toISOString(),
      category: 'error',
      level: 'error',
      component,
      action,
      message: error.message,
      metadata,
      errorStack: error.stack,
      success: false
    });
  }

  logCriticalError(component: string, action: string, error: Error, metadata?: Record<string, any>) {
    this.addDebugLog({
      timestamp: new Date().toISOString(),
      category: 'error',
      level: 'critical',
      component,
      action,
      message: `CRITICAL: ${error.message}`,
      metadata,
      errorStack: error.stack,
      success: false
    });
  }

  // Performance Monitoring
  startTimer(component: string, action: string): () => void {
    const startTime = Date.now();
    return () => {
      const duration = Date.now() - startTime;
      this.addDebugLog({
        timestamp: new Date().toISOString(),
        category: 'performance',
        level: duration > 5000 ? 'warn' : 'debug',
        component,
        action,
        message: `Performance: ${component}.${action} took ${duration}ms`,
        duration,
        success: true
      });
    };
  }

  // Get Debug Information
  getDebugLogs(options?: {
    category?: string;
    level?: string;
    component?: string;
    limit?: number;
    since?: Date;
  }): DebugLogEntry[] {
    let filteredLogs = this.debugLogs;

    if (options?.category) {
      filteredLogs = filteredLogs.filter(log => log.category === options.category);
    }
    if (options?.level) {
      filteredLogs = filteredLogs.filter(log => log.level === options.level);
    }
    if (options?.component) {
      filteredLogs = filteredLogs.filter(log => log.component === options.component);
    }
    if (options?.since) {
      filteredLogs = filteredLogs.filter(log => new Date(log.timestamp) >= options.since!);
    }

    return filteredLogs.slice(0, options?.limit || 100);
  }

  getErrorPatterns(): Array<{ pattern: string; count: number }> {
    return Array.from(this.errorPatterns.entries())
      .map(([pattern, count]) => ({ pattern, count }))
      .sort((a, b) => b.count - a.count);
  }

  getPerformanceStats(): Record<string, {
    avg: number;
    min: number;
    max: number;
    count: number;
  }> {
    const stats: Record<string, any> = {};
    
    this.performanceMetrics.forEach((durations, key) => {
      if (durations.length > 0) {
        stats[key] = {
          avg: Math.round(durations.reduce((a, b) => a + b, 0) / durations.length),
          min: Math.min(...durations),
          max: Math.max(...durations),
          count: durations.length
        };
      }
    });

    return stats;
  }

  getCriticalErrors(): DebugLogEntry[] {
    return this.criticalErrors.slice(0, 20);
  }

  // Health Check
  async getSystemHealth(): Promise<{
    status: 'healthy' | 'degraded' | 'critical';
    issues: string[];
    metrics: Record<string, any>;
  }> {
    const issues: string[] = [];
    let status: 'healthy' | 'degraded' | 'critical' = 'healthy';

    // Check critical errors
    const recentCritical = this.criticalErrors.filter(
      e => new Date(e.timestamp) > new Date(Date.now() - 3600000) // Last hour
    );
    if (recentCritical.length > 0) {
      status = 'critical';
      issues.push(`${recentCritical.length} critical errors in the last hour`);
    }

    // Check error rate
    const recentErrors = this.debugLogs.filter(
      log => (log.level === 'error' || log.level === 'critical') &&
        new Date(log.timestamp) > new Date(Date.now() - 600000) // Last 10 minutes
    );
    if (recentErrors.length > 10) {
      status = status === 'healthy' ? 'degraded' : status;
      issues.push(`High error rate: ${recentErrors.length} errors in last 10 minutes`);
    }

    // Check database health
    try {
      const dbCheck = await db.select({ id: meetings.id }).from(meetings).limit(1);
    } catch (error) {
      status = 'critical';
      issues.push('Database connection failed');
    }

    // Check performance
    const performanceStats = this.getPerformanceStats();
    const slowOperations = Object.entries(performanceStats)
      .filter(([_, stats]) => stats.avg > 10000);
    
    if (slowOperations.length > 0) {
      status = status === 'healthy' ? 'degraded' : status;
      issues.push(`${slowOperations.length} operations averaging >10s`);
    }

    return {
      status,
      issues,
      metrics: {
        totalLogs: this.debugLogs.length,
        errorCount: this.errorPatterns.size,
        criticalCount: this.criticalErrors.length,
        recentErrorRate: recentErrors.length,
        performanceOperations: Object.keys(performanceStats).length
      }
    };
  }

  // Clear logs (for testing)
  clearLogs() {
    this.debugLogs = [];
    this.errorPatterns.clear();
    this.performanceMetrics.clear();
    this.criticalErrors = [];
  }

  // Export logs for analysis
  exportLogs(): string {
    return JSON.stringify({
      logs: this.debugLogs,
      errorPatterns: Array.from(this.errorPatterns.entries()),
      performanceStats: this.getPerformanceStats(),
      criticalErrors: this.criticalErrors,
      exportedAt: new Date().toISOString()
    }, null, 2);
  }
}

export const automationDebugLogger = new AutomationDebugLogger();

// Helper function to wrap async operations with automatic logging
export function withDebugLogging<T>(
  component: string,
  action: string,
  operation: () => Promise<T>
): Promise<T> {
  const endTimer = automationDebugLogger.startTimer(component, action);
  
  return operation()
    .then(result => {
      endTimer();
      automationDebugLogger.logWorkflowStep(component, action, { success: true }, 'debug');
      return result;
    })
    .catch(error => {
      endTimer();
      automationDebugLogger.logError(component, action, error);
      throw error;
    });
}