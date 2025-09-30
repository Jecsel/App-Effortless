import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { CheckCircle, Video, Loader2 } from 'lucide-react';
import * as Sentry from '@sentry/react';

interface Step4VideoModalProps {
  isOpen: boolean;
  onClose: () => void;
  shareToken: string;
  meetingId?: number;
  onAnalysisComplete?: () => void;
  onVideoComplete?: () => void;
  onContinue?: () => void;
}

export function Step4VideoModal({
  isOpen,
  onClose,
  shareToken,
  meetingId,
  onAnalysisComplete,
  onVideoComplete,
  onContinue
}: Step4VideoModalProps) {
  console.log('[Step4VideoModal] Rendering with isOpen:', isOpen);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [analysisStatus, setAnalysisStatus] = useState<'idle' | 'analyzing' | 'complete' | 'error'>('idle');
  const [videoCompleted, setVideoCompleted] = useState(false);
  const [analysisCompleted, setAnalysisCompleted] = useState(false);
  const [pollingInterval, setPollingInterval] = useState<NodeJS.Timeout | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  
  // Start analysis when modal opens
  useEffect(() => {
    if (isOpen && analysisStatus === 'idle') {
      startStep4Analysis();
    }
  }, [isOpen]);
  
  // Clean up polling on unmount
  useEffect(() => {
    return () => {
      if (pollingInterval) {
        clearInterval(pollingInterval);
      }
    };
  }, [pollingInterval]);
  
  // Start Step 4 Core Role Objectives generation
  const startStep4Analysis = async () => {
    try {
      console.log('🚀 Starting Step 4 Core Role Objectives generation in background');
      setAnalysisStatus('analyzing');
      setAnalysisProgress(10);
      
      // Trigger the analysis
      const response = await fetch(`/api/shared-workflow/${shareToken}/analyze-step/4`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ meetingId })
      });
      
      if (!response.ok) {
        throw new Error('Failed to start analysis');
      }
      
      // Start polling for progress
      startProgressPolling();
      
      // Log to Sentry
      console.log('[APP.EVA] Step 4 Video Modal - Analysis started', {
        shareToken,
        meetingId
      });
    } catch (error) {
      console.error('Failed to start Step 4 analysis:', error);
      setAnalysisError('Failed to start Core Role Objectives generation');
      setAnalysisStatus('error');
      
      Sentry.captureException(error, {
        tags: {
          component: 'Step4VideoModal',
          action: 'start_analysis'
        }
      });
    }
  };
  
  // Poll for analysis progress
  const startProgressPolling = () => {
    const interval = setInterval(async () => {
      try {
        const response = await fetch(`/api/shared-workflow/${shareToken}/step/4/data`);
        
        if (response.ok) {
          const data = await response.json();
          
          // Check if objectives are available
          if (data.metadata?.enhancedObjectives?.length > 0 || 
              data.stepData?.coreObjectives?.length > 0) {
            console.log('✅ Step 4 Core Role Objectives complete!');
            setAnalysisProgress(100);
            setAnalysisStatus('complete');
            setAnalysisCompleted(true);
            clearInterval(interval);
            
            if (onAnalysisComplete) {
              onAnalysisComplete();
            }
            
            // Auto-navigate if video is also complete
            if (videoCompleted && onContinue) {
              setTimeout(() => {
                onContinue();
              }, 1000);
            }
          } else {
            // Update progress incrementally
            setAnalysisProgress(prev => Math.min(prev + 5, 90));
          }
        }
      } catch (error) {
        console.error('Error polling for Step 4 progress:', error);
      }
    }, 2000); // Poll every 2 seconds
    
    setPollingInterval(interval);
  };
  
  // Handle video completion (estimated at 2 minutes)
  useEffect(() => {
    if (isOpen && !videoCompleted) {
      // Set video as complete after 2 minutes (typical video length)
      const timer = setTimeout(() => {
        setVideoCompleted(true);
        if (onVideoComplete) {
          onVideoComplete();
        }
        
        // Auto-navigate if analysis is also complete
        if (analysisCompleted && onContinue) {
          setTimeout(() => {
            onContinue();
          }, 1000);
        }
      }, 120000); // 2 minutes
      
      return () => clearTimeout(timer);
    }
  }, [isOpen, videoCompleted, analysisCompleted]);
  
  const handleContinue = () => {
    if (analysisCompleted || analysisStatus === 'error') {
      if (onContinue) {
        onContinue();
      }
      onClose();
    }
  };
  
  const getButtonText = () => {
    if (analysisError) return "Continue Anyway";
    if (analysisCompleted) return "View Core Role Objectives";
    if (analysisStatus === 'analyzing') return "Generating Objectives...";
    return "Continue to Objectives";
  };
  
  const isButtonDisabled = () => {
    return analysisStatus === 'analyzing' && !analysisCompleted && !analysisError;
  };
  
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Video className="w-5 h-5 text-blue-600" />
            Learn About Core Role Objectives
          </DialogTitle>
          <DialogDescription>
            Watch this video while we generate your personalized Core Role Objectives
          </DialogDescription>
        </DialogHeader>
        
        <div className="py-4 space-y-4">
          {/* Analysis Status Indicator */}
          {analysisStatus === 'analyzing' && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 flex items-center gap-3">
              <Loader2 className="animate-spin h-4 w-4 text-blue-600" />
              <div className="flex-1">
                <p className="text-sm font-medium text-blue-900">Generating Core Role Objectives</p>
                <div className="flex items-center gap-2 mt-1">
                  <Progress value={analysisProgress} className="flex-1 h-2" />
                  <span className="text-xs text-blue-700">{Math.round(analysisProgress)}%</span>
                </div>
              </div>
            </div>
          )}
          
          {analysisCompleted && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-3 flex items-center gap-3">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <div className="flex-1">
                <p className="text-sm font-medium text-green-900">Core Role Objectives Ready!</p>
                <p className="text-xs text-green-700">Your personalized objectives have been generated</p>
              </div>
            </div>
          )}
          
          {analysisError && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
              <p className="text-sm text-amber-700">{analysisError}</p>
              <p className="text-xs text-amber-600 mt-1">You can continue to review the form</p>
            </div>
          )}
          
          {/* YouTube Embed - Using the YouTube Shorts link provided */}
          <div className="relative" style={{ paddingBottom: '56.25%' }}>
            <iframe
              className="absolute top-0 left-0 w-full h-full rounded-lg"
              src="https://www.youtube.com/embed/4B-4WHMr3JU?start=34&autoplay=1"
              title="Core Role Objectives Introduction"
              frameBorder="0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
          
          {/* Video Progress Indicator */}
          {!videoCompleted && (
            <p className="text-xs text-gray-500 text-center">
              Video duration: approximately 2 minutes
            </p>
          )}
        </div>
        
        <DialogFooter className="flex justify-between">
          <p className="text-xs text-gray-500 mr-auto">
            {analysisStatus === 'analyzing' 
              ? "Your Core Role Objectives are being generated while you watch..." 
              : analysisCompleted 
                ? "Ready to review your Core Role Objectives" 
                : "Learn about the importance of clear role objectives"}
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (pollingInterval) {
                  clearInterval(pollingInterval);
                }
                onClose();
              }}
            >
              Skip Video
            </Button>
            <Button
              type="button"
              onClick={handleContinue}
              className="bg-blue-600 hover:bg-blue-700"
              disabled={isButtonDisabled()}
            >
              {getButtonText()}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}