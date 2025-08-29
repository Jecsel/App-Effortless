import { useCallback } from 'react';
import { useWebSocket } from './useWebSocket';
import { config } from '@/lib/config';

// Enhanced WebSocket hook with production-specific error handling
export function useProductionWebSocket(path: string, options: any = {}) {
  const enhancedOptions = {
    ...options,
    onError: (error: Event) => {
      // WebSocket connection error handled
      
      // Log additional context for production debugging
      if (config.isProduction()) {
        // Production WebSocket Error Context logged
      }
      
      // Call original error handler if provided
      options.onError?.(error);
    },
    onConnect: () => {
      // WebSocket connected
      options.onConnect?.();
    },
    onDisconnect: () => {
      // WebSocket disconnected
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
        // Analysis progress update
      }
    },
    onError: (error: Event) => {
      // Analysis WebSocket error
    }
  });
}