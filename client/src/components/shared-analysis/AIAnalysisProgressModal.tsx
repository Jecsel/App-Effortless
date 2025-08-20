import React, { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';
import { Loader2, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import * as Sentry from '@sentry/react';

// Business motivational quotes
const MOTIVATIONAL_QUOTES = [
  { text: "Success is not final, failure is not fatal: it is the courage to continue that counts.", author: "Winston Churchill" },
  { text: "The way to get started is to quit talking and begin doing.", author: "Walt Disney" },
  { text: "Don't be afraid to give up the good to go for the great.", author: "John D. Rockefeller" },
  { text: "I find that the harder I work, the more luck I seem to have.", author: "Thomas Jefferson" },
  { text: "Success usually comes to those who are too busy to be looking for it.", author: "Henry David Thoreau" },
  { text: "The road to success and the road to failure are almost exactly the same.", author: "Colin R. Davis" },
  { text: "Success is walking from failure to failure with no loss of enthusiasm.", author: "Winston Churchill" },
  { text: "Opportunities don't happen. You create them.", author: "Chris Grosser" },
  { text: "Don't watch the clock; do what it does. Keep going.", author: "Sam Levenson" },
  { text: "The only place where success comes before work is in the dictionary.", author: "Vidal Sassoon" },
  { text: "Success is not how high you have climbed, but how you make a positive difference to the world.", author: "Roy T. Bennett" },
  { text: "The difference between ordinary and extraordinary is that little extra.", author: "Jimmy Johnson" },
  { text: "The only limit to our realization of tomorrow will be our doubts of today.", author: "Franklin D. Roosevelt" },
  { text: "It does not matter how slowly you go as long as you do not stop.", author: "Confucius" },
  { text: "Everything you've ever wanted is on the other side of fear.", author: "George Addair" },
  { text: "Believe you can and you're halfway there.", author: "Theodore Roosevelt" },
  { text: "I never dreamed about success, I worked for it.", author: "Estée Lauder" },
  { text: "Success is not the key to happiness. Happiness is the key to success.", author: "Albert Schweitzer" },
  { text: "The secret of success is to do the common thing uncommonly well.", author: "John D. Rockefeller Jr." },
  { text: "Stop chasing the money and start chasing the passion.", author: "Tony Hsieh" },
  { text: "All progress takes place outside the comfort zone.", author: "Michael John Bobak" },
  { text: "The ones who are crazy enough to think they can change the world, are the ones that do.", author: "Steve Jobs" },
  { text: "Success is liking yourself, liking what you do, and liking how you do it.", author: "Maya Angelou" },
  { text: "If you really want to do something, you'll find a way. If you don't, you'll find an excuse.", author: "Jim Rohn" },
  { text: "The successful warrior is the average man, with laser-like focus.", author: "Bruce Lee" }
];

interface AIAnalysisProgressModalProps {
  isOpen: boolean;
  onClose?: () => void;
  analysisProgress: number;
  analysisStage: 'initializing' | 'analyzing' | 'extracting' | 'finalizing' | 'complete';
  error?: string | null;
}

const STAGE_MESSAGES = {
  initializing: "Preparing your business analysis...",
  analyzing: "Analyzing your transcript data...",
  extracting: "Extracting industry insights...",
  finalizing: "Preparing your personalized recommendations...",
  complete: "Analysis complete!"
};

const STAGE_PROGRESS_RANGES = {
  initializing: { min: 0, max: 20 },
  analyzing: { min: 20, max: 60 },
  extracting: { min: 60, max: 80 },
  finalizing: { min: 80, max: 100 },
  complete: { min: 100, max: 100 }
};

export const AIAnalysisProgressModal: React.FC<AIAnalysisProgressModalProps> = ({
  isOpen,
  onClose,
  analysisProgress: externalProgress,
  analysisStage,
  error
}) => {
  const [currentQuoteIndex, setCurrentQuoteIndex] = useState(0);
  const [fadeClass, setFadeClass] = useState('opacity-100');
  const [internalProgress, setInternalProgress] = useState(0);
  const [hasLoggedOpen, setHasLoggedOpen] = useState(false);

  // Log modal open event to Sentry
  useEffect(() => {
    if (isOpen && !hasLoggedOpen) {
      setHasLoggedOpen(true);
      Sentry.captureMessage('[APP.EVA] AI Analysis Modal - Opened', {
        level: 'info',
        tags: {
          component: 'AIAnalysisProgressModal',
          action: 'modal_opened',
          stage: analysisStage
        },
        extra: {
          timestamp: new Date().toISOString(),
          initialStage: analysisStage
        }
      });
      console.log('📊 [APP.EVA] AI Analysis Modal opened', { stage: analysisStage });
    } else if (!isOpen && hasLoggedOpen) {
      setHasLoggedOpen(false);
      Sentry.captureMessage('[APP.EVA] AI Analysis Modal - Closed', {
        level: 'info',
        tags: {
          component: 'AIAnalysisProgressModal',
          action: 'modal_closed',
          stage: analysisStage
        },
        extra: {
          timestamp: new Date().toISOString(),
          finalProgress: internalProgress,
          finalStage: analysisStage
        }
      });
      console.log('📊 [APP.EVA] AI Analysis Modal closed', { 
        stage: analysisStage, 
        progress: internalProgress 
      });
    }
  }, [isOpen, hasLoggedOpen, analysisStage, internalProgress]);

  // Log stage changes to Sentry
  useEffect(() => {
    if (isOpen && analysisStage) {
      Sentry.captureMessage(`[APP.EVA] AI Analysis Modal - Stage: ${analysisStage}`, {
        level: 'info',
        tags: {
          component: 'AIAnalysisProgressModal',
          action: 'stage_change',
          stage: analysisStage
        },
        extra: {
          timestamp: new Date().toISOString(),
          progress: internalProgress,
          message: STAGE_MESSAGES[analysisStage]
        }
      });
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

  // Rotate quotes every 4 seconds
  useEffect(() => {
    if (!isOpen) return;

    const interval = setInterval(() => {
      setFadeClass('opacity-0');
      setTimeout(() => {
        setCurrentQuoteIndex((prev) => (prev + 1) % MOTIVATIONAL_QUOTES.length);
        setFadeClass('opacity-100');
        
        // Log quote rotation
        const nextQuote = MOTIVATIONAL_QUOTES[(currentQuoteIndex + 1) % MOTIVATIONAL_QUOTES.length];
        console.log('📊 [APP.EVA] AI Analysis Modal quote rotated', { 
          quoteAuthor: nextQuote.author,
          quoteIndex: (currentQuoteIndex + 1) % MOTIVATIONAL_QUOTES.length
        });
      }, 300);
    }, 4000);

    return () => clearInterval(interval);
  }, [isOpen, currentQuoteIndex]);

  // Auto-close on completion (but not if there's an error)
  useEffect(() => {
    if (analysisStage === 'complete' && !error && onClose) {
      const timer = setTimeout(() => {
        Sentry.captureMessage('[APP.EVA] AI Analysis Modal - Auto-closing after completion', {
          level: 'info',
          tags: {
            component: 'AIAnalysisProgressModal',
            action: 'auto_close'
          }
        });
        onClose();
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [analysisStage, error, onClose]);

  const currentQuote = MOTIVATIONAL_QUOTES[currentQuoteIndex];

  return (
    <Dialog open={isOpen} onOpenChange={() => {}}>
      <DialogContent 
        className="sm:max-w-[600px] bg-white dark:bg-gray-950"
        onPointerDownOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader className="text-center">
          <DialogTitle className="flex items-center justify-center gap-2 text-xl">
            <Sparkles className="w-6 h-6 text-blue-600 animate-pulse" />
            <span className="bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              We're doing some awesome analysis to make sure we get the best talent for you
            </span>
          </DialogTitle>
          <DialogDescription className="text-base mt-2">
            {error ? (
              <span className="text-red-600">An error occurred. Please try again.</span>
            ) : (
              STAGE_MESSAGES[analysisStage]
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Progress Bar */}
          <div className="space-y-2">
            <div className="flex justify-between text-sm text-gray-600 dark:text-gray-400">
              <span>Progress</span>
              <span>{Math.round(internalProgress)}%</span>
            </div>
            <Progress 
              value={internalProgress} 
              className="h-2 bg-gray-200 dark:bg-gray-800"
            />
          </div>

          {/* Motivational Quote */}
          {!error && (
            <div 
              className={cn(
                "p-6 bg-gradient-to-br from-blue-50 to-purple-50 dark:from-blue-950/30 dark:to-purple-950/30 rounded-lg transition-opacity duration-300",
                fadeClass
              )}
            >
              <blockquote className="space-y-2">
                <p className="text-lg italic text-gray-700 dark:text-gray-300 leading-relaxed">
                  "{currentQuote.text}"
                </p>
                <footer className="text-sm text-gray-600 dark:text-gray-400">
                  — {currentQuote.author}
                </footer>
              </blockquote>
            </div>
          )}

          {/* Loading Indicator */}
          {analysisStage !== 'complete' && !error && (
            <div className="flex justify-center">
              <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
            </div>
          )}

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
        </div>
      </DialogContent>
    </Dialog>
  );
};