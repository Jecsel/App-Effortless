import { db } from '../db';
import { meetings } from '../../shared/schema';
import { eq, and, or, lt, gte, isNull, sql, not, inArray } from 'drizzle-orm';

export class MeetingCleanupService {
  private readonly ARCHIVE_AFTER_DAYS = 90;
  private readonly EXPIRED_RETRY_LIMIT = 3;
  
  /**
   * Mark meetings as expired when they no longer exist on Zoom
   */
  async markMeetingAsExpired(zoomMeetingId: string): Promise<void> {
    try {
      await db.update(meetings)
        .set({
          validationStatus: 'expired',
          lastValidationAttempt: new Date(),
          validationErrorCount: sql`validation_error_count + 1`
        })
        .where(and(
          eq(meetings.zoomMeetingId, zoomMeetingId),
          not(eq(meetings.validationStatus, 'expired'))
        ));
      
      console.info(`✅ Marked meeting ${zoomMeetingId} as expired`);
    } catch (error) {
      console.error(`Failed to mark meeting ${zoomMeetingId} as expired:`, error);
    }
  }
  
  /**
   * Mark meetings as rate limited for retry later
   */
  async markMeetingAsRateLimited(zoomMeetingId: string): Promise<void> {
    try {
      await db.update(meetings)
        .set({
          validationStatus: 'rate_limited',
          lastValidationAttempt: new Date(),
        })
        .where(eq(meetings.zoomMeetingId, zoomMeetingId));
      
      console.info(`⏰ Marked meeting ${zoomMeetingId} as rate limited for retry`);
    } catch (error) {
      console.error(`Failed to mark meeting ${zoomMeetingId} as rate limited:`, error);
    }
  }
  
  /**
   * Reset rate limited meetings after cooldown period
   */
  async resetRateLimitedMeetings(): Promise<void> {
    const cooldownMinutes = 15;
    const cooldownTime = new Date(Date.now() - cooldownMinutes * 60 * 1000);
    
    try {
      const result = await db.update(meetings)
        .set({
          validationStatus: 'active',
        })
        .where(and(
          eq(meetings.validationStatus, 'rate_limited'),
          lt(meetings.lastValidationAttempt, cooldownTime)
        ));
      
      console.info(`🔄 Reset rate limited meetings older than ${cooldownMinutes} minutes`);
    } catch (error) {
      console.error('Failed to reset rate limited meetings:', error);
    }
  }
  
  /**
   * Archive old meetings to prevent unnecessary processing
   */
  async archiveOldMeetings(): Promise<number> {
    const archiveDate = new Date(Date.now() - this.ARCHIVE_AFTER_DAYS * 24 * 60 * 60 * 1000);
    
    try {
      const result = await db.update(meetings)
        .set({
          validationStatus: 'archived',
          lastValidationAttempt: new Date(),
        })
        .where(and(
          lt(meetings.startTime, archiveDate),
          not(eq(meetings.validationStatus, 'archived')),
          eq(meetings.source, 'zoom') // Only archive Zoom meetings, not manual uploads
        ))
        .returning({ id: meetings.id });
      
      const archivedCount = result.length;
      if (archivedCount > 0) {
        console.info(`📦 Archived ${archivedCount} meetings older than ${this.ARCHIVE_AFTER_DAYS} days`);
      }
      
      return archivedCount;
    } catch (error) {
      console.error('Failed to archive old meetings:', error);
      return 0;
    }
  }
  
  /**
   * Get meetings that should be processed (excludes expired and archived)
   */
  async getProcessableMeetings(userId?: number): Promise<any[]> {
    try {
      const conditions = [
        or(
          eq(meetings.validationStatus, 'active'),
          isNull(meetings.validationStatus)
        )
      ];
      
      if (userId) {
        conditions.push(eq(meetings.userId, userId));
      }
      
      const processableMeetings = await db.select()
        .from(meetings)
        .where(and(...conditions))
        .orderBy(meetings.startTime);
      
      return processableMeetings;
    } catch (error) {
      console.error('Failed to get processable meetings:', error);
      return [];
    }
  }
  
  /**
   * Clean up meetings with too many validation errors
   */
  async cleanupFailedMeetings(): Promise<number> {
    try {
      const result = await db.update(meetings)
        .set({
          validationStatus: 'expired',
        })
        .where(and(
          gte(meetings.validationErrorCount, this.EXPIRED_RETRY_LIMIT),
          not(eq(meetings.validationStatus, 'expired'))
        ))
        .returning({ id: meetings.id });
      
      const cleanedCount = result.length;
      if (cleanedCount > 0) {
        console.info(`🧹 Marked ${cleanedCount} meetings as expired due to repeated errors`);
      }
      
      return cleanedCount;
    } catch (error) {
      console.error('Failed to cleanup failed meetings:', error);
      return 0;
    }
  }
  
  /**
   * Get statistics about meeting validation status
   */
  async getValidationStats(): Promise<any> {
    try {
      const stats = await db.select({
        validationStatus: meetings.validationStatus,
        count: sql<number>`count(*)::int`
      })
      .from(meetings)
      .groupBy(meetings.validationStatus);
      
      const statsSummary = {
        active: 0,
        expired: 0,
        archived: 0,
        rate_limited: 0,
        unknown: 0
      };
      
      stats.forEach(stat => {
        const status = stat.validationStatus || 'unknown';
        if (status in statsSummary) {
          statsSummary[status as keyof typeof statsSummary] = stat.count;
        }
      });
      
      return statsSummary;
    } catch (error) {
      console.error('Failed to get validation stats:', error);
      return null;
    }
  }
  
  /**
   * Run full cleanup routine
   */
  async runCleanup(): Promise<void> {
    console.log('🧹 Starting meeting cleanup routine...');
    
    try {
      // 1. Archive old meetings
      const archivedCount = await this.archiveOldMeetings();
      
      // 2. Clean up meetings with too many errors
      const cleanedCount = await this.cleanupFailedMeetings();
      
      // 3. Reset rate limited meetings after cooldown
      await this.resetRateLimitedMeetings();
      
      // 4. Get and log statistics
      const stats = await this.getValidationStats();
      
      console.log('📊 Meeting cleanup complete:', {
        archived: archivedCount,
        markedExpired: cleanedCount,
        currentStats: stats
      });
    } catch (error) {
      console.error('Meeting cleanup routine failed:', error);
    }
  }
}

// Export singleton instance
export const meetingCleanupService = new MeetingCleanupService();