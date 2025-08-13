// Main 6-step shared analysis workflow component
import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams } from 'wouter';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, AlertCircle, CheckCircle } from 'lucide-react';
import { useSharedWorkflow } from '@/hooks/useSharedWorkflow';
import { StepProgressIndicator } from './StepProgressIndicator';
import { StepPersonalProfile } from './StepPersonalProfile';
import { StepBusinessCore } from './StepBusinessCore';
import { StepOperationalInsights } from './StepOperationalInsights';
import { StepRoleObjectives } from './StepRoleObjectives';
import { StepKeyTasks } from './StepKeyTasks';
import { StepFinalReview } from './StepFinalReview';
import { AnalysisStatusIndicator } from './AnalysisStatusIndicator';
import { StepValidationIndicator } from './StepValidationIndicator';
import { WorkflowResetDialog } from '@/components/ui/workflow-reset-dialog';
import { useToast } from '@/hooks/use-toast';

interface SharedAnalysisWorkflowProps {
  shareToken?: string;
  meetingId?: number;
}

export function SharedAnalysisWorkflow({ shareToken, meetingId }: SharedAnalysisWorkflowProps) {
  const [currentStepData, setCurrentStepData] = useState<any>({});
  const [analysisStatuses, setAnalysisStatuses] = useState<Record<number, 'idle' | 'triggered' | 'analyzing' | 'complete'>>({
    2: 'idle',
    3: 'idle', 
    4: 'idle',
    5: 'idle'
  });
  const [objectivesCompletionTimeout, setObjectivesCompletionTimeout] = useState<NodeJS.Timeout | null>(null);
  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);
  
  const { toast } = useToast();


  
  const {
    workflowState,
    workflowData,
    isInitialized,
    isInitializing,
    isStateLoading,
    isTransitioning,
    isAnalyzing,
    updateStepData,
    getStepData,
    goToStep,
    nextStep,
    previousStep,
    analyzeStep,
    analyzeComprehensive,
    aiAnalysisResult,
    completeWorkflow,
    isCompleting,
    resetWorkflow,
    error
  } = useSharedWorkflow({ shareToken: shareToken || undefined, meetingId });



  // Load step data when step changes
  useEffect(() => {
    if (workflowState?.currentStep && isInitialized) {
      const loadStepData = async () => {
        const data = await getStepData(workflowState.currentStep);
        if (data) {
          setCurrentStepData(data);
        }
        

      };
      loadStepData();
    }
  }, [workflowState?.currentStep, isInitialized, getStepData]);



  // Check if Step 2 is already complete and set status accordingly
  useEffect(() => {
    if (workflowState?.progress?.[1]?.isComplete) {
      setAnalysisStatuses(prev => ({ ...prev, 2: 'complete' }));
    }
  }, [workflowState?.progress?.[1]?.isComplete]);

  // Background processing: Auto-trigger Step 2 analysis when Step 1 completes
  useEffect(() => {
    const shouldTriggerStep2Analysis = 
      workflowState?.currentStep === 1 && 
      workflowState?.progress?.[0]?.isComplete && 
      !workflowState?.progress?.[1]?.isComplete && // Only if Step 2 not already complete
      meetingId && 
      isInitialized &&
      !isAnalyzing && // Don't trigger if already analyzing
      analysisStatuses[2] === 'idle'; // Only if not already triggered

    if (shouldTriggerStep2Analysis) {

      setAnalysisStatuses(prev => ({ ...prev, 2: 'triggered' }));
      // Trigger Step 2 analysis in background so it's ready when user navigates
      setTimeout(async () => {
        setAnalysisStatuses(prev => ({ ...prev, 2: 'analyzing' }));
        try {
          await analyzeStep(2);
          setAnalysisStatuses(prev => ({ ...prev, 2: 'complete' }));
        } catch (error) {
          setAnalysisStatuses(prev => ({ ...prev, 2: 'idle' }));
        }
      }, 1000); // Small delay to ensure Step 1 completion is fully processed
    }
  }, [workflowState?.progress?.[0]?.isComplete, workflowState?.progress?.[1]?.isComplete, workflowState?.currentStep, meetingId, isInitialized, isAnalyzing, analyzeStep, analysisStatuses]);

  // Check if Step 3 is already complete and set status accordingly
  useEffect(() => {
    if (workflowState?.progress?.[2]?.isComplete) {
      setAnalysisStatuses(prev => ({ ...prev, 3: 'complete' }));
    }
  }, [workflowState?.progress?.[2]?.isComplete]);

  // Auto-trigger Step 3 analysis when Step 2 completes and user navigates to Step 3
  useEffect(() => {
    const shouldTriggerStep3Analysis = 
      workflowState?.currentStep === 3 && 
      workflowState?.progress?.[1]?.isComplete && 
      !workflowState?.progress?.[2]?.isComplete && // Only if Step 3 not already complete
      meetingId && 
      isInitialized &&
      !isAnalyzing && // Don't trigger if already analyzing
      analysisStatuses[3] === 'idle'; // Only if not already triggered

    if (shouldTriggerStep3Analysis) {
      setAnalysisStatuses(prev => ({ ...prev, 3: 'triggered' }));
      // Auto-trigger Step 3 analysis when user lands on the step after Step 2 completion
      setTimeout(async () => {
        setAnalysisStatuses(prev => ({ ...prev, 3: 'analyzing' }));
        try {
          await analyzeStep(3);
          setAnalysisStatuses(prev => ({ ...prev, 3: 'complete' }));
        } catch (error) {
          setAnalysisStatuses(prev => ({ ...prev, 3: 'idle' }));
        }
      }, 1500); // Slightly longer delay to ensure Step 3 is fully rendered
    }
  }, [workflowState?.progress?.[1]?.isComplete, workflowState?.progress?.[2]?.isComplete, workflowState?.currentStep, meetingId, isInitialized, isAnalyzing, analyzeStep, analysisStatuses]);

  // Check if Step 4 is already complete and set status accordingly
  useEffect(() => {
    if (workflowState?.progress?.[3]?.isComplete) {
      setAnalysisStatuses(prev => ({ ...prev, 4: 'complete' }));
    }
  }, [workflowState?.progress?.[3]?.isComplete]);

  // Auto-trigger Step 4 analysis when Step 3 completes and user navigates to Step 4
  useEffect(() => {
    const shouldTriggerStep4Analysis = 
      workflowState?.currentStep === 4 && 
      workflowState?.progress?.[2]?.isComplete && 
      !workflowState?.progress?.[3]?.isComplete && // Only if Step 4 not already complete
      meetingId && 
      isInitialized &&
      !isAnalyzing && // Don't trigger if already analyzing
      analysisStatuses[4] === 'idle'; // Only if not already triggered

    if (shouldTriggerStep4Analysis) {

      setAnalysisStatuses(prev => ({ ...prev, 4: 'triggered' }));
      // Auto-trigger Step 4 analysis when user lands on the step after Step 3 completion
      setTimeout(async () => {
        setAnalysisStatuses(prev => ({ ...prev, 4: 'analyzing' }));
        try {
          await analyzeStep(4);
          setAnalysisStatuses(prev => ({ ...prev, 4: 'complete' }));
        } catch (error) {
          setAnalysisStatuses(prev => ({ ...prev, 4: 'idle' }));
        }
      }, 1500);
    }
  }, [workflowState?.progress?.[2]?.isComplete, workflowState?.progress?.[3]?.isComplete, workflowState?.currentStep, meetingId, isInitialized, isAnalyzing, analyzeStep, analysisStatuses]);

  // Use refs to prevent unnecessary re-renders and multiple intervals
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const isPollingRef = useRef(false);

  // Stable function for checking objectives completion
  const checkObjectivesCompletion = useCallback(async () => {
    if (workflowState?.currentStep === 4 && shareToken && !objectivesCompletionTimeout && !isPollingRef.current) {
      isPollingRef.current = true;
      try {
        // Check if objectives chat conversation is in completed state
        const response = await fetch(`/api/shared-workflow/${shareToken}/objectives-status`);
        if (response.ok) {
          const data = await response.json();
          if (data.conversationState?.phase === 'completed') {
            console.log('[Workflow] Objectives completion detected, setting 2-second delay for next step');
            // Clear existing interval since we're done
            if (intervalRef.current) {
              clearInterval(intervalRef.current);
              intervalRef.current = null;
            }
            const timeoutId = setTimeout(() => {
              console.log('[Workflow] Auto-advancing to next step after objectives completion');
              nextStep();
              setObjectivesCompletionTimeout(null);
            }, 2000);
            setObjectivesCompletionTimeout(timeoutId);
          }
        }
      } catch (error) {
        console.log('[Workflow] Could not check objectives status:', error);
      } finally {
        isPollingRef.current = false;
      }
    } else {
      isPollingRef.current = false;
    }
  }, [workflowState?.currentStep, shareToken, objectivesCompletionTimeout, nextStep]);

  // Handle workflow reset completion
  const handleResetComplete = useCallback(() => {
    toast({
      title: "Analysis Reset Complete",
      description: "Your workflow has been reset to the beginning. You can start fresh!",
    });
    
    // Force re-initialization after reset
    window.location.reload();
  }, [toast]);

  // Auto-advance workflow after objectives completion with proper cleanup
  useEffect(() => {
    // Clear any existing timeout when component unmounts or step changes
    return () => {
      if (objectivesCompletionTimeout) {
        clearTimeout(objectivesCompletionTimeout);
        setObjectivesCompletionTimeout(null);
      }
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      isPollingRef.current = false;
    };
  }, [objectivesCompletionTimeout, workflowState?.currentStep]);

  // Listen for objectives completion with proper interval management
  useEffect(() => {
    // Clear existing interval first to prevent multiple intervals
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    isPollingRef.current = false;

    // Only start polling if on step 4 and no completion timeout exists
    if (workflowState?.currentStep === 4 && !objectivesCompletionTimeout) {
      console.log('[Workflow] Starting objectives completion polling for step 4');
      // Initial check
      checkObjectivesCompletion();
      // Set up polling with longer interval to reduce server load
      intervalRef.current = setInterval(checkObjectivesCompletion, 10000); // Increased to 10 seconds
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      isPollingRef.current = false;
    };
  }, [workflowState?.currentStep, objectivesCompletionTimeout, checkObjectivesCompletion]);

  // Handle step data changes with autosave (optimized with memoization)
  const handleStepDataChange = useCallback((stepNumber: number, data: any) => {
    setCurrentStepData(data);
    updateStepData(stepNumber, data);
  }, [updateStepData]);

  // Handle AI analysis
  const handleAiAnalyze = (stepNumber: number) => {
    // Use comprehensive analysis for all steps to populate all fields at once
    analyzeComprehensive();
  };

  if (!shareToken) {
    return (
      <div className="max-w-2xl mx-auto mt-8">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Invalid share link. Please check the URL and try again.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  if (isInitializing) {
    return (
      <div className="max-w-2xl mx-auto mt-8">
        <Card>
          <CardContent className="flex items-center justify-center py-8">
            <div className="text-center space-y-4">
              <Loader2 className="w-8 h-8 animate-spin mx-auto" />
              <h3 className="text-lg font-medium">Initializing Analysis Workflow</h3>
              <p className="text-gray-600">Setting up your personalized analysis experience...</p>
              <div className="text-xs text-gray-500 mt-4">
                Token: {shareToken?.substring(0, 20)}...
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Note: Errors are now handled via toast notifications only (no duplicate displays)

  if (!workflowState) {
    return (
      <div className="max-w-2xl mx-auto mt-8">
        <Card>
          <CardContent className="flex items-center justify-center py-8">
            <div className="text-center space-y-4">
              <Loader2 className="w-8 h-8 animate-spin mx-auto" />
              <h3 className="text-lg font-medium">Loading Workflow</h3>
              <p className="text-gray-600">
                Initialized: {isInitialized ? 'Yes' : 'No'} | 
                State Loading: {isStateLoading ? 'Yes' : 'No'}
              </p>
              <div className="text-xs text-gray-500 mt-4">
                Token: {shareToken?.substring(0, 20)}...
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const currentStep = workflowState.currentStep;

  const renderCurrentStep = () => {
    const commonProps = {
      shareToken,
      onNext: nextStep,
      onBack: previousStep,
      isLoading: isAnalyzing,
      aiSuggestions: aiAnalysisResult?.analysisResult,
    };

    switch (currentStep) {
      case 1:
        return (
          <div>
            <StepPersonalProfile
              {...commonProps}
              meetingId={workflowData?.meetingId}
              initialData={currentStepData}
              onDataChange={(data) => handleStepDataChange(1, data)}
              onAiAnalyze={() => handleAiAnalyze(1)}
            />
            <AnalysisStatusIndicator 
              nextStepNumber={2} 
              status={analysisStatuses[2]} 
            />
            <StepValidationIndicator
              currentStep={1}
              isStepComplete={workflowState?.progress?.[0]?.isComplete || false}
              onComplete={() => nextStep()}
              canProceed={workflowState?.canProceed}
            />
          </div>
        );
      
      case 2:
        return (
          <div>
            <StepBusinessCore
              {...commonProps}
              meetingId={workflowData?.meetingId}
              initialData={currentStepData}
              onDataChange={(data) => handleStepDataChange(2, data)}
              onAiAnalyze={() => handleAiAnalyze(2)}
            />
            <AnalysisStatusIndicator 
              nextStepNumber={3} 
              status={analysisStatuses[3]} 
            />
            <StepValidationIndicator
              currentStep={2}
              isStepComplete={workflowState?.progress?.[1]?.isComplete || false}
              onComplete={() => nextStep()}
              canProceed={workflowState?.canProceed}
            />
          </div>
        );
      
      case 3:
        return (
          <div>
            <StepOperationalInsights
              {...commonProps}
              meetingId={workflowData?.meetingId}
              initialData={currentStepData}
              onDataChange={(data) => handleStepDataChange(3, data)}
              onAiAnalyze={() => handleAiAnalyze(3)}
            />
            <AnalysisStatusIndicator 
              nextStepNumber={4} 
              status={analysisStatuses[4]} 
            />
            <StepValidationIndicator
              currentStep={3}
              isStepComplete={workflowState?.progress?.[2]?.isComplete || false}
              onComplete={() => nextStep()}
              canProceed={workflowState?.canProceed}
            />
          </div>
        );
      
      case 4:
        // Build context for AI chat from previous steps  
        const workflowContext = {
          personalProfile: workflowData?.step1,
          businessCore: workflowData?.step2,
          operationalInsights: workflowData?.step3,
          transcript: workflowData?.meetingId ? 'Available from meeting' : undefined
        };
        
        return (
          <div>
            <StepRoleObjectives
              {...commonProps}
              meetingId={workflowData?.meetingId}
              initialData={currentStepData}
              onDataChange={(data) => handleStepDataChange(4, data)}
              onAiAnalyze={() => handleAiAnalyze(4)}
              workflowContext={workflowContext}
            />
            <AnalysisStatusIndicator 
              nextStepNumber={5} 
              status={analysisStatuses[5]} 
            />
            <StepValidationIndicator
              currentStep={4}
              isStepComplete={workflowState?.progress?.[3]?.isComplete || false}
              onComplete={() => nextStep()}
              canProceed={workflowState?.canProceed}
            />
          </div>
        );
      
      case 5:
        return (
          <div>
            <StepKeyTasks
              {...commonProps}
              meetingId={workflowData?.meetingId}
              initialData={currentStepData}
              onDataChange={(data) => handleStepDataChange(5, data)}
              onAiAnalyze={() => handleAiAnalyze(5)}
            />
            <StepValidationIndicator
              currentStep={5}
              isStepComplete={workflowState?.progress?.[4]?.isComplete || false}
              onComplete={() => nextStep()}
              canProceed={workflowState?.canProceed}
            />
          </div>
        );
      
      case 6:
        // Create a component that loads all data before rendering
        const Step6Wrapper = () => {
          const [allData, setAllData] = useState<any>(null);
          const [loading, setLoading] = useState(true);

          useEffect(() => {
            const loadAllData = async () => {

              const stepData: any = {
                step1: {},
                step2: {},
                step3: {},
                step4: {},
                step5: {}
              };

              // Load all steps data in parallel
              try {
                const [data1, data2, data3, data4, data5] = await Promise.all([
                  getStepData(1).catch(() => ({})),
                  getStepData(2).catch(() => ({})),
                  getStepData(3).catch(() => ({})),
                  getStepData(4).catch(() => ({})),
                  getStepData(5).catch(() => ({}))
                ]);

                stepData.step1 = data1 || {};
                stepData.step2 = data2 || {};
                stepData.step3 = data3 || {};
                stepData.step4 = data4 || {};
                stepData.step5 = data5 || {};


              } catch (error) {
                console.error('Failed to load steps data:', error);
              }

              setAllData(stepData);
              setLoading(false);
            };

            loadAllData();
          }, []);

          if (loading) {
            return (
              <div className="flex items-center justify-center py-12">
                <div className="text-center space-y-4">
                  <Loader2 className="w-8 h-8 animate-spin mx-auto" />
                  <p className="text-gray-600">Loading summary data...</p>
                </div>
              </div>
            );
          }

          return (
            <StepFinalReview
              shareToken={shareToken || ''}
              workflowData={allData}
              onDataChange={(data: any) => handleStepDataChange(6, data)}
              onComplete={() => completeWorkflow()}
              onBack={previousStep}
              isCompleting={isCompleting}
            />
          );
        };

        return <Step6Wrapper />;
      
      default:
        return (
          <div className="text-center py-8">
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                Step {currentStep} is not yet implemented.
              </AlertDescription>
            </Alert>
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header with Progress */}
      <div className="bg-white shadow-sm">
        <div className="max-w-6xl mx-auto py-4">
          <StepProgressIndicator 
            workflowState={workflowState}
            onStepClick={(stepNumber) => {
              // Allow navigation to any step that is:
              // 1. The current step or before (backward navigation always allowed)
              // 2. A completed step
              // 3. The immediate next step after current step
              if (stepNumber <= currentStep || 
                  workflowState.progress[stepNumber - 1]?.isComplete ||
                  stepNumber === currentStep + 1) {
                goToStep(stepNumber);
              } else {
              }
            }}
          />
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-6xl mx-auto py-8">
        {isStateLoading || isTransitioning ? (
          <div className="flex items-center justify-center py-12">
            <div className="text-center space-y-4">
              <Loader2 className="w-8 h-8 animate-spin mx-auto" />
              <p className="text-gray-600">
                {isTransitioning ? 'Navigating to step...' : 'Loading step data...'}
              </p>
            </div>
          </div>
        ) : (
          renderCurrentStep()
        )}
      </div>

      {/* Footer */}
      <div className="bg-white border-t mt-12">
        <div className="max-w-6xl mx-auto py-6 px-4">
          <div className="flex items-center justify-between text-sm text-gray-500">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-green-600" />
                <span>Progress automatically saved</span>
              </div>
              
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsResetDialogOpen(true)}
                className="text-destructive border-destructive hover:bg-destructive hover:text-destructive-foreground"
              >
                Reset Analysis
              </Button>
            </div>
            
            <div className="flex items-center gap-4">
              <span>Step {currentStep} of {workflowState.totalSteps}</span>
              {workflowState.lastSavedAt && (
                <span>
                  Last saved: {new Date(workflowState.lastSavedAt).toLocaleTimeString()}
                  {(workflowData?.meetingId || meetingId) && (
                    <span className="text-gray-400 ml-2">
                      • Meeting {workflowData?.meetingId || meetingId}
                    </span>
                  )}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Reset Dialog */}
      <WorkflowResetDialog
        isOpen={isResetDialogOpen}
        onClose={() => setIsResetDialogOpen(false)}
        onResetComplete={handleResetComplete}
        shareToken={shareToken || ''}
        workflowData={workflowData}
      />
    </div>
  );
}