// Enhanced logging utility for shared analysis workflow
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
  private static prefix = '[SharedAnalysis]';
  
  static info(message: string, context?: LogContext) {
    const timestamp = new Date().toISOString();
    const contextStr = context ? ` | Context: ${JSON.stringify({...context, timestamp})}` : '';
    console.log(`${this.prefix} [INFO] ${message}${contextStr}`);
  }
  
  static debug(message: string, context?: LogContext) {
    const timestamp = new Date().toISOString();
    const contextStr = context ? ` | Context: ${JSON.stringify({...context, timestamp})}` : '';
    console.log(`${this.prefix} [DEBUG] ${message}${contextStr}`);
  }
  
  static error(message: string, error?: any, context?: LogContext) {
    const timestamp = new Date().toISOString();
    const contextStr = context ? ` | Context: ${JSON.stringify({...context, timestamp})}` : '';
    const errorStr = error ? ` | Error: ${error instanceof Error ? error.message : JSON.stringify(error)}` : '';
    console.error(`${this.prefix} [ERROR] ${message}${contextStr}${errorStr}`);
  }
  
  static warn(message: string, context?: LogContext) {
    const timestamp = new Date().toISOString();
    const contextStr = context ? ` | Context: ${JSON.stringify({...context, timestamp})}` : '';
    console.warn(`${this.prefix} [WARN] ${message}${contextStr}`);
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

// Performance monitoring utility
export class PerformanceMonitor {
  private static timers: Map<string, number> = new Map();
  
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
        SharedAnalysisLogger.debug(`Performance: ${key} completed in ${duration}ms`);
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