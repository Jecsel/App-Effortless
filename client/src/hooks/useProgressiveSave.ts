import { useState, useCallback, useRef, useEffect } from 'react';

interface ProgressiveSaveOptions {
  onSave: () => Promise<void>;
  changeThreshold?: number;  // Save after N changes
  timeInterval?: number;     // Save every N milliseconds
  enabled?: boolean;
}

export function useProgressiveSave({
  onSave,
  changeThreshold = 5,
  timeInterval = 30000, // 30 seconds
  enabled = true
}: ProgressiveSaveOptions) {
  const [changeCount, setChangeCount] = useState(0);
  const [lastSaveTime, setLastSaveTime] = useState(Date.now());
  const [isSaving, setIsSaving] = useState(false);
  
  const intervalRef = useRef<NodeJS.Timeout>();
  const saveScheduledRef = useRef(false);

  // Track a change
  const trackChange = useCallback(() => {
    if (!enabled) return;
    
    setChangeCount(prev => {
      const newCount = prev + 1;
      
      // Trigger save if we hit the threshold
      if (newCount >= changeThreshold && !saveScheduledRef.current) {
        saveScheduledRef.current = true;
        setTimeout(() => {
          executeSave('threshold');
        }, 0);
      }
      
      return newCount;
    });
  }, [enabled, changeThreshold]);

  // Execute save
  const executeSave = useCallback(async (trigger: 'threshold' | 'interval' | 'manual') => {
    if (isSaving || !enabled) return;
    
    setIsSaving(true);
    saveScheduledRef.current = false;
    
    try {
      await onSave();
      
      // Reset counters after successful save
      setChangeCount(0);
      setLastSaveTime(Date.now());
      
      console.log(`[Progressive Save] Saved via ${trigger} trigger`);
    } catch (error) {
      console.error('[Progressive Save] Failed to save:', error);
    } finally {
      setIsSaving(false);
    }
  }, [isSaving, enabled, onSave]);

  // Set up periodic save interval
  useEffect(() => {
    if (!enabled || timeInterval <= 0) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
      return;
    }

    intervalRef.current = setInterval(() => {
      // Only save if there are changes
      if (changeCount > 0 && !isSaving) {
        executeSave('interval');
      }
    }, timeInterval);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [enabled, timeInterval, changeCount, isSaving, executeSave]);

  // Force save (useful before navigation or completion)
  const forceSave = useCallback(async () => {
    if (changeCount > 0) {
      await executeSave('manual');
    }
  }, [changeCount, executeSave]);

  // Get save statistics
  const getSaveStats = useCallback(() => {
    const timeSinceLastSave = Date.now() - lastSaveTime;
    const nextIntervalSave = timeInterval - (timeSinceLastSave % timeInterval);
    const changesUntilThreshold = Math.max(0, changeThreshold - changeCount);
    
    return {
      changeCount,
      changesUntilThreshold,
      timeSinceLastSave,
      nextIntervalSave: changeCount > 0 ? nextIntervalSave : null,
      isSaving
    };
  }, [changeCount, changeThreshold, lastSaveTime, timeInterval, isSaving]);

  // Reset state
  const reset = useCallback(() => {
    setChangeCount(0);
    setLastSaveTime(Date.now());
    saveScheduledRef.current = false;
  }, []);

  return {
    trackChange,
    forceSave,
    getSaveStats,
    reset,
    changeCount,
    isSaving
  };
}