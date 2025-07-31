// Environment configuration for client-side
export const config = {
  // WebSocket URL configuration
  getWebSocketUrl: (path: string = '') => {
    if (typeof window === 'undefined') return '';
    
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    
    // In development, use the same port as the application (not hardcoded 5000)
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      return `${protocol === 'wss:' ? 'ws:' : 'ws:'}//${host}${path}`;
    }
    
    // In production, use the current domain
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