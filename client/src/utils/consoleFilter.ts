// Console filter to suppress browser extension errors (dev-only)
export function setupConsoleFilter() {
  // Only run in development environment
  if (import.meta.env.MODE !== 'development') {
    return;
  }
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
    
    // Vite HMR WebSocket connection errors
    /Failed to construct 'WebSocket': The URL 'wss:\/\/localhost:undefined/i,
    /wss:\/\/localhost:undefined/i,
    /localhost:undefined/i,
    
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
  
  // Note: Removed risky global WebSocket override
  // Console filtering patterns above will handle error suppression safely
}

// Optional: Function to restore original console methods
export function restoreConsole() {
  // Store references if needed for restoration
  // This would require storing the originals outside the setup function
}