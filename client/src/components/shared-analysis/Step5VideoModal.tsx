import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useState, useEffect, useRef } from 'react';
import { CheckCircle, Clock, Loader2, ListChecks } from 'lucide-react';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';

interface Step5VideoModalProps {
  isOpen: boolean;
  onClose: () => void;
  shareToken: string;
  meetingId?: string;
  onAnalysisComplete?: () => void;
  onVideoComplete?: () => void;
  onContinue?: () => void;
}

export function Step5VideoModal({ 
  isOpen, 
  onClose, 
  shareToken,
  meetingId,
  onAnalysisComplete,
  onVideoComplete,
  onContinue
}: Step5VideoModalProps) {
  const [videoEnded, setVideoEnded] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [analysisStatus, setAnalysisStatus] = useState<'idle' | 'analyzing' | 'complete' | 'error'>('idle');
  const [canContinue, setCanContinue] = useState(false);
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const analysisTriggeredRef = useRef(false);
  const { toast } = useToast();

  // Reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      setVideoEnded(false);
      setAnalysisProgress(0);
      setAnalysisStatus('idle');
      setCanContinue(false);
      analysisTriggeredRef.current = false;
    }
  }, [isOpen]);

  // Trigger Step 5 analysis when modal opens
  useEffect(() => {
    if (isOpen && shareToken && !analysisTriggeredRef.current) {
      analysisTriggeredRef.current = true;
      triggerStep5Analysis();
    }
  }, [isOpen, shareToken]);

  const triggerStep5Analysis = async () => {
    try {
      console.log('Starting Step 5 Key Tasks analysis in background...');
      setAnalysisStatus('analyzing');
      setAnalysisProgress(10);

      // Trigger Step 5 AI analysis
      await apiRequest(`/api/workflow/shared/${shareToken}/step/5/analyze`, {
        method: 'POST',
        data: {}
      });

      // Start polling for progress
      startPolling();
    } catch (error) {
      console.error('Failed to start Step 5 analysis:', error);
      setAnalysisStatus('error');
      
      // Only show toast for unexpected errors (not 400/409 which are expected states)
      if (error && typeof error === 'object' && 'message' in error) {
        const errorMessage = (error as any).message;
        if (!errorMessage.includes('400') && !errorMessage.includes('409')) {
          toast({
            title: "Analysis Error",
            description: "Failed to start Key Tasks analysis. You can continue anyway.",
            variant: "destructive"
          });
        }
      }
      
      // Allow continuing even if analysis fails
      checkIfCanContinue(true, false);
    }
  };

  const startPolling = () => {
    // Clear any existing interval
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
    }

    let pollCount = 0;
    const maxPolls = 60; // 2 minutes max

    pollingIntervalRef.current = setInterval(async () => {
      pollCount++;

      try {
        const response = await apiRequest(`/api/workflow/shared/${shareToken}/step/5/status`);
        const data = await response.json();

        if (data.status === 'complete') {
          setAnalysisProgress(100);
          setAnalysisStatus('complete');
          onAnalysisComplete?.();
          
          // Invalidate queries to refresh data
          queryClient.invalidateQueries({ 
            queryKey: [`/api/workflow/shared/${shareToken}/step/5`] 
          });

          checkIfCanContinue(videoEnded, true);

          if (pollingIntervalRef.current) {
            clearInterval(pollingIntervalRef.current);
            pollingIntervalRef.current = null;
          }
        } else if (data.status === 'error') {
          setAnalysisStatus('error');
          checkIfCanContinue(videoEnded, false);
          
          if (pollingIntervalRef.current) {
            clearInterval(pollingIntervalRef.current);
            pollingIntervalRef.current = null;
          }
        } else {
          // Update progress incrementally
          const progress = Math.min(10 + (pollCount * 1.5), 90);
          setAnalysisProgress(progress);
        }
      } catch (error) {
        console.error('Error polling Step 5 analysis status:', error);
      }

      // Stop polling after max attempts
      if (pollCount >= maxPolls) {
        if (pollingIntervalRef.current) {
          clearInterval(pollingIntervalRef.current);
          pollingIntervalRef.current = null;
        }
        setAnalysisStatus('error');
        checkIfCanContinue(videoEnded, false);
      }
    }, 2000);
  };

  const checkIfCanContinue = (isVideoComplete: boolean, isAnalysisComplete: boolean) => {
    if (isVideoComplete && (isAnalysisComplete || analysisStatus === 'error')) {
      setCanContinue(true);
    }
  };

  const handleVideoEnd = () => {
    setVideoEnded(true);
    onVideoComplete?.();
    checkIfCanContinue(true, analysisStatus === 'complete');
  };

  const handleContinue = () => {
    // Clean up polling if still running
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
      pollingIntervalRef.current = null;
    }
    onContinue?.();
    onClose();
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
        pollingIntervalRef.current = null;
      }
    };
  }, []);

  return (
    <Dialog 
      open={isOpen} 
      onOpenChange={(open) => {
        if (!open) {
          if (pollingIntervalRef.current) {
            clearInterval(pollingIntervalRef.current);
            pollingIntervalRef.current = null;
          }
          onClose();
        }
      }}
    >
      <DialogContent className="max-w-4xl p-0 h-[80vh] flex flex-col overflow-hidden z-[9999]">
        <div className="flex-1 flex flex-col h-full">
          {/* Header */}
          <div className="p-6 pb-4 border-b bg-gradient-to-r from-indigo-50 to-purple-50">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white rounded-lg shadow-sm">
                <ListChecks className="h-6 w-6 text-indigo-600" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-gray-900">Key Tasks Analysis</h2>
                <p className="text-gray-600 mt-1">Watch this video while we analyze your key tasks</p>
              </div>
            </div>
          </div>

          {/* Video Container */}
          <div className="flex-1 p-6 bg-gray-50 overflow-y-auto">
            <div className="h-full flex flex-col">
              {/* Loom Video Embed */}
              <div className="flex-1 bg-black rounded-lg overflow-hidden shadow-xl">
                <div className="relative w-full h-full">
                  <iframe
                    src="https://www.loom.com/embed/07fc83d1b96f49dd99cc9566a13eac28?sid=25829118-03c9-496d-b353-0009907c2e77&hideEmbedTopBar=true&hide_title=true&hide_share=true&hide_owner=true"
                    frameBorder="0"
                    allowFullScreen
                    className="absolute top-0 left-0 w-full h-full"
                    onLoad={() => {
                      // Simulate video end after reasonable time for Loom video (adjust as needed)
                      setTimeout(() => {
                        handleVideoEnd();
                      }, 45000); // 45 seconds - adjust based on actual video length
                    }}
                  />
                </div>
              </div>

              {/* Status Cards */}
              <div className="mt-4 grid grid-cols-2 gap-4">
                <Card className="bg-white">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-full ${videoEnded ? 'bg-green-100' : 'bg-gray-100'}`}>
                          {videoEnded ? (
                            <CheckCircle className="h-5 w-5 text-green-600" />
                          ) : (
                            <Clock className="h-5 w-5 text-gray-400" />
                          )}
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">Video Progress</p>
                          <p className="text-sm text-gray-500">
                            {videoEnded ? 'Completed' : 'Playing...'}
                          </p>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-white">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-full ${
                          analysisStatus === 'complete' ? 'bg-green-100' : 
                          analysisStatus === 'analyzing' ? 'bg-blue-100' : 
                          analysisStatus === 'error' ? 'bg-red-100' : 'bg-gray-100'
                        }`}>
                          {analysisStatus === 'complete' ? (
                            <CheckCircle className="h-5 w-5 text-green-600" />
                          ) : analysisStatus === 'analyzing' ? (
                            <Loader2 className="h-5 w-5 text-blue-600 animate-spin" />
                          ) : analysisStatus === 'error' ? (
                            <ListChecks className="h-5 w-5 text-red-600" />
                          ) : (
                            <ListChecks className="h-5 w-5 text-gray-400" />
                          )}
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">Key Tasks Analysis</p>
                          <p className="text-sm text-gray-500">
                            {analysisStatus === 'complete' ? 'Analysis complete' :
                             analysisStatus === 'analyzing' ? `Analyzing... ${Math.round(analysisProgress)}%` :
                             analysisStatus === 'error' ? 'Analysis skipped' :
                             'Preparing...'}
                          </p>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Continue Button */}
              <div className="mt-4 flex justify-end">
                <Button
                  onClick={handleContinue}
                  disabled={!canContinue}
                  size="lg"
                  className={canContinue ? 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700' : ''}
                >
                  {canContinue ? (
                    <>
                      Continue to Key Tasks
                      <CheckCircle className="ml-2 h-5 w-5" />
                    </>
                  ) : (
                    <>
                      <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                      Please watch the video
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}