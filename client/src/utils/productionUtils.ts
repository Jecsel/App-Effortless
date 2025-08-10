// Production utility functions for client-side

export const productionUtils = {
  // Environment detection
  isProduction: () => {
    if (typeof window === 'undefined') return false;
    return window.location.hostname !== 'localhost' && 
           window.location.hostname !== '127.0.0.1';
  },
  
  // Enhanced error logging for production
  logError: (error: Error, context?: string) => {
    const errorData = {
      message: error.message,
      stack: error.stack,
      timestamp: new Date().toISOString(),
      url: typeof window !== 'undefined' ? window.location.href : 'unknown',
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
      context
    };
    
    // In production, you might want to send this to an error tracking service
    console.error('Production Error:', errorData);
    
    // Return sanitized error for display
    return productionUtils.isProduction() 
      ? 'An unexpected error occurred. Please try again.'
      : error.message;
  },
  
  // Safe API URL construction
  getApiUrl: (path: string) => {
    // Always use relative URLs to avoid CORS issues
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    return cleanPath;
  },
  
  // WebSocket URL with fallback
  getWebSocketUrl: (path: string = '') => {
    if (typeof window === 'undefined') return '';
    
    // Disable WebSocket connections for shared analysis pages
    if (window.location.pathname.includes('/shared-analysis/')) {
      return '';
    }
    
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    
    // In development, use localhost:5000
    if (!productionUtils.isProduction()) {
      return `ws://localhost:5000${path}`;
    }
    
    // In production, use the current domain
    return `${protocol}//${host}${path}`;
  },
  
  // Performance monitoring
  measurePerformance: (name: string, fn: () => Promise<any>) => {
    const start = performance.now();
    return fn().finally(() => {
      const duration = performance.now() - start;
      console.log(`Performance: ${name} took ${duration.toFixed(2)}ms`);
    });
  }
};