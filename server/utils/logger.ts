// Enhanced logging utility for APP.EVA with Sentry integration
import * as Sentry from '@sentry/node';

export interface LogContext {
  userId?: number;
  meetingId?: number;
  token?: string;
  step?: number;
  action?: string;
  timestamp?: string;
  [key: string]: any; // Allow additional properties for debug data
}

export class SharedAnalysisLogger {
  private static prefix = '[APP.EVA] [SharedAnalysis]';
  
  static info(message: string, context?: LogContext) {
    const timestamp = new Date().toISOString();
    const contextStr = context ? ` | Context: ${JSON.stringify({...context, timestamp})}` : '';
    console.log(`${this.prefix} [INFO] ${message}${contextStr}`);
    
    // Send to Sentry
    Sentry.captureEvent({
      message: `[SharedAnalysis] ${message}`,
      level: 'info' as Sentry.SeverityLevel,
      tags: {
        app: 'APP.EVA',
        component: 'SharedAnalysis',
        action: context?.action,
        step: context?.step ? String(context.step) : undefined
      },
      extra: context
    });
  }
  
  static debug(message: string, context?: LogContext) {
    const timestamp = new Date().toISOString();
    const contextStr = context ? ` | Context: ${JSON.stringify({...context, timestamp})}` : '';
    console.log(`${this.prefix} [DEBUG] ${message}${contextStr}`);
    
    // Only send debug to Sentry in development
    if (process.env.NODE_ENV === 'development') {
      Sentry.captureEvent({
        message: `[SharedAnalysis DEBUG] ${message}`,
        level: 'debug' as Sentry.SeverityLevel,
        tags: {
          app: 'APP.EVA',
          component: 'SharedAnalysis',
          action: context?.action,
          step: context?.step ? String(context.step) : undefined
        },
        extra: context
      });
    }
  }
  
  static error(message: string, error?: any, context?: LogContext) {
    const timestamp = new Date().toISOString();
    const contextStr = context ? ` | Context: ${JSON.stringify({...context, timestamp})}` : '';
    const errorStr = error ? ` | Error: ${error instanceof Error ? error.message : JSON.stringify(error)}` : '';
    console.error(`${this.prefix} [ERROR] ${message}${contextStr}${errorStr}`);
    
    // Send error to Sentry
    if (error instanceof Error) {
      Sentry.captureException(error, {
        tags: {
          app: 'APP.EVA',
          component: 'SharedAnalysis',
          action: context?.action,
          step: context?.step ? String(context.step) : undefined
        },
        extra: {
          ...context,
          message
        }
      });
    } else {
      Sentry.captureEvent({
        message: `[SharedAnalysis] ${message}`,
        level: 'error' as Sentry.SeverityLevel,
        tags: {
          app: 'APP.EVA',
          component: 'SharedAnalysis',
          action: context?.action,
          step: context?.step ? String(context.step) : undefined,
          errorType: error?.type || 'unknown'
        },
        extra: {
          ...context,
          error: error
        }
      });
    }
  }
  
  static warn(message: string, context?: LogContext) {
    const timestamp = new Date().toISOString();
    const contextStr = context ? ` | Context: ${JSON.stringify({...context, timestamp})}` : '';
    console.warn(`${this.prefix} [WARN] ${message}${contextStr}`);
    
    // Send warning to Sentry
    Sentry.captureEvent({
      message: `[SharedAnalysis] ${message}`,
      level: 'warning' as Sentry.SeverityLevel,
      tags: {
        app: 'APP.EVA',
        component: 'SharedAnalysis',
        action: context?.action,
        step: context?.step ? String(context.step) : undefined
      },
      extra: context
    });
  }
  
  static stepTransition(fromStep: number, toStep: number, context?: LogContext) {
    this.info(`Step transition: ${fromStep} → ${toStep}`, {...context, action: 'step_transition'});
  }
  
  static autosave(step: number, fieldsCount: number, context?: LogContext) {
    this.debug(`Autosave completed for step ${step} (${fieldsCount} fields)`, {...context, action: 'autosave'});
  }
  
  static aiAnalysis(step: number, duration: number, confidence?: number, context?: LogContext) {
    this.info(`AI analysis completed for step ${step} in ${duration}ms (confidence: ${confidence})`, {...context, action: 'ai_analysis'});
  }
  
  static userEdit(step: number, field: string, context?: LogContext) {
    this.debug(`User edited field '${field}' in step ${step}`, {...context, action: 'user_edit'});
  }
}

// Additional loggers for different components
export class APILogger {
  private static prefix = '[APP.EVA] [API]';
  
  static logRequest(method: string, endpoint: string, statusCode: number, duration: number, context?: LogContext) {
    const message = `${method} ${endpoint} - ${statusCode} (${duration}ms)`;
    const timestamp = new Date().toISOString();
    
    const fullContext = {
      ...context,
      method,
      endpoint,
      statusCode,
      duration,
      timestamp
    };
    
    const logMessage = `${this.prefix} ${message} | Context: ${JSON.stringify(fullContext)}`;
    
    if (statusCode >= 500) {
      console.error(logMessage);
      Sentry.captureEvent({
        message: `[API Error] ${message}`,
        level: 'error' as Sentry.SeverityLevel,
        tags: {
          app: 'APP.EVA',
          component: 'API',
          endpoint,
          statusCode: String(statusCode)
        },
        extra: fullContext
      });
    } else if (statusCode >= 400) {
      console.warn(logMessage);
      Sentry.captureEvent({
        message: `[API Warning] ${message}`,
        level: 'warning' as Sentry.SeverityLevel,
        tags: {
          app: 'APP.EVA',
          component: 'API',
          endpoint,
          statusCode: String(statusCode)
        },
        extra: fullContext
      });
    } else {
      console.log(logMessage);
    }
  }
}

export class IntegrationLogger {
  private static prefix = '[APP.EVA] [Integration]';
  
  static zoom(action: string, success: boolean, context?: LogContext) {
    const message = `Zoom ${action} - ${success ? 'SUCCESS' : 'FAILED'}`;
    const logMessage = `${this.prefix} ${message}`;
    
    if (!success) {
      console.error(logMessage, context);
      Sentry.captureEvent({
        message: `[Zoom Integration] ${message}`,
        level: 'error' as Sentry.SeverityLevel,
        tags: {
          app: 'APP.EVA',
          component: 'Integration',
          integration: 'Zoom',
          action
        },
        extra: context
      });
    } else {
      console.log(logMessage, context);
    }
  }
  
  static ghl(action: string, success: boolean, context?: LogContext) {
    const message = `GoHighLevel ${action} - ${success ? 'SUCCESS' : 'FAILED'}`;
    const logMessage = `${this.prefix} ${message}`;
    
    if (!success) {
      console.error(logMessage, context);
      Sentry.captureEvent({
        message: `[GHL Integration] ${message}`,
        level: 'error' as Sentry.SeverityLevel,
        tags: {
          app: 'APP.EVA',
          component: 'Integration',
          integration: 'GoHighLevel',
          action
        },
        extra: context
      });
    } else {
      console.log(logMessage, context);
    }
  }
  
  static ai(provider: 'Claude' | 'OpenAI', action: string, success: boolean, context?: LogContext) {
    const message = `${provider} ${action} - ${success ? 'SUCCESS' : 'FAILED'}`;
    const logMessage = `${this.prefix} ${message}`;
    
    if (!success) {
      console.warn(logMessage, context);
      Sentry.captureEvent({
        message: `[AI Provider] ${message}`,
        level: 'warning' as Sentry.SeverityLevel,
        tags: {
          app: 'APP.EVA',
          component: 'Integration',
          integration: 'AI',
          aiProvider: provider,
          action
        },
        extra: context
      });
    } else {
      console.log(logMessage, context);
    }
  }
}

// Performance monitoring utility
export class PerformanceMonitor {
  private static timers: Map<string, number> = new Map();
  private static prefix = '[APP.EVA] [Performance]';
  
  static start(key: string): void {
    this.timers.set(key, Date.now());
  }
  
  static end(key: string): number {
    const startTime = this.timers.get(key);
    if (!startTime) {
      SharedAnalysisLogger.warn(`Performance timer '${key}' not found`);
      return 0;
    }
    
    const duration = Date.now() - startTime;
    this.timers.delete(key);
    return duration;
  }
  
  static measure<T>(key: string, fn: () => Promise<T>): Promise<T> {
    return new Promise(async (resolve, reject) => {
      this.start(key);
      try {
        const result = await fn();
        const duration = this.end(key);
        console.log(`${this.prefix} ${key} completed in ${duration}ms`);
        
        // Track slow operations in Sentry
        if (duration > 3000) {
          Sentry.captureEvent({
            message: `Slow operation: ${key} took ${duration}ms`,
            level: 'warning' as Sentry.SeverityLevel,
            tags: {
              app: 'APP.EVA',
              component: 'Performance',
              operation: key
            },
            extra: {
              duration,
              threshold: 3000
            }
          });
        }
        resolve(result);
      } catch (error) {
        this.end(key);
        SharedAnalysisLogger.error(`Performance: ${key} failed`, error);
        reject(error);
      }
    });
  }
}

// Debug utility for development
export class DebugUtils {
  static isDebugMode(): boolean {
    return process.env.NODE_ENV === 'development' || process.env.DEBUG_SHARED_ANALYSIS === 'true';
  }
  
  static logState(stepNumber: number, state: any, context?: LogContext) {
    if (this.isDebugMode()) {
      SharedAnalysisLogger.debug(`Step ${stepNumber} state dump`, {
        ...context,
        action: 'state_dump',
        state: JSON.stringify(state, null, 2)
      });
    }
  }
  
  static logAIPrompt(step: number, prompt: string, context?: LogContext) {
    if (this.isDebugMode()) {
      SharedAnalysisLogger.debug(`AI Prompt for step ${step}: ${prompt.substring(0, 200)}...`, {
        ...context,
        action: 'ai_prompt'
      });
    }
  }
  
  static logFormValidation(step: number, errors: any, context?: LogContext) {
    if (this.isDebugMode()) {
      SharedAnalysisLogger.debug(`Form validation errors for step ${step}`, {
        ...context,
        action: 'form_validation',
        errors: JSON.stringify(errors)
      });
    }
  }
}