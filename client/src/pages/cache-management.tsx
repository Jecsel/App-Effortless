import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Loader2, Clock, CheckCircle, XCircle, RefreshCw, ExternalLink, AlertTriangle } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { useToast } from '@/hooks/use-toast';

interface CacheStats {
  total: number;
  pending: number;
  processing: number;
  complete: number;
  failed: number;
  stale: number;
}

interface CacheStatsResponse {
  success: boolean;
  stats: CacheStats;
}

interface CacheMeeting {
  shareToken: string;
  meetingId: number;
  analysisStatus: string;
  analysisStartedAt: string | null;
  analysisCompletedAt: string | null;
  createdAt: string;
  title: string;
  startTime: string;
  duration: number;
  participants: any[];
}

interface CacheMeetingsResponse {
  success: boolean;
  meetings: CacheMeeting[];
}

function CacheManagement() {
  const [refreshInterval, setRefreshInterval] = useState(5000); // 5 seconds
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: cacheStats, isLoading, error } = useQuery<CacheStatsResponse>({
    queryKey: ['/api/share-analysis/cache/stats'],
    refetchInterval: false, // TEMPORARILY DISABLED - was refreshInterval
    refetchIntervalInBackground: false,
  });

  const { data: cacheMeetings, isLoading: meetingsLoading } = useQuery<CacheMeetingsResponse>({
    queryKey: ['/api/share-analysis/cache/meetings'],
    refetchInterval: false, // TEMPORARILY DISABLED - was refreshInterval
    refetchIntervalInBackground: false,
  });

  const stats = cacheStats?.stats;

  const getCacheProgress = () => {
    if (!stats) return 0;
    const processed = stats.complete + stats.failed;
    return stats.total > 0 ? (processed / stats.total) * 100 : 0;
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'bg-gray-500';
      case 'processing': return 'bg-blue-500';
      case 'complete': return 'bg-green-500';
      case 'failed': return 'bg-red-500';
      case 'stale': return 'bg-yellow-500';
      default: return 'bg-gray-500';
    }
  };

  const refreshStats = () => {
    queryClient.invalidateQueries({ queryKey: ['/api/share-analysis/cache/stats'] });
    queryClient.invalidateQueries({ queryKey: ['/api/share-analysis/cache/meetings'] });
  };

  const handleCleanupStuck = async () => {
    try {
      const response = await fetch('/api/share-analysis/cache/cleanup-stuck', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      
      if (response.ok) {
        const result = await response.json();
        toast({
          title: "Success",
          description: result.message,
          variant: "default",
        });
        refreshStats();
      } else {
        toast({
          title: "Error",
          description: "Failed to cleanup stuck analyses",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Cleanup error:', error);
      toast({
        title: "Error",
        description: "Error occurred during cleanup",
        variant: "destructive",
      });
    }
  };

  const handleProcessAllPending = async () => {
    try {
      const response = await fetch('/api/share-analysis/cache/process-all-pending', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      
      if (response.ok) {
        const result = await response.json();
        toast({
          title: "Batch Processing Started",
          description: `Started batch processing ${result.count} pending analyses using Claude Batch API. Results will be available in ${result.estimatedCompletionTime || '2-10 minutes'}.`,
          variant: "default",
        });
        refreshStats();
      } else {
        toast({
          title: "Error",
          description: "Failed to start batch processing",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Process pending error:', error);
      toast({
        title: "Error",
        description: "Error occurred while starting batch analysis",
        variant: "destructive",
      });
    }
  };

  const formatDuration = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pending': return <Clock className="h-4 w-4 text-gray-500" />;
      case 'processing': return <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />;
      case 'complete': return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'failed': return <XCircle className="h-4 w-4 text-red-500" />;
      default: return <Clock className="h-4 w-4 text-gray-500" />;
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: { [key: string]: string } = {
      pending: 'bg-gray-100 text-gray-800',
      processing: 'bg-blue-100 text-blue-800',
      complete: 'bg-green-100 text-green-800',
      failed: 'bg-red-100 text-red-800'
    };
    return variants[status] || 'bg-gray-100 text-gray-800';
  };

  if (isLoading) {
    return (
      <div className="container mx-auto p-6">
        <div className="flex items-center justify-center min-h-[400px]">
          <Loader2 className="h-8 w-8 animate-spin" />
          <span className="ml-2">Loading cache statistics...</span>
        </div>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="container mx-auto p-6">
        <Card>
          <CardContent className="p-6">
            <div className="text-center text-red-600">
              <XCircle className="h-8 w-8 mx-auto mb-2" />
              <p>Failed to load cache statistics</p>
              <Button onClick={refreshStats} className="mt-4">
                <RefreshCw className="h-4 w-4 mr-2" />
                Retry
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Analysis Cache Management</h1>
          <p className="text-muted-foreground mt-2">
            Monitor AI analysis caching performance using Claude Batch API for parallel processing
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <Button onClick={refreshStats} variant="outline">
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <Button onClick={handleProcessAllPending} variant="default">
            <Loader2 className="h-4 w-4 mr-2" />
            Batch Process All Pending
          </Button>
          <Button onClick={handleCleanupStuck} variant="destructive">
            <AlertTriangle className="h-4 w-4 mr-2" />
            Reset Stuck
          </Button>
        </div>
      </div>

      {/* Batch Processing Info */}
      <Alert>
        <AlertTriangle className="h-4 w-4" />
        <AlertTitle>Claude Batch API Integration</AlertTitle>
        <AlertDescription>
          The system now uses Claude Batch API for parallel processing of all 5 analysis services (passions, personality, tech comfort, free time, current reading). 
          This provides 50% cost savings and eliminates rate limit issues. Batch jobs typically complete within 2-10 minutes.
        </AlertDescription>
      </Alert>

      {/* Cache Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <div className="text-2xl font-bold">{stats.total}</div>
              <div className="text-sm text-muted-foreground">Total Links</div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <Clock className="h-4 w-4 text-gray-500" />
              <div className="text-2xl font-bold">{stats.pending}</div>
              <div className="text-sm text-muted-foreground">Pending</div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />
              <div className="text-2xl font-bold">{stats.processing}</div>
              <div className="text-sm text-muted-foreground">Processing</div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <CheckCircle className="h-4 w-4 text-green-500" />
              <div className="text-2xl font-bold">{stats.complete}</div>
              <div className="text-sm text-muted-foreground">Complete</div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <XCircle className="h-4 w-4 text-red-500" />
              <div className="text-2xl font-bold">{stats.failed}</div>
              <div className="text-sm text-muted-foreground">Failed</div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <RefreshCw className="h-4 w-4 text-yellow-500" />
              <div className="text-2xl font-bold">{stats.stale}</div>
              <div className="text-sm text-muted-foreground">Stale</div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Cache Progress */}
      <Card>
        <CardHeader>
          <CardTitle>Cache Processing Progress</CardTitle>
          <CardDescription>
            Overall analysis completion across all shared links
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <Progress value={getCacheProgress()} className="w-full" />
            <div className="flex justify-between text-sm text-muted-foreground">
              <span>{stats.complete + stats.failed} of {stats.total} processed</span>
              <span>{getCacheProgress().toFixed(1)}% complete</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Status Legend */}
      <Card>
        <CardHeader>
          <CardTitle>Cache Status Explanation</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="flex items-center space-x-2">
              <Badge variant="secondary" className={getStatusColor('pending')}>
                <Clock className="h-3 w-3 mr-1" />
                Pending
              </Badge>
              <span className="text-sm">Analysis not yet started</span>
            </div>
            
            <div className="flex items-center space-x-2">
              <Badge variant="secondary" className={getStatusColor('processing')}>
                <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                Processing
              </Badge>
              <span className="text-sm">AI analysis in progress</span>
            </div>
            
            <div className="flex items-center space-x-2">
              <Badge variant="secondary" className={getStatusColor('complete')}>
                <CheckCircle className="h-3 w-3 mr-1" />
                Complete
              </Badge>
              <span className="text-sm">Analysis cached and ready</span>
            </div>
            
            <div className="flex items-center space-x-2">
              <Badge variant="secondary" className={getStatusColor('failed')}>
                <XCircle className="h-3 w-3 mr-1" />
                Failed
              </Badge>
              <span className="text-sm">Analysis failed, will retry</span>
            </div>
            
            <div className="flex items-center space-x-2">
              <Badge variant="secondary" className={getStatusColor('stale')}>
                <RefreshCw className="h-3 w-3 mr-1" />
                Stale
              </Badge>
              <span className="text-sm">Cache outdated, needs refresh</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Meetings Table */}
      <Card>
        <CardHeader>
          <CardTitle>Shared Analysis Links</CardTitle>
          <CardDescription>
            Real-time view of all meetings with shared analysis links and their processing status
          </CardDescription>
        </CardHeader>
        <CardContent>
          {meetingsLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin mr-2" />
              <span>Loading meetings...</span>
            </div>
          ) : !cacheMeetings?.meetings?.length ? (
            <div className="text-center py-8 text-muted-foreground">
              No shared analysis links found
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Meeting Title</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Duration</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Shared Link</TableHead>
                    <TableHead>Created</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {cacheMeetings.meetings.map((meeting) => (
                    <TableRow key={meeting.shareToken}>
                      <TableCell className="font-medium max-w-[300px] truncate">
                        {meeting.title}
                      </TableCell>
                      <TableCell>
                        {format(new Date(meeting.startTime), 'MMM dd, yyyy')}
                      </TableCell>
                      <TableCell>
                        {formatDuration(meeting.duration)}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center space-x-2">
                          {getStatusIcon(meeting.analysisStatus)}
                          <Badge 
                            variant="secondary" 
                            className={getStatusBadge(meeting.analysisStatus)}
                          >
                            {meeting.analysisStatus}
                          </Badge>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="h-8"
                          onClick={() => window.open(`/share/${meeting.shareToken}`, '_blank')}
                        >
                          <ExternalLink className="h-3 w-3 mr-1" />
                          Open Analysis
                        </Button>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {format(new Date(meeting.createdAt), 'MMM dd, HH:mm')}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Performance Impact */}
      <Card>
        <CardHeader>
          <CardTitle>Performance Impact</CardTitle>
          <CardDescription>
            How the hybrid caching system improves shared analysis performance
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <h4 className="font-semibold text-red-600">Before Caching</h4>
              <ul className="text-sm space-y-1 text-muted-foreground">
                <li>• 30+ second wait for AI analysis</li>
                <li>• Redundant processing for popular links</li>
                <li>• High API costs for repeated analysis</li>
                <li>• Poor user experience on shared links</li>
              </ul>
            </div>
            <div className="space-y-2">
              <h4 className="font-semibold text-green-600">After Caching</h4>
              <ul className="text-sm space-y-1 text-muted-foreground">
                <li>• Instant share link generation</li>
                <li>• Sub-second response for cached analysis</li>
                <li>• Background processing with progress updates</li>
                <li>• Smart cache invalidation and refresh</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Auto-refresh Controls */}
      <Card>
        <CardHeader>
          <CardTitle>Auto-refresh Settings</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center space-x-4">
            <span className="text-sm">Refresh every:</span>
            <select
              value={refreshInterval}
              onChange={(e) => setRefreshInterval(Number(e.target.value))}
              className="border rounded px-2 py-1 text-sm"
            >
              <option value={2000}>2 seconds</option>
              <option value={5000}>5 seconds</option>
              <option value={10000}>10 seconds</option>
              <option value={30000}>30 seconds</option>
              <option value={0}>Manual only</option>
            </select>
            {stats.processing > 0 && (
              <Badge variant="outline" className="animate-pulse">
                <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                Analysis in progress
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default CacheManagement;