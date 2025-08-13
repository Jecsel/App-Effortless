import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Calendar, Clock, PlayCircle, CheckCircle2, XCircle, AlertCircle, Timer, RefreshCw } from 'lucide-react';
import { format } from 'date-fns';

interface TimeSlot {
  time: string;
  syncType: 'zoom' | 'ghl';
  timeString: string;
  isScheduled: boolean;
}

interface TimeSlotStatus extends TimeSlot {
  status: 'completed' | 'failed' | 'running' | 'pending' | 'missed';
  syncRecord?: {
    id: number;
    startedAt: string;
    completedAt?: string;
    itemsProcessed: number;
    itemsAdded: number;
    itemsUpdated: number;
    errorMessage?: string;
    duration?: number;
  };
  estimatedNextRun?: string;
}

interface TimelineData {
  date: string;
  timeSlots: TimeSlotStatus[];
  nextSyncTimes?: {
    ghl: string;
    zoom: string;
  };
  runningSyncs?: Array<{
    id: number;
    syncType: string;
    startedAt: string;
    duration: number;
  }>;
  scheduleConfig: {
    ghl: { intervalMinutes: number; displayName: string };
    zoom: { intervalMinutes: number; displayName: string };
  };
}

interface SyncStats {
  syncType: string;
  totalScheduled: number;
  completed: number;
  failed: number;
  missed: number;
  successRate: number;
  averageDuration?: number;
}

interface StatsData {
  period: string;
  startDate: string;
  endDate: string;
  stats: {
    ghl: SyncStats;
    zoom: SyncStats;
  };
  totalSlots: number;
}

const getStatusIcon = (status: string) => {
  switch (status) {
    case 'completed':
      return <CheckCircle2 className="h-4 w-4 text-green-500" />;
    case 'failed':
      return <XCircle className="h-4 w-4 text-red-500" />;
    case 'running':
      return <Timer className="h-4 w-4 text-blue-500 animate-spin" />;
    case 'pending':
      return <Clock className="h-4 w-4 text-gray-400" />;
    case 'missed':
      return <AlertCircle className="h-4 w-4 text-yellow-500" />;
    default:
      return <Clock className="h-4 w-4 text-gray-400" />;
  }
};

const getStatusBadge = (status: string) => {
  const variants = {
    completed: 'bg-green-100 text-green-800',
    failed: 'bg-red-100 text-red-800',
    running: 'bg-blue-100 text-blue-800',
    pending: 'bg-gray-100 text-gray-600',
    missed: 'bg-yellow-100 text-yellow-800'
  };
  
  return (
    <Badge variant="secondary" className={variants[status as keyof typeof variants] || variants.pending}>
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </Badge>
  );
};

export default function SyncTimeline() {
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const queryClient = useQueryClient();

  // Fetch timeline data for selected date
  const { data: timelineData, isLoading: timelineLoading, error: timelineError } = useQuery<TimelineData>({
    queryKey: ['/api/timeline/today'],
    refetchInterval: false, // TEMPORARILY DISABLED - was 30000
  });

  // Fetch statistics
  const { data: statsData, isLoading: statsLoading } = useQuery<StatsData>({
    queryKey: ['/api/timeline/stats/7'],
  });

  // Manual sync mutation
  const manualSyncMutation = useMutation({
    mutationFn: async (syncType: string) => {
      return apiRequest(`/api/timeline/trigger/${syncType}`, {
        method: 'POST'
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/timeline/today'] });
    }
  });

  const formatDuration = (duration?: number) => {
    if (!duration) return 'N/A';
    const minutes = Math.floor(duration / 60);
    const seconds = duration % 60;
    return `${minutes}m ${seconds}s`;
  };

  const formatTimeAgo = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));
    
    if (diffMinutes < 1) return 'Just now';
    if (diffMinutes < 60) return `${diffMinutes}m ago`;
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    return format(date, 'MMM d, HH:mm');
  };

  const formatLocalTime = (timeString: string) => {
    // Convert 24-hour time to 12-hour format with AM/PM
    const [hours, minutes] = timeString.split(':').map(Number);
    const period = hours >= 12 ? 'PM' : 'AM';
    const displayHours = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;
    return `${displayHours}:${minutes.toString().padStart(2, '0')} ${period}`;
  };

  // Group time slots by hour for better display
  const groupedSlots = React.useMemo(() => {
    if (!timelineData?.timeSlots) return {};
    
    const grouped: Record<string, TimeSlotStatus[]> = {};
    timelineData.timeSlots.forEach(slot => {
      const hour = slot.timeString.split(':')[0];
      if (!grouped[hour]) grouped[hour] = [];
      grouped[hour].push(slot);
    });
    
    return grouped;
  }, [timelineData?.timeSlots]);

  if (timelineError) {
    return (
      <div className="p-6">
        <Card>
          <CardContent className="pt-6">
            <div className="text-center text-red-600">
              Failed to load timeline data. Please try refreshing the page.
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Sync Timeline</h1>
          <p className="text-muted-foreground">Monitor sync schedules and performance</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => queryClient.invalidateQueries({ queryKey: ['/api/timeline/today'] })}
            disabled={timelineLoading}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${timelineLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      <Tabs defaultValue="timeline" className="space-y-4">
        <TabsList>
          <TabsTrigger value="timeline">Timeline View</TabsTrigger>
          <TabsTrigger value="stats">Statistics</TabsTrigger>
        </TabsList>

        <TabsContent value="timeline" className="space-y-4">
          {/* Schedule Overview */}
          {timelineData && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="h-5 w-5" />
                  Schedule Overview
                </CardTitle>
                <CardDescription>
                  Fixed sync intervals: GHL every {timelineData.scheduleConfig.ghl.intervalMinutes} minutes, 
                  Zoom every {timelineData.scheduleConfig.zoom.intervalMinutes} minutes
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Next Sync Times */}
                  {timelineData.nextSyncTimes && (
                    <>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-medium">Next GHL Sync</span>
                          <Badge variant="outline">
                            {formatLocalTime(format(new Date(timelineData.nextSyncTimes.ghl), 'HH:mm'))}
                          </Badge>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => manualSyncMutation.mutate('ghl')}
                          disabled={manualSyncMutation.isPending}
                          className="w-full"
                        >
                          <PlayCircle className="h-4 w-4 mr-2" />
                          Sync GHL Now
                        </Button>
                      </div>
                      
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-medium">Next Zoom Sync</span>
                          <Badge variant="outline">
                            {formatLocalTime(format(new Date(timelineData.nextSyncTimes.zoom), 'HH:mm'))}
                          </Badge>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => manualSyncMutation.mutate('zoom')}
                          disabled={manualSyncMutation.isPending}
                          className="w-full"
                        >
                          <PlayCircle className="h-4 w-4 mr-2" />
                          Sync Zoom Now
                        </Button>
                      </div>
                    </>
                  )}
                </div>

                {/* Running Syncs */}
                {timelineData.runningSyncs && timelineData.runningSyncs.length > 0 && (
                  <div className="mt-4 p-3 bg-blue-50 rounded-lg">
                    <h4 className="font-medium text-blue-800 mb-2">Currently Running</h4>
                    {timelineData.runningSyncs.map((sync) => (
                      <div key={sync.id} className="flex items-center justify-between text-sm text-blue-700">
                        <span>{sync.syncType.toUpperCase()} Sync</span>
                        <span>Running for {formatDuration(sync.duration)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Timeline Table */}
          <Card>
            <CardHeader>
              <CardTitle>Today's Sync Timeline</CardTitle>
              <CardDescription>
                Real-time sync status for all scheduled time slots
              </CardDescription>
            </CardHeader>
            <CardContent>
              {timelineLoading ? (
                <div className="text-center py-8">Loading timeline...</div>
              ) : (
                <div className="space-y-6">
                  {Object.entries(groupedSlots).map(([hour, slots]) => (
                    <div key={hour} className="space-y-2">
                      <h4 className="font-medium text-lg">
                        {formatLocalTime(`${hour}:00`)} - {formatLocalTime(`${String(parseInt(hour) + 1).padStart(2, '0')}:00`)}
                      </h4>
                      <div className="grid gap-2">
                        {slots.map((slot, index) => (
                          <div
                            key={`${slot.timeString}-${slot.syncType}-${index}`}
                            className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50"
                          >
                            <div className="flex items-center gap-3">
                              {getStatusIcon(slot.status)}
                              <div>
                                <div className="font-medium">
                                  {formatLocalTime(slot.timeString)} - {slot.syncType.toUpperCase()}
                                </div>
                                {slot.syncRecord && (
                                  <div className="text-sm text-muted-foreground">
                                    {slot.syncRecord.itemsAdded} new, {slot.syncRecord.itemsUpdated} updated
                                    {slot.syncRecord.duration && ` • ${formatDuration(slot.syncRecord.duration)}`}
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {getStatusBadge(slot.status)}
                              {slot.syncRecord?.completedAt && (
                                <span className="text-xs text-muted-foreground">
                                  {formatTimeAgo(slot.syncRecord.completedAt)}
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="stats" className="space-y-4">
          {statsLoading ? (
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">Loading statistics...</div>
              </CardContent>
            </Card>
          ) : statsData && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* GHL Stats */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-xl">GHL Sync Performance</CardTitle>
                  <CardDescription>Last {statsData.period}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex justify-between">
                      <span>Success Rate</span>
                      <Badge variant={statsData.stats.ghl.successRate >= 90 ? 'default' : 'destructive'}>
                        {statsData.stats.ghl.successRate}%
                      </Badge>
                    </div>
                    <div className="flex justify-between">
                      <span>Total Scheduled</span>
                      <span>{statsData.stats.ghl.totalScheduled}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Completed</span>
                      <span className="text-green-600">{statsData.stats.ghl.completed}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Failed</span>
                      <span className="text-red-600">{statsData.stats.ghl.failed}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Missed</span>
                      <span className="text-yellow-600">{statsData.stats.ghl.missed}</span>
                    </div>
                    {statsData.stats.ghl.averageDuration && (
                      <div className="flex justify-between">
                        <span>Avg Duration</span>
                        <span>{formatDuration(statsData.stats.ghl.averageDuration)}</span>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Zoom Stats */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-xl">Zoom Sync Performance</CardTitle>
                  <CardDescription>Last {statsData.period}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex justify-between">
                      <span>Success Rate</span>
                      <Badge variant={statsData.stats.zoom.successRate >= 90 ? 'default' : 'destructive'}>
                        {statsData.stats.zoom.successRate}%
                      </Badge>
                    </div>
                    <div className="flex justify-between">
                      <span>Total Scheduled</span>
                      <span>{statsData.stats.zoom.totalScheduled}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Completed</span>
                      <span className="text-green-600">{statsData.stats.zoom.completed}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Failed</span>
                      <span className="text-red-600">{statsData.stats.zoom.failed}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Missed</span>
                      <span className="text-yellow-600">{statsData.stats.zoom.missed}</span>
                    </div>
                    {statsData.stats.zoom.averageDuration && (
                      <div className="flex justify-between">
                        <span>Avg Duration</span>
                        <span>{formatDuration(statsData.stats.zoom.averageDuration)}</span>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}