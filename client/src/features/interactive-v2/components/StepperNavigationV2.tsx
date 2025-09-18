/**
 * Stepper Navigation V2 Component
 * 
 * Visual step indicator and navigation component for Interactive V2 workflow.
 * Provides step navigation with completion status, progress tracking, and accessibility.
 * Matches V1 design patterns but uses V2 architecture with complete separation.
 * 
 * Features:
 * - Step indicator with numbered circles and connecting lines
 * - Current step highlighted in primary color
 * - Completed steps shown as checked/filled
 * - Progress bar and percentage indicator
 * - Responsive design for mobile and desktop
 * - Comprehensive data-testid attributes
 * - Back/Next button functionality with validation
 */

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { 
  ChevronLeft, 
  ChevronRight, 
  Check, 
  Circle, 
  AlertCircle, 
  User, 
  Building2, 
  Target,
  ArrowLeft,
  ArrowRight
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { 
  WorkflowStepV2, 
  WorkflowNavigationV2, 
  WorkflowProgressV2, 
  WorkflowStateV2 
} from '@shared/types/interactiveV2';

// =============================================================================
// COMPONENT INTERFACES
// =============================================================================

interface StepV2Info {
  key: WorkflowStepV2;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  estimatedMinutes: number;
  stepNumber: number;
}

interface StepperNavigationV2Props {
  currentStep: WorkflowStepV2;
  workflowState: WorkflowStateV2;
  navigation: WorkflowNavigationV2;
  progress: WorkflowProgressV2;
  onStepClick?: (step: WorkflowStepV2) => void;
  onNext?: () => void;
  onPrevious?: () => void;
  className?: string;
  orientation?: 'horizontal' | 'vertical';
  showNavButtons?: boolean;
  showStepDescriptions?: boolean;
  showProgressBar?: boolean;
  compact?: boolean;
}

// =============================================================================
// STEP CONFIGURATION
// =============================================================================

const STEPS_V2: StepV2Info[] = [
  {
    key: 'step1',
    label: 'Personal Profile',
    description: 'Your personal information and characteristics',
    icon: User,
    estimatedMinutes: 5,
    stepNumber: 1,
  },
  {
    key: 'step2',
    label: 'Business Core',
    description: 'Core business information and values',
    icon: Building2,
    estimatedMinutes: 7,
    stepNumber: 2,
  },
  {
    key: 'step3',
    label: 'Operational Insights',
    description: 'Team structure and operational goals',
    icon: Target,
    estimatedMinutes: 8,
    stepNumber: 3,
  },
];

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export function StepperNavigationV2({
  currentStep,
  workflowState,
  navigation,
  progress,
  onStepClick,
  onNext,
  onPrevious,
  className,
  orientation = 'horizontal',
  showNavButtons = true,
  showStepDescriptions = true,
  showProgressBar = true,
  compact = false,
}: StepperNavigationV2Props) {
  const getStepStatus = (stepKey: WorkflowStepV2) => {
    if (workflowState.completedSteps.includes(stepKey)) return 'completed';
    if (stepKey === currentStep) return 'current';
    if (navigation.canNavigateToStep(stepKey)) return 'available';
    return 'disabled';
  };

  const getStepIcon = (stepInfo: StepV2Info, status: string) => {
    const Icon = stepInfo.icon;
    
    switch (status) {
      case 'completed':
        return <Check className="h-4 w-4 text-white" />;
      case 'current':
        return <Icon className="h-4 w-4 text-white" />;
      case 'available':
        return <Icon className="h-4 w-4 text-muted-foreground" />;
      default:
        return <Circle className="h-4 w-4 text-muted-foreground/50" />;
    }
  };

  const getStepVariant = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-primary text-white border-primary';
      case 'current':
        return 'bg-primary text-white border-primary ring-2 ring-primary/20';
      case 'available':
        return 'bg-background border-border hover:bg-muted/50 cursor-pointer';
      default:
        return 'bg-muted/30 border-muted cursor-not-allowed opacity-50';
    }
  };

  const renderCompactStep = (stepInfo: StepV2Info, index: number) => {
    const status = getStepStatus(stepInfo.key);
    const isClickable = navigation.canNavigateToStep(stepInfo.key) && onStepClick;
    
    return (
      <div key={stepInfo.key} className="flex items-center">
        <div
          className={cn(
            'flex h-8 w-8 items-center justify-center rounded-full border text-xs font-medium transition-all',
            status === 'completed' && 'bg-primary text-white border-primary',
            status === 'current' && 'bg-primary text-white border-primary ring-2 ring-primary/20',
            status === 'available' && 'bg-background border-border hover:bg-muted/50 cursor-pointer',
            status === 'disabled' && 'bg-muted/30 border-muted cursor-not-allowed opacity-50',
            isClickable && 'hover:scale-105'
          )}
          onClick={() => isClickable && onStepClick(stepInfo.key)}
          data-testid={`compact-step-${stepInfo.key}-v2`}
        >
          {status === 'completed' ? <Check className="h-3 w-3" /> : stepInfo.stepNumber}
        </div>
        
        {index < STEPS_V2.length - 1 && (
          <div className="mx-2 h-px w-8 bg-border" />
        )}
      </div>
    );
  };

  const renderFullStep = (stepInfo: StepV2Info, index: number) => {
    const status = getStepStatus(stepInfo.key);
    const isClickable = navigation.canNavigateToStep(stepInfo.key) && onStepClick;
    
    return (
      <div key={stepInfo.key} className="flex items-center">
        <div
          className={cn(
            'flex items-center',
            orientation === 'vertical' ? 'flex-col text-center' : 'flex-row'
          )}
        >
          {/* Step Circle */}
          <div
            className={cn(
              'flex h-10 w-10 items-center justify-center rounded-full border-2 transition-all',
              getStepVariant(status),
              isClickable && 'hover:scale-105'
            )}
            onClick={() => isClickable && onStepClick(stepInfo.key)}
            data-testid={`step-circle-${stepInfo.key}-v2`}
          >
            {getStepIcon(stepInfo, status)}
          </div>
          
          {/* Step Content */}
          <div
            className={cn(
              'min-w-0',
              orientation === 'vertical' 
                ? 'mt-3 space-y-1' 
                : 'ml-4 space-y-0.5'
            )}
          >
            <div className="flex items-center space-x-2">
              <p 
                className={cn(
                  'text-sm font-medium',
                  status === 'current' && 'text-primary',
                  status === 'completed' && 'text-foreground',
                  status === 'disabled' && 'text-muted-foreground'
                )}
                data-testid={`step-label-${stepInfo.key}-v2`}
              >
                {stepInfo.label}
              </p>
              
              {status === 'completed' && (
                <Badge variant="secondary" className="text-xs">
                  Complete
                </Badge>
              )}
              
              {status === 'current' && workflowState.hasErrors && (
                <AlertCircle className="h-4 w-4 text-destructive" />
              )}
            </div>
            
            {showStepDescriptions && (
              <p 
                className="text-xs text-muted-foreground"
                data-testid={`step-description-${stepInfo.key}-v2`}
              >
                {stepInfo.description}
              </p>
            )}
            
            <p className="text-xs text-muted-foreground">
              ~{stepInfo.estimatedMinutes} min
            </p>
          </div>
        </div>
        
        {/* Separator */}
        {index < STEPS_V2.length - 1 && (
          <Separator
            orientation={orientation === 'vertical' ? 'vertical' : 'horizontal'}
            className={cn(
              'bg-border',
              orientation === 'vertical' 
                ? 'mx-auto my-6 h-8 w-px' 
                : 'mx-8 h-px flex-1'
            )}
          />
        )}
      </div>
    );
  };

  // Compact mode for inline display
  if (compact) {
    return (
      <div className={cn('flex items-center space-x-2', className)} data-testid="stepper-navigation-compact-v2">
        {STEPS_V2.map((stepInfo, index) => renderCompactStep(stepInfo, index))}
      </div>
    );
  }

  return (
    <Card className={cn('w-full', className)} data-testid="stepper-navigation-v2">
      <CardContent className="p-6">
        {/* Progress Summary */}
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h3 className="font-semibold" data-testid="workflow-progress-title-v2">
              Workflow Progress
            </h3>
            <p className="text-sm text-muted-foreground" data-testid="workflow-progress-description-v2">
              {workflowState.completedSteps.length} of {progress.totalSteps} steps completed
            </p>
          </div>
          <Badge variant="outline" data-testid="progress-badge-v2">
            {progress.completionPercentage}%
          </Badge>
        </div>

        {/* Progress Bar */}
        {showProgressBar && (
          <div className="mb-6">
            <Progress 
              value={progress.completionPercentage} 
              className="h-2"
              data-testid="progress-bar-v2"
            />
            <div className="mt-2 flex justify-between text-xs text-muted-foreground">
              <span>Started</span>
              <span>{progress.completionPercentage}% Complete</span>
              <span>Finished</span>
            </div>
          </div>
        )}
        
        {/* Steps */}
        <div
          className={cn(
            'flex',
            orientation === 'vertical' 
              ? 'flex-col space-y-0' 
              : 'flex-row items-center justify-between'
          )}
          data-testid="steps-container-v2"
        >
          {STEPS_V2.map((stepInfo, index) => renderFullStep(stepInfo, index))}
        </div>
        
        {/* Navigation Buttons */}
        {showNavButtons && (
          <div className="mt-8 flex items-center justify-between border-t pt-6">
            <Button
              variant="outline"
              onClick={onPrevious}
              disabled={!navigation.canNavigatePrevious()}
              data-testid="button-previous-v2"
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Previous
            </Button>
            
            <div className="text-center">
              <p className="text-sm text-muted-foreground" data-testid="current-step-info-v2">
                Step {progress.currentStepNumber} of {progress.totalSteps}
              </p>
              {progress.estimatedTimeRemaining > 0 && (
                <p className="text-xs text-muted-foreground" data-testid="time-remaining-v2">
                  ~{progress.estimatedTimeRemaining} minutes remaining
                </p>
              )}
            </div>
            
            <Button
              onClick={onNext}
              disabled={!navigation.canNavigateNext()}
              data-testid="button-next-v2"
            >
              Next
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// =============================================================================
// COMPACT VARIANT EXPORT
// =============================================================================

export function CompactStepperNavigationV2(props: Omit<StepperNavigationV2Props, 'compact'>) {
  return <StepperNavigationV2 {...props} compact={true} />;
}

// =============================================================================
// EXPORT DEFAULT
// =============================================================================

export default StepperNavigationV2;