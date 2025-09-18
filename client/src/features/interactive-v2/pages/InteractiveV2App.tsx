/**
 * Interactive V2 App - Main Application Component
 * 
 * Main app wrapper for Interactive V2 workflow with wouter routing.
 * Handles routing for /interactive/v2/:token with nested routes for steps.
 * Completely independent from V1 interactive application.
 */

import { useEffect, Suspense, lazy } from 'react';
import { Switch, Route, useLocation, useParams } from 'wouter';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  ArrowLeft, 
  ArrowRight, 
  Save, 
  CheckCircle2, 
  AlertTriangle,
  Loader2
} from 'lucide-react';

// V2 Components (direct imports)
import FlowLayoutV2 from '../components/FlowLayoutV2';
import StepperV2, { CompactStepperV2 } from '../components/StepperV2';
import Step1PersonalProfileV2 from '../components/Step1PersonalProfileV2';
import Step2BusinessCoreV2 from '../components/Step2BusinessCoreV2';
import Step3OperationalInsightsV2 from '../components/Step3OperationalInsightsV2';

// V2 Hooks and API
import { useInteractiveV2 } from '../hooks/useInteractiveV2';
import { useCreateWorkflowV2 } from '../api';

// V2 Types
import type {
  WorkflowStepV2,
  PersonalProfileV2,
  BusinessCoreV2,
  OperationalInsightsV2,
} from '@shared/types/interactiveV2';
import { DEFAULT_WORKFLOW_V2 } from '@shared/types/interactiveV2';

// =============================================================================
// COMPONENT INTERFACES
// =============================================================================

interface InteractiveV2AppParams {
  token: string;
}

interface StepRouteParams {
  token: string;
  step?: WorkflowStepV2;
}

// =============================================================================
// WORKFLOW STEP COMPONENT
// =============================================================================

function WorkflowStepComponent({
  currentStep,
  workflowId,
}: {
  currentStep: WorkflowStepV2;
  workflowId: string;
}) {
  const {
    workflow,
    workflowState,
    progress,
    navigation,
    updateStep,
    validateCurrentStep,
    goNext,
    goPrevious,
    completeWorkflow,
    isLoading,
    isSaving,
    isDirty,
    lastSaved,
  } = useInteractiveV2({ workflowId, autoSave: true });

  const { toast } = useToast();

  const handleStepUpdate = async (stepData: any) => {
    try {
      await updateStep(currentStep, stepData);
    } catch (error) {
      console.error('Failed to update step:', error);
      toast({
        title: 'Save Failed',
        description: 'Failed to save your changes. Please try again.',
        variant: 'destructive',
      });
    }
  };

  const handleNextStep = async () => {
    const validation = validateCurrentStep();
    if (!validation.isValid) {
      toast({
        title: 'Validation Error',
        description: 'Please complete all required fields before continuing.',
        variant: 'destructive',
      });
      return;
    }
    
    goNext();
  };

  const handleCompleteWorkflow = async () => {
    try {
      await completeWorkflow();
      toast({
        title: 'Workflow Completed!',
        description: 'Your Interactive V2 analysis has been completed successfully.',
      });
    } catch (error) {
      console.error('Failed to complete workflow:', error);
    }
  };

  const renderStepContent = () => {
    switch (currentStep) {
      case 'step1':
        return (
          <Step1PersonalProfileV2
            data={workflow.step1}
            onUpdate={handleStepUpdate}
            isLoading={isLoading || isSaving}
            data-testid="step1-content-v2"
          />
        );
      
      case 'step2':
        return (
          <Step2BusinessCoreV2
            data={workflow.step2}
            onUpdate={handleStepUpdate}
            isLoading={isLoading || isSaving}
            data-testid="step2-content-v2"
          />
        );
      
      case 'step3':
        return (
          <Step3OperationalInsightsV2
            data={workflow.step3}
            onUpdate={handleStepUpdate}
            isLoading={isLoading || isSaving}
            data-testid="step3-content-v2"
          />
        );
      
      case 'review':
        return (
          <Card data-testid="review-content-v2">
            <CardContent className="p-6">
              <div className="text-center space-y-4">
                <CheckCircle2 className="h-12 w-12 text-primary mx-auto" />
                <h3 className="text-2xl font-semibold">Ready to Complete</h3>
                <p className="text-muted-foreground">
                  Review your information and complete your Interactive V2 workflow.
                </p>
                <Button
                  onClick={handleCompleteWorkflow}
                  disabled={isLoading}
                  className="mt-4"
                  data-testid="button-complete-workflow-v2"
                >
                  {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Complete Analysis
                </Button>
              </div>
            </CardContent>
          </Card>
        );
      
      case 'complete':
        return (
          <Card data-testid="complete-content-v2">
            <CardContent className="p-6">
              <div className="text-center space-y-4">
                <CheckCircle2 className="h-16 w-16 text-green-500 mx-auto" />
                <h3 className="text-3xl font-bold text-green-600">Congratulations!</h3>
                <p className="text-lg text-muted-foreground">
                  Your Interactive V2 business analysis has been completed successfully.
                </p>
                <Button
                  onClick={() => window.location.href = '/dashboard'}
                  className="mt-4"
                  data-testid="button-return-dashboard-v2"
                >
                  Return to Dashboard
                </Button>
              </div>
            </CardContent>
          </Card>
        );
      
      default:
        return (
          <Alert variant="destructive" data-testid="error-invalid-step-v2">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              Invalid step: {currentStep}
            </AlertDescription>
          </Alert>
        );
    }
  };

  return (
    <div className="space-y-6" data-testid="workflow-step-container-v2">
      {/* Step Navigation */}
      <StepperV2
        currentStep={currentStep}
        workflowState={workflowState}
        navigation={navigation}
        progress={progress}
        onNext={handleNextStep}
        onPrevious={goPrevious}
        showNavButtons={currentStep !== 'complete'}
        data-testid="stepper-v2"
      />

      {/* Step Content */}
      <div className="min-h-[500px]">
        {renderStepContent()}
      </div>

      {/* Bottom Navigation */}
      {currentStep !== 'complete' && (
        <Card data-testid="bottom-navigation-v2">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <Button
                variant="outline"
                onClick={goPrevious}
                disabled={!navigation.canNavigatePrevious() || isLoading}
                data-testid="button-previous-bottom-v2"
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Previous
              </Button>

              <div className="flex items-center space-x-4">
                {isDirty && (
                  <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                    <Save className="h-4 w-4" />
                    <span>Unsaved changes</span>
                  </div>
                )}
                
                <CompactStepperV2
                  currentStep={currentStep}
                  workflowState={workflowState}
                  data-testid="compact-stepper-v2"
                />
              </div>

              {currentStep === 'review' ? (
                <Button
                  onClick={handleCompleteWorkflow}
                  disabled={isLoading}
                  data-testid="button-complete-bottom-v2"
                >
                  {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Complete
                </Button>
              ) : (
                <Button
                  onClick={handleNextStep}
                  disabled={!navigation.canNavigateNext() || isLoading}
                  data-testid="button-next-bottom-v2"
                >
                  Next
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// =============================================================================
// LOADING COMPONENT
// =============================================================================

function InteractiveV2Loading() {
  return (
    <div className="space-y-6" data-testid="interactive-v2-loading">
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center space-x-4">
            <Skeleton className="h-12 w-12 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-[250px]" />
              <Skeleton className="h-4 w-[200px]" />
            </div>
          </div>
        </CardContent>
      </Card>
      
      <Card>
        <CardContent className="p-6 space-y-4">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-32 w-full" />
        </CardContent>
      </Card>
    </div>
  );
}

// =============================================================================
// INTERACTIVE V2 ROUTER
// =============================================================================

function InteractiveV2Router() {
  const params = useParams<InteractiveV2AppParams>();
  const [location, navigate] = useLocation();
  const { toast } = useToast();
  
  const workflowId = params.token;
  const createWorkflowMutation = useCreateWorkflowV2();

  // Extract step from URL query params
  const urlParams = new URLSearchParams(window.location.search);
  const stepFromUrl = urlParams.get('step') as WorkflowStepV2 || 'step1';

  // Initialize workflow if needed
  useEffect(() => {
    if (workflowId && !workflowId.startsWith('temp-')) {
      // This is a real workflow ID, no need to create
      return;
    }

    // Create a new workflow for demo/temp purposes
    const initializeWorkflow = async () => {
      try {
        await createWorkflowMutation.mutateAsync({
          initialData: DEFAULT_WORKFLOW_V2,
        });
        
        toast({
          title: 'Workflow Initialized',
          description: 'Your Interactive V2 workflow has been set up.',
        });
      } catch (error) {
        console.error('Failed to initialize workflow:', error);
        toast({
          title: 'Initialization Failed',
          description: 'Failed to set up your workflow. Using local mode.',
          variant: 'destructive',
        });
      }
    };

    initializeWorkflow();
  }, [workflowId, createWorkflowMutation, toast]);

  if (!workflowId) {
    return (
      <Alert variant="destructive" data-testid="error-no-token-v2">
        <AlertTriangle className="h-4 w-4" />
        <AlertDescription>
          No workflow token provided. Please access this page through a valid workflow link.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <Suspense fallback={<InteractiveV2Loading />}>
      <Switch>
        <Route path="/interactive/v2/:token">
          <WorkflowStepComponent
            currentStep={stepFromUrl}
            workflowId={workflowId}
          />
        </Route>
        
        <Route path="/interactive/v2/:token/:step">
          {(params) => (
            <WorkflowStepComponent
              currentStep={(params.step as WorkflowStepV2) || 'step1'}
              workflowId={params.token}
            />
          )}
        </Route>
        
        <Route>
          <Alert variant="destructive" data-testid="error-invalid-route-v2">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              Invalid workflow route. Please check your URL.
            </AlertDescription>
          </Alert>
        </Route>
      </Switch>
    </Suspense>
  );
}

// =============================================================================
// MAIN APP COMPONENT
// =============================================================================

export function InteractiveV2App() {
  const [location] = useLocation();

  return (
    <div data-testid="interactive-v2-app">
      <FlowLayoutV2
        progress={{
          totalSteps: 3,
          currentStepNumber: 1,
          completionPercentage: 0,
          estimatedTimeRemaining: 15,
          stepLabels: {
            step1: 'Personal Profile',
            step2: 'Business Core',
            step3: 'Operational Insights',
            review: 'Review',
            complete: 'Complete',
          },
        }}
        workflowState={{
          currentStep: 'step1',
          completedSteps: [],
          isLoading: false,
          hasErrors: false,
          lastSaved: null,
          isDirty: false,
        }}
        title="Interactive Business Analysis V2"
        subtitle="Comprehensive business insights powered by AI"
        className="interactive-v2-layout"
      >
        <InteractiveV2Router />
      </FlowLayoutV2>
    </div>
  );
}

// =============================================================================
// EXPORT DEFAULT
// =============================================================================

export default InteractiveV2App;