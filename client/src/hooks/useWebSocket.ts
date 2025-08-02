import { useEffect, useRef, useState, useCallback } from 'react';
import { config } from '@/lib/config';

interface WebSocketMessage {
  type: string;
  data: any;
  timestamp: number;
}

interface UseWebSocketOptions {
  onMessage?: (message: WebSocketMessage) => void;
  onError?: (error: Event) => void;
  onConnect?: () => void;
  onDisconnect?: () => void;
  reconnectInterval?: number;
  maxReconnectAttempts?: number;
  protocols?: string[];
}

interface UseWebSocketReturn {
  sendMessage: (message: any) => void;
  connectionState: 'connecting' | 'connected' | 'disconnected' | 'error';
  lastMessage: WebSocketMessage | null;
  reconnect: () => void;
}

export function useWebSocket(
  url: string,
  options: UseWebSocketOptions = {}
): UseWebSocketReturn {
  const {
    onMessage,
    onError,
    onConnect,
    onDisconnect,
    reconnectInterval = 3000,
    maxReconnectAttempts = 5,
    protocols
  } = options;

  const ws = useRef<WebSocket | null>(null);
  const reconnectAttempts = useRef(0);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout>();
  
  const [connectionState, setConnectionState] = useState<'connecting' | 'connected' | 'disconnected' | 'error'>('disconnected');
  const [lastMessage, setLastMessage] = useState<WebSocketMessage | null>(null);

  const connect = useCallback(() => {
    if (ws.current?.readyState === WebSocket.OPEN) {
      return;
    }

    setConnectionState('connecting');
    
    // Unified WebSocket URL construction using config
    const wsUrl = config.getWebSocketUrl(url.startsWith('/') ? url : `/${url}`);
    
    // Skip WebSocket connection attempts if not supported or in environments where it's expected to fail
    if (!wsUrl || wsUrl.includes('undefined')) {
      if (config.isProduction()) {
        // In production, silently skip WebSocket connection for unsupported paths
        setConnectionState('disconnected');
        return;
      }
      console.log('WebSocket connection disabled for:', url);
      setConnectionState('disconnected');
      return;
    }
    
    // Don't log WebSocket connections in production to reduce console noise
    if (!config.isProduction()) {
      console.log('WebSocket connecting to:', wsUrl);
    }
    
    try {
      ws.current = new WebSocket(wsUrl, protocols);
      
      ws.current.onopen = () => {
        setConnectionState('connected');
        reconnectAttempts.current = 0;
        if (!config.isProduction()) {
          console.log('WebSocket connected successfully to:', wsUrl);
        }
        onConnect?.();
      };

      ws.current.onmessage = (event) => {
        try {
          const message: WebSocketMessage = JSON.parse(event.data);
          setLastMessage(message);
          onMessage?.(message);
        } catch (error) {
          console.error('Failed to parse WebSocket message:', error);
        }
      };

      ws.current.onclose = (event) => {
        setConnectionState('disconnected');
        
        // In development, log WebSocket close details for debugging
        if (!config.isProduction()) {
          console.log('WebSocket closed:', {
            code: event.code,
            reason: event.reason,
            wasClean: event.wasClean,
            url: wsUrl
          });
        }
        
        onDisconnect?.();
        
        // Auto-reconnect logic
        if (reconnectAttempts.current < maxReconnectAttempts) {
          reconnectAttempts.current++;
          reconnectTimeoutRef.current = setTimeout(() => {
            connect();
          }, reconnectInterval);
        }
      };

      ws.current.onerror = (error) => {
        setConnectionState('error');
        // In production, don't log WebSocket errors as they're expected in some environments
        if (!config.isProduction()) {
          console.error('WebSocket error:', error, 'URL:', wsUrl);
        }
        onError?.(error);
      };
    } catch (error) {
      setConnectionState('error');
      // Gracefully handle environments where WebSocket is not implemented
      if (!config.isProduction()) {
        console.log('WebSocket connection not available - using fallback mode');
      }
    }
  }, [url, protocols, onConnect, onMessage, onDisconnect, onError, reconnectInterval, maxReconnectAttempts]);

  const disconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }
    
    if (ws.current) {
      ws.current.close();
      ws.current = null;
    }
    
    setConnectionState('disconnected');
  }, []);

  const sendMessage = useCallback((message: any) => {
    if (ws.current?.readyState === WebSocket.OPEN) {
      try {
        ws.current.send(JSON.stringify(message));
      } catch (error) {
        if (!config.isProduction()) {
          console.error('Failed to send WebSocket message:', error);
        }
      }
    } else {
      if (!config.isProduction()) {
        console.warn('WebSocket is not connected');
      }
    }
  }, []);

  const reconnect = useCallback(() => {
    disconnect();
    setTimeout(connect, 100);
  }, [disconnect, connect]);

  useEffect(() => {
    connect();
    
    return () => {
      disconnect();
    };
  }, [connect, disconnect]);

  return {
    sendMessage,
    connectionState,
    lastMessage,
    reconnect
  };
}

// Hook specifically for AI analysis streaming
export function useAnalysisWebSocket(meetingId: number) {
  const [analysisProgress, setAnalysisProgress] = useState<{
    step: string;
    progress: number;
    status: 'running' | 'completed' | 'error';
    result?: any;
  } | null>(null);

  const { sendMessage, connectionState, lastMessage } = useWebSocket(
    `/ws/analysis/${meetingId}`,
    {
      onMessage: (message) => {
        if (message.type === 'analysis_progress') {
          setAnalysisProgress(message.data);
        }
      },
      onError: (error) => {
        if (!config.isProduction()) {
          console.error('Analysis WebSocket error:', error);
        }
        setAnalysisProgress(prev => prev ? { ...prev, status: 'error' } : null);
      }
    }
  );

  const startAnalysis = useCallback(() => {
    sendMessage({ type: 'start_analysis', meetingId });
    setAnalysisProgress({
      step: 'Initializing analysis...',
      progress: 0,
      status: 'running'
    });
  }, [sendMessage, meetingId]);

  return {
    analysisProgress,
    startAnalysis,
    connectionState,
    isConnected: connectionState === 'connected'
  };
}