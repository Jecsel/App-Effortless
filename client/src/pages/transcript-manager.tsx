import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, PlayCircle, CheckCircle, XCircle, AlertCircle } from 'lucide-react';

interface TranscriptStats {
  totalMeetings: number;
  withTranscripts: number;
  withoutTranscripts: number;
  percentage: number;
  statusBreakdown: Array<{
    status: string;
    count: number;
    withTranscripts: number;
  }>;
}

interface BulkProcessResult {
  message: string;
  results: Array<{
    meetingId: number;
    title: string;
    status: 'success' | 'error' | 'no_recording';
    error?: string;
    transcriptLength?: number;
  }>;
  summary: {
    processed: number;
    successful: number;
    failed: number;
  };
}

export default function TranscriptManager() {
  const [isProcessing, setIsProcessing] = useState(false);
  const [processLimit, setProcessLimit] = useState(50);
  const queryClient = useQueryClient();

  // Fetch transcript statistics
  const { data: stats, isLoading: statsLoading } = useQuery<TranscriptStats>({
    queryKey: ['/api/transcript-processing/status'],
  });

  // Bulk processing mutation
  const bulkProcessMutation = useMutation({
    mutationFn: async (limit: number) => {
      const response = await fetch('/api/transcript-processing/bulk-process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ limit }),
      });
      if (!response.ok) throw new Error('Failed to process transcripts');
      return response.json() as Promise<BulkProcessResult>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/transcript-processing/status'] });
      setIsProcessing(false);
    },
    onError: () => {
      setIsProcessing(false);
    },
  });

  const handleBulkProcess = async () => {
    setIsProcessing(true);
    bulkProcessMutation.mutate(processLimit);
  };

  if (statsLoading) {
    return (
      <div className="container mx-auto p-6">
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin" />
          <span className="ml-2">Loading transcript statistics...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 max-w-6xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold mb-2">Transcript Manager</h1>
        <p className="text-muted-foreground">
          Manage and process missing transcripts for your meetings
        </p>
      </div>

      {/* Statistics Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Total Meetings</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalMeetings || 0}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">With Transcripts</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{stats?.withTranscripts || 0}</div>
            <Progress value={stats?.percentage || 0} className="mt-2" />
            <p className="text-xs text-muted-foreground mt-1">{stats?.percentage || 0}% complete</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Missing Transcripts</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">{stats?.withoutTranscripts || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">Need processing</p>
          </CardContent>
        </Card>
      </div>

      {/* Status Breakdown */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Meeting Status Breakdown</CardTitle>
          <CardDescription>
            Overview of meetings by status and transcript availability
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {stats?.statusBreakdown?.map((status) => (
              <div key={status.status} className="flex items-center justify-between p-3 bg-muted rounded-lg">
                <div className="flex items-center gap-3">
                  <Badge variant={
                    status.status === 'completed' ? 'default' :
                    status.status === 'failed' ? 'destructive' :
                    status.status === 'pending' ? 'secondary' : 'outline'
                  }>
                    {status.status}
                  </Badge>
                  <span className="font-medium">{status.count} meetings</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">
                    {status.withTranscripts} with transcripts
                  </span>
                  {status.withTranscripts < status.count && (
                    <Badge variant="outline" className="text-orange-600">
                      {status.count - status.withTranscripts} missing
                    </Badge>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Bulk Processing */}
      <Card>
        <CardHeader>
          <CardTitle>Bulk Transcript Processing</CardTitle>
          <CardDescription>
            Process multiple meetings without transcripts in batch
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Some meetings may not have transcripts if they weren't recorded or recordings are unavailable.
              This tool will attempt to process all meetings that have recordings available.
            </AlertDescription>
          </Alert>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <label htmlFor="limit" className="text-sm font-medium">
                Batch size:
              </label>
              <select
                id="limit"
                value={processLimit}
                onChange={(e) => setProcessLimit(Number(e.target.value))}
                className="px-3 py-1 border rounded-md text-sm"
                disabled={isProcessing}
              >
                <option value={25}>25 meetings</option>
                <option value={50}>50 meetings</option>
                <option value={100}>100 meetings</option>
                <option value={200}>200 meetings</option>
              </select>
            </div>

            <Button
              onClick={handleBulkProcess}
              disabled={isProcessing || !stats?.withoutTranscripts}
              className="flex items-center gap-2"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  <PlayCircle className="h-4 w-4" />
                  Process Transcripts
                </>
              )}
            </Button>
          </div>

          {/* Processing Results */}
          {bulkProcessMutation.data && (
            <div className="mt-6 p-4 bg-muted rounded-lg">
              <h4 className="font-medium mb-3">Processing Results</h4>
              <div className="grid grid-cols-3 gap-4 mb-4">
                <div className="text-center">
                  <div className="text-lg font-bold text-green-600">
                    {bulkProcessMutation.data.summary.successful}
                  </div>
                  <div className="text-xs text-muted-foreground">Successful</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-bold text-red-600">
                    {bulkProcessMutation.data.summary.failed}
                  </div>
                  <div className="text-xs text-muted-foreground">Failed</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-bold">
                    {bulkProcessMutation.data.summary.processed}
                  </div>
                  <div className="text-xs text-muted-foreground">Total Processed</div>
                </div>
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto">
                {bulkProcessMutation.data.results.slice(0, 10).map((result, index) => (
                  <div key={index} className="flex items-center justify-between text-sm p-2 bg-background rounded">
                    <span className="truncate flex-1 mr-2">{result.title}</span>
                    <div className="flex items-center gap-2">
                      {result.status === 'success' && (
                        <>
                          <CheckCircle className="h-4 w-4 text-green-600" />
                          <span className="text-xs text-muted-foreground">
                            {result.transcriptLength} chars
                          </span>
                        </>
                      )}
                      {result.status === 'error' && (
                        <>
                          <XCircle className="h-4 w-4 text-red-600" />
                          <span className="text-xs text-red-600">{result.error}</span>
                        </>
                      )}
                      {result.status === 'no_recording' && (
                        <>
                          <AlertCircle className="h-4 w-4 text-orange-600" />
                          <span className="text-xs text-orange-600">No recording</span>
                        </>
                      )}
                    </div>
                  </div>
                ))}
                {bulkProcessMutation.data.results.length > 10 && (
                  <div className="text-xs text-muted-foreground text-center">
                    ... and {bulkProcessMutation.data.results.length - 10} more results
                  </div>
                )}
              </div>
            </div>
          )}

          {bulkProcessMutation.error && (
            <Alert variant="destructive">
              <XCircle className="h-4 w-4" />
              <AlertDescription>
                Failed to process transcripts: {bulkProcessMutation.error.message}
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}