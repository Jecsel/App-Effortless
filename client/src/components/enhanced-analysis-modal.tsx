import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, CheckCircle, AlertCircle, Zap } from 'lucide-react';
import { useAnalysisWebSocket } from '@/hooks/useWebSocket';
import { SalesAnalysisModal } from './sales-analysis-modal';

interface EnhancedAnalysisModalProps {
  meetingId: number;
  isOpen: boolean;
  onClose: () => void;
}

export function EnhancedAnalysisModal({ meetingId, isOpen, onClose }: EnhancedAnalysisModalProps) {
  const [showResults, setShowResults] = useState(false);
  const { analysisProgress, startAnalysis, connectionState, isConnected } = useAnalysisWebSocket(meetingId);

  useEffect(() => {
    if (analysisProgress?.status === 'completed') {
      setShowResults(true);
    }
  }, [analysisProgress]);

  const handleStartAnalysis = () => {
    if (isConnected) {
      startAnalysis();
    }
  };

  const getProgressIcon = () => {
    if (!analysisProgress) return <Zap className="w-5 h-5" />;
    
    switch (analysisProgress.status) {
      case 'running':
        return <Loader2 className="w-5 h-5 animate-spin" />;
      case 'completed':
        return <CheckCircle className="w-5 h-5 text-green-600" />;
      case 'error':
        return <AlertCircle className="w-5 h-5 text-red-600" />;
      default:
        return <Zap className="w-5 h-5" />;
    }
  };

  if (showResults) {
    return (
      <SalesAnalysisModal
        meetingId={meetingId}
        onClose={onClose}
      />
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {getProgressIcon()}
            AI Analysis
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Connection Status */}
          {connectionState !== 'connected' && (
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                {connectionState === 'connecting' && 'Connecting to analysis service...'}
                {connectionState === 'disconnected' && 'Disconnected from analysis service'}
                {connectionState === 'error' && 'Connection error - please try again'}
              </AlertDescription>
            </Alert>
          )}

          {/* Analysis Progress */}
          {analysisProgress ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{analysisProgress.step}</span>
                  <span className="text-gray-500">{analysisProgress.progress}%</span>
                </div>
                <Progress value={analysisProgress.progress} className="h-2" />
              </div>

              {analysisProgress.status === 'error' && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    Analysis failed. Please try again or contact support if the problem persists.
                  </AlertDescription>
                </Alert>
              )}

              {analysisProgress.status === 'completed' && (
                <Alert>
                  <CheckCircle className="h-4 w-4" />
                  <AlertDescription>
                    Analysis completed successfully! Loading results...
                  </AlertDescription>
                </Alert>
              )}
            </div>
          ) : (
            <div className="text-center space-y-4">
              <div className="text-gray-600">
                Ready to analyze this meeting with AI-powered insights
              </div>
              <Button 
                onClick={handleStartAnalysis} 
                disabled={!isConnected || connectionState !== 'connected'}
                className="w-full"
              >
                <Zap className="w-4 h-4 mr-2" />
                Start AI Analysis
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}