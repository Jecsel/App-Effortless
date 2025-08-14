// Main 6-step shared analysis workflow component
import { useEffect, useState, useCallback } from 'react';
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
import { JobInviteModal } from '../job-invite/JobInviteModal';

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
  const [isJobInviteModalOpen, setIsJobInviteModalOpen] = useState(false);
  const [allWorkflowData, setAllWorkflowData] = useState<any>(null);


  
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
      // TEMPORARILY DISABLED - Step 2 analysis auto-trigger
      // setAnalysisStatuses(prev => ({ ...prev, 2: 'triggered' }));
      // // Trigger Step 2 analysis in background so it's ready when user navigates
      // setTimeout(async () => {
      //   setAnalysisStatuses(prev => ({ ...prev, 2: 'analyzing' }));
      //   try {
      //     await analyzeStep(2);
      //     setAnalysisStatuses(prev => ({ ...prev, 2: 'complete' }));
      //   } catch (error) {
      //     setAnalysisStatuses(prev => ({ ...prev, 2: 'idle' }));
      //   }
      // }, 1000); // Small delay to ensure Step 1 completion is fully processed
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
      // TEMPORARILY DISABLED - Step 3 analysis auto-trigger
      // setAnalysisStatuses(prev => ({ ...prev, 3: 'triggered' }));
      // // Auto-trigger Step 3 analysis when user lands on the step after Step 2 completion
      // setTimeout(async () => {
      //   setAnalysisStatuses(prev => ({ ...prev, 3: 'analyzing' }));
      //   try {
      //     await analyzeStep(3);
      //     setAnalysisStatuses(prev => ({ ...prev, 3: 'complete' }));
      //   } catch (error) {
      //     setAnalysisStatuses(prev => ({ ...prev, 3: 'idle' }));
      //   }
      // }, 1500); // Slightly longer delay to ensure Step 3 is fully rendered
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
      // TEMPORARILY DISABLED - Step 4 analysis auto-trigger
      // setAnalysisStatuses(prev => ({ ...prev, 4: 'triggered' }));
      // // Auto-trigger Step 4 analysis when user lands on the step after Step 3 completion
      // setTimeout(async () => {
      //   setAnalysisStatuses(prev => ({ ...prev, 4: 'analyzing' }));
      //   try {
      //     await analyzeStep(4);
      //     setAnalysisStatuses(prev => ({ ...prev, 4: 'complete' }));
      //   } catch (error) {
      //     setAnalysisStatuses(prev => ({ ...prev, 4: 'idle' }));
      //   }
      // }, 1500);
    }
  }, [workflowState?.progress?.[2]?.isComplete, workflowState?.progress?.[3]?.isComplete, workflowState?.currentStep, meetingId, isInitialized, isAnalyzing, analyzeStep, analysisStatuses]);

  // Auto-advance workflow after objectives completion
  useEffect(() => {
    // Clear any existing timeout when component unmounts or step changes
    return () => {
      if (objectivesCompletionTimeout) {
        clearTimeout(objectivesCompletionTimeout);
        setObjectivesCompletionTimeout(null);
      }
    };
  }, [objectivesCompletionTimeout, workflowState?.currentStep]);

  // Temporarily disabled auto-advance polling to prevent resource exhaustion
  // TODO: Re-enable with manual check when user explicitly completes objectives chat
  useEffect(() => {
    // Disabled polling - users can now manually navigate between steps
    // The auto-advance will only work when explicitly triggered by chat completion
    console.log('[Workflow] Auto-advance polling temporarily disabled for performance');
  }, [workflowState?.currentStep, shareToken, nextStep, objectivesCompletionTimeout]);

  // Handle step data changes with autosave (optimized with memoization)
  const handleStepDataChange = useCallback((stepNumber: number, data: any) => {
    setCurrentStepData(data);
    updateStepData(stepNumber, data);
  }, [updateStepData]);

  // Handle AI analysis
  const handleAiAnalyze = (stepNumber: number) => {
    // Call the specific step analysis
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

  // Enhanced error handling to prevent blank pages
  if (error) {
    return (
      <div className="max-w-2xl mx-auto mt-8">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            {error.includes('not found') ? 
              'This shared analysis link was not found. Please check the URL or request a new link.' :
              error.includes('expired') ?
                'This shared analysis link has expired. Please request a new link.' :
                `Error loading analysis: ${error}`
            }
          </AlertDescription>
        </Alert>
      </div>
    );
  }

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
        return (
          <div>
            <StepRoleObjectives
              {...commonProps}
              meetingId={workflowData?.meetingId}
              initialData={currentStepData}
              onDataChange={(data) => handleStepDataChange(4, data)}
              onAiAnalyze={() => handleAiAnalyze(4)}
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
          console.log('🎯 Step6Wrapper component mounting');
          const [allData, setAllData] = useState<any>(null);
          const [loading, setLoading] = useState(true);

          useEffect(() => {
            console.log('🔥 Step6Wrapper useEffect triggered');
            const loadAllData = async () => {
              console.log('🔄 Step 6: Starting to load all workflow data');

              const stepData: any = {
                step1: {},
                step2: {},
                step3: {},
                step4: {},
                step5: {}
              };

              // Load steps data sequentially to avoid resource exhaustion
              try {
                console.log('📡 Step 6: Fetching steps data sequentially...');
                
                console.log('📡 Loading Step 1...');
                const data1 = await getStepData(1).catch((err) => { 
                  console.log('❌ Step 1 failed:', err); 
                  return {}; 
                });
                
                console.log('📡 Loading Step 2...');
                const data2 = await getStepData(2).catch((err) => { 
                  console.log('❌ Step 2 failed:', err); 
                  return {}; 
                });
                
                console.log('📡 Loading Step 3...');
                const data3 = await getStepData(3).catch((err) => { 
                  console.log('❌ Step 3 failed:', err); 
                  return {}; 
                });
                
                console.log('📡 Loading Step 4...');
                const data4 = await getStepData(4).catch((err) => { 
                  console.log('❌ Step 4 failed:', err); 
                  return {}; 
                });
                
                console.log('📡 Loading Step 5...');
                const data5 = await getStepData(5).catch((err) => { 
                  console.log('❌ Step 5 failed:', err); 
                  return {}; 
                });

                console.log('✅ Step 6: All API calls completed sequentially');
                console.log('📊 Step 6: Data received:', {
                  step1Keys: Object.keys(data1 || {}),
                  step2Keys: Object.keys(data2 || {}),
                  step3Keys: Object.keys(data3 || {}),
                  step4Keys: Object.keys(data4 || {}),
                  step5Keys: Object.keys(data5 || {}),
                });

                stepData.step1 = data1 || {};
                stepData.step2 = data2 || {};
                stepData.step3 = data3 || {};
                stepData.step4 = data4 || {};
                stepData.step5 = data5 || {};

                console.log('🎯 Step 6: Final stepData prepared:', {
                  totalKeys: Object.keys(stepData).length,
                  hasAllSteps: !!(stepData.step1 && stepData.step2 && stepData.step3 && stepData.step4 && stepData.step5)
                });

              } catch (error) {
                console.error('❌ Step 6: Failed to load steps data:', error);
              }

              console.log('💾 Step 6: Setting data and completing loading...');
              setAllData(stepData);
              setAllWorkflowData(stepData); // Set workflow data for modal
              setLoading(false);
              console.log('✅ Step 6: Loading completed successfully');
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
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-green-600" />
              <span>Progress automatically saved</span>
            </div>
            
            <div className="flex items-center gap-4">
              <span>Step {currentStep} of {workflowState.totalSteps}</span>
              {workflowState.lastSavedAt && (
                <div className="flex items-center">
                  <span>Last saved: {new Date(workflowState.lastSavedAt).toLocaleTimeString()}</span>
                  {(workflowData?.meetingId || meetingId) && (
                    <div className="flex items-center text-gray-400 ml-2">
                      <span>• Meeting {workflowData?.meetingId || meetingId}</span>
                      {currentStep === 6 ? (
                        <button
                          onClick={() => setIsJobInviteModalOpen(true)}
                          className="w-3 h-3 bg-blue-500 hover:bg-blue-600 rounded-full ml-1 inline-block cursor-pointer transition-colors duration-200"
                          title="Create Job Invite"
                        />
                      ) : (
                        <div className="w-3 h-3 bg-blue-500 rounded-full ml-1 inline-block"></div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Job Invite Modal */}
      <JobInviteModal
        isOpen={isJobInviteModalOpen}
        onClose={() => setIsJobInviteModalOpen(false)}
        shareToken={shareToken || ''}
        workflowData={allWorkflowData}
      />
    </div>
  );
}