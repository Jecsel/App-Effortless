// Comprehensive debugging and logging utilities for meetings functionality
import { SharedAnalysisLogger } from './logger';
import { format } from 'date-fns';

export interface MeetingDebugContext {
  meetingId: number;
  userId?: number;
  action: string;
  phase: string;
  timestamp: Date;
  metadata?: Record<string, any>;
}

export interface MeetingErrorContext extends MeetingDebugContext {
  error: Error | string;
  errorCode?: string;
  stackTrace?: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
}

export interface MeetingPerformanceMetric {
  operation: string;
  startTime: number;
  endTime: number;
  duration: number;
  success: boolean;
  metadata?: Record<string, any>;
}

export class MeetingDebugger {
  private static performanceMetrics: Map<string, MeetingPerformanceMetric[]> = new Map();
  private static debugSessions: Map<string, MeetingDebugContext[]> = new Map();
  
  // Enhanced debug logging with structured context
  static debug(context: MeetingDebugContext, message: string, additionalData?: Record<string, any>) {
    const sessionKey = `meeting_${context.meetingId}_${context.phase}`;
    
    // Store debug session
    if (!this.debugSessions.has(sessionKey)) {
      this.debugSessions.set(sessionKey, []);
    }
    this.debugSessions.get(sessionKey)!.push(context);
    
    // Log with structured format
    SharedAnalysisLogger.debug(`[MEETING_DEBUG] ${message}`, {
      meetingId: context.meetingId,
      userId: context.userId,
      action: context.action,
      phase: context.phase,
      timestamp: format(context.timestamp, 'yyyy-MM-dd HH:mm:ss.SSS'),
      metadata: context.metadata,
      ...additionalData
    });
  }
  
  // Enhanced error logging with severity levels
  static error(context: MeetingErrorContext, message: string, additionalData?: Record<string, any>) {
    const errorId = `err_${Date.now()}_${Math.random().toString(36).substring(7)}`;
    
    SharedAnalysisLogger.error(`[MEETING_ERROR] ${message}`, context.error, {
      errorId,
      meetingId: context.meetingId,
      userId: context.userId,
      action: context.action,
      phase: context.phase,
      severity: context.severity,
      errorCode: context.errorCode,
      stackTrace: context.stackTrace,
      timestamp: format(context.timestamp, 'yyyy-MM-dd HH:mm:ss.SSS'),
      metadata: context.metadata,
      ...additionalData
    });
    
    return errorId;
  }
  
  // Performance monitoring for meeting operations
  static startPerformanceTimer(operationId: string, operation: string, metadata?: Record<string, any>): string {
    const timerId = `${operationId}_${Date.now()}`;
    
    SharedAnalysisLogger.debug(`[PERFORMANCE_START] ${operation}`, {
      timerId,
      operation,
      startTime: Date.now(),
      metadata
    });
    
    return timerId;
  }
  
  static endPerformanceTimer(timerId: string, success: boolean, metadata?: Record<string, any>): MeetingPerformanceMetric {
    const endTime = Date.now();
    const startTime = parseInt(timerId.split('_').pop() || '0');
    const duration = endTime - startTime;
    const operation = metadata?.operation || 'unknown';
    
    const metric: MeetingPerformanceMetric = {
      operation,
      startTime,
      endTime,
      duration,
      success,
      metadata
    };
    
    // Store metric
    if (!this.performanceMetrics.has(operation)) {
      this.performanceMetrics.set(operation, []);
    }
    this.performanceMetrics.get(operation)!.push(metric);
    
    SharedAnalysisLogger.info(`[PERFORMANCE_END] ${operation}`, {
      timerId,
      duration: `${duration}ms`,
      success,
      operation,
      ...metadata
    });
    
    return metric;
  }
  
  // Meeting state tracking
  static trackMeetingState(meetingId: number, state: string, details?: Record<string, any>) {
    this.debug({
      meetingId,
      action: 'state_change',
      phase: 'lifecycle',
      timestamp: new Date(),
      metadata: { newState: state, ...details }
    }, `Meeting state changed to: ${state}`);
  }
  
  // API call debugging
  static trackApiCall(meetingId: number, endpoint: string, method: string, requestData?: any, responseData?: any) {
    this.debug({
      meetingId,
      action: 'api_call',
      phase: 'network',
      timestamp: new Date(),
      metadata: {
        endpoint,
        method,
        requestSize: JSON.stringify(requestData || {}).length,
        responseSize: JSON.stringify(responseData || {}).length,
        hasRequestData: !!requestData,
        hasResponseData: !!responseData
      }
    }, `API call: ${method} ${endpoint}`);
  }
  
  // Database operation debugging
  static trackDatabaseOperation(meetingId: number, operation: string, table: string, result?: any) {
    this.debug({
      meetingId,
      action: 'database_operation',
      phase: 'persistence',
      timestamp: new Date(),
      metadata: {
        operation,
        table,
        affected: Array.isArray(result) ? result.length : (result ? 1 : 0),
        hasResult: !!result
      }
    }, `Database ${operation} on ${table}`);
  }
  
  // Analysis workflow debugging
  static trackAnalysisStep(meetingId: number, step: string, stepData?: any, success?: boolean) {
    this.debug({
      meetingId,
      action: 'analysis_step',
      phase: 'ai_processing',
      timestamp: new Date(),
      metadata: {
        step,
        success,
        dataPresent: !!stepData,
        stepSize: stepData ? JSON.stringify(stepData).length : 0
      }
    }, `Analysis step: ${step} ${success ? 'completed' : 'failed'}`);
  }
  
  // Get debug summary for a meeting
  static getDebugSummary(meetingId: number): {
    phases: string[];
    actions: string[];
    totalEvents: number;
    errors: number;
    performance: Record<string, MeetingPerformanceMetric[]>;
  } {
    const sessions = Array.from(this.debugSessions.entries())
      .filter(([key]) => key.includes(`meeting_${meetingId}`))
      .flatMap(([, events]) => events);
    
    const phases = Array.from(new Set(sessions.map(s => s.phase)));
    const actions = Array.from(new Set(sessions.map(s => s.action)));
    
    const performance = Object.fromEntries(
      Array.from(this.performanceMetrics.entries())
        .filter(([, metrics]) => 
          metrics.some(m => m.metadata?.meetingId === meetingId)
        )
    );
    
    return {
      phases,
      actions,
      totalEvents: sessions.length,
      errors: sessions.filter(s => s.action.includes('error')).length,
      performance
    };
  }
  
  // Clear debug data for a meeting (useful for testing)
  static clearMeetingDebugData(meetingId: number) {
    const keysToRemove = Array.from(this.debugSessions.keys())
      .filter(key => key.includes(`meeting_${meetingId}`));
    
    keysToRemove.forEach(key => this.debugSessions.delete(key));
    
    // Clear performance metrics
    this.performanceMetrics.forEach((metrics, operation) => {
      const filtered = metrics.filter(m => m.metadata?.meetingId !== meetingId);
      if (filtered.length === 0) {
        this.performanceMetrics.delete(operation);
      } else {
        this.performanceMetrics.set(operation, filtered);
      }
    });
  }
}

// Helper function to wrap async operations with debugging
export async function debuggedMeetingOperation<T>(
  meetingId: number,
  operationName: string,
  operation: () => Promise<T>,
  context?: Record<string, any>
): Promise<T> {
  const timerId = MeetingDebugger.startPerformanceTimer(
    `meeting_${meetingId}`,
    operationName,
    { meetingId, ...context }
  );
  
  MeetingDebugger.trackMeetingState(meetingId, `${operationName}_started`, context);
  
  try {
    const result = await operation();
    
    MeetingDebugger.endPerformanceTimer(timerId, true, {
      operation: operationName,
      meetingId,
      resultType: typeof result,
      ...context
    });
    
    MeetingDebugger.trackMeetingState(meetingId, `${operationName}_completed`, {
      ...context,
      success: true
    });
    
    return result;
  } catch (error) {
    MeetingDebugger.endPerformanceTimer(timerId, false, {
      operation: operationName,
      meetingId,
      error: error instanceof Error ? error.message : String(error),
      ...context
    });
    
    const errorId = MeetingDebugger.error({
      meetingId,
      action: operationName,
      phase: 'operation',
      timestamp: new Date(),
      error: error instanceof Error ? error : String(error),
      severity: 'high',
      errorCode: `MEETING_OP_${operationName.toUpperCase()}_FAILED`,
      metadata: context
    }, `Meeting operation failed: ${operationName}`);
    
    MeetingDebugger.trackMeetingState(meetingId, `${operationName}_failed`, {
      ...context,
      success: false,
      errorId
    });
    
    throw error;
  }
}

// Export commonly used debug functions
export const debugMeeting = (meetingId: number, action: string, phase: string, data?: any) => 
  MeetingDebugger.debug({
    meetingId,
    action,
    phase,
    timestamp: new Date(),
    metadata: data
  }, `${action} in ${phase}`);

export const debugMeetingError = (meetingId: number, action: string, error: unknown, severity: 'low' | 'medium' | 'high' | 'critical' = 'medium') =>
  MeetingDebugger.error({
    meetingId,
    action,
    phase: 'error_handling',
    timestamp: new Date(),
    error: error instanceof Error ? error : String(error),
    severity,
    stackTrace: error instanceof Error ? error.stack : undefined
  }, `Error in ${action}`);