// Client-side logger utility for shared analysis workflow
interface LogContext {
  [key: string]: any;
}

export class SharedAnalysisLogger {
  private static prefix = '[SharedAnalysis]';
  
  static info(message: string, context?: LogContext) {
    if (process.env.NODE_ENV === 'development') {
      const timestamp = new Date().toISOString();
      const contextStr = context ? ` | Context: ${JSON.stringify({...context, timestamp})}` : '';
      console.log(`${this.prefix} [INFO] ${message}${contextStr}`);
    }
  }
  
  static debug(message: string, context?: LogContext) {
    if (process.env.NODE_ENV === 'development') {
      const timestamp = new Date().toISOString();
      const contextStr = context ? ` | Context: ${JSON.stringify({...context, timestamp})}` : '';
      console.log(`${this.prefix} [DEBUG] ${message}${contextStr}`);
    }
  }
  
  static error(message: string, error?: any, context?: LogContext) {
    // Always log errors, even in production
    const timestamp = new Date().toISOString();
    const contextStr = context ? ` | Context: ${JSON.stringify({...context, timestamp})}` : '';
    const errorStr = error ? ` | Error: ${error instanceof Error ? error.message : JSON.stringify(error)}` : '';
    console.error(`${this.prefix} [ERROR] ${message}${contextStr}${errorStr}`);
  }
  
  static warn(message: string, context?: LogContext) {
    if (process.env.NODE_ENV === 'development') {
      const timestamp = new Date().toISOString();
      const contextStr = context ? ` | Context: ${JSON.stringify({...context, timestamp})}` : '';
      console.warn(`${this.prefix} [WARN] ${message}${contextStr}`);
    }
  }
}

// Shorter alias for convenience
export const log = SharedAnalysisLogger;