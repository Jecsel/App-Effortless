import { useCallback } from 'react';
import { useWebSocket } from './useWebSocket';
import { config } from '@/lib/config';

// Enhanced WebSocket hook with production-specific error handling
export function useProductionWebSocket(path: string, options: any = {}) {
  const enhancedOptions = {
    ...options,
    onError: (error: Event) => {
      console.error('WebSocket connection error:', error);
      
      // Log additional context for production debugging
      if (config.isProduction()) {
        console.error('Production WebSocket Error Context:', {
          url: config.getWebSocketUrl(path),
          timestamp: new Date().toISOString(),
          userAgent: navigator.userAgent,
          location: window.location.href
        });
      }
      
      // Call original error handler if provided
      options.onError?.(error);
    },
    onConnect: () => {
      console.log('WebSocket connected successfully');
      options.onConnect?.();
    },
    onDisconnect: () => {
      console.log('WebSocket disconnected');
      options.onDisconnect?.();
    }
  };

  return useWebSocket(config.getWebSocketUrl(path), enhancedOptions);
}

// Analysis WebSocket hook with production fixes
export function useAnalysisWebSocket(meetingId: number) {
  return useProductionWebSocket(`/ws/analysis/${meetingId}`, {
    onMessage: (message: any) => {
      if (message.type === 'analysis_progress') {
        // Handle analysis progress updates
        console.log('Analysis progress:', message.data);
      }
    },
    onError: (error: Event) => {
      console.error('Analysis WebSocket error:', error);
    }
  });
}