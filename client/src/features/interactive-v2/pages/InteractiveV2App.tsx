/**
 * Interactive V2 App - Main Application Component
 * 
 * Main app wrapper for Interactive V2 workflow with wouter routing.
 * Handles routing for /interactive-v2/:token with nested routes for steps.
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
  Loader2,
  Target,
  Users,
  TrendingUp,
  Sparkles,
  Zap,
  Info
} from 'lucide-react';

// V2 Components (direct imports)
import FlowLayoutV2 from '../components/FlowLayoutV2';
import StepperNavigationV2, { CompactStepperNavigationV2 } from '../components/StepperNavigationV2';
import { PersonalProfileStepV2 } from '../components/PersonalProfileStepV2';
import { BusinessCoreStepV2 } from '../components/BusinessCoreStepV2';
import { OperationalInsightsStepV2 } from '../components/OperationalInsightsStepV2';

// V2 Hooks and API
import { useInteractiveV2 } from '../hooks/useInteractiveV2';
import { useCreateWorkflowV2, queryClient } from '../api';
import { useAuth } from '@/hooks/use-auth';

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

interface StepRouteParams {
  token: string;
  stepNumber: string;
}

// =============================================================================
// WORKFLOW STEP COMPONENT
// =============================================================================

function WorkflowStepComponent({
  currentStep,
  workflowId,
  onStepChange,
}: {
  currentStep: WorkflowStepV2;
  workflowId: string;
  onStepChange?: (step: WorkflowStepV2) => void;
}) {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const {
    workflow,
    workflowState,
    progress,
    navigation,
    updateStep,
    validateCurrentStep,
    goNext,
    goPrevious,
    goToStep,
    completeWorkflow,
    isLoading,
    isSaving,
    isDirty,
    lastSaved,
  } = useInteractiveV2({ 
    workflowId, 
    currentStep, // Pass URL-driven current step
    autoSave: true 
  });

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
    
    const nextStep = navigation.getNextStep();
    if (nextStep) {
      onStepChange?.(nextStep);
    } else {
      goNext();
    }
  };

  const handleCompleteWorkflow = async () => {
    try {
      await completeWorkflow();
      
      // Invalidate dashboard queries to refresh data
      if (user?.id) {
        await queryClient.invalidateQueries({
          queryKey: ['/api/v2/interactive/user', user.id.toString(), 'completed']
        });
        // Also invalidate any dashboard analytics queries
        await queryClient.invalidateQueries({
          queryKey: ['dashboard']
        });
        await queryClient.invalidateQueries({
          queryKey: ['/api/dashboard']
        });
      }
      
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
          <PersonalProfileStepV2
            data={workflow.step1}
            onUpdate={handleStepUpdate}
            isLoading={isLoading || isSaving}
            autoSave={true}
            workflowId={workflowId}
            data-testid="step1-content-v2"
          />
        );
      
      case 'step2':
        return (
          <BusinessCoreStepV2
            data={workflow.step2}
            onUpdate={handleStepUpdate}
            isLoading={isLoading || isSaving}
            autoSave={true}
            workflowId={workflowId}
            data-testid="step2-content-v2"
          />
        );
      
      case 'step3':
        return (
          <OperationalInsightsStepV2
            data={workflow.step3}
            onUpdate={handleStepUpdate}
            isLoading={isLoading || isSaving}
            autoSave={true}
            workflowId={workflowId}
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
          <div className="space-y-6" data-testid="complete-content-v2">
            {/* Main Success Card */}
            <Card className="relative overflow-hidden border-success/20 bg-gradient-to-br from-success/5 to-success/10">
              <div className="absolute top-0 right-0 w-32 h-32 opacity-20">
                <div className="absolute inset-0 bg-success/30 rounded-full blur-xl"></div>
              </div>
              
              <CardContent className="p-8 relative">
                <div className="text-center space-y-6">
                  <div className="flex items-center justify-center space-x-2">
                    <CheckCircle2 className="h-16 w-16 text-success animate-pulse" />
                    <div className="text-4xl">🎉</div>
                  </div>
                  
                  <div className="space-y-2">
                    <h2 className="text-4xl font-bold text-success mb-2">Analysis Complete!</h2>
                    <p className="text-xl text-gray-700 max-w-2xl mx-auto">
                      Your Interactive V2 business analysis has been successfully completed and saved.
                    </p>
                  </div>

                  {/* Completion Summary */}
                  <div className="bg-white/70 rounded-lg p-6 max-w-2xl mx-auto">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="text-center p-4 bg-primary/5 rounded-lg">
                        <Target className="h-8 w-8 text-primary mx-auto mb-2" />
                        <h4 className="font-semibold text-gray-900">Personal Profile</h4>
                        <p className="text-sm text-gray-600">Completed</p>
                      </div>
                      <div className="text-center p-4 bg-primary/5 rounded-lg">
                        <Users className="h-8 w-8 text-primary mx-auto mb-2" />
                        <h4 className="font-semibold text-gray-900">Business Core</h4>
                        <p className="text-sm text-gray-600">Completed</p>
                      </div>
                      <div className="text-center p-4 bg-primary/5 rounded-lg">
                        <TrendingUp className="h-8 w-8 text-primary mx-auto mb-2" />
                        <h4 className="font-semibold text-gray-900">Operational Insights</h4>
                        <p className="text-sm text-gray-600">Completed</p>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* What's Next Card */}
            <Card>
              <CardContent className="p-6">
                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-gray-900 flex items-center">
                    <Sparkles className="h-5 w-5 text-primary mr-2" />
                    What Happens Next?
                  </h3>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="flex items-start space-x-3 p-4 bg-gray-50 rounded-lg">
                      <div className="flex-shrink-0 w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                        <Save className="w-4 h-4 text-blue-600" />
                      </div>
                      <div>
                        <h4 className="font-medium text-gray-900">Data Integration</h4>
                        <p className="text-sm text-gray-600">
                          Your responses have been securely saved and will be integrated with your dashboard analytics.
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex items-start space-x-3 p-4 bg-gray-50 rounded-lg">
                      <div className="flex-shrink-0 w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                        <Zap className="w-4 h-4 text-green-600" />
                      </div>
                      <div>
                        <h4 className="font-medium text-gray-900">Smart Insights</h4>
                        <p className="text-sm text-gray-600">
                          AI-powered recommendations will be generated based on your analysis results.
                        </p>
                      </div>
                    </div>
                  </div>

                  <Alert className="border-info/20 bg-info/5">
                    <Info className="h-4 w-4 text-info" />
                    <AlertDescription>
                      <strong>Your analysis is complete and saved!</strong> You can view detailed insights 
                      and recommendations in your dashboard. The data will also help improve future analysis 
                      suggestions and business recommendations.
                    </AlertDescription>
                  </Alert>
                </div>
              </CardContent>
            </Card>

            {/* Action Buttons Card */}
            <Card>
              <CardContent className="p-6">
                <div className="flex flex-col sm:flex-row items-center justify-center space-y-4 sm:space-y-0 sm:space-x-6">
                  <Button
                    onClick={async () => {
                      // Comprehensive cache invalidation for dashboard refresh
                      if (user?.id) {
                        await queryClient.invalidateQueries({
                          queryKey: ['/api/v2/interactive/user', user.id.toString(), 'completed']
                        });
                        await queryClient.invalidateQueries({
                          queryKey: ['dashboard']
                        });
                        await queryClient.invalidateQueries({
                          queryKey: ['/api/dashboard']
                        });
                      }
                      navigate('/dashboard');
                    }}
                    size="lg"
                    className="min-w-[200px]"
                    data-testid="button-return-dashboard-v2"
                  >
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Return to Dashboard
                  </Button>

                  <Button
                    variant="outline"
                    onClick={() => {
                      // Start a new V2 analysis
                      handleCompleteWorkflow();
                    }}
                    size="lg"
                    className="min-w-[200px]"
                    data-testid="button-start-new-analysis-v2"
                  >
                    <Sparkles className="mr-2 h-4 w-4" />
                    Start New Analysis
                  </Button>
                </div>

                <div className="text-center mt-4">
                  <p className="text-sm text-gray-500">
                    Thank you for completing your Interactive V2 business analysis! 
                    Your insights will help drive better business decisions.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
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
      <StepperNavigationV2
        currentStep={currentStep}
        workflowState={workflowState}
        navigation={navigation}
        progress={progress}
        onNext={handleNextStep}
        onPrevious={() => {
          const prevStep = navigation.getPreviousStep();
          if (prevStep) {
            onStepChange?.(prevStep);
          } else {
            goPrevious();
          }
        }}
        onStepClick={(step) => navigation.canNavigateToStep(step) && goToStep(step)}
        showNavButtons={currentStep !== 'complete'}
        data-testid="stepper-navigation-v2"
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
                
                <CompactStepperNavigationV2
                  currentStep={currentStep}
                  workflowState={workflowState}
                  navigation={navigation}
                  progress={progress}
                  onStepClick={(step) => navigation.canNavigateToStep(step) && goToStep(step)}
                  data-testid="compact-stepper-navigation-v2"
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
// HELPER FUNCTIONS
// =============================================================================

// Helper function to convert step number to step key
function getStepFromNumber(stepNumber: string): WorkflowStepV2 | null {
  switch (stepNumber) {
    case '1': return 'step1';
    case '2': return 'step2';
    case '3': return 'step3';
    case 'review': return 'review';
    case 'complete': return 'complete';
    default: return null;
  }
}

// Helper function to get step number from step key
function getStepNumber(step: WorkflowStepV2): string {
  switch (step) {
    case 'step1': return '1';
    case 'step2': return '2';
    case 'step3': return '3';
    case 'review': return 'review';
    case 'complete': return 'complete';
    default: return '1';
  }
}

// =============================================================================
// MAIN APP COMPONENT
// =============================================================================

export function InteractiveV2App() {
  const params = useParams<StepRouteParams>();
  const [, navigate] = useLocation();
  const { toast } = useToast();

  const workflowId = params.token;
  const stepNumber = params.stepNumber;
  const createWorkflowMutation = useCreateWorkflowV2();

  // Validate and get current step from URL
  const currentStepFromUrl = getStepFromNumber(stepNumber);
  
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

  // Handle invalid step numbers by redirecting to step 1
  useEffect(() => {
    if (!currentStepFromUrl && stepNumber !== '1') {
      console.warn(`Invalid step number: ${stepNumber}, redirecting to step 1`);
      navigate(`/interactive-v2/${workflowId}/step/1`, { replace: true });
      return;
    }
  }, [currentStepFromUrl, stepNumber, workflowId, navigate]);

  // Validation checks
  if (!workflowId) {
    return (
      <div data-testid="interactive-v2-app">
        <FlowLayoutV2
          title="Interactive Business Analysis V2"
          subtitle="Comprehensive business insights powered by AI"
          className="interactive-v2-layout"
        >
          <Alert variant="destructive" data-testid="error-no-token-v2">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              No workflow token provided. Please access this page through a valid workflow link.
            </AlertDescription>
          </Alert>
        </FlowLayoutV2>
      </div>
    );
  }

  if (!currentStepFromUrl) {
    // Loading state while redirecting for invalid step
    return (
      <div data-testid="interactive-v2-app">
        <FlowLayoutV2
          title="Interactive Business Analysis V2"
          subtitle="Comprehensive business insights powered by AI"
          className="interactive-v2-layout"
        >
          <InteractiveV2Loading />
        </FlowLayoutV2>
      </div>
    );
  }

  return (
    <div data-testid="interactive-v2-app">
      <FlowLayoutV2
        title="Interactive Business Analysis V2"
        subtitle="Comprehensive business insights powered by AI"
        className="interactive-v2-layout"
      >
        <Suspense fallback={<InteractiveV2Loading />}>
          <WorkflowStepComponent
            currentStep={currentStepFromUrl}
            workflowId={workflowId}
            onStepChange={(newStep) => {
              // Update URL when step changes programmatically
              const newStepNumber = getStepNumber(newStep);
              navigate(`/interactive-v2/${workflowId}/step/${newStepNumber}`);
            }}
          />
        </Suspense>
      </FlowLayoutV2>
    </div>
  );
}

// =============================================================================
// EXPORT DEFAULT
// =============================================================================

export default InteractiveV2App;