import { useState, useCallback, useRef, useEffect } from 'react';
import { useToast } from '@/hooks/use-toast';

export interface QueuedSave {
  id: string;
  stepNum: number;
  data: any;
  timestamp: number;
  retries: number;
  fieldId?: string;
}

interface UseSaveQueueOptions {
  maxRetries?: number;
  onSave: (stepNum: number, data: any) => Promise<void>;
  isOnline: boolean;
  connectionQuality: 'good' | 'slow' | 'offline';
}

export function useSaveQueue({ 
  maxRetries = 3, 
  onSave,
  isOnline,
  connectionQuality
}: UseSaveQueueOptions) {
  const { toast } = useToast();
  const [queue, setQueue] = useState<QueuedSave[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const processingRef = useRef(false);
  const retryTimeoutRef = useRef<NodeJS.Timeout>();

  // Add item to queue
  const queueSave = useCallback((stepNum: number, data: any, fieldId?: string) => {
    const newItem: QueuedSave = {
      id: `${Date.now()}_${Math.random()}`,
      stepNum,
      data,
      timestamp: Date.now(),
      retries: 0,
      fieldId
    };

    setQueue(prev => [...prev, newItem]);
    
    // If offline, show notification
    if (!isOnline) {
      toast({
        title: 'Offline',
        description: 'Your changes will be saved when connection is restored',
        duration: 3000,
      });
    }
  }, [isOnline, toast]);

  // Process single item from queue
  const processQueueItem = useCallback(async (item: QueuedSave): Promise<boolean> => {
    try {
      await onSave(item.stepNum, item.data);
      
      // Remove from queue on success
      setQueue(prev => prev.filter(q => q.id !== item.id));
      
      return true;
    } catch (error) {
      console.error('Failed to save queued item:', error);
      
      // Increment retry count
      if (item.retries < maxRetries) {
        setQueue(prev => prev.map(q => 
          q.id === item.id 
            ? { ...q, retries: q.retries + 1 }
            : q
        ));
        
        // Schedule retry with exponential backoff
        const retryDelay = Math.pow(2, item.retries) * 1000;
        retryTimeoutRef.current = setTimeout(() => {
          if (isOnline) {
            processQueue();
          }
        }, retryDelay);
        
        return false;
      } else {
        // Max retries reached, remove from queue
        setQueue(prev => prev.filter(q => q.id !== item.id));
        
        toast({
          title: 'Save failed',
          description: `Unable to save changes after ${maxRetries} attempts`,
          variant: 'destructive',
          duration: 5000,
        });
        
        return false;
      }
    }
  }, [onSave, maxRetries, isOnline, toast]);

  // Process entire queue
  const processQueue = useCallback(async () => {
    if (processingRef.current || !isOnline || queue.length === 0) {
      return;
    }

    processingRef.current = true;
    setIsProcessing(true);

    try {
      const currentQueue = [...queue];
      let successCount = 0;
      
      // Process based on connection quality
      if (connectionQuality === 'good') {
        // Process all items in parallel for good connections
        const results = await Promise.allSettled(
          currentQueue.map(item => processQueueItem(item))
        );
        
        successCount = results.filter(r => r.status === 'fulfilled' && r.value === true).length;
      } else {
        // Process sequentially for slow connections
        for (const item of currentQueue) {
          const success = await processQueueItem(item);
          if (success) successCount++;
          
          // Add delay between saves for slow connections
          if (connectionQuality === 'slow') {
            await new Promise(resolve => setTimeout(resolve, 1000));
          }
        }
      }
      
      if (successCount > 0) {
        toast({
          title: 'Synced',
          description: `${successCount} pending change${successCount > 1 ? 's' : ''} saved`,
          duration: 2000,
        });
      }
    } finally {
      processingRef.current = false;
      setIsProcessing(false);
    }
  }, [queue, isOnline, connectionQuality, processQueueItem, toast]);

  // Process queue when coming online or connection improves
  useEffect(() => {
    if (isOnline && queue.length > 0) {
      processQueue();
    }
  }, [isOnline, processQueue, queue.length]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (retryTimeoutRef.current) {
        clearTimeout(retryTimeoutRef.current);
      }
    };
  }, []);

  return {
    queueSave,
    processQueue,
    queue,
    isProcessing,
    queueLength: queue.length,
    hasQueuedItems: queue.length > 0,
    clearQueue: () => setQueue([])
  };
}