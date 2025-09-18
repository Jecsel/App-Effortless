/**
 * Flow Layout V2 Component
 * 
 * Main layout wrapper for Interactive V2 workflow.
 * Provides consistent layout structure with header, progress, and content areas.
 * Completely independent from V1 layout components.
 */

import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Save, Clock, CheckCircle2, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { WorkflowProgressV2, WorkflowStateV2 } from '@shared/types/interactiveV2';

// =============================================================================
// COMPONENT INTERFACES
// =============================================================================

interface FlowLayoutV2Props {
  children: React.ReactNode;
  progress?: WorkflowProgressV2;
  workflowState?: WorkflowStateV2;
  title?: string;
  subtitle?: string;
  className?: string;
  showProgressBar?: boolean;
  showSaveStatus?: boolean;
  isSaving?: boolean;
  isAutoSaving?: boolean;
  lastSaved?: string | null;
  onSave?: () => void;
  headerActions?: React.ReactNode;
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export function FlowLayoutV2({
  children,
  progress,
  workflowState,
  title = 'Interactive Business Analysis V2',
  subtitle,
  className,
  showProgressBar = true,
  showSaveStatus = true,
  isSaving = false,
  isAutoSaving = false,
  lastSaved,
  onSave,
  headerActions,
}: FlowLayoutV2Props) {
  const formatLastSaved = (timestamp: string | null | undefined): string => {
    if (!timestamp) return 'Not saved';
    
    const date = new Date(timestamp);
    const now = new Date();
    const diffMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));
    
    if (diffMinutes < 1) return 'Just now';
    if (diffMinutes === 1) return '1 minute ago';
    if (diffMinutes < 60) return `${diffMinutes} minutes ago`;
    
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours === 1) return '1 hour ago';
    if (diffHours < 24) return `${diffHours} hours ago`;
    
    return date.toLocaleDateString();
  };

  const getSaveStatusIcon = () => {
    if (isSaving) return <Save className="h-4 w-4 animate-spin" />;
    if (isAutoSaving) return <Clock className="h-4 w-4 animate-pulse text-blue-500" />;
    if (workflowState?.hasErrors) return <AlertTriangle className="h-4 w-4 text-destructive" />;
    if (lastSaved) return <CheckCircle2 className="h-4 w-4 text-green-500" />;
    return <Save className="h-4 w-4 text-muted-foreground" />;
  };

  const getSaveStatusText = () => {
    if (isSaving) return 'Saving...';
    if (isAutoSaving) return 'Auto-saving...';
    if (workflowState?.hasErrors) return 'Has errors';
    if (workflowState?.isDirty) return 'Unsaved changes';
    return formatLastSaved(lastSaved);
  };

  return (
    <div 
      className={cn('min-h-screen bg-background', className)}
      data-testid="flow-layout-v2"
    >
      {/* Header */}
      <header className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <h1 
                className="text-2xl font-semibold tracking-tight"
                data-testid="flow-title-v2"
              >
                {title}
              </h1>
              {subtitle && (
                <p 
                  className="text-sm text-muted-foreground"
                  data-testid="flow-subtitle-v2"
                >
                  {subtitle}
                </p>
              )}
            </div>
            
            <div className="flex items-center space-x-4">
              {/* Save Status */}
              {showSaveStatus && (
                <div 
                  className="flex items-center space-x-2 text-sm text-muted-foreground"
                  data-testid="save-status-v2"
                >
                  {getSaveStatusIcon()}
                  <span>{getSaveStatusText()}</span>
                  {onSave && workflowState?.isDirty && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={onSave}
                      disabled={isSaving}
                      data-testid="button-manual-save-v2"
                    >
                      Save Now
                    </Button>
                  )}
                </div>
              )}
              
              {/* Header Actions */}
              {headerActions}
            </div>
          </div>
          
          {/* Progress Bar */}
          {showProgressBar && (
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <Badge 
                    variant="outline"
                    data-testid="current-step-badge-v2"
                  >
                    Step {progress?.currentStepNumber || 1} of {progress?.totalSteps || 1}
                  </Badge>
                  <span 
                    className="text-sm font-medium"
                    data-testid="current-step-label-v2"
                  >
                    {progress?.stepLabels?.[workflowState?.currentStep || 0]}
                  </span>
                </div>
                
                <div className="flex items-center space-x-3 text-sm text-muted-foreground">
                  <span data-testid="completion-percentage-v2">
                    {progress?.completionPercentage || 0}% Complete
                  </span>
                  {progress && progress.estimatedTimeRemaining > 0 && (
                    <span data-testid="time-remaining-v2">
                      ~{progress?.estimatedTimeRemaining} min remaining
                    </span>
                  )}
                </div>
              </div>
              
              <Progress 
                value={progress?.completionPercentage || 0} 
                className="h-2"
                data-testid="progress-bar-v2"
              />
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main 
        className="container mx-auto px-4 py-8"
        data-testid="flow-content-v2"
      >
        <div className="mx-auto max-w-4xl">
          {children}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t bg-muted/50 py-6">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <div>
              Interactive V2 Workflow • Powered by TradieVA
            </div>
            <div className="flex items-center space-x-4">
              <span>
                Completed: {workflowState?.completedSteps?.length || 0}/{progress?.totalSteps || 0} steps
              </span>
              {workflowState?.lastSaved && (
                <span>
                  Last saved: {formatLastSaved(workflowState?.lastSaved)}
                </span>
              )}
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

// =============================================================================
// EXPORT DEFAULT
// =============================================================================

export default FlowLayoutV2;