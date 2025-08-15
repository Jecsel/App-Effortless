import { db } from '../db';
import { meetings } from '../../shared/schema';
import { eq, and, or, isNull, not, inArray } from 'drizzle-orm';
import { meetingCleanupService } from './meetingCleanupService';

/**
 * Smart meeting processor that efficiently handles Zoom meetings
 * with validation status awareness and batch optimization
 */
export class SmartMeetingProcessor {
  /**
   * Get meetings that should be processed, filtering out expired and archived ones
   */
  async getProcessableMeetingIds(userId?: number, limit: number = 100): Promise<string[]> {
    try {
      const conditions = [
        // Only process active meetings or those without a validation status
        or(
          eq(meetings.validationStatus, 'active'),
          isNull(meetings.validationStatus)
        ),
        // Must have a Zoom meeting ID
        not(isNull(meetings.zoomMeetingId))
      ];
      
      if (userId) {
        conditions.push(eq(meetings.userId, userId));
      }
      
      const processableMeetings = await db.select({
        zoomMeetingId: meetings.zoomMeetingId
      })
      .from(meetings)
      .where(and(...conditions))
      .limit(limit);
      
      return processableMeetings
        .map(m => m.zoomMeetingId)
        .filter((id): id is string => id !== null);
    } catch (error) {
      console.error('Failed to get processable meetings:', error);
      return [];
    }
  }
  
  /**
   * Pre-filter meetings before making API calls
   */
  async filterMeetingsForProcessing(meetingIds: string[]): Promise<{
    processable: string[];
    skipped: { expired: number; archived: number; rateLimited: number };
  }> {
    if (!meetingIds.length) {
      return { processable: [], skipped: { expired: 0, archived: 0, rateLimited: 0 } };
    }
    
    try {
      // Get validation status for all meetings
      const meetingStatuses = await db.select({
        zoomMeetingId: meetings.zoomMeetingId,
        validationStatus: meetings.validationStatus
      })
      .from(meetings)
      .where(inArray(meetings.zoomMeetingId, meetingIds));
      
      const statusMap = new Map(
        meetingStatuses.map(m => [m.zoomMeetingId, m.validationStatus])
      );
      
      const processable: string[] = [];
      const skipped = { expired: 0, archived: 0, rateLimited: 0 };
      
      for (const meetingId of meetingIds) {
        const status = statusMap.get(meetingId);
        
        if (!status || status === 'active') {
          processable.push(meetingId);
        } else if (status === 'expired') {
          skipped.expired++;
        } else if (status === 'archived') {
          skipped.archived++;
        } else if (status === 'rate_limited') {
          skipped.rateLimited++;
        }
      }
      
      if (skipped.expired > 0 || skipped.archived > 0 || skipped.rateLimited > 0) {
        console.info(`📊 Pre-filtered meetings: ${processable.length} to process, skipped: ${JSON.stringify(skipped)}`);
      }
      
      return { processable, skipped };
    } catch (error) {
      console.error('Failed to filter meetings:', error);
      return { processable: meetingIds, skipped: { expired: 0, archived: 0, rateLimited: 0 } };
    }
  }
  
  /**
   * Process meetings with intelligent batching and error handling
   */
  async processMeetingBatch(
    meetingBatch: any[],
    processor: (meeting: any) => Promise<any>
  ): Promise<{
    successful: any[];
    failed: any[];
    errors: Map<string, string>;
  }> {
    const successful: any[] = [];
    const failed: any[] = [];
    const errors = new Map<string, string>();
    
    // Filter out meetings that shouldn't be processed
    const meetingIds = meetingBatch.map(m => m.id?.toString()).filter(Boolean);
    const { processable } = await this.filterMeetingsForProcessing(meetingIds);
    const processableSet = new Set(processable);
    
    const filteredBatch = meetingBatch.filter(m => 
      processableSet.has(m.id?.toString())
    );
    
    // Process filtered batch
    const results = await Promise.allSettled(
      filteredBatch.map(async (meeting) => {
        try {
          const result = await processor(meeting);
          return { meeting, result, success: true };
        } catch (error: any) {
          const errorMessage = error.message || 'Unknown error';
          
          // Handle different error types
          if (errorMessage.includes('404') || errorMessage.includes('does not exist')) {
            await meetingCleanupService.markMeetingAsExpired(meeting.id?.toString());
          } else if (errorMessage.includes('429') || errorMessage.includes('Too Many Requests')) {
            await meetingCleanupService.markMeetingAsRateLimited(meeting.id?.toString());
          }
          
          return { meeting, error: errorMessage, success: false };
        }
      })
    );
    
    // Categorize results
    for (const result of results) {
      if (result.status === 'fulfilled') {
        const { meeting, success, error, result: processedResult } = result.value;
        if (success) {
          successful.push(processedResult || meeting);
        } else {
          failed.push(meeting);
          if (error) {
            errors.set(meeting.id?.toString() || 'unknown', error);
          }
        }
      } else {
        // Promise rejected
        console.error('Unexpected promise rejection:', result.reason);
      }
    }
    
    return { successful, failed, errors };
  }
  
  /**
   * Get batch processing recommendations based on current state
   */
  async getProcessingRecommendations(): Promise<{
    recommendedBatchSize: number;
    delayBetweenBatches: number;
    shouldProceed: boolean;
    reason?: string;
  }> {
    const stats = await meetingCleanupService.getValidationStats();
    
    if (!stats) {
      return {
        recommendedBatchSize: 5,
        delayBetweenBatches: 2000,
        shouldProceed: true
      };
    }
    
    // Adjust batch size based on rate limit status
    const rateLimitedCount = stats.rate_limited || 0;
    const activeCount = stats.active || 0;
    
    if (rateLimitedCount > 10) {
      // Many rate limited meetings, slow down
      return {
        recommendedBatchSize: 2,
        delayBetweenBatches: 5000,
        shouldProceed: true,
        reason: 'High rate limit count, reducing batch size'
      };
    } else if (rateLimitedCount > 5) {
      // Some rate limiting, be cautious
      return {
        recommendedBatchSize: 3,
        delayBetweenBatches: 3000,
        shouldProceed: true,
        reason: 'Moderate rate limiting detected'
      };
    } else if (activeCount === 0) {
      // No active meetings to process
      return {
        recommendedBatchSize: 0,
        delayBetweenBatches: 0,
        shouldProceed: false,
        reason: 'No active meetings to process'
      };
    } else {
      // Normal processing
      return {
        recommendedBatchSize: 5,
        delayBetweenBatches: 2000,
        shouldProceed: true
      };
    }
  }
}

// Export singleton instance
export const smartMeetingProcessor = new SmartMeetingProcessor();