import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { Brain, TrendingUp, Users, FileText, Target, Loader2, CheckCircle2, AlertCircle, Edit3, Share2, Copy, ExternalLink, List, Clock, Sparkles } from 'lucide-react';
import { EditAnalysisModal } from './edit-analysis-modal';
import { WorkflowFormDisplay } from './workflow-form-display';

import { SalesAnalysisResult } from '@shared/types';

interface SalesAnalysisModalProps {
  meetingId: number;
  meetingTitle?: string;
  isTradieVA?: boolean;
  hasTranscript?: boolean;
  onClose?: () => void;
}

interface StreamingProgress {
  step: string;
  progress: number;
  details?: string;
  timestamp: string;
}

function ConfidenceScore({ score }: { score: number }) {
  // Convert decimal score (0.88) to percentage (88)
  const percentageScore = score > 1 ? score : score * 100;
  
  const getColor = (percentage: number) => {
    if (percentage >= 80) return 'bg-green-500';
    if (percentage >= 60) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  return (
    <div className="flex items-center gap-2">
      <div className="w-16 bg-gray-200 rounded-full h-2">
        <div 
          className={`h-2 rounded-full ${getColor(percentageScore)}`}
          style={{ width: `${Math.min(percentageScore, 100)}%` }}
        />
      </div>
      <span className="text-sm font-medium">{Math.round(percentageScore)}%</span>
    </div>
  );
}

function KeyQuotes({ quotes }: { quotes: string[] }) {
  if (!quotes || quotes.length === 0) return null;

  return (
    <div className="mt-3">
      <h5 className="text-sm font-medium mb-2 text-gray-600">Key Quotes:</h5>
      <div className="space-y-1">
        {quotes.map((quote, index) => (
          <blockquote key={index} className="text-sm italic text-gray-500 border-l-2 border-gray-200 pl-2">
            "{quote}"
          </blockquote>
        ))}
      </div>
    </div>
  );
}

export function SalesAnalysisModal({ meetingId, meetingTitle, isTradieVA, hasTranscript = false, onClose }: SalesAnalysisModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [streamingProgress, setStreamingProgress] = useState<StreamingProgress | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [showShareDialog, setShowShareDialog] = useState(false);
  const [typeformShareUrl, setTypeformShareUrl] = useState<string | null>(null);
  const [showTypeformShareDialog, setShowTypeformShareDialog] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Helper function to check if Step 3 data is incomplete
  const isStep3Incomplete = (data: any) => {
    if (!data) return true;
    // Check for missing Step 3 fields
    return !data.teamStructure || !data.busyImpact || !data.timeAllocation;
  };

  // Query for existing analysis with polling for background updates
  const { data: analysis, isLoading: isLoadingAnalysis, error, refetch } = useQuery<SalesAnalysisResult>({
    queryKey: ['/api/sales-analysis/meetings', meetingId, 'sales-analysis'],
    enabled: isOpen && isTradieVA,
    staleTime: 0, // Always consider data stale to force refetch
    refetchOnMount: 'always', // Always refetch when query mounts
    // Poll every 3 seconds if analysis is incomplete (TanStack Query v5 syntax)
    refetchInterval: (query) => {
      const data = query.state.data;
      return isStep3Incomplete(data) ? 3000 : false;
    },
    refetchOnWindowFocus: false,
  });

  // Log when analysis data is available
  useEffect(() => {
    if (analysis && isOpen) {
      console.log('SalesAnalysisModal initialized with analysis data:', analysis);
    }
  }, [analysis, isOpen]);

  // Mutation to create share link
  const createShareLinkMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest(`/api/share-analysis/meetings/${meetingId}/share`, {
        method: 'POST',
        data: { expiresInDays: 30 }
      });
      return response;
    },
    onSuccess: (data) => {
      setShareUrl(data.shareUrl);
      setShowShareDialog(true);
      
      // Handle batch processing conflicts
      if (data.conflict && data.conflictInfo) {
        const { action, message, estimatedWaitTime } = data.conflictInfo;
        
        if (action === 'wait_for_batch') {
          toast({
            title: "Analysis in Progress",
            description: `${message} Estimated completion: ${estimatedWaitTime}`,
            variant: "default"
          });
        } else if (action === 'queue_manual') {
          toast({
            title: "Request Queued",
            description: `${message} Your request will complete in ${estimatedWaitTime}`,
            variant: "default"
          });
        } else {
          toast({
            title: "Share link created",
            description: "Analysis link is ready to share"
          });
        }
      } else {
        toast({
          title: "Share link created",
          description: "Analysis link is ready to share"
        });
      }
    },
    onError: (error) => {
      toast({
        title: "Failed to create share link",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive"
      });
    }
  });
  
  // Mutation to create typeform share link
  const createTypeformShareLinkMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest(`/api/share-analysis/meetings/${meetingId}/share`, {
        method: 'POST',
        data: { expiresInDays: 30, mode: 'typeform' }
      });
      return response;
    },
    onSuccess: (data) => {
      setTypeformShareUrl(data.shareUrl);
      setShowTypeformShareDialog(true);
      toast({
        title: "Interactive share link created",
        description: "Typeform-style analysis link is ready to share"
      });
    },
    onError: (error) => {
      toast({
        title: "Failed to create interactive share link",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive"
      });
    }
  });

  // Function to copy share URL to clipboard
  const copyShareUrl = async () => {
    if (shareUrl) {
      try {
        await navigator.clipboard.writeText(shareUrl);
        toast({
          title: "Link copied",
          description: "Share link copied to clipboard"
        });
      } catch (error) {
        toast({
          title: "Failed to copy",
          description: "Please copy the link manually",
          variant: "destructive"
        });
      }
    }
  };
  
  // Function to copy typeform share URL to clipboard
  const copyTypeformShareUrl = async () => {
    if (typeformShareUrl) {
      try {
        await navigator.clipboard.writeText(typeformShareUrl);
        toast({
          title: "Link copied",
          description: "Interactive share link copied to clipboard"
        });
      } catch (error) {
        toast({
          title: "Failed to copy",
          description: "Please copy the link manually",
          variant: "destructive"
        });
      }
    }
  };

  // Function to start streaming analysis
  const startStreamingAnalysis = () => {
    setIsStreaming(true);
    setStreamingProgress({ step: 'initializing', progress: 0, details: 'Starting analysis...', timestamp: new Date().toISOString() });

    const eventSource = new EventSource(`/api/sales-analysis/meetings/${meetingId}/analyze-stream`);
    let isCompleted = false;
    
    eventSource.onmessage = (event) => {
      try {
        const progress: StreamingProgress = JSON.parse(event.data);
        setStreamingProgress(progress);
      } catch (error) {
        console.error('Error parsing streaming progress:', error);
      }
    };

    eventSource.addEventListener('complete', async (event) => {
      try {
        const result = JSON.parse(event.data);

        isCompleted = true;
        setIsStreaming(false);
        setStreamingProgress(null);
        
        // Update React Query cache with the new analysis data
        if (result.analysis) {
          queryClient.setQueryData(
            ['/api/sales-analysis/meetings', meetingId, 'sales-analysis'],
            result.analysis
          );
        }
        
        // Force cache invalidation and refetch after streaming completes
        await queryClient.invalidateQueries({ 
          queryKey: ['/api/sales-analysis/meetings', meetingId, 'sales-analysis'] 
        });
        await queryClient.invalidateQueries({ 
          queryKey: ['/api/sales-analysis'] 
        });
        // Also trigger a refetch to ensure fresh data
        await queryClient.refetchQueries({
          queryKey: ['/api/sales-analysis/meetings', meetingId, 'sales-analysis']
        });
        
        eventSource.close();
      } catch (error) {
        console.error('Error processing completion:', error);
        setIsStreaming(false);
        eventSource.close();
      }
    });

    eventSource.addEventListener('error', (event) => {
      console.error('Streaming analysis error event:', event);
      try {
        const messageEvent = event as MessageEvent;
        const errorData = JSON.parse(messageEvent.data);
        setStreamingProgress({ 
          step: 'error', 
          progress: 0, 
          details: errorData.message || 'Analysis failed',
          timestamp: new Date().toISOString()
        });
      } catch (parseError) {
        setStreamingProgress({ 
          step: 'error', 
          progress: 0, 
          details: 'Analysis failed',
          timestamp: new Date().toISOString()
        });
      }
      setIsStreaming(false);
      eventSource.close();
    });

    eventSource.onerror = (error) => {
      console.error('EventSource onerror:', error);

      
      // Only show error if the connection failed and analysis wasn't completed
      if (!isCompleted && eventSource.readyState !== EventSource.OPEN) {
        setStreamingProgress({ 
          step: 'error', 
          progress: 0, 
          details: 'Connection lost during analysis',
          timestamp: new Date().toISOString()
        });
        setIsStreaming(false);
      }
      
      // Clean up
      if (eventSource.readyState !== EventSource.CLOSED) {
        eventSource.close();
      }
    };
  };

  // Legacy mutation (fallback)
  const analyzeMutation = useMutation({
    mutationFn: () => apiRequest(`/api/sales-analysis/meetings/${meetingId}/analyze`, {
      method: 'POST'
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['/api/sales-analysis/meetings', meetingId, 'sales-analysis']
      });
    },
  });

  if (!isTradieVA) {
    return (
      <Button variant="outline" size="sm" disabled>
        Analysis (TradieVA Only)
      </Button>
    );
  }

  if (!hasTranscript) {
    return (
      <Button variant="outline" size="sm" disabled className="opacity-50">
        Analysis (No Transcript)
      </Button>
    );
  }

  const handleAnalyze = () => {
    startStreamingAnalysis();
  };

  return (
    <Dialog open={isOpen} onOpenChange={async (newOpen) => {
      // Force refetch when opening the modal
      if (newOpen && meetingId) {
        await queryClient.invalidateQueries({ 
          queryKey: ['/api/sales-analysis/meetings', meetingId, 'sales-analysis'] 
        });
        if (refetch) {
          await refetch();
        }
      }
      setIsOpen(newOpen);
    }}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          Sales Analysis
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Sales Call Analysis: {meetingTitle}
          </DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="ai-analysis" className="mt-4">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="ai-analysis">AI Analysis</TabsTrigger>
            <TabsTrigger value="workflow-form">Analysis Form</TabsTrigger>
          </TabsList>
          
          <TabsContent value="ai-analysis" className="mt-4">
            <ScrollArea className="max-h-[60vh] pr-4">
          {(isStreaming || streamingProgress) && (
            <Card className="mb-6">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  {streamingProgress?.step === 'error' ? (
                    <AlertCircle className="w-5 h-5 text-red-500" />
                  ) : streamingProgress?.step === 'complete' ? (
                    <CheckCircle2 className="w-5 h-5 text-green-500" />
                  ) : (
                    <Loader2 className="w-5 h-5 animate-spin text-blue-500" />
                  )}
                  AI Analysis Progress
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Progress 
                  value={streamingProgress?.progress || 0} 
                  className="w-full"
                />
                <div className="flex justify-between items-center text-sm">
                  <span className="font-medium">
                    {streamingProgress?.progress || 0}% Complete
                  </span>
                  <span className="text-gray-500">
                    {streamingProgress?.step.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}
                  </span>
                </div>
                {streamingProgress?.details && (
                  <p className="text-sm text-gray-600 italic">
                    {streamingProgress.details}
                  </p>
                )}
              </CardContent>
            </Card>
          )}
          
          {isLoadingAnalysis ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin mr-2" />
              Loading analysis...
            </div>
          ) : error || (!analysis && !isStreaming) ? (
            <div className="text-center py-8">
              <p className="text-gray-600 mb-4">
                {!hasTranscript 
                  ? "No transcript available for this meeting. Transcripts are required for AI analysis."
                  : "No analysis available yet."
                }
              </p>
              {hasTranscript && (
                <Button 
                  onClick={handleAnalyze} 
                  disabled={isStreaming || analyzeMutation.isPending}
                  className="mr-2 bg-primary hover:bg-primary-dark"
                >
                  {isStreaming ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin mr-2" />
                      Analyzing...
                    </>
                  ) : (
                    <>
                      Analyze Meeting
                    </>
                  )}
                </Button>
              )}
              {analyzeMutation.isError && (
                <p className="text-red-500 text-sm mt-2">
                  Analysis failed. Please try again.
                </p>
              )}
            </div>
          ) : analysis ? (
            <div className="space-y-6">
              {/* Analysis Actions */}
              <div className="flex justify-between items-center border-b pb-3 mb-4">
                <h3 className="text-lg font-semibold">Analysis Results</h3>
                <div className="flex items-center gap-2">
                  <Button
                    onClick={() => createShareLinkMutation.mutate()}
                    disabled={createShareLinkMutation.isPending}
                    variant="outline"
                    size="sm"
                  >
                    <Share2 className="w-4 h-4 mr-2" />
                    {createShareLinkMutation.isPending ? 'Creating...' : 'Share'}
                  </Button>
                  <Button
                    onClick={() => createTypeformShareLinkMutation.mutate()}
                    disabled={createTypeformShareLinkMutation.isPending}
                    variant="outline"
                    size="sm"
                    className="bg-blue-50 hover:bg-blue-100 border-blue-200 text-blue-700"
                  >
                    <List className="w-4 h-4 mr-2" />
                    {createTypeformShareLinkMutation.isPending ? 'Creating...' : 'Interactive'}
                  </Button>
                  <Button
                    onClick={() => setIsEditModalOpen(true)}
                    variant="outline"
                    size="sm"
                  >
                    <Edit3 className="w-4 h-4 mr-2" />
                    Edit
                  </Button>
                </div>
              </div>
              
              {/* Overall Confidence */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <TrendingUp className="w-5 h-5" />
                      Overall Analysis Confidence
                    </span>
                    <ConfidenceScore score={analysis?.overallConfidence || 0} />
                  </CardTitle>
                </CardHeader>
                {analysis?.missingInformation && analysis.missingInformation.length > 0 && (
                  <CardContent>
                    <h4 className="text-sm font-medium mb-2">Missing Information:</h4>
                    <div className="flex flex-wrap gap-1">
                      {analysis.missingInformation.map((info: string, index: number) => (
                        <Badge key={index} variant="outline">{info}</Badge>
                      ))}
                    </div>
                  </CardContent>
                )}
              </Card>

              {/* Current Challenges */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <Target className="w-5 h-5 text-red-500" />
                      Current Challenges
                    </span>
                    <ConfidenceScore score={analysis?.currentChallenges?.confidenceScore || 0} />
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2">
                    {analysis?.currentChallenges?.challenges?.map((challenge: string, index: number) => (
                      <li key={index} className="flex items-start gap-2">
                        <span className="w-2 h-2 bg-red-500 rounded-full mt-2 flex-shrink-0" />
                        {challenge}
                      </li>
                    ))}
                  </ul>
                  <KeyQuotes quotes={analysis?.currentChallenges?.keyQuotes || []} />
                </CardContent>
              </Card>

              {/* Time Allocation - Step 3 Field */}
              {analysis?.timeAllocation && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center justify-between">
                      <span className="flex items-center gap-2">
                        <Clock className="w-5 h-5 text-blue-500" />
                        Time Allocation
                      </span>
                      <Badge variant="outline" className="text-xs">
                        <Sparkles className="w-3 h-3 mr-1" />
                        AI Analyzed
                      </Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {analysis.timeAllocation.adminWork !== undefined && (
                        <div className="flex justify-between items-center">
                          <span className="text-sm">Admin Work</span>
                          <Badge variant="secondary">{analysis.timeAllocation.adminWork}%</Badge>
                        </div>
                      )}
                      {analysis.timeAllocation.clientWork !== undefined && (
                        <div className="flex justify-between items-center">
                          <span className="text-sm">Client Work</span>
                          <Badge variant="secondary">{analysis.timeAllocation.clientWork}%</Badge>
                        </div>
                      )}
                      {analysis.timeAllocation.businessDevelopment !== undefined && (
                        <div className="flex justify-between items-center">
                          <span className="text-sm">Business Development</span>
                          <Badge variant="secondary">{analysis.timeAllocation.businessDevelopment}%</Badge>
                        </div>
                      )}
                      {analysis.timeAllocation.other !== undefined && (
                        <div className="flex justify-between items-center">
                          <span className="text-sm">Other</span>
                          <Badge variant="secondary">{analysis.timeAllocation.other}%</Badge>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Team Structure - Step 3 Field */}
              {analysis?.teamStructure && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center justify-between">
                      <span className="flex items-center gap-2">
                        <Users className="w-5 h-5 text-purple-500" />
                        Team Structure
                      </span>
                      <Badge variant="outline" className="text-xs">
                        <Sparkles className="w-3 h-3 mr-1" />
                        AI Analyzed
                      </Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {analysis.teamStructure.totalEmployees !== undefined && (
                      <div>
                        <span className="text-sm font-medium">Total Employees: </span>
                        <Badge variant="secondary">{analysis.teamStructure.totalEmployees}</Badge>
                      </div>
                    )}
                    {analysis.teamStructure.roles && analysis.teamStructure.roles.length > 0 && (
                      <div>
                        <span className="text-sm font-medium block mb-2">Team Roles:</span>
                        <div className="flex flex-wrap gap-1">
                          {analysis.teamStructure.roles.map((role: string, index: number) => (
                            <Badge key={index} variant="outline">{role}</Badge>
                          ))}
                        </div>
                      </div>
                    )}
                    {analysis.teamStructure.others && (
                      <div>
                        <span className="text-sm font-medium">Additional Info: </span>
                        <span className="text-sm text-gray-600">{analysis.teamStructure.others}</span>
                      </div>
                    )}
                    {analysis.teamStructure.remoteWorkArrangement && (
                      <div>
                        <span className="text-sm font-medium">Work Arrangement: </span>
                        <Badge>{analysis.teamStructure.remoteWorkArrangement}</Badge>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Busy Impact - Step 3 Field */}
              {analysis?.busyImpact && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center justify-between">
                      <span className="flex items-center gap-2">
                        <TrendingUp className="w-5 h-5 text-orange-500" />
                        Business Impact
                      </span>
                      <Badge variant="outline" className="text-xs">
                        <Sparkles className="w-3 h-3 mr-1" />
                        AI Analyzed
                      </Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {analysis.busyImpact.quoteResponseTimes && (
                      <div>
                        <h4 className="text-sm font-medium mb-2">Quote Response Times:</h4>
                        <div className="pl-4 space-y-1">
                          {analysis.busyImpact.quoteResponseTimes.current && (
                            <div className="text-sm">
                              <span className="font-medium">Current:</span> {analysis.busyImpact.quoteResponseTimes.current}
                            </div>
                          )}
                          {analysis.busyImpact.quoteResponseTimes.desired && (
                            <div className="text-sm">
                              <span className="font-medium">Desired:</span> {analysis.busyImpact.quoteResponseTimes.desired}
                            </div>
                          )}
                          {analysis.busyImpact.quoteResponseTimes.impactLevel && (
                            <Badge 
                              variant={analysis.busyImpact.quoteResponseTimes.impactLevel === 'high' ? 'destructive' : 
                                      analysis.busyImpact.quoteResponseTimes.impactLevel === 'medium' ? 'default' : 'secondary'}
                            >
                              {analysis.busyImpact.quoteResponseTimes.impactLevel} impact
                            </Badge>
                          )}
                        </div>
                      </div>
                    )}
                    
                    {analysis.busyImpact.jobUpdateFrequency && (
                      <>
                        <Separator />
                        <div>
                          <h4 className="text-sm font-medium mb-2">Job Update Frequency:</h4>
                          <div className="pl-4 space-y-1">
                            {analysis.busyImpact.jobUpdateFrequency.current && (
                              <div className="text-sm">
                                <span className="font-medium">Current:</span> {analysis.busyImpact.jobUpdateFrequency.current}
                              </div>
                            )}
                            {analysis.busyImpact.jobUpdateFrequency.desired && (
                              <div className="text-sm">
                                <span className="font-medium">Desired:</span> {analysis.busyImpact.jobUpdateFrequency.desired}
                              </div>
                            )}
                            {analysis.busyImpact.jobUpdateFrequency.communicationMethod && (
                              <div className="text-sm">
                                <span className="font-medium">Method:</span> {analysis.busyImpact.jobUpdateFrequency.communicationMethod}
                              </div>
                            )}
                          </div>
                        </div>
                      </>
                    )}
                    
                    {analysis.busyImpact.customerCommunication && (
                      <>
                        <Separator />
                        <div>
                          <h4 className="text-sm font-medium mb-2">Customer Communication:</h4>
                          <div className="pl-4 space-y-2">
                            {analysis.busyImpact.customerCommunication.current && (
                              <div className="text-sm">
                                <span className="font-medium">Current:</span> {analysis.busyImpact.customerCommunication.current}
                              </div>
                            )}
                            {analysis.busyImpact.customerCommunication.challenges && analysis.busyImpact.customerCommunication.challenges.length > 0 && (
                              <div>
                                <span className="text-sm font-medium">Challenges:</span>
                                <ul className="list-disc list-inside text-sm ml-2 mt-1">
                                  {analysis.busyImpact.customerCommunication.challenges.map((challenge: string, index: number) => (
                                    <li key={index}>{challenge}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
                            {analysis.busyImpact.customerCommunication.preferredMethods && analysis.busyImpact.customerCommunication.preferredMethods.length > 0 && (
                              <div>
                                <span className="text-sm font-medium">Preferred Methods:</span>
                                <div className="flex flex-wrap gap-1 mt-1">
                                  {analysis.busyImpact.customerCommunication.preferredMethods.map((method: string, index: number) => (
                                    <Badge key={index} variant="outline" className="text-xs">{method}</Badge>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* 12-Month Goals - Step 3 Field */}
              {analysis?.goals12Months && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center justify-between">
                      <span className="flex items-center gap-2">
                        <Target className="w-5 h-5 text-green-500" />
                        12-Month Goals
                      </span>
                      <Badge variant="outline" className="text-xs">
                        <Sparkles className="w-3 h-3 mr-1" />
                        AI Analyzed
                      </Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {analysis.goals12Months.transcriptGoals && analysis.goals12Months.transcriptGoals.length > 0 && (
                      <div>
                        <h4 className="text-sm font-medium mb-2">Goals from Transcript:</h4>
                        <ul className="list-disc list-inside space-y-1 text-sm">
                          {analysis.goals12Months.transcriptGoals.map((goal: string, index: number) => (
                            <li key={index}>{goal}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {analysis.goals12Months.industryBenchmarkGoals && analysis.goals12Months.industryBenchmarkGoals.length > 0 && (
                      <>
                        <Separator />
                        <div>
                          <h4 className="text-sm font-medium mb-2">Industry Benchmarks:</h4>
                          <ul className="list-disc list-inside space-y-1 text-sm">
                            {analysis.goals12Months.industryBenchmarkGoals.map((goal: string, index: number) => (
                              <li key={index}>{goal}</li>
                            ))}
                          </ul>
                        </div>
                      </>
                    )}
                    {analysis.goals12Months.suggestedGoals && analysis.goals12Months.suggestedGoals.length > 0 && (
                      <>
                        <Separator />
                        <div>
                          <h4 className="text-sm font-medium mb-2">Suggested Goals:</h4>
                          <div className="space-y-2">
                            {analysis.goals12Months.suggestedGoals.map((goalObj: any, index: number) => (
                              <div key={index} className="border-l-2 border-gray-200 pl-3">
                                <div className="text-sm">{goalObj.goal}</div>
                                <div className="flex gap-2 mt-1">
                                  <Badge variant="outline" className="text-xs">{goalObj.category}</Badge>
                                  <Badge 
                                    variant={goalObj.priority === 'high' ? 'destructive' : 
                                            goalObj.priority === 'medium' ? 'default' : 'secondary'}
                                    className="text-xs"
                                  >
                                    {goalObj.priority}
                                  </Badge>
                                  <Badge variant="outline" className="text-xs">{goalObj.timeframe}</Badge>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Company Values */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <Users className="w-5 h-5 text-blue-500" />
                      Company Values
                    </span>
                    <ConfidenceScore score={analysis?.companyValues?.confidenceScore || 0} />
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2 mb-3">
                    {analysis?.companyValues?.values?.map((value: string, index: number) => (
                      <Badge key={index} variant="secondary">{value}</Badge>
                    ))}
                  </div>
                  <KeyQuotes quotes={analysis?.companyValues?.keyQuotes || []} />
                </CardContent>
              </Card>

              {/* Role Specifications */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <FileText className="w-5 h-5 text-purple-500" />
                      Role Specifications
                    </span>
                    <ConfidenceScore score={analysis?.roleSpecifications?.confidenceScore || 0} />
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <h4 className="font-medium mb-2">Core Outcomes:</h4>
                    <ul className="list-disc list-inside space-y-1 text-sm">
                      {analysis?.roleSpecifications?.coreOutcomes?.map((outcome: string, index: number) => (
                        <li key={index}>{outcome}</li>
                      ))}
                    </ul>
                  </div>
                  
                  <Separator />
                  
                  <div>
                    <h4 className="font-medium mb-2">KPIs:</h4>
                    <ul className="list-disc list-inside space-y-1 text-sm">
                      {analysis?.roleSpecifications?.kpis?.map((kpi: string, index: number) => (
                        <li key={index}>{kpi}</li>
                      ))}
                    </ul>
                  </div>

                  {analysis?.roleSpecifications?.reportingStructure && (
                    <>
                      <Separator />
                      <div>
                        <h4 className="font-medium mb-2">Reporting Structure:</h4>
                        <p className="text-sm">{analysis.roleSpecifications.reportingStructure}</p>
                      </div>
                    </>
                  )}

                  {analysis?.roleSpecifications?.communicationCadence && (
                    <>
                      <Separator />
                      <div>
                        <h4 className="font-medium mb-2">Communication Cadence:</h4>
                        <p className="text-sm">{analysis.roleSpecifications.communicationCadence}</p>
                      </div>
                    </>
                  )}

                  <KeyQuotes quotes={analysis?.roleSpecifications?.keyQuotes || []} />
                </CardContent>
              </Card>

              {/* Job Description */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <FileText className="w-5 h-5 text-green-500" />
                      Job Description
                    </span>
                    <ConfidenceScore score={analysis?.jobDescription?.confidenceScore || 0} />
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <h4 className="font-medium mb-1">Position Title:</h4>
                    <p className="text-sm font-medium text-blue-600">{analysis?.jobDescription?.positionTitle}</p>
                  </div>

                  <div>
                    <h4 className="font-medium mb-2">Company Context:</h4>
                    <p className="text-sm">{analysis?.jobDescription?.companyContext}</p>
                  </div>

                  <Separator />

                  <div>
                    <h4 className="font-medium mb-2">Primary Responsibilities:</h4>
                    <ul className="list-disc list-inside space-y-1 text-sm">
                      {analysis?.jobDescription?.primaryResponsibilities?.map((responsibility: string, index: number) => (
                        <li key={index}>{responsibility}</li>
                      ))}
                    </ul>
                  </div>

                  <Separator />

                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <h4 className="font-medium mb-2">Required Qualifications:</h4>
                      <ul className="list-disc list-inside space-y-1 text-sm">
                        {analysis?.jobDescription?.requiredQualifications?.map((qual: string, index: number) => (
                          <li key={index}>{qual}</li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <h4 className="font-medium mb-2">Preferred Qualifications:</h4>
                      <ul className="list-disc list-inside space-y-1 text-sm">
                        {analysis?.jobDescription?.preferredQualifications?.map((qual: string, index: number) => (
                          <li key={index}>{qual}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <KeyQuotes quotes={analysis?.jobDescription?.keyQuotes || []} />
                </CardContent>
              </Card>

              {/* Core Role Objectives */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <Target className="w-5 h-5 text-blue-500" />
                      Core Role Objectives
                    </span>
                    <ConfidenceScore score={analysis?.coreRoleObjectives?.confidenceScore || 0} />
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {analysis?.coreRoleObjectives?.objectives?.map((objective, index) => (
                    <div key={index} className="border border-blue-200 rounded-lg p-4 bg-blue-50">
                      <div className="flex items-start gap-3">
                        <div className="w-6 h-6 bg-blue-500 text-white rounded-full flex items-center justify-center text-xs font-medium flex-shrink-0 mt-0.5">
                          {index + 1}
                        </div>
                        <div className="flex-1 space-y-3">
                          <div>
                            <h4 className="font-medium text-blue-800 mb-1">Objective</h4>
                            <p className="text-sm text-gray-700">{objective.objective}</p>
                          </div>
                          
                          <div className="grid md:grid-cols-2 gap-3">
                            <div>
                              <h5 className="font-medium text-blue-700 text-xs mb-1">Measurable Metric</h5>
                              <p className="text-xs text-gray-600 bg-white p-2 rounded border">
                                {objective.measurableMetric}
                              </p>
                            </div>
                            <div>
                              <h5 className="font-medium text-blue-700 text-xs mb-1">Timeline</h5>
                              <p className="text-xs text-gray-600 bg-white p-2 rounded border">
                                {objective.timeline}
                              </p>
                            </div>
                          </div>

                          {objective.dependencies && objective.dependencies.length > 0 && (
                            <div>
                              <h5 className="font-medium text-blue-700 text-xs mb-2">Dependencies</h5>
                              <div className="space-y-1">
                                {objective.dependencies.map((dependency, depIndex) => (
                                  <div key={depIndex} className="flex items-start gap-2 text-xs bg-white p-2 rounded border">
                                    <span className="w-1.5 h-1.5 bg-blue-400 rounded-full mt-1.5 flex-shrink-0"></span>
                                    <span className="text-gray-600">{dependency}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )) || (
                    <p className="text-sm text-gray-500 italic">No core role objectives identified</p>
                  )}

                  <KeyQuotes quotes={analysis?.coreRoleObjectives?.keyQuotes || []} />
                </CardContent>
              </Card>
            </div>
          ) : null}
            </ScrollArea>
          </TabsContent>
          
          <TabsContent value="workflow-form" className="mt-4">
            <WorkflowFormDisplay meetingId={meetingId} />
          </TabsContent>
        </Tabs>
      </DialogContent>
      
      {/* Edit Analysis Modal */}
      {analysis && (
        <EditAnalysisModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          meetingId={meetingId}
          meetingTitle={meetingTitle || 'Untitled Meeting'}
          initialAnalysis={analysis as any}
          onUpdated={() => {
            queryClient.invalidateQueries({
              queryKey: [`/api/sales-analysis/meetings/${meetingId}/sales-analysis`]
            });
          }}
        />
      )}
      
      {/* Share Dialog */}
      <Dialog open={showShareDialog} onOpenChange={setShowShareDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Share2 className="w-5 h-5" />
              Share Analysis
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Share this analysis with others using the link below. The link will expire in 30 days.
            </p>
            
            {shareUrl && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 p-3 bg-gray-50 rounded border">
                  <input
                    type="text"
                    value={shareUrl}
                    readOnly
                    className="flex-1 bg-transparent text-sm border-none outline-none"
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={copyShareUrl}
                    className="flex-shrink-0"
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                </div>
                
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => window.open(shareUrl, '_blank')}
                    className="flex-1"
                  >
                    <ExternalLink className="w-4 h-4 mr-2" />
                    Open Link
                  </Button>
                  <Button
                    onClick={copyShareUrl}
                    className="flex-1"
                  >
                    <Copy className="w-4 h-4 mr-2" />
                    Copy Link
                  </Button>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
      
      {/* Typeform Share Dialog */}
      <Dialog open={showTypeformShareDialog} onOpenChange={setShowTypeformShareDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <List className="w-5 h-5" />
              Interactive Share
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Share this analysis as an interactive form experience. Recipients will be able to view and verify each section step-by-step in a Typeform-like interface.
            </p>
            
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <p className="text-xs text-blue-700">
                <strong>Interactive features:</strong>
              </p>
              <ul className="text-xs text-blue-600 mt-1 space-y-0.5">
                <li>• One question at a time</li>
                <li>• Progress bar showing completion</li>
                <li>• View, update, and verify after each section</li>
                <li>• AI analysis with confidence scores</li>
              </ul>
            </div>
            
            {typeformShareUrl && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 p-3 bg-gray-50 rounded border">
                  <input
                    type="text"
                    value={typeformShareUrl}
                    readOnly
                    className="flex-1 bg-transparent text-sm border-none outline-none"
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={copyTypeformShareUrl}
                    className="flex-shrink-0"
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                </div>
                
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => window.open(typeformShareUrl, '_blank')}
                    className="flex-1"
                  >
                    <ExternalLink className="w-4 h-4 mr-2" />
                    Open Interactive Form
                  </Button>
                  <Button
                    onClick={copyTypeformShareUrl}
                    className="flex-1"
                  >
                    <Copy className="w-4 h-4 mr-2" />
                    Copy Link
                  </Button>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </Dialog>
  );
}