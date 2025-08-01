// Main 5-step shared analysis workflow component
import { useEffect, useState } from 'react';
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
import { StepFinalReview } from './StepFinalReview';
import { AnalysisStatusIndicator } from './AnalysisStatusIndicator';

interface SharedAnalysisWorkflowProps {
  shareToken?: string;
  meetingId?: number;
}

export function SharedAnalysisWorkflow({ shareToken, meetingId }: SharedAnalysisWorkflowProps) {
  const [currentStepData, setCurrentStepData] = useState<any>({});
  const [analysisStatuses, setAnalysisStatuses] = useState<Record<number, 'idle' | 'triggered' | 'analyzing' | 'complete'>>({
    2: 'idle',
    3: 'idle', 
    4: 'idle'
  });

  // Debug logging for analysis statuses
  console.log('🔍 Current analysis statuses:', analysisStatuses);
  
  // Debug logging
  console.log('🔍 SharedAnalysisWorkflow rendering with:', { shareToken, meetingId });
  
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
    aiAnalysisResult,
    completeWorkflow,
    isCompleting,
    error
  } = useSharedWorkflow({ shareToken: shareToken || undefined, meetingId });

  // Debug workflow state
  console.log('🔍 Workflow state:', {
    isInitialized,
    isInitializing,
    isStateLoading,
    workflowState: workflowState ? {
      currentStep: workflowState.currentStep,
      totalSteps: workflowState.totalSteps
    } : null,
    workflowData,
    meetingId,
    error: error?.message
  });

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
      console.log('🔥 Step 1 completed - triggering background Step 2 analysis');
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

    console.log('🔍 Step 3 auto-trigger check:', {
      currentStep: workflowState?.currentStep,
      step2Complete: workflowState?.progress?.[1]?.isComplete,
      step3Complete: workflowState?.progress?.[2]?.isComplete,
      analysisStatus: analysisStatuses[3],
      meetingId,
      isInitialized,
      isAnalyzing,
      shouldTrigger: shouldTriggerStep3Analysis,
      progressArray: workflowState?.progress?.map(p => ({ 
        step: p.stepNumber, 
        complete: p.isComplete 
      })),
      timestamp: new Date().toISOString()
    });

    if (shouldTriggerStep3Analysis) {
      console.log('🚀 Step 2 completed and user on Step 3 - auto-triggering enhanced operational insights analysis with sales data');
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
      console.log('🚀 Step 3 completed and user on Step 4 - auto-triggering role objectives analysis');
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

  // Handle step data changes
  const handleStepDataChange = (stepNumber: number, data: any) => {
    setCurrentStepData(data);
    updateStepData(stepNumber, data);
  };

  // Handle AI analysis
  const handleAiAnalyze = (stepNumber: number) => {
    analyzeStep(stepNumber);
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
    console.log('🔄 Showing initialization loading state');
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

  if (error) {
    return (
      <div className="max-w-2xl mx-auto mt-8">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            {error.message || 'An error occurred while loading the workflow.'}
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  if (!workflowState) {
    console.log('🔄 Showing workflow state loading (no workflowState)');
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
          </div>
        );
      
      case 4:
        return (
          <StepRoleObjectives
            {...commonProps}
            meetingId={workflowData?.meetingId}
            initialData={currentStepData}
            onDataChange={(data) => handleStepDataChange(4, data)}
            onAiAnalyze={() => handleAiAnalyze(4)}
          />
        );
      
      case 5:
        // Create a component that loads all data before rendering
        const Step5Wrapper = () => {
          const [allData, setAllData] = useState<any>(null);
          const [loading, setLoading] = useState(true);

          useEffect(() => {
            const loadAllData = async () => {
              console.log('📊 Loading all steps data for Summary Review...');
              const stepData: any = {
                step1: {},
                step2: {},
                step3: {},
                step4: {}
              };

              // Load all steps data in parallel
              try {
                const [data1, data2, data3, data4] = await Promise.all([
                  getStepData(1).catch(() => ({})),
                  getStepData(2).catch(() => ({})),
                  getStepData(3).catch(() => ({})),
                  getStepData(4).catch(() => ({}))
                ]);

                stepData.step1 = data1 || {};
                stepData.step2 = data2 || {};
                stepData.step3 = data3 || {};
                stepData.step4 = data4 || {};

                console.log('✅ All steps data loaded:', stepData);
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
              onDataChange={(data: any) => handleStepDataChange(5, data)}
              onComplete={() => completeWorkflow()}
              onBack={previousStep}
              isCompleting={isCompleting}
            />
          );
        };

        return <Step5Wrapper />;
      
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
                console.log(`🧭 Navigating to step ${stepNumber} from step ${currentStep}`);
                goToStep(stepNumber);
              } else {
                console.log(`🚫 Navigation to step ${stepNumber} blocked - not accessible yet`);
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
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-green-600" />
              <span>Progress automatically saved</span>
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
    </div>
  );
}