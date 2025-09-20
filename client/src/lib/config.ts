// Environment configuration for client-side
export const config = {
  // WebSocket URL configuration
  getWebSocketUrl: (path: string = '') => {
    if (typeof window === 'undefined') return '';
    
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const hostname = window.location.hostname;
    const port = window.location.port;
    
    // Construct host properly, avoiding undefined port issues
    let host = hostname;
    if (port && port !== 'undefined' && port !== '') {
      host = `${hostname}:${port}`;
    }
    
    // In development, always use ws: protocol (not wss:)
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return `ws://${host}${path}`;
    }
    
    // In production, use the appropriate protocol
    return `${protocol}//${host}${path}`;
  },
  
  // API base URL configuration  
  getApiBaseUrl: () => {
    if (typeof window === 'undefined') return '';
    
    // Always use relative URLs for API calls to avoid CORS issues
    return '';
  },
  
  // Check if we're in production
  isProduction: () => {
    if (typeof window === 'undefined') return false;
    return window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1';
  }
};