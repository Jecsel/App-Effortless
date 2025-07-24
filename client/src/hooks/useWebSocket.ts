import { useEffect, useRef, useState, useCallback } from 'react';
import { config } from '@/lib/config';
import { productionUtils } from '@/utils/productionUtils';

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
    
    // Enhanced production WebSocket URL logic
    let wsUrl: string;
    if (productionUtils.isProduction()) {
      // In production, construct WebSocket URL based on current location
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const host = window.location.host;
      wsUrl = `${protocol}//${host}${url.startsWith('/') ? url : `/${url}`}`;
    } else {
      // In development, use localhost
      wsUrl = `ws://localhost:5000${url.startsWith('/') ? url : `/${url}`}`;
    }
    
    console.log('WebSocket connecting to:', wsUrl);
    
    try {
      ws.current = new WebSocket(wsUrl, protocols);
      
      ws.current.onopen = () => {
        setConnectionState('connected');
        reconnectAttempts.current = 0;
        console.log('WebSocket connected successfully to:', wsUrl);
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
        
        // Enhanced logging for production debugging
        if (productionUtils.isProduction()) {
          console.log('WebSocket closed in production:', {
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
        console.error('WebSocket error:', error, 'URL:', wsUrl);
        onError?.(error);
      };
    } catch (error) {
      setConnectionState('error');
      console.error('Failed to create WebSocket connection:', error);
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
        console.error('Failed to send WebSocket message:', error);
      }
    } else {
      console.warn('WebSocket is not connected');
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
    config.getWebSocketUrl(`/ws/analysis/${meetingId}`),
    {
      onMessage: (message) => {
        if (message.type === 'analysis_progress') {
          setAnalysisProgress(message.data);
        }
      },
      onError: (error) => {
        console.error('Analysis WebSocket error:', error);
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