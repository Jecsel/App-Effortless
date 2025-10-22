import { storage } from '../storage';
import { webhookService } from './webhookService';
import { WebhookLog } from '@shared/schema';

interface RetryConfig {
  maxRetries: number;
  baseDelayMs: number;
  maxDelayMs: number;
  backoffMultiplier: number;
}

class WebhookRetryService {
  private retryQueue: Map<number, NodeJS.Timeout> = new Map();
  private retryConfig: RetryConfig = {
    maxRetries: 5,
    baseDelayMs: 60000,      // Start with 1 minute (60,000ms)
    maxDelayMs: 960000,      // Max 16 minutes (960,000ms)
    backoffMultiplier: 2     // Double the delay each time
  };

  constructor() {
    // Start the retry processor on initialization
    this.startRetryProcessor();
  }

  /**
   * Calculate delay for next retry using exponential backoff
   */
  private calculateRetryDelay(retryCount: number): number {
    const delay = Math.min(
      this.retryConfig.baseDelayMs * Math.pow(this.retryConfig.backoffMultiplier, retryCount),
      this.retryConfig.maxDelayMs
    );
    // Add some jitter to prevent thundering herd
    const jitter = Math.random() * 1000; // Up to 1 second of jitter
    return delay + jitter;
  }

  /**
   * Schedule a webhook for retry
   */
  async scheduleRetry(webhookLogId: number, host?: string): Promise<void> {
    // Clear any existing retry for this webhook
    if (this.retryQueue.has(webhookLogId)) {
      clearTimeout(this.retryQueue.get(webhookLogId)!);
    }

    const webhookLog = await storage.getWebhookLogById(webhookLogId);
    if (!webhookLog) {
      console.error(`[WebhookRetryService] Webhook log ${webhookLogId} not found`);
      return;
    }

    // Check if we've exceeded max retries
    if ((webhookLog.retryCount || 0) >= this.retryConfig.maxRetries) {
      console.log(`[WebhookRetryService] Max retries (${this.retryConfig.maxRetries}) exceeded for webhook ${webhookLogId}`);
      await storage.updateWebhookLog(webhookLogId, {
        status: 'failed',
        errorMessage: `Failed after ${this.retryConfig.maxRetries} retry attempts`,
        updatedAt: new Date()
      });
      return;
    }

    // Calculate delay for next retry
    const delay = this.calculateRetryDelay(webhookLog.retryCount || 0);
    const delayMinutes = Math.round(delay / 60000);
    console.log(`[WebhookRetryService] Scheduling retry for webhook ${webhookLogId} in ${delayMinutes} minute(s) (attempt ${(webhookLog.retryCount || 0) + 1}/${this.retryConfig.maxRetries})`);

    // Schedule the retry
    const timeout = setTimeout(async () => {
      try {
        await webhookService.retryWebhook(webhookLogId, host);
        console.log(`[WebhookRetryService] Successfully retried webhook ${webhookLogId}`);
        this.retryQueue.delete(webhookLogId);
      } catch (error: any) {
        console.error(`[WebhookRetryService] Retry failed for webhook ${webhookLogId}:`, error.message);
        
        // Check if we should schedule another retry
        const updatedLog = await storage.getWebhookLogById(webhookLogId);
        if (updatedLog && (updatedLog.retryCount || 0) < this.retryConfig.maxRetries) {
          // Schedule next retry with increased delay
          await this.scheduleRetry(webhookLogId, host);
        } else {
          // Mark as permanently failed
          await storage.updateWebhookLog(webhookLogId, {
            status: 'failed',
            errorMessage: `Failed after ${this.retryConfig.maxRetries} retry attempts: ${error.message}`,
            updatedAt: new Date()
          });
          this.retryQueue.delete(webhookLogId);
        }
      }
    }, delay);

    this.retryQueue.set(webhookLogId, timeout);
  }

  /**
   * Process failed webhooks on startup or periodically
   */
  async processFailedWebhooks(): Promise<void> {
    try {
      console.log('[WebhookRetryService] Checking for failed webhooks to retry...');
      
      // Get all failed webhooks that haven't exceeded max retries
      const failedWebhooks = await storage.getFailedWebhookLogs();
      
      for (const webhook of failedWebhooks) {
        if ((webhook.retryCount || 0) < this.retryConfig.maxRetries) {
          // Only retry if it's been at least some time since last attempt
          const timeSinceLastAttempt = webhook.updatedAt ? 
            Date.now() - new Date(webhook.updatedAt).getTime() : 
            Infinity;
          
          const minTimeBetweenRetries = this.calculateRetryDelay(webhook.retryCount || 0);
          
          if (timeSinceLastAttempt >= minTimeBetweenRetries) {
            await this.scheduleRetry(webhook.id);
          }
        }
      }
      
      console.log(`[WebhookRetryService] Scheduled ${failedWebhooks.length} webhooks for retry`);
    } catch (error) {
      console.error('[WebhookRetryService] Error processing failed webhooks:', error);
    }
  }

  /**
   * Start periodic processing of failed webhooks
   */
  private startRetryProcessor(): void {
    // Process failed webhooks on startup
    setTimeout(() => this.processFailedWebhooks(), 10000); // Wait 10 seconds after startup
    
    // Process failed webhooks every 60 seconds
    setInterval(() => this.processFailedWebhooks(), 60 * 1000);
  }

  /**
   * Clear retry for a specific webhook
   */
  cancelRetry(webhookLogId: number): void {
    if (this.retryQueue.has(webhookLogId)) {
      clearTimeout(this.retryQueue.get(webhookLogId)!);
      this.retryQueue.delete(webhookLogId);
      console.log(`[WebhookRetryService] Cancelled retry for webhook ${webhookLogId}`);
    }
  }

  /**
   * Clear all pending retries
   */
  clearAllRetries(): void {
    for (const [id, timeout] of this.retryQueue) {
      clearTimeout(timeout);
    }
    this.retryQueue.clear();
    console.log('[WebhookRetryService] Cleared all pending webhook retries');
  }

  /**
   * Get retry status
   */
  getRetryStatus(): { queueSize: number; config: RetryConfig } {
    return {
      queueSize: this.retryQueue.size,
      config: this.retryConfig
    };
  }
}

// Export singleton instance
export const webhookRetryService = new WebhookRetryService();