import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, Play, Bug, Database, Clock, CheckCircle, XCircle, Activity, Search, RefreshCw, Brain, ExternalLink } from 'lucide-react';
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

interface AnalysisField {
  field: string;
  name: string;
  description: string;
  prompt: string;
  service: string;
  hasOutput: boolean;
  output: any;
  status: string;
}

interface AnalysisDetailsResult {
  meetingId: number;
  meetingTitle: string;
  hasTranscript: boolean;
  transcriptLength: number;
  analysisStatus: string;
  analysisFields: AnalysisField[];
  personalProfileFields: AnalysisField[];
  businessOverviewFields: AnalysisField[];
  totalFields: number;
  completedFields: number;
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
  const [selectedAnalysisDetails, setSelectedAnalysisDetails] = useState<AnalysisDetailsResult | null>(null);
  const [expandedPrompts, setExpandedPrompts] = useState<Set<string>>(new Set());
  const [expandedOutputs, setExpandedOutputs] = useState<Set<string>>(new Set());
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Get system health
  const { data: healthData, isLoading: healthLoading, refetch: refetchHealth } = useQuery<{
    success: boolean;
    health: HealthStatus;
  }>({
    queryKey: ['/api/meeting-test/health'],
    refetchInterval: false, // TEMPORARILY DISABLED - was 30000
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

  // Get analysis details for a meeting
  const getAnalysisDetails = useMutation({
    mutationFn: async (meetingId: number) => {
      const response = await apiRequest(`/api/meeting-test/analysis-details/${meetingId}`, {
        method: 'GET'
      });
      return response;
    },
    onSuccess: (data) => {
      setSelectedAnalysisDetails(data.analysisDetails);
      toast({
        title: "Analysis Details Retrieved",
        description: `Analysis data for meeting ${data.analysisDetails.meetingId}`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to Get Analysis Details",
        description: error.details || 'Failed to retrieve analysis details',
        variant: "destructive",
      });
    },
  });

  // Run AI analysis for a meeting
  const runAnalysis = useMutation({
    mutationFn: async (meetingId: number) => {
      const response = await apiRequest(`/api/sales-analysis/meetings/${meetingId}/analyze`, {
        method: 'POST',
        data: {}
      });
      return response;
    },
    onSuccess: (data) => {
      toast({
        title: "Analysis Started",
        description: `AI analysis initiated for meeting ${data.meetingId || 'unknown'}. This may take a few minutes.`,
      });
      // Refresh analysis details after starting analysis
      setTimeout(() => {
        getAnalysisDetails.mutate(parseInt(testMeetingId));
      }, 3000);
    },
    onError: (error: any) => {
      toast({
        title: "Failed to Start Analysis",
        description: error.details || 'Failed to start AI analysis',
        variant: "destructive",
      });
    },
  });

  // Create share link for analysis
  const createShareLink = useMutation({
    mutationFn: async (meetingId: number) => {
      return apiRequest(`/api/share-analysis/meetings/${meetingId}/share`, {
        method: 'POST'
      });
    },
    onSuccess: (data) => {
      // Extract token from shareUrl (last part after /share/)
      const shareToken = data.shareUrl ? data.shareUrl.split('/share/')[1] : null;
      if (!shareToken) {
        toast({
          title: "Error",
          description: "Failed to extract share token from response",
          variant: "destructive",
        });
        return;
      }
      const shareUrl = `${window.location.origin}/share/${shareToken}`;
      window.open(shareUrl, '_blank');
      toast({
        title: "Share Link Created",
        description: "Analysis page opened in new tab",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to Create Share Link",
        description: error.details || 'Failed to create share link',
        variant: "destructive",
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
    // Also get analysis details
    getAnalysisDetails.mutate(id);
  };

  const handleAnalyzeMeeting = async () => {
    const id = parseInt(testMeetingId);
    if (isNaN(id)) {
      toast({
        title: "Invalid Meeting ID",
        description: "Please enter a valid numeric meeting ID",
        variant: "destructive",
      });
      return;
    }

    try {
      // Check if analysis already exists
      const existingAnalysis = await apiRequest(`/api/sales-analysis/meetings/${id}/sales-analysis`, {
        method: 'GET'
      });

      if (existingAnalysis?.analysis) {
        // Analysis exists, confirm with user
        const confirmReanalyze = window.confirm(
          `Analysis already exists for meeting ${id}. Do you want to re-analyze and overwrite the existing analysis?`
        );
        
        if (!confirmReanalyze) {
          toast({
            title: "Analysis Cancelled",
            description: "Existing analysis preserved",
          });
          return;
        }
      }
    } catch (error) {
      // No existing analysis or error checking, proceed with analysis
      console.log('No existing analysis found or error checking, proceeding...');
    }

    runAnalysis.mutate(id);
  };

  const togglePromptExpansion = (fieldName: string) => {
    const newExpanded = new Set(expandedPrompts);
    if (newExpanded.has(fieldName)) {
      newExpanded.delete(fieldName);
    } else {
      newExpanded.add(fieldName);
    }
    setExpandedPrompts(newExpanded);
  };

  const toggleOutputExpansion = (fieldName: string) => {
    const newExpanded = new Set(expandedOutputs);
    if (newExpanded.has(fieldName)) {
      newExpanded.delete(fieldName);
    } else {
      newExpanded.add(fieldName);
    }
    setExpandedOutputs(newExpanded);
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
                className="flex-1"
              />
              <Button
                onClick={handleTestSingleMeeting}
                disabled={testSingleMeeting.isPending || !testMeetingId}
                variant="outline"
              >
                {testSingleMeeting.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Play className="h-4 w-4 mr-2" />
                )}
                Test
              </Button>
              <Button
                onClick={handleAnalyzeMeeting}
                disabled={runAnalysis.isPending || !testMeetingId}
              >
                {runAnalysis.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Brain className="h-4 w-4 mr-2" />
                )}
                Analyze
              </Button>
              {runAnalysis.isSuccess && (
                <Button
                  onClick={() => createShareLink.mutate(parseInt(testMeetingId))}
                  disabled={createShareLink.isPending}
                  variant="default"
                  className="bg-green-600 hover:bg-green-700"
                >
                  {createShareLink.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <ExternalLink className="h-4 w-4 mr-2" />
                  )}
                  Analysis
                </Button>
              )}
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

      {/* Analysis Details */}
      {selectedAnalysisDetails && (
        <Card>
          <CardHeader>
            <CardTitle>Analysis Fields, Prompts & Outputs - Meeting {selectedAnalysisDetails.meetingId}</CardTitle>
            <CardDescription>
              Detailed view of AI analysis fields, prompts used, and outputs generated
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Analysis Overview */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-gray-50 rounded-lg">
              <div className="text-center">
                <p className="text-2xl font-bold">{selectedAnalysisDetails.totalFields}</p>
                <p className="text-sm text-gray-600">Total Fields</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold">{selectedAnalysisDetails.completedFields}</p>
                <p className="text-sm text-gray-600">Completed</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold">{selectedAnalysisDetails.transcriptLength}</p>
                <p className="text-sm text-gray-600">Transcript Chars</p>
              </div>
              <div className="text-center">
                <Badge variant={selectedAnalysisDetails.analysisStatus === 'complete' ? 'default' : 'secondary'}>
                  {selectedAnalysisDetails.analysisStatus}
                </Badge>
                <p className="text-sm text-gray-600">Status</p>
              </div>
            </div>

            {/* Personal Profile Fields */}
            <div className="space-y-4">
              <div className="flex items-center space-x-2">
                <h4 className="font-medium text-lg">Personal Profile Analysis</h4>
                <Badge variant="outline">
                  {selectedAnalysisDetails.personalProfileFields?.filter(f => f.hasOutput).length || 0} / {selectedAnalysisDetails.personalProfileFields?.length || 0} Complete
                </Badge>
              </div>
              <p className="text-sm text-gray-600">AI analysis of personal interests, personality, and individual characteristics</p>
              
              {selectedAnalysisDetails.personalProfileFields?.map((field, index) => (
                <div key={field.field} className="border rounded-lg overflow-hidden">
                  {/* Field Header */}
                  <div className="bg-blue-50 p-4 border-b">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className="flex items-center space-x-2">
                          {getStatusIcon(field.status)}
                          <h5 className="font-medium">{field.name}</h5>
                        </div>
                        <Badge variant="outline">{field.service}</Badge>
                        <Badge variant={field.hasOutput ? 'default' : 'secondary'}>
                          {field.hasOutput ? 'Has Output' : 'No Output'}
                        </Badge>
                      </div>
                      <div className="flex space-x-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => togglePromptExpansion(field.field)}
                        >
                          {expandedPrompts.has(field.field) ? 'Hide Details' : 'Show Details'}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => toggleOutputExpansion(field.field)}
                          disabled={!field.hasOutput}
                        >
                          {expandedOutputs.has(field.field) ? 'Hide Output' : 'Show Output'}
                        </Button>
                      </div>
                    </div>
                    <p className="text-sm text-gray-600 mt-2">{field.description}</p>
                  </div>

                  {/* Expandable Content for Details (Prompt) */}
                  {expandedPrompts.has(field.field) && (
                    <div className="p-4 border-t bg-blue-50">
                      {/* AI Prompt */}
                      <div>
                        <h6 className="font-medium text-sm mb-2">AI Prompt</h6>
                        <div className="bg-white p-3 rounded border text-sm font-mono whitespace-pre-wrap max-h-64 overflow-y-auto">
                          {field.prompt}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Expandable Content for Output */}
                  {expandedOutputs.has(field.field) && (
                    <div className="p-4 border-t bg-green-50">
                      {/* AI Output */}
                      <div>
                        <h6 className="font-medium text-sm mb-2">AI Output</h6>
                        {field.hasOutput ? (
                          <div className="bg-white p-3 rounded border">
                            <div className="space-y-2">
                              <div>
                                <span className="font-medium text-sm">Analysis:</span>
                                <p className="text-sm mt-1">{field.output.value || 'No analysis text available'}</p>
                              </div>
                              {field.output.confidence && (
                                <div className="flex items-center space-x-2">
                                  <span className="font-medium text-sm">Confidence:</span>
                                  <Badge variant="outline">{Math.round(field.output.confidence * 100)}%</Badge>
                                </div>
                              )}
                              {field.output.sourceQuotes && field.output.sourceQuotes.length > 0 && (
                                <div>
                                  <span className="font-medium text-sm">Source Quotes:</span>
                                  <div className="mt-1 space-y-1">
                                    {field.output.sourceQuotes.slice(0, 3).map((quote: any, idx: number) => (
                                      <div key={idx} className="text-xs bg-gray-50 p-2 rounded border">
                                        <p className="italic">"{quote.quote}"</p>
                                        <p className="text-gray-600 mt-1">- {quote.speaker} ({quote.reason})</p>
                                      </div>
                                    ))}
                                    {field.output.sourceQuotes.length > 3 && (
                                      <p className="text-xs text-gray-500">
                                        +{field.output.sourceQuotes.length - 3} more quotes
                                      </p>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div className="bg-gray-50 p-3 rounded border text-sm text-gray-500">
                            No output available - analysis not yet completed
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )) || <p className="text-gray-500">No personal profile fields available</p>}
            </div>

            {/* Business Overview Fields */}
            <div className="space-y-4">
              <div className="flex items-center space-x-2">
                <h4 className="font-medium text-lg">Business Overview Analysis</h4>
                <Badge variant="outline">
                  {selectedAnalysisDetails.businessOverviewFields?.filter(f => f.hasOutput).length || 0} / {selectedAnalysisDetails.businessOverviewFields?.length || 0} Complete
                </Badge>
              </div>
              <p className="text-sm text-gray-600">AI analysis of business information, industry data, and company overview</p>
              
              {selectedAnalysisDetails.businessOverviewFields?.map((field, index) => (
                <div key={field.field} className="border rounded-lg overflow-hidden">
                  {/* Field Header */}
                  <div className="bg-orange-50 p-4 border-b">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className="flex items-center space-x-2">
                          {getStatusIcon(field.status)}
                          <h5 className="font-medium">{field.name}</h5>
                        </div>
                        <Badge variant="outline">{field.service}</Badge>
                        <Badge variant={field.hasOutput ? 'default' : 'secondary'}>
                          {field.hasOutput ? 'Has Output' : 'No Output'}
                        </Badge>
                      </div>
                      <div className="flex space-x-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => togglePromptExpansion(field.field)}
                        >
                          {expandedPrompts.has(field.field) ? 'Hide Details' : 'Show Details'}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => toggleOutputExpansion(field.field)}
                          disabled={!field.hasOutput}
                        >
                          {expandedOutputs.has(field.field) ? 'Hide Output' : 'Show Output'}
                        </Button>
                      </div>
                    </div>
                    <p className="text-sm text-gray-600 mt-2">{field.description}</p>
                  </div>

                  {/* Expandable Content for Details (Prompt) */}
                  {expandedPrompts.has(field.field) && (
                    <div className="p-4 border-t bg-orange-50">
                      {/* AI Prompt */}
                      <div>
                        <h6 className="font-medium text-sm mb-2">AI Prompt</h6>
                        <div className="bg-white p-3 rounded border text-sm font-mono whitespace-pre-wrap max-h-64 overflow-y-auto">
                          {field.prompt}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Expandable Content for Output */}
                  {expandedOutputs.has(field.field) && (
                    <div className="p-4 border-t bg-green-50">
                      {/* AI Output */}
                      <div>
                        <h6 className="font-medium text-sm mb-2">AI Output</h6>
                        {field.hasOutput ? (
                          <div className="bg-white p-3 rounded border">
                            <div className="space-y-2">
                              <div>
                                <span className="font-medium text-sm">Analysis:</span>
                                <p className="text-sm mt-1">{field.output.value || 'No analysis text available'}</p>
                              </div>
                              {field.output.confidence && (
                                <div className="flex items-center space-x-2">
                                  <span className="font-medium text-sm">Confidence:</span>
                                  <Badge variant="outline">{Math.round(field.output.confidence * 100)}%</Badge>
                                </div>
                              )}
                              {field.output.summary && (
                                <div>
                                  <span className="font-medium text-sm">Summary:</span>
                                  <p className="text-sm mt-1 text-gray-700">{field.output.summary}</p>
                                </div>
                              )}
                              {field.output.sourceQuotes && field.output.sourceQuotes.length > 0 && (
                                <div>
                                  <span className="font-medium text-sm">Source Quotes:</span>
                                  <div className="mt-1 space-y-1">
                                    {field.output.sourceQuotes.slice(0, 3).map((quote: any, idx: number) => (
                                      <div key={idx} className="text-xs bg-gray-50 p-2 rounded border">
                                        <p className="italic">"{quote.quote}"</p>
                                        <p className="text-gray-600 mt-1">- {quote.speaker} ({quote.reason})</p>
                                      </div>
                                    ))}
                                    {field.output.sourceQuotes.length > 3 && (
                                      <p className="text-xs text-gray-500">
                                        +{field.output.sourceQuotes.length - 3} more quotes
                                      </p>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div className="bg-gray-50 p-3 rounded border text-sm text-gray-500">
                            No output available - analysis not yet completed
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )) || <p className="text-gray-500">No business overview fields available</p>}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default MeetingDebugPage;