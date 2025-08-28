import { useState, useEffect, useCallback, useRef } from 'react';

export interface ConnectionStatus {
  isOnline: boolean;
  connectionQuality: 'good' | 'slow' | 'offline';
  lastChecked: number;
}

export function useConnectionStatus() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [connectionQuality, setConnectionQuality] = useState<'good' | 'slow' | 'offline'>(
    navigator.onLine ? 'good' : 'offline'
  );
  const [lastChecked, setLastChecked] = useState(Date.now());
  const checkIntervalRef = useRef<NodeJS.Timeout>();

  const checkConnection = useCallback(async () => {
    if (!navigator.onLine) {
      setConnectionQuality('offline');
      setIsOnline(false);
      setLastChecked(Date.now());
      return;
    }

    const start = Date.now();
    try {
      // Use a small HEAD request to check latency
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      
      await fetch('/api/ping', { 
        method: 'HEAD',
        signal: controller.signal 
      });
      
      clearTimeout(timeoutId);
      
      const latency = Date.now() - start;
      setIsOnline(true);
      
      // Determine connection quality based on latency
      if (latency < 500) {
        setConnectionQuality('good');
      } else if (latency < 2000) {
        setConnectionQuality('slow');
      } else {
        setConnectionQuality('slow');
      }
      
      setLastChecked(Date.now());
    } catch (error) {
      // If the ping fails, but navigator.onLine is true, we have a slow/unreliable connection
      if (navigator.onLine) {
        setIsOnline(true);
        setConnectionQuality('slow');
      } else {
        setIsOnline(false);
        setConnectionQuality('offline');
      }
      setLastChecked(Date.now());
    }
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      // Check actual connection quality when coming online
      checkConnection();
    };

    const handleOffline = () => {
      setIsOnline(false);
      setConnectionQuality('offline');
      setLastChecked(Date.now());
    };

    // Set up event listeners
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Check connection quality periodically (every 30 seconds)
    checkIntervalRef.current = setInterval(checkConnection, 30000);

    // Initial check
    checkConnection();

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (checkIntervalRef.current) {
        clearInterval(checkIntervalRef.current);
      }
    };
  }, [checkConnection]);

  return {
    isOnline,
    connectionQuality,
    lastChecked,
    checkNow: checkConnection
  };
}