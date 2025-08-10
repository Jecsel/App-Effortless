// Console filter to suppress browser extension errors
export function setupConsoleFilter() {
  const originalError = console.error;
  const originalWarn = console.warn;
  
  // Patterns to filter out
  const filterPatterns = [
    // LastPass extension errors
    /lastpass\.com/i,
    /Cannot create item with duplicate id/i,
    /background-redux-new\.js/i,
    /lp-push-server/i,
    
    // Common browser extension errors
    /chrome-extension:\/\//i,
    /moz-extension:\/\//i,
    /extension context invalidated/i,
    
    // Replit environment WebSocket (if needed)
    /riker\.replit\.com\/ws/i,
    
    // Other common extension errors
    /Unchecked runtime\.lastError/i,
    /Extension error/i
  ];
  
  // Filter console.error
  console.error = function(...args: any[]) {
    const message = args.join(' ');
    
    // Check if this error should be filtered
    const shouldFilter = filterPatterns.some(pattern => pattern.test(message));
    
    if (!shouldFilter) {
      originalError.apply(console, args);
    }
  };
  
  // Filter console.warn
  console.warn = function(...args: any[]) {
    const message = args.join(' ');
    
    // Check if this warning should be filtered
    const shouldFilter = filterPatterns.some(pattern => pattern.test(message));
    
    if (!shouldFilter) {
      originalWarn.apply(console, args);
    }
  };
  
  // Also filter WebSocket errors specifically
  const originalWebSocket = window.WebSocket;
  
  window.WebSocket = class extends originalWebSocket {
    constructor(url: string | URL, protocols?: string | string[]) {
      const urlString = url instanceof URL ? url.toString() : url;
      
      // Filter out known problematic WebSocket URLs
      if (urlString.includes('lastpass.com') || 
          urlString.includes('riker.replit.com') ||
          urlString.includes('chrome-extension://') ||
          urlString.includes('moz-extension://')) {
        // Create a dummy WebSocket that immediately closes
        super('data:text/plain;base64,');
        setTimeout(() => this.close(), 0);
        return;
      }
      
      // For localhost connections, prevent creation entirely
      if (urlString.includes('localhost:0') || urlString.includes('localhost:5000')) {
        // Return a mock WebSocket object
        const mockSocket = {
          readyState: WebSocket.CLOSED,
          close: () => {},
          send: () => {},
          addEventListener: () => {},
          removeEventListener: () => {},
          dispatchEvent: () => false
        };
        return mockSocket as any;
      }
      
      super(url, protocols);
    }
  };
}

// Optional: Function to restore original console methods
export function restoreConsole() {
  // Store references if needed for restoration
  // This would require storing the originals outside the setup function
}