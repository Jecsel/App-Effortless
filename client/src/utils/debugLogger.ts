// Client-side debug logging utility for steps 4 and 5
export class StepDebugLogger {
  private static isDebugMode = import.meta.env.NODE_ENV === 'development' || 
                               window.location.search.includes('debug=true');

  static log(step: number, action: string, data?: any, error?: Error) {
    if (!this.isDebugMode) return;

    const timestamp = new Date().toISOString();
    const logEntry = {
      timestamp,
      step,
      action,
      data,
      error: error ? {
        message: error.message,
        stack: error.stack,
        name: error.name
      } : undefined,
      url: window.location.pathname,
      userAgent: navigator.userAgent.substring(0, 100)
    };

    console.group(`[STEP ${step} DEBUG] ${action}`);
    console.log('Timestamp:', timestamp);
    if (data) console.log('Data:', data);
    if (error) {
      console.error('Error:', error);
      console.error('Stack:', error.stack);
    }
    console.log('Full Context:', logEntry);
    console.groupEnd();

    // Also send to server if in development
    if (import.meta.env.NODE_ENV === 'development') {
      this.sendToServer(logEntry);
    }
  }

  static async sendToServer(logEntry: any) {
    try {
      await fetch('/api/client-debug-log', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(logEntry)
      });
    } catch (error) {
      // Fail silently for debug logging
    }
  }

  static logApiCall(step: number, method: string, url: string, requestData?: any, response?: any, error?: Error) {
    this.log(step, `API_CALL_${method}`, {
      url,
      requestData,
      response: response ? {
        status: response.status,
        statusText: response.statusText,
        data: response.data
      } : undefined
    }, error);
  }

  static logValidation(step: number, data: any, validationResult: any, error?: Error) {
    this.log(step, 'VALIDATION', {
      inputData: data,
      validationResult,
      isValid: validationResult?.success ?? false,
      errors: validationResult?.error?.errors
    }, error);
  }

  static logStateChange(step: number, previousState: any, newState: any, trigger: string) {
    this.log(step, 'STATE_CHANGE', {
      trigger,
      previousState,
      newState,
      changes: this.getStateChanges(previousState, newState)
    });
  }

  static logUserAction(step: number, action: string, element?: string, data?: any) {
    this.log(step, 'USER_ACTION', {
      action,
      element,
      data
    });
  }

  private static getStateChanges(prev: any, current: any): any {
    if (!prev || !current) return { prev, current };
    
    const changes: any = {};
    const allKeys = new Set([...Object.keys(prev || {}), ...Object.keys(current || {})]);
    
    for (const key of allKeys) {
      if (JSON.stringify(prev[key]) !== JSON.stringify(current[key])) {
        changes[key] = { from: prev[key], to: current[key] };
      }
    }
    
    return changes;
  }
}

// Convenience functions for each step
export const Step4Logger = {
  log: (action: string, data?: any, error?: Error) => StepDebugLogger.log(4, action, data, error),
  logApiCall: (method: string, url: string, requestData?: any, response?: any, error?: Error) => 
    StepDebugLogger.logApiCall(4, method, url, requestData, response, error),
  logValidation: (data: any, validationResult: any, error?: Error) => 
    StepDebugLogger.logValidation(4, data, validationResult, error),
  logStateChange: (previousState: any, newState: any, trigger: string) => 
    StepDebugLogger.logStateChange(4, previousState, newState, trigger),
  logUserAction: (action: string, element?: string, data?: any) => 
    StepDebugLogger.logUserAction(4, action, element, data)
};

export const Step5Logger = {
  log: (action: string, data?: any, error?: Error) => StepDebugLogger.log(5, action, data, error),
  logApiCall: (method: string, url: string, requestData?: any, response?: any, error?: Error) => 
    StepDebugLogger.logApiCall(5, method, url, requestData, response, error),
  logValidation: (data: any, validationResult: any, error?: Error) => 
    StepDebugLogger.logValidation(5, data, validationResult, error),
  logStateChange: (previousState: any, newState: any, trigger: string) => 
    StepDebugLogger.logStateChange(5, previousState, newState, trigger),
  logUserAction: (action: string, element?: string, data?: any) => 
    StepDebugLogger.logUserAction(5, action, element, data)
};