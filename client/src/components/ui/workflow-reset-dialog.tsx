import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Loader2, AlertTriangle, Download, RotateCcw } from 'lucide-react';
import { apiRequest } from '@/lib/queryClient';

interface ResetPreview {
  currentStep: number;
  completedSteps: number;
  stepsWithData: number[];
  fieldVersions: number;
  lastModified: string;
}

interface WorkflowResetDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onResetComplete: () => void;
  shareToken: string;
  workflowData?: any;
}

export function WorkflowResetDialog({
  isOpen,
  onClose,
  onResetComplete,
  shareToken,
  workflowData
}: WorkflowResetDialogProps) {
  const [step, setStep] = useState<'preview' | 'confirm' | 'processing'>('preview');
  const [confirmationInput, setConfirmationInput] = useState('');
  const [preview, setPreview] = useState<ResetPreview | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load reset preview when dialog opens
  useEffect(() => {
    if (isOpen && shareToken) {
      loadResetPreview();
    }
  }, [isOpen, shareToken]);

  // Reset state when dialog closes
  useEffect(() => {
    if (!isOpen) {
      setStep('preview');
      setConfirmationInput('');
      setPreview(null);
      setError(null);
    }
  }, [isOpen]);

  const loadResetPreview = async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      const response = await apiRequest(`/api/workflow-reset/${shareToken}/reset-preview`);
      setPreview(response.preview);
    } catch (error: any) {
      console.error('Failed to load reset preview:', error);
      setError(error.message || 'Failed to load reset preview');
    } finally {
      setIsLoading(false);
    }
  };

  const handleExportData = async () => {
    try {
      // Create a downloadable JSON of current workflow data
      const exportData = {
        shareToken,
        exportedAt: new Date().toISOString(),
        currentStep: preview?.currentStep,
        workflowData,
        metadata: {
          completedSteps: preview?.completedSteps,
          stepsWithData: preview?.stepsWithData,
          lastModified: preview?.lastModified
        }
      };

      const blob = new Blob([JSON.stringify(exportData, null, 2)], {
        type: 'application/json'
      });
      
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `workflow-backup-${shareToken.substring(0, 8)}-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Failed to export data:', error);
      setError('Failed to export workflow data');
    }
  };

  const handleReset = async () => {
    if (confirmationInput !== 'RESET ANALYSIS') {
      setError('Please type "RESET ANALYSIS" exactly to confirm');
      return;
    }

    try {
      setStep('processing');
      setError(null);

      await apiRequest(`/api/workflow-reset/${shareToken}/reset`, {
        method: 'POST',
        body: JSON.stringify({
          confirmationCode: 'RESET_ANALYSIS_DATA'
        }),
        headers: {
          'Content-Type': 'application/json'
        }
      });

      // Reset completed successfully
      setTimeout(() => {
        onResetComplete();
        onClose();
      }, 1500);

    } catch (error: any) {
      console.error('Reset failed:', error);
      setError(error.message || 'Failed to reset workflow');
      setStep('confirm');
    }
  };

  const renderPreviewStep = () => (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <RotateCcw className="h-5 w-5" />
          Reset Analysis Data
        </DialogTitle>
        <DialogDescription>
          This will permanently delete all analysis progress and return the workflow to its original state.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-4">
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin" />
            <span className="ml-2">Loading current state...</span>
          </div>
        ) : preview ? (
          <>
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                <strong>Warning:</strong> This action cannot be undone. All analysis data will be permanently lost.
              </AlertDescription>
            </Alert>

            <div className="space-y-3">
              <h4 className="font-medium">What will be cleared:</h4>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <Label className="text-xs text-muted-foreground">Current Progress</Label>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step {preview.currentStep}</Badge>
                    <span className="text-muted-foreground">
                      {preview.completedSteps} of 6 steps completed
                    </span>
                  </div>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Steps with Data</Label>
                  <div className="flex gap-1">
                    {preview.stepsWithData.map(step => (
                      <Badge key={step} variant="secondary" className="text-xs">
                        Step {step}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Field Versions</Label>
                  <div>{preview.fieldVersions} version records</div>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Last Modified</Label>
                  <div className="text-xs">
                    {new Date(preview.lastModified).toLocaleString()}
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h4 className="font-medium">What will be preserved:</h4>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• Original meeting data and transcript</li>
                <li>• Share link access and permissions</li>
                <li>• Meeting participants and metadata</li>
              </ul>
            </div>
          </>
        ) : error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
      </div>

      <DialogFooter className="flex-col space-y-2 sm:flex-row sm:space-y-0">
        <Button
          variant="outline"
          onClick={handleExportData}
          disabled={!preview || isLoading}
          className="w-full sm:w-auto"
        >
          <Download className="h-4 w-4 mr-2" />
          Export Current Data
        </Button>
        <div className="flex gap-2 w-full sm:w-auto">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={() => setStep('confirm')}
            disabled={!preview || isLoading}
          >
            Continue Reset
          </Button>
        </div>
      </DialogFooter>
    </>
  );

  const renderConfirmStep = () => (
    <>
      <DialogHeader>
        <DialogTitle className="text-destructive">Confirm Reset</DialogTitle>
        <DialogDescription>
          Type "RESET ANALYSIS" to confirm you want to permanently delete all analysis data.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-4">
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            This action cannot be undone. All progress will be lost.
          </AlertDescription>
        </Alert>

        <div>
          <Label htmlFor="confirmation">Type "RESET ANALYSIS" to confirm:</Label>
          <Input
            id="confirmation"
            value={confirmationInput}
            onChange={(e) => setConfirmationInput(e.target.value)}
            placeholder="RESET ANALYSIS"
            className="mt-1"
          />
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={() => setStep('preview')}>
          Back
        </Button>
        <Button
          variant="destructive"
          onClick={handleReset}
          disabled={confirmationInput !== 'RESET ANALYSIS'}
        >
          Reset Analysis Data
        </Button>
      </DialogFooter>
    </>
  );

  const renderProcessingStep = () => (
    <>
      <DialogHeader>
        <DialogTitle>Resetting Analysis...</DialogTitle>
        <DialogDescription>
          Please wait while we reset your analysis data.
        </DialogDescription>
      </DialogHeader>

      <div className="flex items-center justify-center py-8">
        <div className="text-center space-y-4">
          <Loader2 className="h-8 w-8 animate-spin mx-auto" />
          <div className="space-y-2">
            <div className="text-sm font-medium">Clearing analysis data...</div>
            <div className="text-xs text-muted-foreground">
              This may take a few seconds
            </div>
          </div>
        </div>
      </div>
    </>
  );

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg">
        {step === 'preview' && renderPreviewStep()}
        {step === 'confirm' && renderConfirmStep()}
        {step === 'processing' && renderProcessingStep()}
      </DialogContent>
    </Dialog>
  );
}