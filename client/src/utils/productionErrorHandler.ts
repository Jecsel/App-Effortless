// Production error handler for client-side errors

interface ErrorLogEntry {
  timestamp: string;
  error: string;
  stack?: string;
  url: string;
  userAgent: string;
  type: 'websocket' | 'api' | 'runtime' | 'network';
}

class ProductionErrorHandler {
  private errors: ErrorLogEntry[] = [];
  private maxErrors = 100;
  
  constructor() {
    this.setupGlobalErrorHandlers();
  }
  
  private setupGlobalErrorHandlers() {
    // Handle unhandled promise rejections
    window.addEventListener('unhandledrejection', (event) => {
      this.logError({
        type: 'runtime',
        error: `Unhandled Promise Rejection: ${event.reason}`,
        stack: event.reason?.stack
      });
      
      // Prevent the error from appearing in console for cleaner production logs
      if (this.isProduction()) {
        event.preventDefault();
      }
    });
    
    // Handle runtime errors
    window.addEventListener('error', (event) => {
      this.logError({
        type: 'runtime',
        error: event.message,
        stack: event.error?.stack
      });
    });
    
    // Handle WebSocket connection errors specifically
    this.setupWebSocketErrorHandling();
  }
  
  private setupWebSocketErrorHandling() {
    // Override WebSocket constructor to add production error handling
    const OriginalWebSocket = window.WebSocket;
    
    window.WebSocket = class extends OriginalWebSocket {
      constructor(url: string | URL, protocols?: string | string[]) {
        super(url, protocols);
        
        const originalOnError = this.onerror;
        this.onerror = (event) => {
          ProductionErrorHandler.getInstance().logError({
            type: 'websocket',
            error: `WebSocket connection failed to ${url}`,
            stack: `WebSocket URL: ${url}`
          });
          
          if (originalOnError) {
            originalOnError.call(this, event);
          }
        };
      }
    };
  }
  
  private static instance: ProductionErrorHandler;
  
  static getInstance(): ProductionErrorHandler {
    if (!ProductionErrorHandler.instance) {
      ProductionErrorHandler.instance = new ProductionErrorHandler();
    }
    return ProductionErrorHandler.instance;
  }
  
  logError(params: {
    type: 'websocket' | 'api' | 'runtime' | 'network';
    error: string;
    stack?: string;
  }) {
    const entry: ErrorLogEntry = {
      timestamp: new Date().toISOString(),
      error: params.error,
      stack: params.stack,
      url: window.location.href,
      userAgent: navigator.userAgent,
      type: params.type
    };
    
    this.errors.push(entry);
    
    // Keep only the most recent errors
    if (this.errors.length > this.maxErrors) {
      this.errors = this.errors.slice(-this.maxErrors);
    }
    
    // In production, send minimal logging
    if (this.isProduction()) {
      console.warn(`[${params.type.toUpperCase()}] ${params.error}`);
    } else {
      console.error('Error logged:', entry);
    }
  }
  
  logWebSocketError(url: string, error: string) {
    this.logError({
      type: 'websocket',
      error: `WebSocket error: ${error} (URL: ${url})`
    });
  }
  
  logApiError(endpoint: string, status: number, error: string) {
    this.logError({
      type: 'api',
      error: `API error: ${status} ${error} (Endpoint: ${endpoint})`
    });
  }
  
  getErrorSummary() {
    const errorCounts = this.errors.reduce((counts, error) => {
      counts[error.type] = (counts[error.type] || 0) + 1;
      return counts;
    }, {} as Record<string, number>);
    
    return {
      total: this.errors.length,
      byType: errorCounts,
      recent: this.errors.slice(-10)
    };
  }
  
  clearErrors() {
    this.errors = [];
  }
  
  private isProduction(): boolean {
    return window.location.hostname !== 'localhost' && 
           window.location.hostname !== '127.0.0.1';
  }
}

// Initialize the error handler
ProductionErrorHandler.getInstance();

export default ProductionErrorHandler;