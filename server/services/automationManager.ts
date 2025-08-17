import { initializeQueueEvents } from '../queues/automationQueues';
import { createTranscriptDetectionWorker } from '../queues/processors/transcriptDetectionProcessor';
import { createAIAnalysisWorker } from '../queues/processors/aiAnalysisProcessor';
import { createWorkflowOrchestrationWorker } from '../queues/processors/workflowOrchestrationProcessor';
import { closeRedisConnections } from '../queues/redisConnection';
import { automationDebugLogger } from './automationDebugLogger';
import { Worker } from 'bullmq';

class AutomationManager {
  private workers: Worker[] = [];
  private initialized = false;

  async initialize() {
    if (this.initialized) {
      console.log('⚠️ Automation manager already initialized');
      return;
    }

    try {
      console.log('🚀 Initializing BullMQ automation system...');
      
      // Initialize queue events for monitoring
      initializeQueueEvents();
      
      // Create and start workers
      const transcriptWorker = createTranscriptDetectionWorker();
      const aiWorker = createAIAnalysisWorker();
      const orchestrationWorker = createWorkflowOrchestrationWorker();
      
      this.workers = [
        transcriptWorker,
        aiWorker,
        orchestrationWorker
      ];
      
      automationDebugLogger.logWorkflowStep(
        'AutomationManager',
        'initialized',
        {
          workersStarted: this.workers.length,
          timestamp: new Date().toISOString()
        }
      );
      
      this.initialized = true;
      console.log('✅ BullMQ automation system initialized successfully');
      console.log('   - Transcript detection worker: Active');
      console.log('   - AI analysis worker: Active');
      console.log('   - Workflow orchestration worker: Active');
      
    } catch (error) {
      automationDebugLogger.logError(
        'AutomationManager',
        'initialization_failed',
        error as Error
      );
      console.error('❌ Failed to initialize automation system:', error);
      throw error;
    }
  }

  async shutdown() {
    console.log('🛑 Shutting down automation system...');
    
    try {
      // Close all workers
      await Promise.all(
        this.workers.map(worker => worker.close())
      );
      
      // Close Redis connections
      await closeRedisConnections();
      
      automationDebugLogger.logWorkflowStep(
        'AutomationManager',
        'shutdown_complete',
        {
          timestamp: new Date().toISOString()
        }
      );
      
      this.initialized = false;
      console.log('✅ Automation system shut down successfully');
      
    } catch (error) {
      automationDebugLogger.logError(
        'AutomationManager',
        'shutdown_failed',
        error as Error
      );
      console.error('❌ Error during automation shutdown:', error);
      throw error;
    }
  }

  isInitialized() {
    return this.initialized;
  }
}

// Export singleton instance
export const automationManager = new AutomationManager();

// Graceful shutdown handlers
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down automation...');
  await automationManager.shutdown();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down automation...');
  await automationManager.shutdown();
  process.exit(0);
});