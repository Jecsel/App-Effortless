// Main 6-step shared analysis workflow component
import { useEffect, useState, useCallback, lazy, Suspense } from 'react';
import { useParams } from 'wouter';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, AlertCircle, CheckCircle } from 'lucide-react';
import { useSharedWorkflow } from '@/hooks/useSharedWorkflow';
import { useStepDataCache } from '@/hooks/useStepDataCache';
import { StepProgressIndicator } from './StepProgressIndicator';
import { AnalysisStatusIndicator, type AnalysisStatus } from './AnalysisStatusIndicator';
import { StepValidationIndicator } from './StepValidationIndicator';
import { JobInviteModal } from '../job-invite/JobInviteModal';

// Import step components normally for now (can be optimized with lazy loading later)
import { StepPersonalProfile } from './StepPersonalProfile';
import { StepBusinessCore } from './StepBusinessCore';
import { StepOperationalInsights } from './StepOperationalInsights';
import { StepRoleObjectives } from './StepRoleObjectives';
import { StepKeyTasks } from './StepKeyTasks';
import { StepFinalReview } from './StepFinalReview';

interface SharedAnalysisWorkflowProps {
  shareToken?: string;
  meetingId?: number;
}

export function SharedAnalysisWorkflow({ shareToken, meetingId }: SharedAnalysisWorkflowProps) {
  const [currentStepData, setCurrentStepData] = useState<any>({});
  const [analysisStatuses, setAnalysisStatuses] = useState<Record<number, AnalysisStatus>>({
    2: 'idle',
    3: 'idle', 
    4: 'idle',
    5: 'idle'
  });
  const [step4PreFetched, setStep4PreFetched] = useState(false);
  const [objectivesCompletionTimeout, setObjectivesCompletionTimeout] = useState<NodeJS.Timeout | null>(null);
  const [isJobInviteModalOpen, setIsJobInviteModalOpen] = useState(false);
  const [allWorkflowData, setAllWorkflowData] = useState<any>(null);
  const [step6Loading, setStep6Loading] = useState(true);
  const [step6HasLoadedOnce, setStep6HasLoadedOnce] = useState(false);
  
  // Use caching for step data
  const { getCachedData, setCachedData, invalidateKey } = useStepDataCache();


  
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



  // Load step data when step changes - with caching
  useEffect(() => {
    if (workflowState?.currentStep && isInitialized) {
      const loadStepData = async () => {
        const cacheKey = `step-${shareToken}-${workflowState.currentStep}`;
        
        // Check cache first
        const cachedData = getCachedData(cacheKey);
        if (cachedData) {
          setCurrentStepData(cachedData);
          return;
        }
        
        // If not cached, fetch from API
        const data = await getStepData(workflowState.currentStep);
        if (data) {
          setCurrentStepData(data);
          // Cache for 2 minutes
          setCachedData(cacheKey, data, 120000);
        }
      };
      loadStepData();
    }
  }, [workflowState?.currentStep, isInitialized, getStepData, shareToken, getCachedData, setCachedData]);

  // Load Step 6 data when reaching step 6 - Progressive loading with prioritization
  useEffect(() => {
    if (workflowState?.currentStep === 6 && isInitialized && !step6HasLoadedOnce) {
      let isCancelled = false;
      
      const loadStep6Data = async () => {
        console.log('Step 6: Starting progressive data loading...');
        
        const stepData: any = {
          step1: {},
          step2: {},
          step3: {},
          step4: {},
          step5: {}
        };

        try {
          // Helper function to get step data with caching
          const getStepDataWithCache = async (step: number) => {
            const cacheKey = `step-${shareToken}-${step}`;
            const cachedData = getCachedData(cacheKey);
            
            if (cachedData) {
              console.log(`Step ${step}: Using cached data`);
              return cachedData;
            }
            
            const data = await getStepData(step).catch((e) => { 
              console.warn(`Step ${step} load failed:`, e); 
              return {}; 
            });
            
            if (data && Object.keys(data).length > 0) {
              setCachedData(cacheKey, data, 120000); // Cache for 2 minutes
            }
            return data;
          };

          // Load critical data first (Steps 1, 2, 3)
          const criticalDataPromise = Promise.all([
            getStepDataWithCache(1),
            getStepDataWithCache(2),
            getStepDataWithCache(3)
          ]);

          // Then load secondary data (Steps 4, 5) 
          const secondaryDataPromise = Promise.all([
            getStepDataWithCache(4),
            getStepDataWithCache(5)
          ]);

          // Load critical data first
          const [data1, data2, data3] = await criticalDataPromise;
          
          if (!isCancelled) {
            stepData.step1 = data1 || {};
            stepData.step2 = data2 || {};
            stepData.step3 = data3 || {};
            
            // Update with partial data for faster initial render
            setAllWorkflowData({ ...stepData });
            setStep6Loading(false);
          }

          // Then load secondary data
          const [data4, data5] = await secondaryDataPromise;
          
          if (!isCancelled) {
            stepData.step4 = data4 || {};
            stepData.step5 = data5 || {};

            console.log('Step 6: Successfully loaded all steps data');
            setAllWorkflowData(stepData);
            setStep6HasLoadedOnce(true);
          }
        } catch (error) {
          console.error('Failed to load steps data:', error);
          if (!isCancelled) {
            setAllWorkflowData(stepData);
            setStep6Loading(false);
            setStep6HasLoadedOnce(true);
          }
        }
      };

      // Add timeout protection
      const timeout = setTimeout(() => {
        console.warn('Step 6 data loading timed out after 30 seconds');
        if (!isCancelled) {
          setStep6Loading(false);
          setStep6HasLoadedOnce(true);
        }
      }, 30000);

      loadStep6Data();

      return () => {
        isCancelled = true;
        clearTimeout(timeout);
      };
    }
  }, [workflowState?.currentStep, isInitialized, step6HasLoadedOnce, getStepData, shareToken, getCachedData, setCachedData]);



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
      setStep4PreFetched(true); // Mark as already handled
    }
  }, [workflowState?.progress?.[3]?.isComplete]);

  // Pre-fetch Step 4 analysis when Step 3 completes (background process)
  useEffect(() => {
    const shouldPreFetchStep4 = 
      workflowState?.progress?.[2]?.isComplete &&  // Step 3 is complete
      !workflowState?.progress?.[3]?.isComplete && // Step 4 not complete yet
      !step4PreFetched &&                          // Haven't pre-fetched yet
      meetingId && 
      isInitialized &&
      !isAnalyzing &&                              // Not currently analyzing
      analysisStatuses[4] === 'idle';              // Step 4 hasn't been processed

    if (shouldPreFetchStep4) {
      console.log('[Workflow] Pre-fetching Step 4 analysis after Step 3 completion');
      setStep4PreFetched(true);
      setAnalysisStatuses(prev => ({ ...prev, 4: 'pre-fetching' }));
      
      // Pre-fetch in background without blocking UI
      setTimeout(async () => {
        try {
          setAnalysisStatuses(prev => ({ ...prev, 4: 'analyzing' }));
          await analyzeStep(4);
          setAnalysisStatuses(prev => ({ ...prev, 4: 'ready' }));
          console.log('[Workflow] Step 4 pre-fetch completed successfully');
        } catch (error) {
          console.log('[Workflow] Step 4 pre-fetch failed, will retry when user navigates', error);
          setAnalysisStatuses(prev => ({ ...prev, 4: 'idle' }));
          setStep4PreFetched(false); // Allow retry
        }
      }, 500); // Quick start after Step 3 completion
    }
  }, [workflowState?.progress?.[2]?.isComplete, workflowState?.progress?.[3]?.isComplete, step4PreFetched, meetingId, isInitialized, isAnalyzing, analyzeStep, analysisStatuses]);

  // Auto-trigger Step 4 analysis when user navigates to Step 4 (if not pre-fetched)
  useEffect(() => {
    const shouldTriggerStep4Analysis = 
      workflowState?.currentStep === 4 && 
      workflowState?.progress?.[2]?.isComplete && 
      !workflowState?.progress?.[3]?.isComplete && // Only if Step 4 not already complete
      meetingId && 
      isInitialized &&
      !isAnalyzing && // Don't trigger if already analyzing
      analysisStatuses[4] !== 'ready' && // Don't re-trigger if pre-fetched
      analysisStatuses[4] !== 'complete' && // Don't re-trigger if complete
      analysisStatuses[4] !== 'analyzing' && // Don't re-trigger if analyzing
      analysisStatuses[4] !== 'triggered'; // Don't re-trigger if already triggered

    if (shouldTriggerStep4Analysis) {
      console.log('[Workflow] Auto-triggering Step 4 analysis on navigation');
      setAnalysisStatuses(prev => ({ ...prev, 4: 'triggered' }));
      
      // Auto-trigger Step 4 analysis when user lands on the step
      setTimeout(async () => {
        // Double-check if not already ready from pre-fetch
        if (analysisStatuses[4] === 'ready' || analysisStatuses[4] === 'complete') {
          console.log('[Workflow] Step 4 already ready, skipping duplicate analysis');
          return;
        }
        
        setAnalysisStatuses(prev => ({ ...prev, 4: 'analyzing' }));
        try {
          await analyzeStep(4);
          setAnalysisStatuses(prev => ({ ...prev, 4: 'complete' }));
          console.log('[Workflow] Step 4 analysis completed successfully');
        } catch (error) {
          console.error('[Workflow] Step 4 analysis failed:', error);
          setAnalysisStatuses(prev => ({ ...prev, 4: 'idle' }));
        }
      }, 1500); // Delay to ensure Step 4 component is fully rendered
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
    // Reset analysis status to idle before starting new analysis
    setAnalysisStatuses(prev => ({ ...prev, [stepNumber]: 'idle' }));
    
    // Clear session storage for step 4 to allow re-fetch after analysis
    if (stepNumber === 4 && shareToken) {
      const sessionKey = `step4-init-${shareToken}`;
      sessionStorage.removeItem(sessionKey);
    }
    
    // Call the specific step analysis
    setTimeout(() => {
      setAnalysisStatuses(prev => ({ ...prev, [stepNumber]: 'analyzing' }));
      analyzeStep(stepNumber).then(() => {
        setAnalysisStatuses(prev => ({ ...prev, [stepNumber]: 'complete' }));
      }).catch((error) => {
        console.error(`Step ${stepNumber} analysis failed:`, error);
        setAnalysisStatuses(prev => ({ ...prev, [stepNumber]: 'idle' }));
      });
    }, 100);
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
    // Ensure error is converted to string for safe comparison
    const errorMessage = typeof error === 'string' ? error : 
                        error instanceof Error ? error.message : 
                        JSON.stringify(error);
    
    return (
      <div className="max-w-2xl mx-auto mt-8">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            {errorMessage.includes('not found') ? 
              'This shared analysis link was not found. Please check the URL or request a new link.' :
              errorMessage.includes('expired') ?
                'This shared analysis link has expired. Please request a new link.' :
                `Error loading analysis: ${errorMessage}`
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
              analysisStatus={analysisStatuses[4]}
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
        if (step6Loading) {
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
            workflowData={allWorkflowData || {}}
            onDataChange={(data: any) => handleStepDataChange(6, data)}
            onComplete={() => completeWorkflow()}
            onBack={previousStep}
            isCompleting={isCompleting}
          />
        );
      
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