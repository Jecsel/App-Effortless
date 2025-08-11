import { db } from '../db';
import { syncHistory } from '../../shared/schema';
import { eq, and, gte, lte, desc } from 'drizzle-orm';
import { 
  generateTimeSlots, 
  generateTimeSlotsForRange,
  findNearestScheduledTime,
  getNextScheduledTime,
  TimeSlot,
  TimeSlotStatus,
  SyncType,
  SCHEDULE_CONFIG,
  calculateSyncStats
} from './scheduleUtils';
import { startOfDay, endOfDay, subDays, addMinutes, isAfter, isBefore } from 'date-fns';

/**
 * Service for managing timeline-based sync schedules and status
 */
export class TimelineService {
  /**
   * Get timeline status for a specific date
   */
  async getTimelineStatus(date: Date, userId: number): Promise<TimeSlotStatus[]> {
    const dayStart = startOfDay(date);
    const dayEnd = endOfDay(date);
    
    // Generate all scheduled time slots for the day
    const timeSlots = generateTimeSlots(date);
    
    // Get all sync history records for the day
    const syncRecords = await db.select()
      .from(syncHistory)
      .where(and(
        eq(syncHistory.userId, userId),
        gte(syncHistory.startedAt, dayStart),
        lte(syncHistory.startedAt, dayEnd)
      ))
      .orderBy(desc(syncHistory.startedAt));

    // Map sync records to time slots
    const timeSlotStatuses: TimeSlotStatus[] = timeSlots.map(slot => {
      // Find matching sync record within tolerance
      const matchingRecord = syncRecords.find(record => {
        if (record.syncType !== slot.syncType) return false;
        
        const nearestScheduled = findNearestScheduledTime(
          slot.syncType as SyncType, 
          record.startedAt, 
          15 // 15-minute tolerance
        );
        
        return nearestScheduled && Math.abs(nearestScheduled.getTime() - slot.time.getTime()) < 1000; // Same time
      });

      let status: TimeSlotStatus['status'] = 'pending';
      const now = new Date();

      if (matchingRecord) {
        if (matchingRecord.status === 'running') {
          status = 'running';
        } else if (matchingRecord.status === 'completed') {
          status = 'completed';
        } else if (matchingRecord.status === 'failed') {
          status = 'failed';
        }
      } else if (isBefore(slot.time, addMinutes(now, -15))) {
        // If the slot time was more than 15 minutes ago and no record exists, it's missed
        status = 'missed';
      } else if (isAfter(slot.time, now)) {
        // Future slot
        status = 'pending';
      } else {
        // Recent slot without record, might be missed or still processing
        status = 'missed';
      }

      const result: TimeSlotStatus = {
        ...slot,
        status,
        estimatedNextRun: status === 'pending' ? getNextScheduledTime(slot.syncType as SyncType, now) : undefined
      };

      if (matchingRecord) {
        result.syncRecord = {
          id: matchingRecord.id,
          startedAt: matchingRecord.startedAt,
          completedAt: matchingRecord.completedAt || undefined,
          itemsProcessed: matchingRecord.itemsProcessed || 0,
          itemsAdded: matchingRecord.itemsAdded || 0,
          itemsUpdated: matchingRecord.itemsUpdated || 0,
          errorMessage: matchingRecord.errorMessage || undefined,
          duration: matchingRecord.duration || undefined
        };
      }

      return result;
    });

    return timeSlotStatuses;
  }

  /**
   * Get timeline status for a date range (up to 30 days)
   */
  async getTimelineStatusRange(startDate: Date, endDate: Date, userId: number): Promise<TimeSlotStatus[]> {
    // Limit to 30 days for performance
    const maxDays = 30;
    const daysDiff = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    
    if (daysDiff > maxDays) {
      throw new Error(`Date range cannot exceed ${maxDays} days`);
    }

    const rangeStart = startOfDay(startDate);
    const rangeEnd = endOfDay(endDate);
    
    // Generate all scheduled time slots for the range
    const timeSlots = generateTimeSlotsForRange(rangeStart, rangeEnd);
    
    // Get all sync history records for the range
    const syncRecords = await db.select()
      .from(syncHistory)
      .where(and(
        eq(syncHistory.userId, userId),
        gte(syncHistory.startedAt, rangeStart),
        lte(syncHistory.startedAt, rangeEnd)
      ))
      .orderBy(desc(syncHistory.startedAt));

    // Map sync records to time slots (similar to single day logic)
    const timeSlotStatuses: TimeSlotStatus[] = timeSlots.map(slot => {
      const matchingRecord = syncRecords.find(record => {
        if (record.syncType !== slot.syncType) return false;
        
        const nearestScheduled = findNearestScheduledTime(
          slot.syncType as SyncType, 
          record.startedAt, 
          15
        );
        
        return nearestScheduled && Math.abs(nearestScheduled.getTime() - slot.time.getTime()) < 1000;
      });

      let status: TimeSlotStatus['status'] = 'pending';
      const now = new Date();

      if (matchingRecord) {
        if (matchingRecord.status === 'running') {
          status = 'running';
        } else if (matchingRecord.status === 'completed') {
          status = 'completed';
        } else if (matchingRecord.status === 'failed') {
          status = 'failed';
        }
      } else if (isBefore(slot.time, addMinutes(now, -15))) {
        status = 'missed';
      } else if (isAfter(slot.time, now)) {
        status = 'pending';
      } else {
        status = 'missed';
      }

      const result: TimeSlotStatus = {
        ...slot,
        status,
        estimatedNextRun: status === 'pending' ? getNextScheduledTime(slot.syncType as SyncType, now) : undefined
      };

      if (matchingRecord) {
        result.syncRecord = {
          id: matchingRecord.id,
          startedAt: matchingRecord.startedAt,
          completedAt: matchingRecord.completedAt || undefined,
          itemsProcessed: matchingRecord.itemsProcessed || 0,
          itemsAdded: matchingRecord.itemsAdded || 0,
          itemsUpdated: matchingRecord.itemsUpdated || 0,
          errorMessage: matchingRecord.errorMessage || undefined,
          duration: matchingRecord.duration || undefined
        };
      }

      return result;
    });

    return timeSlotStatuses;
  }

  /**
   * Get sync statistics for the last N days
   */
  async getSyncStatistics(days: number, userId: number) {
    const endDate = new Date();
    const startDate = subDays(endDate, days);
    
    const timeSlotStatuses = await this.getTimelineStatusRange(startDate, endDate, userId);
    const stats = calculateSyncStats(timeSlotStatuses);
    
    return {
      period: `${days} days`,
      startDate,
      endDate,
      stats,
      totalSlots: timeSlotStatuses.length
    };
  }

  /**
   * Get next scheduled sync times for both sync types
   */
  getNextSyncTimes(): { ghl: Date; zoom: Date } {
    const now = new Date();
    
    return {
      ghl: getNextScheduledTime('ghl', now),
      zoom: getNextScheduledTime('zoom', now)
    };
  }

  /**
   * Check if a sync should run now based on schedule
   */
  shouldSyncRun(syncType: SyncType): boolean {
    const now = new Date();
    const config = SCHEDULE_CONFIG[syncType];
    
    // Check if current time aligns with schedule (within 1 minute tolerance)
    const dayStart = startOfDay(now);
    const minutesSinceStart = Math.floor((now.getTime() - dayStart.getTime()) / (1000 * 60));
    const remainder = minutesSinceStart % config.intervalMinutes;
    
    // Allow 1-minute tolerance for schedule alignment
    return remainder <= 1 || remainder >= (config.intervalMinutes - 1);
  }

  /**
   * Get current running syncs status
   */
  async getCurrentRunningSyncs(userId: number) {
    const runningSyncs = await db.select()
      .from(syncHistory)
      .where(and(
        eq(syncHistory.userId, userId),
        eq(syncHistory.status, 'running')
      ));

    return runningSyncs.map(sync => ({
      id: sync.id,
      syncType: sync.syncType as SyncType,
      startedAt: sync.startedAt,
      duration: Math.floor((Date.now() - sync.startedAt.getTime()) / 1000)
    }));
  }
}

// Export singleton instance
export const timelineService = new TimelineService();