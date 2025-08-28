import { useCallback, useRef } from 'react';

interface BackupData {
  version: number;
  timestamp: number;
  shareToken: string;
  responses: Record<string, any>;
  currentQuestionIndex: number;
}

export function useLocalStorageBackup(shareToken: string) {
  const STORAGE_KEY = `typeform_backup_${shareToken}`;
  const STORAGE_VERSION = 1;
  const MAX_AGE = 24 * 60 * 60 * 1000; // 24 hours in milliseconds

  // Use ref to avoid recreating functions
  const storageKeyRef = useRef(STORAGE_KEY);

  const saveToLocalStorage = useCallback((
    responses: Record<string, any>, 
    currentQuestionIndex: number
  ) => {
    try {
      const backup: BackupData = {
        version: STORAGE_VERSION,
        timestamp: Date.now(),
        shareToken,
        responses,
        currentQuestionIndex
      };
      
      localStorage.setItem(storageKeyRef.current, JSON.stringify(backup));
      return true;
    } catch (e) {
      // Handle quota exceeded or other errors
      if (e instanceof Error && e.name === 'QuotaExceededError') {
        console.warn('LocalStorage quota exceeded, clearing old data');
        try {
          // Clear old typeform backups
          const keys = Object.keys(localStorage);
          keys.forEach(key => {
            if (key.startsWith('typeform_backup_') && key !== storageKeyRef.current) {
              localStorage.removeItem(key);
            }
          });
          // Retry save
          localStorage.setItem(storageKeyRef.current, JSON.stringify({
            version: STORAGE_VERSION,
            timestamp: Date.now(),
            shareToken,
            responses,
            currentQuestionIndex
          }));
          return true;
        } catch {
          console.error('Failed to save to localStorage even after cleanup');
        }
      }
      console.warn('Failed to save to localStorage:', e);
      return false;
    }
  }, [shareToken]);

  const loadFromLocalStorage = useCallback((): BackupData | null => {
    try {
      const stored = localStorage.getItem(storageKeyRef.current);
      if (!stored) return null;
      
      const backup = JSON.parse(stored) as BackupData;
      
      // Validate backup
      if (backup.version !== STORAGE_VERSION) {
        console.log('Backup version mismatch, clearing old data');
        localStorage.removeItem(storageKeyRef.current);
        return null;
      }
      
      // Check if backup is too old
      const age = Date.now() - backup.timestamp;
      if (age > MAX_AGE) {
        console.log('Backup is too old (>24 hours), clearing');
        localStorage.removeItem(storageKeyRef.current);
        return null;
      }
      
      // Validate shareToken matches
      if (backup.shareToken !== shareToken) {
        console.warn('ShareToken mismatch in backup, clearing');
        localStorage.removeItem(storageKeyRef.current);
        return null;
      }
      
      return backup;
    } catch (e) {
      console.warn('Failed to load from localStorage:', e);
      // Clear corrupted data
      try {
        localStorage.removeItem(storageKeyRef.current);
      } catch {}
      return null;
    }
  }, [shareToken]);

  const clearLocalStorage = useCallback(() => {
    try {
      localStorage.removeItem(storageKeyRef.current);
      return true;
    } catch (e) {
      console.warn('Failed to clear localStorage:', e);
      return false;
    }
  }, []);

  const getBackupAge = useCallback((): number | null => {
    const backup = loadFromLocalStorage();
    if (!backup) return null;
    return Date.now() - backup.timestamp;
  }, [loadFromLocalStorage]);

  const hasBackup = useCallback((): boolean => {
    try {
      return localStorage.getItem(storageKeyRef.current) !== null;
    } catch {
      return false;
    }
  }, []);

  return { 
    saveToLocalStorage, 
    loadFromLocalStorage, 
    clearLocalStorage,
    getBackupAge,
    hasBackup
  };
}