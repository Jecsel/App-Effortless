import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  Clock, 
  Play, 
  Settings, 
  Activity, 
  CheckCircle, 
  XCircle, 
  BarChart3,
  RefreshCw,
  Calendar,
  Users,
  Zap
} from 'lucide-react';
import { formatDistanceToNow, format } from 'date-fns';

interface SyncHistory {
  id: number;
  userId: number;
  syncType: 'zoom' | 'ghl';
  status: 'running' | 'completed' | 'failed';
  itemsProcessed: number;
  itemsAdded: number;
  itemsUpdated: number;
  itemsSkipped: number;
  errorMessage?: string;
  startedAt: string;
  completedAt?: string;
  duration?: number;
  triggerType: 'manual' | 'scheduled' | 'startup';
}

interface SyncSchedule {
  id: number;
  userId: number;
  syncType: 'zoom' | 'ghl';
  intervalMinutes: number;
  isActive: boolean;
  lastRunAt?: string;
  nextRunAt?: string;
  lastSyncTimestamp?: string;
  createdAt: string;
  updatedAt: string;
}

interface SyncStatus {
  runningSyncs: SyncHistory[];
  lastCompletedSyncs: {
    zoom?: SyncHistory;
    ghl?: SyncHistory;
  };
  nextSyncTimes: {
    zoom?: string;
    ghl?: string;
  };
  currentTime: string;
}

interface SyncStats {
  period: string;
  zoom: {
    totalRuns: number;
    successfulRuns: number;
    failedRuns: number;
    totalItemsProcessed: number;
    totalItemsAdded: number;
    totalItemsUpdated: number;
    averageDuration: number;
    successRate: number;
  };
  ghl: {
    totalRuns: number;
    successfulRuns: number;
    failedRuns: number;
    totalItemsProcessed: number;
    totalItemsAdded: number;
    totalItemsUpdated: number;
    averageDuration: number;
    successRate: number;
  };
  overall: {
    totalRuns: number;
    successfulRuns: number;
    failedRuns: number;
    totalItemsProcessed: number;
    totalItemsAdded: number;
    totalItemsUpdated: number;
    averageDuration: number;
    successRate: number;
  };
}

export default function SyncManagement() {
  const [activeTab, setActiveTab] = useState('status');
  const queryClient = useQueryClient();

  // Fetch sync status using production-safe endpoint
  const { data: syncStatus, isLoading: statusLoading } = useQuery<SyncStatus>({
    queryKey: ['/api/sync/status-admin'],
    refetchInterval: false, // TEMPORARILY DISABLED - was 5000
  });

  // Fetch sync schedules from status endpoint (included in status-admin response)
  const schedules = syncStatus ? {
    schedules: (syncStatus as any).schedules || [],
    nextSyncTimes: {
      zoom: (syncStatus as any).zoom?.nextSync,
      ghl: (syncStatus as any).ghl?.nextSync
    }
  } : null;
  const schedulesLoading = statusLoading;

  // Use recent activity from status endpoint (included in status-admin response)
  const history = syncStatus ? {
    history: (syncStatus as any).recentActivity || [],
    total: (syncStatus as any).recentActivity?.length || 0
  } : null;
  const historyLoading = statusLoading;

  // Fetch sync statistics
  const { data: stats, isLoading: statsLoading } = useQuery<SyncStats>({
    queryKey: ['/api/sync/stats'],
    refetchInterval: false, // TEMPORARILY DISABLED - was 30000
  });

  // Mutation to trigger manual sync using production-safe endpoint
  const triggerSyncMutation = useMutation({
    mutationFn: async (syncType: 'zoom' | 'ghl') => {
      const response = await fetch(`/api/sync/trigger-admin/${syncType}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });
      if (!response.ok) throw new Error('Failed to trigger sync');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/sync/status-admin'] });
    }
  });

  // Mutation to update schedule
  const updateScheduleMutation = useMutation({
    mutationFn: async ({ syncType, intervalMinutes, isActive }: {
      syncType: 'zoom' | 'ghl';
      intervalMinutes: number;
      isActive: boolean;
    }) => {
      const response = await fetch(`/api/sync/schedules/${syncType}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ intervalMinutes, isActive }),
      });
      if (!response.ok) throw new Error('Failed to update schedule');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/sync/schedules'] });
    }
  });

  const getSyncTypeIcon = (syncType: 'zoom' | 'ghl') => {
    return syncType === 'zoom' ? <Calendar className="h-4 w-4" /> : <Users className="h-4 w-4" />;
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'failed':
        return <XCircle className="h-4 w-4 text-red-500" />;
      case 'running':
        return <RefreshCw className="h-4 w-4 text-blue-500 animate-spin" />;
      default:
        return <Clock className="h-4 w-4 text-gray-500" />;
    }
  };

  const formatDuration = (seconds?: number) => {
    if (!seconds) return 'N/A';
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}m ${remainingSeconds}s`;
  };

  const getNextSyncCountdown = (nextRunAt?: string) => {
    if (!nextRunAt) return 'Not scheduled';
    const now = new Date();
    const next = new Date(nextRunAt);
    const diff = next.getTime() - now.getTime();
    
    if (diff <= 0) return 'Overdue';
    
    const minutes = Math.floor(diff / (1000 * 60));
    const hours = Math.floor(minutes / 60);
    
    if (hours > 0) {
      return `in ${hours}h ${minutes % 60}m`;
    }
    return `in ${minutes}m`;
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Sync Management</h1>
          <p className="text-muted-foreground">
            Monitor and control automatic synchronization with Zoom and GoHighLevel
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            onClick={() => triggerSyncMutation.mutate('zoom')}
            disabled={triggerSyncMutation.isPending}
            variant="outline"
            size="sm"
          >
            <Calendar className="h-4 w-4 mr-2" />
            Sync Zoom
          </Button>
          <Button
            onClick={() => triggerSyncMutation.mutate('ghl')}
            disabled={triggerSyncMutation.isPending}
            variant="outline"
            size="sm"
          >
            <Users className="h-4 w-4 mr-2" />
            Sync GHL
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="status">
            <Activity className="h-4 w-4 mr-2" />
            Status
          </TabsTrigger>
          <TabsTrigger value="schedules">
            <Settings className="h-4 w-4 mr-2" />
            Schedules
          </TabsTrigger>
          <TabsTrigger value="history">
            <Clock className="h-4 w-4 mr-2" />
            History
          </TabsTrigger>
          <TabsTrigger value="statistics">
            <BarChart3 className="h-4 w-4 mr-2" />
            Statistics
          </TabsTrigger>
        </TabsList>

        <TabsContent value="status" className="space-y-4">
          {statusLoading ? (
            <div className="flex items-center justify-center p-8">
              <RefreshCw className="h-6 w-6 animate-spin mr-2" />
              <span>Loading sync status...</span>
            </div>
          ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {/* Current Status Cards */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Zoom Sync</CardTitle>
                {getSyncTypeIcon('zoom')}
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {syncStatus?.runningSyncs?.find((s: SyncHistory) => s.syncType === 'zoom') ? (
                    <div className="flex items-center space-x-2">
                      <RefreshCw className="h-4 w-4 animate-spin text-blue-500" />
                      <span className="text-sm">Currently syncing...</span>
                    </div>
                  ) : (
                    <>
                      <div className="text-2xl font-bold">
                        {syncStatus?.lastCompletedSyncs.zoom ? 'Complete' : 'Pending'}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Last run: {syncStatus?.lastCompletedSyncs.zoom 
                          ? formatDistanceToNow(new Date(syncStatus.lastCompletedSyncs.zoom.startedAt), { addSuffix: true })
                          : 'Never'
                        }
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Next run: {getNextSyncCountdown(syncStatus?.nextSyncTimes.zoom)}
                      </p>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">GHL Sync</CardTitle>
                {getSyncTypeIcon('ghl')}
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {syncStatus?.runningSyncs?.find((s: SyncHistory) => s.syncType === 'ghl') ? (
                    <div className="flex items-center space-x-2">
                      <RefreshCw className="h-4 w-4 animate-spin text-blue-500" />
                      <span className="text-sm">Currently syncing...</span>
                    </div>
                  ) : (
                    <>
                      <div className="text-2xl font-bold">
                        {syncStatus?.lastCompletedSyncs.ghl ? 'Complete' : 'Pending'}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Last run: {syncStatus?.lastCompletedSyncs.ghl 
                          ? formatDistanceToNow(new Date(syncStatus.lastCompletedSyncs.ghl.startedAt), { addSuffix: true })
                          : 'Never'
                        }
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Next run: {getNextSyncCountdown(syncStatus?.nextSyncTimes.ghl)}
                      </p>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Recent Activity */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
              <CardDescription>Latest sync operations and their status</CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[300px]">
                <div className="space-y-3">
                  {history?.history?.slice(0, 10).map((sync: SyncHistory) => (
                    <div key={sync.id} className="flex items-center justify-between p-3 rounded-lg border">
                      <div className="flex items-center space-x-3">
                        {getStatusIcon(sync.status)}
                        {getSyncTypeIcon(sync.syncType)}
                        <div>
                          <p className="text-sm font-medium">
                            {sync.syncType.toUpperCase()} Sync
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {format(new Date(sync.startedAt), 'MMM dd, HH:mm')}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <Badge variant={sync.status === 'completed' ? 'default' : sync.status === 'failed' ? 'destructive' : 'secondary'}>
                          {sync.status}
                        </Badge>
                        {sync.status === 'completed' && (
                          <p className="text-xs text-muted-foreground mt-1">
                            +{sync.itemsAdded} items in {formatDuration(sync.duration)}
                          </p>
                        )}
                      </div>
                    </div>
                  )) || (
                    <div className="text-center py-8 text-muted-foreground">
                      No recent activity found
                    </div>
                  )}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
          )}
        </TabsContent>

        <TabsContent value="schedules" className="space-y-4">
          {schedulesLoading ? (
            <div className="flex items-center justify-center p-8">
              <RefreshCw className="h-6 w-6 animate-spin mr-2" />
              <span>Loading schedules...</span>
            </div>
          ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {schedules?.schedules?.map((schedule: SyncSchedule) => (
              <Card key={schedule.id}>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    {getSyncTypeIcon(schedule.syncType)}
                    <span>{schedule.syncType.toUpperCase()} Sync Schedule</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Label htmlFor={`active-${schedule.syncType}`}>Enable automatic sync</Label>
                    <Switch
                      id={`active-${schedule.syncType}`}
                      checked={schedule.isActive}
                      onCheckedChange={(checked) => {
                        updateScheduleMutation.mutate({
                          syncType: schedule.syncType,
                          intervalMinutes: schedule.intervalMinutes,
                          isActive: checked
                        });
                      }}
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor={`interval-${schedule.syncType}`}>
                      Sync interval (minutes)
                    </Label>
                    <Input
                      id={`interval-${schedule.syncType}`}
                      type="number"
                      min="5"
                      max="1440"
                      value={schedule.intervalMinutes}
                      onChange={(e) => {
                        const value = parseInt(e.target.value);
                        if (value >= 5) {
                          updateScheduleMutation.mutate({
                            syncType: schedule.syncType,
                            intervalMinutes: value,
                            isActive: schedule.isActive
                          });
                        }
                      }}
                      disabled={!schedule.isActive}
                    />
                    <p className="text-xs text-muted-foreground">
                      Minimum interval is 5 minutes
                    </p>
                  </div>

                  <Separator />

                  <div className="space-y-1 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Last run:</span>
                      <span>
                        {schedule.lastRunAt 
                          ? formatDistanceToNow(new Date(schedule.lastRunAt), { addSuffix: true })
                          : 'Never'
                        }
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Next run:</span>
                      <span>
                        {schedule.isActive && schedule.nextRunAt
                          ? getNextSyncCountdown(schedule.nextRunAt)
                          : 'Disabled'
                        }
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )) || (
              <div className="text-center py-8 text-muted-foreground">
                No sync schedules configured
              </div>
            )}
          </div>
          )}
        </TabsContent>

        <TabsContent value="history" className="space-y-4">
          {historyLoading ? (
            <div className="flex items-center justify-center p-8">
              <RefreshCw className="h-6 w-6 animate-spin mr-2" />
              <span>Loading sync history...</span>
            </div>
          ) : (
          <Card>
            <CardHeader>
              <CardTitle>Sync History</CardTitle>
              <CardDescription>Complete log of all sync operations</CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[500px]">
                <div className="space-y-2">
                  {history?.history?.map((sync: SyncHistory) => (
                    <div key={sync.id} className="flex items-center justify-between p-3 rounded-lg border">
                      <div className="flex items-center space-x-3">
                        {getStatusIcon(sync.status)}
                        {getSyncTypeIcon(sync.syncType)}
                        <div>
                          <p className="text-sm font-medium">
                            {sync.syncType.toUpperCase()} Sync
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {format(new Date(sync.startedAt), 'MMM dd, yyyy HH:mm:ss')} • {sync.triggerType}
                          </p>
                        </div>
                      </div>
                      <div className="text-right space-y-1">
                        <Badge variant={sync.status === 'completed' ? 'default' : sync.status === 'failed' ? 'destructive' : 'secondary'}>
                          {sync.status}
                        </Badge>
                        {sync.status === 'completed' ? (
                          <div className="text-xs text-muted-foreground">
                            <div>Processed: {sync.itemsProcessed}</div>
                            <div>Added: {sync.itemsAdded} • Updated: {sync.itemsUpdated}</div>
                            <div>Duration: {formatDuration(sync.duration)}</div>
                          </div>
                        ) : sync.status === 'failed' && sync.errorMessage ? (
                          <div className="text-xs text-red-500 max-w-xs truncate">
                            {sync.errorMessage}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
          )}
        </TabsContent>

        <TabsContent value="statistics" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Zoom Sync Stats</CardTitle>
                <Calendar className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="text-2xl font-bold">{stats?.zoom.successRate || 0}%</div>
                  <p className="text-xs text-muted-foreground">Success Rate</p>
                  <div className="text-sm space-y-1">
                    <div className="flex justify-between">
                      <span>Total runs:</span>
                      <span>{stats?.zoom.totalRuns || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Items added:</span>
                      <span>{stats?.zoom.totalItemsAdded || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Avg duration:</span>
                      <span>{formatDuration(stats?.zoom.averageDuration)}</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">GHL Sync Stats</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="text-2xl font-bold">{stats?.ghl.successRate || 0}%</div>
                  <p className="text-xs text-muted-foreground">Success Rate</p>
                  <div className="text-sm space-y-1">
                    <div className="flex justify-between">
                      <span>Total runs:</span>
                      <span>{stats?.ghl.totalRuns || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Items added:</span>
                      <span>{stats?.ghl.totalItemsAdded || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Avg duration:</span>
                      <span>{formatDuration(stats?.ghl.averageDuration)}</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Overall Stats</CardTitle>
                <Zap className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="text-2xl font-bold">{stats?.overall.successRate || 0}%</div>
                  <p className="text-xs text-muted-foreground">Overall Success Rate</p>
                  <div className="text-sm space-y-1">
                    <div className="flex justify-between">
                      <span>Total runs:</span>
                      <span>{stats?.overall.totalRuns || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Items processed:</span>
                      <span>{stats?.overall.totalItemsProcessed || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Avg duration:</span>
                      <span>{formatDuration(stats?.overall.averageDuration)}</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Performance Overview</CardTitle>
              <CardDescription>Last 7 days of sync activity</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium">Zoom Success Rate</span>
                    <span className="text-sm text-muted-foreground">{stats?.zoom.successRate || 0}%</span>
                  </div>
                  <Progress value={stats?.zoom.successRate || 0} className="h-2" />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium">GHL Success Rate</span>
                    <span className="text-sm text-muted-foreground">{stats?.ghl.successRate || 0}%</span>
                  </div>
                  <Progress value={stats?.ghl.successRate || 0} className="h-2" />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}