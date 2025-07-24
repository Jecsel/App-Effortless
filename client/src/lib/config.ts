// Environment configuration for client-side
export const config = {
  // WebSocket URL configuration
  getWebSocketUrl: (path: string = '') => {
    if (typeof window === 'undefined') return '';
    
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    
    // In development, use localhost:5000
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      return `ws://localhost:5000${path}`;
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