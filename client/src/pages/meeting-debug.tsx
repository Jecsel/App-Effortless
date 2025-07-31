import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, Play, Bug, Database, Clock, CheckCircle, XCircle, Activity, Search, RefreshCw } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';

interface DebugTestResult {
  meetingId: number;
  meeting: any;
  transcript: any;
  analysisLinks: any;
  clientLinks: any;
  apiEndpoints: Record<string, string>;
  debugSummary: any;
}

interface HealthStatus {
  database: {
    connected: boolean;
    totalMeetings: number;
  };
  recentActivity: {
    recentMeetingsCount: number;
    lastMeetingTime: string | null;
  };
  analysisSystem: {
    statusDistribution: Record<string, number>;
  };
}

function MeetingDebugPage() {
  const [testMeetingId, setTestMeetingId] = useState<string>('');
  const [batchMeetingIds, setBatchMeetingIds] = useState<string>('');
  const [selectedTestResult, setSelectedTestResult] = useState<DebugTestResult | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Get system health
  const { data: healthData, isLoading: healthLoading, refetch: refetchHealth } = useQuery<{
    success: boolean;
    health: HealthStatus;
  }>({
    queryKey: ['/api/meeting-test/health'],
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  // Test single meeting
  const testSingleMeeting = useMutation({
    mutationFn: async (meetingId: number) => {
      const response = await apiRequest(`/api/meeting-test/test-meeting/${meetingId}`, {
        method: 'GET'
      });
      return response;
    },
    onSuccess: (data) => {
      setSelectedTestResult(data.meetingTest);
      toast({
        title: "Meeting Test Complete",
        description: `Successfully tested meeting ${data.meetingTest.meetingId}`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Meeting Test Failed",
        description: error.details || 'Failed to test meeting',
        variant: "destructive",
      });
    },
  });

  // Test batch meetings
  const testBatchMeetings = useMutation({
    mutationFn: async (meetingIds: number[]) => {
      const response = await apiRequest('/api/meeting-test/test-batch', {
        method: 'POST',
        data: { meetingIds }
      });
      return response;
    },
    onSuccess: (data) => {
      toast({
        title: "Batch Test Complete",
        description: `Tested ${data.summary.tested} meetings: ${data.summary.successful} successful, ${data.summary.failed} failed`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Batch Test Failed",
        description: error.message || 'Failed to test meetings',
        variant: "destructive",
      });
    },
  });

  // Get debug summary for a meeting
  const getDebugSummary = useMutation({
    mutationFn: async (meetingId: number) => {
      const response = await apiRequest(`/api/meeting-test/debug/${meetingId}`, {
        method: 'GET'
      });
      return response;
    },
    onSuccess: (data) => {
      toast({
        title: "Debug Summary Retrieved",
        description: `Debug data for meeting ${data.meetingId}`,
      });
    },
  });

  const handleTestSingleMeeting = () => {
    const id = parseInt(testMeetingId);
    if (isNaN(id)) {
      toast({
        title: "Invalid Meeting ID",
        description: "Please enter a valid numeric meeting ID",
        variant: "destructive",
      });
      return;
    }
    testSingleMeeting.mutate(id);
  };

  const handleTestBatchMeetings = () => {
    const ids = batchMeetingIds
      .split(',')
      .map(id => parseInt(id.trim()))
      .filter(id => !isNaN(id));
    
    if (ids.length === 0) {
      toast({
        title: "Invalid Meeting IDs",
        description: "Please enter valid comma-separated numeric meeting IDs",
        variant: "destructive",
      });
      return;
    }
    
    testBatchMeetings.mutate(ids);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
      case 'complete':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'processing':
        return <Clock className="h-4 w-4 text-blue-500" />;
      case 'failed':
        return <XCircle className="h-4 w-4 text-red-500" />;
      default:
        return <Activity className="h-4 w-4 text-gray-500" />;
    }
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Meeting Debug Center</h1>
          <p className="text-gray-600 mt-2">Test and debug meeting functionality with comprehensive logging</p>
        </div>
        <Button
          onClick={() => refetchHealth()}
          variant="outline"
          disabled={healthLoading}
        >
          {healthLoading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <RefreshCw className="h-4 w-4 mr-2" />}
          Refresh Health
        </Button>
      </div>

      {/* System Health */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Database className="h-5 w-5 mr-2" />
            System Health Status
          </CardTitle>
        </CardHeader>
        <CardContent>
          {healthLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin mr-2" />
              Checking system health...
            </div>
          ) : healthData ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <h4 className="font-medium">Database</h4>
                <div className="flex items-center space-x-2">
                  {healthData.health.database.connected ? (
                    <CheckCircle className="h-4 w-4 text-green-500" />
                  ) : (
                    <XCircle className="h-4 w-4 text-red-500" />
                  )}
                  <span className="text-sm">
                    {healthData.health.database.connected ? 'Connected' : 'Disconnected'}
                  </span>
                </div>
                <p className="text-sm text-gray-600">
                  Total meetings: {healthData.health.database.totalMeetings}
                </p>
              </div>
              
              <div className="space-y-2">
                <h4 className="font-medium">Recent Activity</h4>
                <p className="text-sm">
                  Recent meetings: {healthData.health.recentActivity.recentMeetingsCount}
                </p>
                {healthData.health.recentActivity.lastMeetingTime && (
                  <p className="text-sm text-gray-600">
                    Last meeting: {new Date(healthData.health.recentActivity.lastMeetingTime).toLocaleString()}
                  </p>
                )}
              </div>
              
              <div className="space-y-2">
                <h4 className="font-medium">Analysis System</h4>
                <div className="space-y-1">
                  {Object.entries(healthData.health.analysisSystem.statusDistribution).map(([status, count]) => (
                    <div key={status} className="flex items-center justify-between text-sm">
                      <div className="flex items-center space-x-2">
                        {getStatusIcon(status)}
                        <span className="capitalize">{status}</span>
                      </div>
                      <Badge variant="secondary">{count}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <Alert>
              <AlertDescription>Failed to load system health data</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Meeting Testing */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Single Meeting Test */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Search className="h-5 w-5 mr-2" />
              Test Single Meeting
            </CardTitle>
            <CardDescription>
              Test a specific meeting's functionality and view debug information
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex space-x-2">
              <Input
                placeholder="Enter meeting ID"
                value={testMeetingId}
                onChange={(e) => setTestMeetingId(e.target.value)}
                type="number"
              />
              <Button
                onClick={handleTestSingleMeeting}
                disabled={testSingleMeeting.isPending || !testMeetingId}
              >
                {testSingleMeeting.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Play className="h-4 w-4 mr-2" />
                )}
                Test
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Batch Meeting Test */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Bug className="h-5 w-5 mr-2" />
              Batch Meeting Test
            </CardTitle>
            <CardDescription>
              Test multiple meetings at once for performance analysis
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Textarea
              placeholder="Enter comma-separated meeting IDs (e.g., 1660, 1661, 1662)"
              value={batchMeetingIds}
              onChange={(e) => setBatchMeetingIds(e.target.value)}
              rows={3}
            />
            <Button
              onClick={handleTestBatchMeetings}
              disabled={testBatchMeetings.isPending || !batchMeetingIds}
              className="w-full"
            >
              {testBatchMeetings.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <Play className="h-4 w-4 mr-2" />
              )}
              Test Batch
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Test Results */}
      {selectedTestResult && (
        <Card>
          <CardHeader>
            <CardTitle>Test Results - Meeting {selectedTestResult.meetingId}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Meeting Details */}
            <div>
              <h4 className="font-medium mb-2">Meeting Details</h4>
              <div className="bg-gray-50 p-4 rounded-lg space-y-2">
                <p><strong>Title:</strong> {selectedTestResult.meeting.title}</p>
                <p><strong>Duration:</strong> {Math.floor(selectedTestResult.meeting.duration / 60)} minutes</p>
                <p><strong>Participants:</strong> {selectedTestResult.meeting.participants?.length || 0}</p>
                <p><strong>Status:</strong> 
                  <Badge className="ml-2" variant={selectedTestResult.meeting.status === 'completed' ? 'default' : 'secondary'}>
                    {selectedTestResult.meeting.status}
                  </Badge>
                </p>
              </div>
            </div>

            {/* Transcript Status */}
            <div>
              <h4 className="font-medium mb-2">Transcript Status</h4>
              <div className="flex items-center space-x-2">
                {selectedTestResult.transcript.available ? (
                  <>
                    <CheckCircle className="h-4 w-4 text-green-500" />
                    <span>Available ({selectedTestResult.transcript.length} characters)</span>
                    <Badge variant="outline">{selectedTestResult.transcript.contentType}</Badge>
                  </>
                ) : (
                  <>
                    <XCircle className="h-4 w-4 text-red-500" />
                    <span>Not available</span>
                  </>
                )}
              </div>
            </div>

            {/* Analysis Links */}
            <div>
              <h4 className="font-medium mb-2">Analysis Links ({selectedTestResult.analysisLinks.count})</h4>
              {selectedTestResult.analysisLinks.statuses.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Share Token</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Started</TableHead>
                      <TableHead>Completed</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {selectedTestResult.analysisLinks.statuses.map((link: any, index: number) => (
                      <TableRow key={index}>
                        <TableCell className="font-mono text-sm">{link.shareToken}</TableCell>
                        <TableCell>
                          <div className="flex items-center space-x-2">
                            {getStatusIcon(link.status)}
                            <span className="capitalize">{link.status}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          {link.startedAt ? new Date(link.startedAt).toLocaleString() : '-'}
                        </TableCell>
                        <TableCell>
                          {link.completedAt ? new Date(link.completedAt).toLocaleString() : '-'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <p className="text-gray-500">No analysis links found</p>
              )}
            </div>

            {/* API Endpoints */}
            <div>
              <h4 className="font-medium mb-2">API Endpoints</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {Object.entries(selectedTestResult.apiEndpoints).map(([name, endpoint]) => (
                  <div key={name} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                    <span className="capitalize">{name}</span>
                    <code className="text-sm bg-white px-2 py-1 rounded">{endpoint}</code>
                  </div>
                ))}
              </div>
            </div>

            {/* Debug Summary */}
            <div>
              <h4 className="font-medium mb-2">Debug Summary</h4>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="text-center">
                  <p className="text-2xl font-bold">{selectedTestResult.debugSummary.totalEvents}</p>
                  <p className="text-sm text-gray-600">Total Events</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold">{selectedTestResult.debugSummary.errors}</p>
                  <p className="text-sm text-gray-600">Errors</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold">{selectedTestResult.debugSummary.phases.length}</p>
                  <p className="text-sm text-gray-600">Phases</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold">{selectedTestResult.debugSummary.actions.length}</p>
                  <p className="text-sm text-gray-600">Actions</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default MeetingDebugPage;