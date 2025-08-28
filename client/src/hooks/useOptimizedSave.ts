import { useState, useCallback, useRef } from 'react';
import { useToast } from '@/hooks/use-toast';

interface OptimizedSaveOptions {
  onSave: (stepNum: number, changes: any) => Promise<void>;
  maxBatchSize?: number;
  batchDelay?: number;
  getMetadata?: () => any;
}

interface FieldChange {
  stepNum: number;
  fieldPath: string;
  value: any;
  timestamp: number;
}

export function useOptimizedSave({ 
  onSave, 
  maxBatchSize = 5,
  batchDelay = 1000,
  getMetadata
}: OptimizedSaveOptions) {
  const { toast } = useToast();
  const [pendingChanges, setPendingChanges] = useState<Map<string, FieldChange>>(new Map());
  const [isSavingBatch, setIsSavingBatch] = useState(false);
  const batchTimeoutRef = useRef<NodeJS.Timeout>();
  const lastSavedValuesRef = useRef<Map<string, any>>(new Map());

  // Track field change
  const trackFieldChange = useCallback((fieldPath: string, value: any, stepNum: number) => {
    const lastValue = lastSavedValuesRef.current.get(fieldPath);
    
    // Only track if value actually changed from last saved
    if (lastValue === value) {
      // Remove from pending if exists
      setPendingChanges(prev => {
        const next = new Map(prev);
        next.delete(fieldPath);
        return next;
      });
      return false;
    }

    // Add to pending changes
    setPendingChanges(prev => {
      const next = new Map(prev);
      next.set(fieldPath, {
        stepNum,
        fieldPath,
        value,
        timestamp: Date.now()
      });
      return next;
    });

    return true;
  }, []);

  // Build optimized payload from changes
  const buildOptimizedPayload = useCallback((changes: FieldChange[], metadata?: any): Map<number, any> => {
    const payloadByStep = new Map<number, any>();
    
    changes.forEach(change => {
      if (!payloadByStep.has(change.stepNum)) {
        payloadByStep.set(change.stepNum, {});
      }
      
      const stepPayload = payloadByStep.get(change.stepNum);
      const pathParts = change.fieldPath.split('.').slice(1); // Remove step prefix
      
      // Build nested object structure
      let target = stepPayload;
      for (let i = 0; i < pathParts.length - 1; i++) {
        if (!target[pathParts[i]]) {
          target[pathParts[i]] = {};
        }
        target = target[pathParts[i]];
      }
      
      // Set the value
      target[pathParts[pathParts.length - 1]] = change.value;
      
      // Add metadata if provided
      if (metadata) {
        stepPayload._metadata = metadata;
      }
    });
    
    return payloadByStep;
  }, []);

  // Process batch of changes
  const processBatch = useCallback(async () => {
    if (pendingChanges.size === 0 || isSavingBatch) return;
    
    setIsSavingBatch(true);
    
    try {
      const changes = Array.from(pendingChanges.values());
      const metadata = getMetadata ? getMetadata() : undefined;
      const payloadByStep = buildOptimizedPayload(changes, metadata);
      
      // Save each step's changes
      const savePromises = Array.from(payloadByStep.entries()).map(
        ([stepNum, payload]) => onSave(stepNum, payload)
      );
      
      await Promise.all(savePromises);
      
      // Mark all as saved
      changes.forEach(change => {
        lastSavedValuesRef.current.set(change.fieldPath, change.value);
      });
      
      // Clear pending changes
      setPendingChanges(new Map());
      
      // Show success feedback
      const fieldsCount = changes.length;
      toast({
        title: 'Saved',
        description: `${fieldsCount} field${fieldsCount > 1 ? 's' : ''} saved successfully`,
        duration: 1500,
      });
    } catch (error) {
      console.error('Failed to save batch:', error);
      toast({
        title: 'Save failed',
        description: 'Some changes could not be saved. Please try again.',
        variant: 'destructive',
        duration: 3000,
      });
    } finally {
      setIsSavingBatch(false);
    }
  }, [pendingChanges, isSavingBatch, buildOptimizedPayload, onSave, toast, getMetadata]);

  // Schedule batch processing
  const scheduleBatch = useCallback(() => {
    // Clear existing timeout
    if (batchTimeoutRef.current) {
      clearTimeout(batchTimeoutRef.current);
    }
    
    // Process immediately if we hit max batch size
    if (pendingChanges.size >= maxBatchSize) {
      processBatch();
      return;
    }
    
    // Otherwise schedule for later
    batchTimeoutRef.current = setTimeout(() => {
      processBatch();
    }, batchDelay);
  }, [pendingChanges.size, maxBatchSize, processBatch, batchDelay]);

  // Queue a field for optimized saving
  const queueOptimizedSave = useCallback((fieldPath: string, value: any, stepNum: number) => {
    const hasChange = trackFieldChange(fieldPath, value, stepNum);
    
    if (hasChange) {
      scheduleBatch();
    }
  }, [trackFieldChange, scheduleBatch]);

  // Force save all pending changes
  const flushPendingChanges = useCallback(async () => {
    if (batchTimeoutRef.current) {
      clearTimeout(batchTimeoutRef.current);
    }
    await processBatch();
  }, [processBatch]);

  // Get change statistics
  const getChangeStats = useCallback(() => {
    const changesByStep = new Map<number, number>();
    
    pendingChanges.forEach(change => {
      const count = changesByStep.get(change.stepNum) || 0;
      changesByStep.set(change.stepNum, count + 1);
    });
    
    return {
      totalChanges: pendingChanges.size,
      changesByStep: Array.from(changesByStep.entries()).map(([step, count]) => ({ step, count })),
      oldestChange: pendingChanges.size > 0 
        ? Math.min(...Array.from(pendingChanges.values()).map(c => c.timestamp))
        : null
    };
  }, [pendingChanges]);

  return {
    queueOptimizedSave,
    flushPendingChanges,
    getChangeStats,
    pendingChangesCount: pendingChanges.size,
    isSavingBatch,
    hasPendingChanges: pendingChanges.size > 0
  };
}