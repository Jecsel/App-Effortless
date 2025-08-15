import { useRef, useCallback } from 'react';

interface CacheEntry {
  data: any;
  timestamp: number;
  ttl: number; // Time to live in milliseconds
}

interface StepDataCache {
  [key: string]: CacheEntry;
}

/**
 * Custom hook for caching step data with TTL (Time To Live)
 * Prevents redundant API calls for recently fetched data
 */
export function useStepDataCache() {
  const cache = useRef<StepDataCache>({});

  const getCachedData = useCallback((key: string): any | null => {
    const entry = cache.current[key];
    if (!entry) return null;

    const now = Date.now();
    const isExpired = now - entry.timestamp > entry.ttl;

    if (isExpired) {
      delete cache.current[key];
      return null;
    }

    return entry.data;
  }, []);

  const setCachedData = useCallback((key: string, data: any, ttl: number = 60000) => {
    cache.current[key] = {
      data,
      timestamp: Date.now(),
      ttl
    };
  }, []);

  const clearCache = useCallback(() => {
    cache.current = {};
  }, []);

  const invalidateKey = useCallback((key: string) => {
    delete cache.current[key];
  }, []);

  return {
    getCachedData,
    setCachedData,
    clearCache,
    invalidateKey
  };
}