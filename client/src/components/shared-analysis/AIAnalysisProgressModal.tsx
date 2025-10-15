import React, { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';
import { Loader2, PlayCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import * as Sentry from '@sentry/react';

interface AIAnalysisProgressModalProps {
  isOpen: boolean;
  onClose?: () => void;
  analysisProgress: number;
  analysisStage: 'initializing' | 'analyzing' | 'extracting' | 'finalizing' | 'complete' | 'error';
  error?: string | null;
  analysisType?: 'roleObjectives' | 'keyTasks';
}

const STAGE_MESSAGES = {
  initializing: "Preparing your business analysis...",
  analyzing: "Analyzing your transcript data...",
  extracting: "Extracting industry insights...",
  finalizing: "Preparing your personalized recommendations...",
  complete: "Analysis complete!",
  error: "An error occurred during analysis"
};

const STAGE_PROGRESS_RANGES = {
  initializing: { min: 0, max: 20 },
  analyzing: { min: 20, max: 60 },
  extracting: { min: 60, max: 80 },
  finalizing: { min: 80, max: 100 },
  complete: { min: 100, max: 100 },
  error: { min: 0, max: 0 }
};

// Video configurations for different analysis types
const VIDEO_CONFIGS = {
  roleObjectives: {
    platform: 'youtube',
    videoId: 'gkRV7rM8sww',
    title: 'TradieVA - Behind the scenes - Meet the talent',
    embedUrl: (id: string) => `https://www.youtube.com/embed/${id}?autoplay=1&mute=1&loop=1&playlist=${id}&controls=1&modestbranding=1&rel=0&start=0&playsinline=1`
  },
  keyTasks: {
    platform: 'loom',
    videoId: '07fc83d1b96f49dd99cc9566a13eac28',
    title: 'Unlock Your Business Potential',
    embedUrl: (id: string) => `https://www.loom.com/embed/${id}?autoplay=true&mute=true&t=0`
  }
};

export const AIAnalysisProgressModal: React.FC<AIAnalysisProgressModalProps> = ({
  isOpen,
  onClose,
  analysisProgress: externalProgress,
  analysisStage,
  error,
  analysisType = 'roleObjectives' // Default to role objectives video
}) => {
  const [internalProgress, setInternalProgress] = useState(0);
  const [hasLoggedOpen, setHasLoggedOpen] = useState(false);
  
  // Select video configuration based on analysis type
  const videoConfig = VIDEO_CONFIGS[analysisType];

  // Log modal open event to Sentry
  useEffect(() => {
    if (isOpen && !hasLoggedOpen) {
      setHasLoggedOpen(true);
      // Log to console instead of Sentry for info-level events
      console.log('📊 [APP.EVA] AI Analysis Modal opened', { stage: analysisStage });
    } else if (!isOpen && hasLoggedOpen) {
      setHasLoggedOpen(false);
      // Log to console instead of Sentry for info-level events
      console.log('📊 [APP.EVA] AI Analysis Modal closed', { 
        stage: analysisStage, 
        progress: internalProgress 
      });
    }
  }, [isOpen, hasLoggedOpen, analysisStage, internalProgress]);

  // Log stage changes to Sentry
  useEffect(() => {
    if (isOpen && analysisStage) {
      // Log to console instead of Sentry for info-level events
      console.log('📊 [APP.EVA] AI Analysis Modal stage changed', { 
        stage: analysisStage,
        message: STAGE_MESSAGES[analysisStage]
      });
    }
  }, [analysisStage, isOpen, internalProgress]);

  // Log errors to Sentry
  useEffect(() => {
    if (error) {
      Sentry.captureMessage('[APP.EVA] AI Analysis Modal - Error occurred', {
        level: 'error',
        tags: {
          component: 'AIAnalysisProgressModal',
          action: 'analysis_error',
          stage: analysisStage
        },
        extra: {
          timestamp: new Date().toISOString(),
          error: error,
          progress: internalProgress
        }
      });
      console.error('📊 [APP.EVA] AI Analysis Modal error', { 
        error, 
        stage: analysisStage,
        progress: internalProgress 
      });
    }
  }, [error, analysisStage, internalProgress]);

  // Animate progress based on stage
  useEffect(() => {
    if (!isOpen) {
      setInternalProgress(0);
      return;
    }

    const range = STAGE_PROGRESS_RANGES[analysisStage];
    const targetProgress = externalProgress > 0 ? externalProgress : range.min;
    
    const interval = setInterval(() => {
      setInternalProgress(prev => {
        if (prev < targetProgress) {
          return Math.min(prev + 2, targetProgress);
        }
        return prev;
      });
    }, 50);

    return () => clearInterval(interval);
  }, [isOpen, analysisStage, externalProgress]);

  // No longer rotating quotes - showing video instead

  // Auto-close on completion (but not if there's an error)
  useEffect(() => {
    if (analysisStage === 'complete' && !error && onClose) {
      const timer = setTimeout(() => {
        console.log('[APP.EVA] AI Analysis Modal - Auto-closing after completion');
        onClose();
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [analysisStage, error, onClose]);

  return (
    <Dialog open={isOpen} onOpenChange={() => {}}>
      <DialogContent 
        className="sm:max-w-[700px] bg-white dark:bg-gray-950"
        onPointerDownOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-semibold">
            <PlayCircle className="w-5 h-5 text-gray-600" />
            <span>Watch This Brief Introduction</span>
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            BuildersVA Strategy Session (APB) - Toby Searle
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Analysis Status */}
          <div className="flex items-center gap-2 p-3 bg-blue-50 dark:bg-blue-950/30 rounded-lg">
            <Loader2 className="w-4 h-4 text-blue-600 animate-spin" />
            <div className="flex-1">
              <span className="text-sm text-blue-700 dark:text-blue-300 font-medium">
                Analysis Running
              </span>
              <span className="text-sm text-blue-600 dark:text-blue-400 ml-2">
                {STAGE_MESSAGES[analysisStage]}
              </span>
            </div>
          </div>

          {/* Video Player - YouTube or Loom based on analysis type */}
          {!error && (
            <div className="relative w-full bg-black rounded-lg overflow-hidden" style={{ paddingBottom: '56.25%' }}>
              <iframe 
                className="absolute top-0 left-0 w-full h-full"
                src={videoConfig.embedUrl(videoConfig.videoId)}
                title={videoConfig.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          )}

          {/* Progress Bar at bottom of video */}
          <div className="space-y-1">
            <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400">
              <span>Analysis processing while you watch...</span>
              <span>{Math.round(internalProgress)}%</span>
            </div>
            <Progress 
              value={internalProgress} 
              className="h-1.5 bg-gray-200 dark:bg-gray-800"
            />
          </div>

          {/* Error Message with Better UX */}
          {error && (
            <div className="p-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg">
              <p className="text-sm text-amber-700 dark:text-amber-300 mb-2">
                {error}
              </p>
              <p className="text-xs text-amber-600 dark:text-amber-400 mb-3">
                Don't worry - your data has been saved and you can continue with the form.
              </p>
              <button
                onClick={onClose}
                className="px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg transition-colors text-sm font-medium"
              >
                Continue
              </button>
            </div>
          )}

          {/* Action Buttons */}
          {!error && (
            <div className="flex justify-end gap-3 pt-2">
              <button
                onClick={onClose}
                className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200 font-medium transition-colors"
                data-testid="button-cancel-analysis"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  // Keep modal open - do nothing on click
                  console.log('[APP.EVA] User chose to wait for analysis');
                }}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors"
                data-testid="button-wait-analysis"
              >
                Wait for Analysis
              </button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};