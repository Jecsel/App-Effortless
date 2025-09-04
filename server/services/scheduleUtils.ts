import { addMinutes, startOfDay, format, isAfter, isBefore } from 'date-fns';

/**
 * Fixed Schedule Configuration
 * - GHL: Every 30 minutes starting from midnight
 * - Zoom: Every 15 minutes starting from midnight
 * - TaskSync: Every 30 minutes starting from midnight
 */
export const SCHEDULE_CONFIG = {
  ghl: {
    intervalMinutes: 30,
    displayName: 'GoHighLevel'
  },
  zoom: {
    intervalMinutes: 15,
    displayName: 'Zoom'
  },
  tasksync: {
    intervalMinutes: 30,
    displayName: 'TaskSync'
  }
} as const;

export type SyncType = keyof typeof SCHEDULE_CONFIG;

/**
 * Time slot representing a scheduled sync time
 */
export interface TimeSlot {
  time: Date;
  syncType: SyncType;
  timeString: string; // HH:mm format
  isScheduled: boolean;
}

/**
 * Sync status for a specific time slot
 */
export interface TimeSlotStatus extends TimeSlot {
  status: 'completed' | 'failed' | 'running' | 'pending' | 'missed';
  syncRecord?: {
    id: number;
    startedAt: Date;
    completedAt?: Date;
    itemsProcessed: number;
    itemsAdded: number;
    itemsUpdated: number;
    errorMessage?: string;
    duration?: number;
  };
  estimatedNextRun?: Date;
}

/**
 * Generate all scheduled time slots for a given date
 */
export function generateTimeSlots(date: Date): TimeSlot[] {
  const slots: TimeSlot[] = [];
  const dayStart = startOfDay(date);
  const dayEnd = addMinutes(dayStart, 24 * 60); // Next day midnight

  // Generate GHL slots (every 30 minutes)
  for (let time = dayStart; isBefore(time, dayEnd); time = addMinutes(time, SCHEDULE_CONFIG.ghl.intervalMinutes)) {
    slots.push({
      time: new Date(time),
      syncType: 'ghl',
      timeString: format(time, 'HH:mm'),
      isScheduled: true
    });
  }

  // Generate Zoom slots (every 15 minutes)
  for (let time = dayStart; isBefore(time, dayEnd); time = addMinutes(time, SCHEDULE_CONFIG.zoom.intervalMinutes)) {
    slots.push({
      time: new Date(time),
      syncType: 'zoom',
      timeString: format(time, 'HH:mm'),
      isScheduled: true
    });
  }

  // Generate TaskSync slots (every 30 minutes)
  for (let time = dayStart; isBefore(time, dayEnd); time = addMinutes(time, SCHEDULE_CONFIG.tasksync.intervalMinutes)) {
    slots.push({
      time: new Date(time),
      syncType: 'tasksync',
      timeString: format(time, 'HH:mm'),
      isScheduled: true
    });
  }

  // Sort by time
  return slots.sort((a, b) => a.time.getTime() - b.time.getTime());
}

/**
 * Get the next scheduled sync time for a specific sync type
 */
export function getNextScheduledTime(syncType: SyncType, fromTime: Date = new Date()): Date {
  const config = SCHEDULE_CONFIG[syncType];
  const dayStart = startOfDay(fromTime);
  
  // Generate all slots for today
  const todaySlots = [];
  const dayEnd = addMinutes(dayStart, 24 * 60);
  
  for (let time = dayStart; isBefore(time, dayEnd); time = addMinutes(time, config.intervalMinutes)) {
    if (isAfter(time, fromTime)) {
      return new Date(time);
    }
  }
  
  // If no slot today, return first slot of next day
  const nextDayStart = addMinutes(dayStart, 24 * 60);
  return new Date(nextDayStart);
}

/**
 * Get the previous scheduled sync time for a specific sync type
 */
export function getPreviousScheduledTime(syncType: SyncType, fromTime: Date = new Date()): Date {
  const config = SCHEDULE_CONFIG[syncType];
  const dayStart = startOfDay(fromTime);
  
  // Generate all slots for today in reverse
  const slots = [];
  const dayEnd = addMinutes(dayStart, 24 * 60);
  
  for (let time = dayStart; isBefore(time, dayEnd); time = addMinutes(time, config.intervalMinutes)) {
    slots.push(new Date(time));
  }
  
  // Find the last slot before fromTime
  for (let i = slots.length - 1; i >= 0; i--) {
    if (isBefore(slots[i], fromTime)) {
      return slots[i];
    }
  }
  
  // If no slot today, return last slot of previous day
  const prevDayStart = addMinutes(dayStart, -24 * 60);
  const prevDayEnd = dayStart;
  
  for (let time = addMinutes(prevDayEnd, -config.intervalMinutes); isAfter(time, prevDayStart); time = addMinutes(time, -config.intervalMinutes)) {
    return new Date(time);
  }
  
  return new Date(prevDayStart);
}

/**
 * Check if a given time matches a scheduled sync slot
 */
export function isScheduledTime(syncType: SyncType, time: Date): boolean {
  const config = SCHEDULE_CONFIG[syncType];
  const dayStart = startOfDay(time);
  const minutesSinceStart = Math.floor((time.getTime() - dayStart.getTime()) / (1000 * 60));
  
  return minutesSinceStart % config.intervalMinutes === 0;
}

/**
 * Check if a sync should run now based on fixed schedule (within tolerance)
 */
export function shouldSyncRun(syncType: SyncType, toleranceMinutes: number = 1): boolean {
  const now = new Date();
  const config = SCHEDULE_CONFIG[syncType];
  
  // Check if current time aligns with schedule (within tolerance)
  const dayStart = startOfDay(now);
  const minutesSinceStart = Math.floor((now.getTime() - dayStart.getTime()) / (1000 * 60));
  const remainder = minutesSinceStart % config.intervalMinutes;
  
  // Allow tolerance for schedule alignment
  return remainder <= toleranceMinutes || remainder >= (config.intervalMinutes - toleranceMinutes);
}

/**
 * Find the nearest scheduled time slot for a given sync record
 */
export function findNearestScheduledTime(syncType: SyncType, recordTime: Date, toleranceMinutes: number = 15): Date | null {
  const config = SCHEDULE_CONFIG[syncType];
  const dayStart = startOfDay(recordTime);
  const dayEnd = addMinutes(dayStart, 24 * 60);
  
  let nearestTime: Date | null = null;
  let minDifference = Infinity;
  
  for (let time = dayStart; isBefore(time, dayEnd); time = addMinutes(time, config.intervalMinutes)) {
    const difference = Math.abs(time.getTime() - recordTime.getTime());
    const differenceMinutes = difference / (1000 * 60);
    
    if (differenceMinutes <= toleranceMinutes && differenceMinutes < minDifference) {
      nearestTime = new Date(time);
      minDifference = differenceMinutes;
    }
  }
  
  return nearestTime;
}

/**
 * Generate time slots with status for a date range
 */
export function generateTimeSlotsForRange(startDate: Date, endDate: Date): TimeSlot[] {
  const allSlots: TimeSlot[] = [];
  
  for (let date = startOfDay(startDate); isBefore(date, addMinutes(startOfDay(endDate), 24 * 60)); date = addMinutes(date, 24 * 60)) {
    const daySlots = generateTimeSlots(date);
    allSlots.push(...daySlots);
  }
  
  return allSlots;
}

/**
 * Calculate sync statistics for a given period
 */
export interface SyncStats {
  syncType: SyncType;
  totalScheduled: number;
  completed: number;
  failed: number;
  missed: number;
  successRate: number;
  averageDuration?: number;
}

export function calculateSyncStats(slots: TimeSlotStatus[]): Record<SyncType, SyncStats> {
  const stats: Record<SyncType, SyncStats> = {
    ghl: {
      syncType: 'ghl',
      totalScheduled: 0,
      completed: 0,
      failed: 0,
      missed: 0,
      successRate: 0
    },
    zoom: {
      syncType: 'zoom',
      totalScheduled: 0,
      completed: 0,
      failed: 0,
      missed: 0,
      successRate: 0
    },
    tasksync: {
      syncType: 'tasksync',
      totalScheduled: 0,
      completed: 0,
      failed: 0,
      missed: 0,
      successRate: 0
    }
  };

  const durations: Record<SyncType, number[]> = {
    ghl: [],
    zoom: [],
    tasksync: []
  };

  slots.forEach(slot => {
    const stat = stats[slot.syncType];
    stat.totalScheduled++;

    switch (slot.status) {
      case 'completed':
        stat.completed++;
        if (slot.syncRecord?.duration) {
          durations[slot.syncType].push(slot.syncRecord.duration);
        }
        break;
      case 'failed':
        stat.failed++;
        break;
      case 'missed':
        stat.missed++;
        break;
    }
  });

  // Calculate success rates and average durations
  Object.keys(stats).forEach(key => {
    const syncType = key as SyncType;
    const stat = stats[syncType];
    
    if (stat.totalScheduled > 0) {
      stat.successRate = Math.round((stat.completed / stat.totalScheduled) * 100);
    }
    
    if (durations[syncType].length > 0) {
      const avgDuration = durations[syncType].reduce((sum, duration) => sum + duration, 0) / durations[syncType].length;
      stat.averageDuration = Math.round(avgDuration);
    }
  });

  return stats;
}