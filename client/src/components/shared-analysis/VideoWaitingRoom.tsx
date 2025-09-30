import { useState, useEffect, useCallback } from 'react';
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Loader2 } from 'lucide-react';

interface VideoWaitingRoomProps {
  onVideoComplete: () => void;
  analysisProgress: {
    overall: number;
    step1: number;
    step2: number;
    step3: number;
    isComplete: boolean;
    isAnalyzing: boolean;
    estimatedTimeRemaining: string;
    details: {
      step1: { analyzed: string[]; missing: string[] };
      step2: { analyzed: string[]; missing: string[] };
      step3: { analyzed: string[]; missing: string[] };
    };
  };
}

export function VideoWaitingRoom({ onVideoComplete, analysisProgress }: VideoWaitingRoomProps) {
  const [videoEnded, setVideoEnded] = useState(false);
  const [skipVideo, setSkipVideo] = useState(false);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  
  // YouTube video ID from the URL
  const videoId = 'hyUye8mKGps';
  const videoDuration = 180; // 3 minutes in seconds (approximate)
  
  // Check if we should skip video (if analysis is very close to complete)
  useEffect(() => {
    if (analysisProgress.overall >= 95) {
      setSkipVideo(true);
      onVideoComplete();
    }
  }, [analysisProgress.overall, onVideoComplete]);
  
  // Auto-advance after video duration + buffer
  useEffect(() => {
    if (!skipVideo && iframeLoaded) {
      const timer = setTimeout(() => {
        console.log('Video timer completed, checking analysis status...');
        setVideoEnded(true);
        onVideoComplete();
      }, (videoDuration + 10) * 1000); // Add 10 second buffer
      
      return () => clearTimeout(timer);
    }
  }, [iframeLoaded, skipVideo, onVideoComplete]);
  
  const handleSkipVideo = useCallback(() => {
    console.log('User skipped video');
    setVideoEnded(true);
    onVideoComplete();
  }, [onVideoComplete]);
  
  // Show loading progress information
  const getStepLabel = (step: 'step1' | 'step2' | 'step3') => {
    const labels = {
      step1: 'Personal Profile',
      step2: 'Business Profile',
      step3: 'Operational Insights'
    };
    return labels[step];
  };
  
  const getCurrentStepDetails = () => {
    if (analysisProgress.details.step3.analyzed.length > 0) {
      return {
        step: 'Operational Insights',
        fields: analysisProgress.details.step3.analyzed.join(', ') || 'goals12Months, timeAllocation, teamStructure, busyImpact'
      };
    } else if (analysisProgress.details.step2.analyzed.length > 0) {
      return {
        step: 'Business Profile',
        fields: analysisProgress.details.step2.analyzed.join(', ') || 'companyValues, clientTypes, softwareTools'
      };
    } else {
      return {
        step: 'Personal Profile',
        fields: 'personality, passions, tech comfort, activities'
      };
    }
  };
  
  const currentStep = getCurrentStepDetails();
  
  if (skipVideo) {
    return null; // Component will transition immediately
  }
  
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-blue-50 via-white to-indigo-50">
      <Card className="w-full max-w-4xl p-8 shadow-xl">
        <div className="space-y-6">
          {/* Header */}
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-bold text-gray-900">
              While we analyze your meeting transcript...
            </h2>
            <p className="text-gray-600">
              Watch this quick video to learn how we match you with the perfect talent
            </p>
          </div>
          
          {/* Video Container */}
          <div className="relative w-full" style={{ paddingBottom: '56.25%' }}>
            <iframe
              className="absolute top-0 left-0 w-full h-full rounded-lg shadow-lg"
              src={`https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0&modestbranding=1`}
              title="Learn about our talent matching process"
              frameBorder="0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              onLoad={() => setIframeLoaded(true)}
            />
          </div>
          
          {/* Progress Information */}
          <div className="bg-gray-50 rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="relative">
                  <svg className="w-10 h-10">
                    <circle
                      cx="20"
                      cy="20"
                      r="18"
                      stroke="#e5e7eb"
                      strokeWidth="4"
                      fill="none"
                    />
                    <circle
                      cx="20"
                      cy="20"
                      r="18"
                      stroke="#3b82f6"
                      strokeWidth="4"
                      fill="none"
                      strokeDasharray={`${2 * Math.PI * 18}`}
                      strokeDashoffset={`${2 * Math.PI * 18 * (1 - analysisProgress.overall / 100)}`}
                      strokeLinecap="round"
                      transform="rotate(-90 20 20)"
                      className="transition-all duration-500"
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-sm font-bold">{Math.round(analysisProgress.overall)}%</span>
                  </div>
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-900">
                    Analysis in Progress
                  </p>
                  <p className="text-xs text-gray-600">
                    {analysisProgress.estimatedTimeRemaining}
                  </p>
                </div>
              </div>
            </div>
            
            {/* Step Progress */}
            <div className="space-y-2">
              {(['step1', 'step2', 'step3'] as const).map((step) => {
                const progress = analysisProgress[step];
                const isActive = currentStep.step === getStepLabel(step);
                
                return (
                  <div key={step} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className={`font-medium ${isActive ? 'text-blue-600' : 'text-gray-600'}`}>
                        {getStepLabel(step)}
                      </span>
                      <span className="text-gray-500">{Math.round(progress)}%</span>
                    </div>
                    <Progress value={progress} className="h-1.5" />
                    {isActive && analysisProgress.details[step].analyzed.length > 0 && (
                      <p className="text-xs text-gray-500 mt-1">
                        Analyzing: {analysisProgress.details[step].analyzed.slice(0, 2).join(', ')}
                        {analysisProgress.details[step].analyzed.length > 2 && '...'}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          
          {/* Skip Button */}
          <div className="flex justify-center">
            <Button
              variant="ghost"
              onClick={handleSkipVideo}
              className="text-gray-600 hover:text-gray-900"
            >
              Skip video and continue
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}