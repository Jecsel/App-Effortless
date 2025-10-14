// Main 6-step shared analysis workflow component
import { useEffect, useState, useCallback, useRef, lazy, Suspense } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useParams } from 'wouter';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Loader2, AlertCircle, CheckCircle, Brain, FileText, Target, ListChecks } from 'lucide-react';
import { useSharedWorkflow } from '@/hooks/useSharedWorkflow';
import { useStepDataCache } from '@/hooks/useStepDataCache';
import { StepProgressIndicator } from './StepProgressIndicator';
import { AnalysisStatusIndicator, type AnalysisStatus } from './AnalysisStatusIndicator';
import { JobInviteModal } from '../job-invite/JobInviteModal';
import { AIMetadataDetailsModal } from './AIMetadataDetailsModal';
import { Step4VideoModal } from './Step4VideoModal';
import { Step5VideoModal } from './Step5VideoModal';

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
    1: 'idle',
    2: 'idle',
    3: 'idle', 
    4: 'idle',
    5: 'idle'
  });
  
  // Master loading state for Steps 1-3
  const [isAllStepsAnalyzing, setIsAllStepsAnalyzing] = useState(false);
  const [allStepsAnalysisComplete, setAllStepsAnalysisComplete] = useState(false);
  const [comprehensiveAnalysisStartTime, setComprehensiveAnalysisStartTime] = useState<Date | null>(null);
  const [pollingInterval, setPollingInterval] = useState<NodeJS.Timeout | null>(null);
  const [step4PreFetched, setStep4PreFetched] = useState(false);
  const [objectivesCompletionTimeout, setObjectivesCompletionTimeout] = useState<NodeJS.Timeout | null>(null);
  const [isJobInviteModalOpen, setIsJobInviteModalOpen] = useState(false);
  const [isStep1Loading, setIsStep1Loading] = useState(false);
  const [step1DonePolling, setStep1DonePolling] = useState(false);
  const [step1Error, setStep1Error] = useState<string | null>(null);
  const [isStep2Loading, setIsStep2Loading] = useState(false);
  const [step2DonePolling, setStep2DonePolling] = useState(false);
  
  // Step 4 Video Modal state
  const [showStep4VideoModal, setShowStep4VideoModal] = useState(false);
  const [step4VideoShown, setStep4VideoShown] = useState(false);
  
  // Step 5 Video Modal state
  const [showStep5VideoModal, setShowStep5VideoModal] = useState(false);
  const [step5VideoShown, setStep5VideoShown] = useState(false);
  
  // New state for enhanced metadata display and auto-trigger
  const [showMetadataModal, setShowMetadataModal] = useState(false);
  const [aiMetadata, setAiMetadata] = useState<any>(null);
  const [autoTriggerStatus, setAutoTriggerStatus] = useState<'idle' | 'checking' | 'triggered' | 'complete'>('idle');
  const [hasAutoTriggered, setHasAutoTriggered] = useState<Set<number>>(new Set());
  const [tabView, setTabView] = useState<'standard' | 'tabs'>('standard'); // For Steps 4-5 tab view
  // Step 6 no longer needs these state variables - it just shows a thank you message
  // const [allWorkflowData, setAllWorkflowData] = useState<any>(null);
  // const [step6Loading, setStep6Loading] = useState(false);
  // const [step6HasLoadedOnce, setStep6HasLoadedOnce] = useState(false);
  
  // Use caching for step data
  const { getCachedData, setCachedData, invalidateKey } = useStepDataCache();
  
  // Use ref for cancellation to ensure proper cleanup
  const step1CancelledRef = useRef(false);
  const step2CancelledRef = useRef(false);
  const step1AnalysisTriggeredRef = useRef(false); // Ref-based flag for exactly-once execution


  
  const {
    workflowState,
    workflowData,
    submissionData,
    ghlContactId,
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
  
  // Get query client for cache invalidation
  const queryClient = useQueryClient();
  
  // Helper to check if step is empty or incomplete (declare early for use in callbacks)
  const checkIfStepEmpty = (stepNumber: number, data: any): boolean => {
    if (!data) return true;
    
    switch (stepNumber) {
      case 1: // Personal Profile - consider empty if ANY required field is missing
        return !data.fullName || 
               !data.email || 
               !data.passions || 
               !data.personality || 
               !data.techComfortLevel || 
               !data.freeTime || 
               !data.currentReading;
      case 2: // Business Core
        return !data.website && 
               (!data.primaryClientTypes || data.primaryClientTypes.length === 0) &&
               (!data.coreCompanyValues || data.coreCompanyValues.length === 0);
      case 3: // Operational Insights
        return (!data.currentChallenges || data.currentChallenges.length === 0) &&
               (!data.goals12Months || 
                (typeof data.goals12Months === 'object' && 
                 (!data.goals12Months.transcriptGoals || data.goals12Months.transcriptGoals.length === 0)));
      default:
        return false;
    }
  };
  
  // Forward declare checkIfAllStepsComplete to use in startComprehensiveAnalysisPolling
  const checkIfAllStepsComplete = (step1Data: any, step2Data: any, step3Data: any): any => {
    // Check Step 1 completeness (all required fields + aiMetadata)
    const hasStep1Complete = step1Data && 
      step1Data.fullName && 
      step1Data.email && 
      step1Data.passions && 
      step1Data.personality &&
      step1Data.techComfortLevel &&
      step1Data.freeTime &&
      step1Data.currentReading &&
      step1Data.aiMetadata?.fullName &&
      step1Data.aiMetadata?.email &&
      step1Data.aiMetadata?.passions &&
      step1Data.aiMetadata?.personality &&
      step1Data.aiMetadata?.techComfortLevel &&
      step1Data.aiMetadata?.freeTime &&
      step1Data.aiMetadata?.currentReading;
    
    // Check Step 2 completeness
    const hasStep2Complete = step2Data && (
      step2Data.website ||
      (step2Data.primaryClientTypes?.length > 0) ||
      (step2Data.coreCompanyValues?.length > 0) ||
      (step2Data.currentSoftwareTools?.length > 0)
    );
    
    // Check Step 3 completeness 
    const hasStep3Complete = step3Data && (
      step3Data.currentChallenges?.length > 0 ||
      (step3Data.goals12Months && typeof step3Data.goals12Months === 'object' && 
       step3Data.goals12Months.transcriptGoals?.length > 0)
    );
    
    return {
      step1Complete: hasStep1Complete,
      step2Complete: hasStep2Complete,
      step3Complete: hasStep3Complete,
      allComplete: hasStep1Complete && hasStep2Complete && hasStep3Complete
    };
  };
  
  // Polling function to check when comprehensive analysis is complete (declare before use)
  const startComprehensiveAnalysisPolling = useCallback(() => {
    console.log('[Workflow] Starting comprehensive analysis polling');
    
    // Clear any existing polling interval
    if (pollingInterval) {
      clearInterval(pollingInterval);
    }
    
    const interval = setInterval(async () => {
      try {
        // Fetch latest data for ALL Steps 1-3
        const [step1Data, step2Data, step3Data] = await Promise.all([
          getStepData(1),
          getStepData(2),
          getStepData(3)
        ]);
        
        const completionStatus = checkIfAllStepsComplete(step1Data, step2Data, step3Data);
        
        if (completionStatus.allComplete) {
          console.log('[Workflow] Comprehensive analysis complete!', completionStatus);
          
          // Clear polling interval
          clearInterval(interval);
          setPollingInterval(null);
          
          // Update states
          setIsAllStepsAnalyzing(false);
          setAllStepsAnalysisComplete(true);
          setComprehensiveAnalysisStartTime(null);
          setIsStep1Loading(false);
          setStep1DonePolling(true);
          
          // Update analysis statuses
          setAnalysisStatuses({
            1: 'complete',
            2: 'complete',
            3: 'complete',
            4: 'idle',
            5: 'idle'
          });
          
          // Cache all data
          setCachedData(`step-${shareToken}-1`, step1Data, 120000);
          setCachedData(`step-${shareToken}-2`, step2Data, 120000);
          setCachedData(`step-${shareToken}-3`, step3Data, 120000);
          
          // Set current step data
          if (workflowState?.currentStep === 1) {
            setCurrentStepData(step1Data);
          } else if (workflowState?.currentStep === 2) {
            setCurrentStepData(step2Data);
          } else if (workflowState?.currentStep === 3) {
            setCurrentStepData(step3Data);
          }
        } else {
          console.log('[Workflow] Still analyzing...', completionStatus);
        }
      } catch (error) {
        console.error('[Workflow] Error during polling:', error);
      }
    }, 10000); // Poll every 10 seconds
    
    setPollingInterval(interval);
  }, [getStepData, setCachedData, shareToken, workflowState?.currentStep, pollingInterval]);
  
  // Cleanup polling interval on unmount
  useEffect(() => {
    return () => {
      if (pollingInterval) {
        clearInterval(pollingInterval);
      }
    };
  }, [pollingInterval]);
  
  // Auto-trigger analysis for empty fields (Steps 2-3 only, Step 1 handled in loadStepData)
  useEffect(() => {
    const checkAndTriggerAnalysis = async () => {
      if (!isInitialized || !workflowState || autoTriggerStatus !== 'idle') return;
      
      const currentStep = workflowState.currentStep;
      
      // Only auto-trigger for steps 2-3 (Step 1 handled in loadStepData for race condition prevention)
      if (currentStep >= 2 && currentStep <= 3 && !hasAutoTriggered.has(currentStep)) {
        setAutoTriggerStatus('checking');
        
        const data = await getStepData(currentStep);
        const isEmpty = checkIfStepEmpty(currentStep, data);
        
        if (isEmpty) {
          console.log(`[AutoTrigger] Step ${currentStep} is empty, triggering analysis...`);
          setAutoTriggerStatus('triggered');
          setHasAutoTriggered(prev => new Set(prev).add(currentStep));
          
          // Trigger comprehensive analysis for empty fields
          // Set master loading state for auto-triggered analysis
          setIsAllStepsAnalyzing(true);
          setAllStepsAnalysisComplete(false);
          setComprehensiveAnalysisStartTime(new Date());
          
          // Update status for all steps
          setAnalysisStatuses({
            1: 'analyzing',
            2: 'analyzing',
            3: 'analyzing',
            4: 'idle',
            5: 'idle'
          });
          
          analyzeComprehensive().then(() => {
            console.log('[AutoTrigger] Analysis triggered successfully');
            setAutoTriggerStatus('complete');
            // Start polling for completion
            startComprehensiveAnalysisPolling();
          }).catch(err => {
            console.error('[AutoTrigger] Analysis failed:', err);
            setAutoTriggerStatus('idle');
            setIsAllStepsAnalyzing(false);
            setComprehensiveAnalysisStartTime(null);
          });
        } else {
          setAutoTriggerStatus('idle');
        }
      }
    };
    
    checkAndTriggerAnalysis();
  }, [workflowState?.currentStep, isInitialized, autoTriggerStatus, hasAutoTriggered, getStepData, analyzeComprehensive]);
  
  // Removed duplicate checkIfStepEmpty - now declared at top of component
  
  // Removed duplicate startComprehensiveAnalysisPolling - now declared at top of component
  
  // Removed duplicate checkIfAllStepsComplete - now declared at top of component
  
  // Collect and structure AI metadata from submission data
  useEffect(() => {
    if (submissionData?.aiConfidenceScores) {
      const metadata = extractComprehensiveMetadata(submissionData);
      setAiMetadata(metadata);
    }
  }, [submissionData]);
  
  // Helper to extract comprehensive metadata
  const extractComprehensiveMetadata = (submission: any) => {
    if (!submission?.aiConfidenceScores) return null;
    
    const scores = submission.aiConfidenceScores;
    const metadata: any = {
      overallMetrics: {
        totalFields: 32, // Fixed count for all fields
        analyzedFields: 0,
        averageConfidence: 0,
        aiModel: scores.model || 'claude-3-5-sonnet-20241022',
        analysisTime: scores.analysisTime
      }
    };
    
    // Extract Step 1 metadata
    if (scores.fieldMetadata?.step1) {
      metadata.step1 = extractStepMetadata(scores.fieldMetadata.step1, 'Personal Profile');
      metadata.overallMetrics.analyzedFields += metadata.step1.fields.length;
    }
    
    // Extract Step 2 metadata
    if (scores.fieldMetadata?.step2) {
      metadata.step2 = extractStepMetadata(scores.fieldMetadata.step2, 'Business Core');
      metadata.overallMetrics.analyzedFields += metadata.step2.fields.length;
    }
    
    // Extract Step 3 metadata
    if (scores.fieldMetadata?.step3) {
      metadata.step3 = extractStepMetadata(scores.fieldMetadata.step3, 'Operational Insights');
      metadata.overallMetrics.analyzedFields += metadata.step3.fields.length;
    }
    
    // Calculate average confidence
    const allConfidences: number[] = [];
    ['step1', 'step2', 'step3'].forEach(step => {
      if (metadata[step]) {
        metadata[step].fields.forEach((field: any) => {
          if (field.confidence) allConfidences.push(field.confidence);
        });
      }
    });
    
    if (allConfidences.length > 0) {
      metadata.overallMetrics.averageConfidence = 
        allConfidences.reduce((sum, c) => sum + c, 0) / allConfidences.length;
    }
    
    return metadata;
  };
  
  // Helper to extract step metadata
  const extractStepMetadata = (stepData: any, stepName: string) => {
    const fields: any[] = [];
    let totalConfidence = 0;
    let confidenceCount = 0;
    
    Object.entries(stepData).forEach(([fieldName, fieldData]: [string, any]) => {
      if (fieldData && typeof fieldData === 'object') {
        const field = {
          fieldName,
          value: fieldData.value,
          confidence: fieldData.confidence || 0.7,
          model: fieldData.model || 'claude-3-5-sonnet-20241022',
          source: fieldData.source || 'transcript',
          sourceQuotes: fieldData.sourceQuotes || [],
          logicSummary: fieldData.logicSummary,
          details: fieldData.details
        };
        
        fields.push(field);
        if (field.confidence) {
          totalConfidence += field.confidence;
          confidenceCount++;
        }
      }
    });
    
    return {
      stepName,
      fields,
      completionPercentage: (fields.length / 11) * 100, // Approx 11 fields per step
      overallConfidence: confidenceCount > 0 ? totalConfidence / confidenceCount : 0.7
    };
  };



  // Load step data when step changes - with fixed Step 1 & 2 handling
  useEffect(() => {
    if (workflowState?.currentStep && isInitialized) {
      const loadStepData = async () => {
        const cacheKey = `step-${shareToken}-${workflowState.currentStep}`;
        
        // For Step 1, check if fields are empty and trigger AI analysis if needed
        if (workflowState.currentStep === 1) {
          console.log('[Workflow] Step 1 - checking for data and triggering analysis if needed');
          
          // Reset cancellation flag for this step
          step1CancelledRef.current = false;
          
          // Clear cache and set loading state
          invalidateKey(cacheKey);
          setIsStep1Loading(true);
          setStep1DonePolling(false);
          setStep1Error(null); // Clear any previous errors
          setCurrentStepData({}); // Clear any stale data
          
          // First, fetch initial data for ALL Steps 1-3 to check completeness
          const [initialStep1, initialStep2, initialStep3] = await Promise.all([
            getStepData(1),
            getStepData(2), 
            getStepData(3)
          ]);
          
          const completionStatus = checkIfAllStepsComplete(initialStep1, initialStep2, initialStep3);
          
          // If ANY step is incomplete, trigger master loading and comprehensive analysis
          if (!completionStatus.allComplete && !step1AnalysisTriggeredRef.current) {
            console.log('[Workflow] Steps 1-3 incomplete - triggering comprehensive AI analysis', completionStatus);
            step1AnalysisTriggeredRef.current = true;
            
            // Set master loading state - this ensures comprehensive loading screen shows
            setIsAllStepsAnalyzing(true);
            setAllStepsAnalysisComplete(false);
            
            // Update status for all steps
            setAnalysisStatuses({
              1: 'analyzing',
              2: 'analyzing',
              3: 'analyzing',
              4: 'idle',
              5: 'idle'
            });
            
            // Trigger comprehensive analysis for ALL Steps 1-3
            setComprehensiveAnalysisStartTime(new Date());
            analyzeComprehensive().then(() => {
              console.log('[Workflow] Steps 1-3 comprehensive AI analysis triggered successfully');
              // Start polling for completion
              startComprehensiveAnalysisPolling();
            }).catch(err => {
              console.error('[Workflow] Steps 1-3 AI analysis failed:', err);
              setStep1Error('Failed to analyze meeting transcript. Please try again.');
              setIsStep1Loading(false);
              setStep1DonePolling(true);
              setIsAllStepsAnalyzing(false);
              setComprehensiveAnalysisStartTime(null);
            });
          } else if (completionStatus.allComplete) {
            // All steps already complete - no need for master loading
            console.log('[Workflow] All Steps 1-3 already complete, no analysis needed');
            setCurrentStepData(initialStep1);
            setIsStep1Loading(false);
            setStep1DonePolling(true);
            setIsAllStepsAnalyzing(false);
            setAllStepsAnalysisComplete(true);
            
            // Cache all data
            setCachedData(`step-${shareToken}-1`, initialStep1, 120000);
            setCachedData(`step-${shareToken}-2`, initialStep2, 120000);
            setCachedData(`step-${shareToken}-3`, initialStep3, 120000);
            
            // Set analysis statuses to complete
            setAnalysisStatuses({
              1: 'complete',
              2: 'complete', 
              3: 'complete',
              4: 'idle',
              5: 'idle'
            });
            
            // Exit early - no need to poll
            return;
          }
          
          // Start polling for data completion
          let attempts = 0;
          const maxAttempts = 160; // 6-8 minutes of polling for complete data
          const getPollingInterval = (attempt: number) => {
            if (attempt === 0) return 0;     // First attempt: immediate
            if (attempt === 1) return 1000;  // Second: 1 second
            if (attempt < 10) return 2000;   // Next 8: 2 seconds
            if (attempt < 30) return 3000;   // Next 20: 3 seconds
            return 5000;                     // Remaining: 5 seconds (main interval for 6-8 min wait)
          };
          
          // Always poll to check for complete data, regardless of isAllStepsAnalyzing state
          // This ensures we wait for ALL Steps 1-3 to complete before showing forms
          while (attempts < maxAttempts && !step1CancelledRef.current) {
            const pollingInterval = getPollingInterval(attempts);
            if (pollingInterval > 0) {
              await new Promise(resolve => setTimeout(resolve, pollingInterval));
            }
            
            if (step1CancelledRef.current) break;
            
            // Force cache bypass for ALL Steps 1-3
            await queryClient.invalidateQueries({ 
              queryKey: [shareToken ? `/api/shared-workflow/${shareToken}/step/1/data` : `/api/shared-workflow/meeting/${meetingId}/step/1/data`] 
            });
            await queryClient.invalidateQueries({ 
              queryKey: [shareToken ? `/api/shared-workflow/${shareToken}/step/2/data` : `/api/shared-workflow/meeting/${meetingId}/step/2/data`] 
            });
            await queryClient.invalidateQueries({ 
              queryKey: [shareToken ? `/api/shared-workflow/${shareToken}/step/3/data` : `/api/shared-workflow/meeting/${meetingId}/step/3/data`] 
            });
            
            // Fetch data for ALL Steps 1-3 in parallel
            const [step1Data, step2Data, step3Data] = await Promise.all([
              getStepData(1),
              getStepData(2),
              getStepData(3)
            ]);
            
            if (step1CancelledRef.current) {
              console.log('[Workflow] Step 1 fetch cancelled');
              break;
            }
            
            // Check if ALL steps have complete data with aiMetadata
            const completionStatus = checkIfAllStepsComplete(step1Data, step2Data, step3Data);
              
            console.log(`[Master Loading] Polling attempt ${attempts + 1}/${maxAttempts}:`, {
              step1Complete: completionStatus.step1Complete,
              step2Complete: completionStatus.step2Complete,
              step3Complete: completionStatus.step3Complete,
              allComplete: completionStatus.allComplete,
              step1Fields: step1Data ? Object.keys(step1Data).length : 0,
              step2Arrays: step2Data ? [
                step2Data.primaryClientTypes?.length || 0,
                step2Data.coreCompanyValues?.length || 0,
                step2Data.currentSoftwareTools?.length || 0
              ] : [0, 0, 0],
              step3Fields: step3Data ? Object.keys(step3Data).length : 0
            });
              
            if (completionStatus.allComplete || attempts === maxAttempts - 1) {
              // ALL Steps 1-3 are complete or we've reached max wait time
              if (!step1CancelledRef.current) {
                console.log('[Master Loading] All Steps 1-3 analysis complete!');
                
                // Update states for all steps
                setAnalysisStatuses({
                  1: 'complete',
                  2: 'complete',
                  3: 'complete',
                  4: 'idle',
                  5: 'idle'
                });
                
                // Cache all step data
                setCachedData(`step-${shareToken}-1`, step1Data, 120000);
                setCachedData(`step-${shareToken}-2`, step2Data, 120000);
                setCachedData(`step-${shareToken}-3`, step3Data, 120000);
                
                // Set current step data based on which step we're on
                if (workflowState.currentStep === 1) {
                  setCurrentStepData(step1Data);
                } else if (workflowState.currentStep === 2) {
                  setCurrentStepData(step2Data);
                } else if (workflowState.currentStep === 3) {
                  setCurrentStepData(step3Data);
                }
                
                // Clear loading states
                setIsStep1Loading(false);
                setStep1DonePolling(true);
                setIsAllStepsAnalyzing(false);
                setAllStepsAnalysisComplete(true);
              }
              break;
            } else {
              // Continue polling - data not yet complete
              attempts++;
              console.log(`[Master Loading] Waiting for all steps to complete (${Math.round(attempts * 3 / 60)} minutes elapsed)...`);
            }
          }
          
          // Ensure loading states are cleared
          if (!step1CancelledRef.current) {
            setIsStep1Loading(false);
            setStep1DonePolling(true);
            console.log('[Workflow] Step 1 polling completed');
          }
        } else if (workflowState.currentStep === 2) {
          console.log('[Workflow] Step 2 - forcing fresh data fetch (bypassing cache)');
          
          // Reset cancellation flag for this step
          step2CancelledRef.current = false;
          
          // Even if we have existing data from background analysis, always fetch fresh to ensure we have latest
          // This prevents stale data issues when transitioning to Step 2
          
          // Always clear cache and force fresh fetch
          invalidateKey(cacheKey);
          setIsStep2Loading(true);
          setCurrentStepData({}); // Clear any stale data
          
          // Ultra-fast adaptive polling to get data instantly
          let attempts = 0;
          const maxAttempts = 12; // Reduced since we poll faster
          const getPollingInterval = (attempt: number) => {
            // Ultra-fast initial polling, then adaptive
            if (attempt === 0) return 0;     // First attempt: immediate (0ms)
            if (attempt === 1) return 100;   // Second: 100ms
            if (attempt === 2) return 200;   // Third: 200ms
            if (attempt < 5) return 500;     // Next 2: 500ms
            if (attempt < 8) return 1000;    // Next 3: 1 second
            return 1500;                     // Remaining: 1.5 seconds
          };
          
          // Check if Step 2 analysis was already completed in background
          if (analysisStatuses[2] === 'complete') {
            console.log('[Workflow] Step 2 - Analysis already complete, fetching immediately');
          }
          
          // Try immediate fetch first (0ms delay)
          // Force cache bypass before immediate fetch
          await queryClient.invalidateQueries({ 
            queryKey: [shareToken ? `/api/shared-workflow/${shareToken}/step/${workflowState.currentStep}/data` : `/api/shared-workflow/meeting/${meetingId}/step/${workflowState.currentStep}/data`] 
          });
          await queryClient.invalidateQueries({ 
            queryKey: [shareToken ? `/api/shared-workflow/${shareToken}/step/${workflowState.currentStep}` : `/api/shared-workflow/meeting/${meetingId}/step/${workflowState.currentStep}`] 
          });
          
          const immediateData = await getStepData(workflowState.currentStep);
          if (immediateData) {
            const hasImmediateData = 
              (immediateData.primaryClientTypes && immediateData.primaryClientTypes.length > 0) ||
              (immediateData.coreCompanyValues && immediateData.coreCompanyValues.length > 0) ||
              (immediateData.currentSoftwareTools && immediateData.currentSoftwareTools.length > 0);
            
            if (hasImmediateData || analysisStatuses[2] === 'complete') {
              // If we have data OR analysis is complete, use what we have
              console.log('[Workflow] Step 2 immediate fetch successful with data!', {
                hasImmediateData,
                analysisComplete: analysisStatuses[2] === 'complete'
              });
              setCurrentStepData(immediateData);
              setIsStep2Loading(false);
              setStep2DonePolling(true);
              setCachedData(cacheKey, immediateData, 120000);
              return;
            } else {
              // Set partial data immediately even if arrays are empty
              setCurrentStepData(immediateData);
            }
          }
          
          while (attempts < maxAttempts && !step2CancelledRef.current) {
            // Wait with ultra-fast adaptive interval
            const pollingInterval = getPollingInterval(attempts);
            if (pollingInterval > 0) {
              await new Promise(resolve => setTimeout(resolve, pollingInterval));
            }
            
            if (step2CancelledRef.current) break;
            
            // Force cache bypass by invalidating all related queries before fetch
            await queryClient.invalidateQueries({ 
              queryKey: [shareToken ? `/api/shared-workflow/${shareToken}/step/${workflowState.currentStep}/data` : `/api/shared-workflow/meeting/${meetingId}/step/${workflowState.currentStep}/data`] 
            });
            
            const data = await getStepData(workflowState.currentStep);
            
            if (step2CancelledRef.current) {
              console.log('[Workflow] Step 2 fetch cancelled');
              break;
            }
            
            if (data) {
              // Check if we have any populated arrays
              const hasData = 
                (data.primaryClientTypes && data.primaryClientTypes.length > 0) ||
                (data.coreCompanyValues && data.coreCompanyValues.length > 0) ||
                (data.currentSoftwareTools && data.currentSoftwareTools.length > 0);
              
              console.log(`[Workflow] Step 2 fetch attempt ${attempts + 1}:`, {
                hasClientTypes: data.primaryClientTypes?.length > 0,
                hasValues: data.coreCompanyValues?.length > 0, 
                hasTools: data.currentSoftwareTools?.length > 0,
                totalArrayItems: (data.primaryClientTypes?.length || 0) + (data.coreCompanyValues?.length || 0) + (data.currentSoftwareTools?.length || 0)
              });
              
              if (hasData || attempts === maxAttempts - 1) {
                // We have data or reached max attempts - use what we have
                if (!step2CancelledRef.current) {
                  setCurrentStepData(data);
                  setIsStep2Loading(false);
                  setStep2DonePolling(true);
                  // Cache the result for potential future use
                  setCachedData(cacheKey, data, 120000);
                  console.log('[Workflow] Step 2 data loaded successfully');
                }
                break;
              } else {
                // No complete data yet, but update UI with partial data
                if (data && !step2CancelledRef.current) {
                  setCurrentStepData(data); // Update UI immediately with partial data
                }
                attempts++;
                console.log(`[Workflow] Step 2 continuing ultra-fast polling (attempt ${attempts + 1}/${maxAttempts})`);
              }
            } else {
              // No data returned from API, stop trying
              console.log('[Workflow] Step 2 - no data returned from API, stopping polling');
              break;
            }
          }
          
          // Ensure loading states are always cleared on all exit paths
          if (!step2CancelledRef.current) {
            setIsStep2Loading(false);
            setStep2DonePolling(true);
            console.log('[Workflow] Step 2 polling completed');
          }
        } else {
          // For other steps, set cached data immediately if available
          const cachedData = getCachedData(cacheKey);
          if (cachedData) {
            // For Step 5 (Core Role Outcomes), merge in structured coreObjectives from submissionData even for cached data
            let enhancedCachedData = cachedData;
            if (workflowState.currentStep === 5 && submissionData?.coreObjectives) {
              enhancedCachedData = {
                ...cachedData,
                coreObjectives: submissionData.coreObjectives // Include structured Core Role Outcomes
              };
            }
            
            setCurrentStepData(enhancedCachedData);
          }
          
          // Always fetch fresh data immediately (parallel with cache)
          const data = await getStepData(workflowState.currentStep);
          if (data) {
            // For Step 5 (Core Role Outcomes), merge in structured coreObjectives from submissionData
            let enhancedData = data;
            if (workflowState.currentStep === 5 && submissionData?.coreObjectives) {
              enhancedData = {
                ...data,
                coreObjectives: submissionData.coreObjectives // Include structured Core Role Outcomes
              };
            }
            
            setCurrentStepData(enhancedData);
            // Cache for 2 minutes
            setCachedData(cacheKey, enhancedData, 120000);
          }
        }
      };
      
      loadStepData();
    }
    
    // Return cleanup function that sets cancellation flag
    return () => {
      if (workflowState?.currentStep === 1) {
        step1CancelledRef.current = true;
        console.log('[Workflow] Step 1 cleanup - cancelling any ongoing polling');
      } else if (workflowState?.currentStep === 2) {
        step2CancelledRef.current = true;
        console.log('[Workflow] Step 2 cleanup - cancelling any ongoing polling');
      }
    };
  }, [workflowState?.currentStep, isInitialized, getStepData, shareToken, getCachedData, setCachedData, invalidateKey, hasAutoTriggered, analyzeComprehensive, meetingId, queryClient]);

  // Entry effect for Step 1 & 2 - ensure clean state for loading
  useEffect(() => {
    if (workflowState?.currentStep === 1) {
      console.log('[Workflow] Step 1 ENTRY - preparing for data fetch and potential analysis');
      setStep1DonePolling(false);     // Reset polling completion flag
      step1AnalysisTriggeredRef.current = false; // Reset the analysis trigger flag
    } else if (workflowState?.currentStep === 2) {
      console.log('[Workflow] Step 2 ENTRY - preparing for fresh data fetch');
      setStep2DonePolling(false);     // Reset polling completion flag
    }
  }, [workflowState?.currentStep]);

  // Reset Step 1 & 2 polling states when leaving steps
  useEffect(() => {
    if (workflowState?.currentStep !== 1) {
      setIsStep1Loading(false);
      setStep1DonePolling(false);
    }
    if (workflowState?.currentStep !== 2) {
      setIsStep2Loading(false);
      setStep2DonePolling(false);
    }
  }, [workflowState?.currentStep]);

  // Note: Polling for Step 2 is now handled in the main data loading effect above
  // This ensures a smoother user experience with a persistent loading state

  // Refresh step data when analysis completes to ensure UI shows latest data
  useEffect(() => {
    const refreshStepData = async (stepNumber: number) => {
      const cacheKey = `step-${shareToken}-${stepNumber}`;
      
      // Invalidate the cache for this step
      invalidateKey(cacheKey);
      
      // Fetch fresh data from API
      const data = await getStepData(stepNumber);
      if (data) {
        // Update current step data if it's the current step
        if (workflowState?.currentStep === stepNumber) {
          setCurrentStepData(data);
        }
        // Update cache with fresh data
        setCachedData(cacheKey, data, 120000);
      }
    };
    
    // Check each step's analysis status and refresh when complete
    Object.entries(analysisStatuses).forEach(([step, status]) => {
      if (status === 'complete') {
        // Only refresh if we haven't already refreshed this step
        const stepNum = parseInt(step);
        const cacheKey = `step-${shareToken}-${stepNum}`;
        const cachedData = getCachedData(cacheKey);
        
        // Check if cached data is recent (less than 5 seconds old)
        // This prevents repeated refreshes
        const cacheAge = cachedData ? Date.now() - (cachedData._cacheTime || 0) : Infinity;
        if (cacheAge > 5000) {
          refreshStepData(stepNum);
        }
      }
    });
  }, [analysisStatuses, workflowState?.currentStep, shareToken, getStepData, invalidateKey, getCachedData, setCachedData]);

  // Step 6 no longer needs data loading - just shows thank you message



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

    console.log('[Workflow] Step 2 auto-trigger check:', {
      currentStep: workflowState?.currentStep,
      step1Complete: workflowState?.progress?.[0]?.isComplete,
      step2Complete: workflowState?.progress?.[1]?.isComplete,
      shouldTrigger: shouldTriggerStep2Analysis
    });

    if (shouldTriggerStep2Analysis) {
      // ENABLED - Progressive Step 2 analysis auto-trigger with improved timing
      setAnalysisStatuses(prev => ({ ...prev, 2: 'triggered' }));
      // Trigger Step 2 analysis in background so it's ready when user navigates
      setTimeout(async () => {
        setAnalysisStatuses(prev => ({ ...prev, 2: 'analyzing' }));
        try {
          console.log('[Workflow] Auto-triggering Step 2 Business Profile analysis after Step 1 completion');
          await analyzeStep(2);
          setAnalysisStatuses(prev => ({ ...prev, 2: 'complete' }));
          console.log('[Workflow] Step 2 analysis completed successfully in background');
          
          // Invalidate cache and refresh Step 2 data immediately
          const cacheKey = `step-${shareToken}-2`;
          invalidateKey(cacheKey);
          
          // Force React Query cache invalidation for Step 2 data
          await queryClient.invalidateQueries({ 
            queryKey: [shareToken ? `/api/shared-workflow/${shareToken}/step/2/data` : `/api/shared-workflow/meeting/${meetingId}/step/2/data`] 
          });
          await queryClient.invalidateQueries({ 
            queryKey: [shareToken ? `/api/shared-workflow/${shareToken}/step/2` : `/api/shared-workflow/meeting/${meetingId}/step/2`] 
          });
          
          // Wait a moment for database to be updated after analysis
          await new Promise(resolve => setTimeout(resolve, 500));
          
          const updatedData = await getStepData(2);
          if (updatedData) {
            // Update cache with fresh data
            setCachedData(cacheKey, updatedData, 120000);
            // Store Step 2 data in a dedicated state variable for immediate use when user navigates
            setCurrentStepData(updatedData);
            
            // Also force Step 2 to stop loading if it's already visible
            if (workflowState?.currentStep === 2) {
              setIsStep2Loading(false);
              setStep2DonePolling(true);
            }
            
            console.log('[Workflow] Step 2 data updated after analysis:', {
              hasClientTypes: updatedData.primaryClientTypes?.length > 0,
              hasValues: updatedData.coreCompanyValues?.length > 0,
              hasTools: updatedData.currentSoftwareTools?.length > 0
            });
          }
        } catch (error) {
          console.log('[Workflow] Step 2 background analysis failed, will retry when user navigates', error);
          setAnalysisStatuses(prev => ({ ...prev, 2: 'idle' }));
        }
      }, 3000); // 3 second delay to ensure Step 1 completion is fully processed and avoid rate limits
    }
  }, [workflowState?.progress?.[0]?.isComplete, workflowState?.progress?.[1]?.isComplete, workflowState?.currentStep, meetingId, isInitialized, isAnalyzing, analyzeStep, analysisStatuses, shareToken, invalidateKey, getStepData, setCachedData, workflowState]);

  // Check if Step 3 is already complete and set status accordingly
  useEffect(() => {
    if (workflowState?.progress?.[2]?.isComplete) {
      setAnalysisStatuses(prev => ({ ...prev, 3: 'complete' }));
    }
  }, [workflowState?.progress?.[2]?.isComplete]);

  // Auto-trigger Step 3 analysis when Step 2 completes and user navigates to Step 3
  useEffect(() => {
    // Check if current challenges is empty in the step data
    const hasCurrentChallenges = currentStepData?.currentChallenges && 
                                currentStepData.currentChallenges.length > 0;
    
    const shouldTriggerStep3Analysis = 
      workflowState?.currentStep === 3 && 
      workflowState?.progress?.[1]?.isComplete && 
      !hasCurrentChallenges && // Trigger if Current Challenges is empty
      meetingId && 
      isInitialized &&
      !isAnalyzing && // Don't trigger if already analyzing
      analysisStatuses[3] === 'idle'; // Only if not already triggered

    // Debug logging
    console.log('[Workflow] Step 3 auto-trigger check:', {
      currentStep: workflowState?.currentStep,
      step2Complete: workflowState?.progress?.[1]?.isComplete,
      hasCurrentChallenges,
      currentChallenges: currentStepData?.currentChallenges,
      meetingId,
      isInitialized,
      isAnalyzing,
      analysisStatus: analysisStatuses[3],
      shouldTrigger: shouldTriggerStep3Analysis
    });

    if (shouldTriggerStep3Analysis) {
      // ENABLED - Step 3 analysis auto-trigger
      console.log('[Workflow] Auto-triggering Step 3 Operational Insights analysis');
      setAnalysisStatuses(prev => ({ ...prev, 3: 'triggered' }));
      // Auto-trigger Step 3 analysis when user lands on the step after Step 2 completion
      setTimeout(async () => {
        setAnalysisStatuses(prev => ({ ...prev, 3: 'analyzing' }));
        try {
          console.log('[Workflow] Starting Step 3 AI analysis');
          await analyzeStep(3);
          setAnalysisStatuses(prev => ({ ...prev, 3: 'complete' }));
          console.log('[Workflow] Step 3 analysis completed successfully');
          
          // After AI analysis completes, fetch the updated step data
          try {
            const updatedData = await getStepData(3);
            if (updatedData) {
              setCurrentStepData(updatedData);
              console.log('[Workflow] Step 3 data refreshed after AI analysis:', updatedData);
            }
          } catch (error) {
            console.error('Failed to refresh Step 3 data after AI analysis:', error);
          }
        } catch (error) {
          console.error('[Workflow] Step 3 analysis failed:', error);
          setAnalysisStatuses(prev => ({ ...prev, 3: 'idle' }));
        }
      }, 1500); // Slightly longer delay to ensure Step 3 is fully rendered
    }
  }, [workflowState?.progress?.[1]?.isComplete, workflowState?.currentStep, meetingId, isInitialized, isAnalyzing, analyzeStep, analysisStatuses, currentStepData]);

  // Check if Step 4 is already complete and set status accordingly
  useEffect(() => {
    if (workflowState?.progress?.[3]?.isComplete) {
      setAnalysisStatuses(prev => ({ ...prev, 4: 'complete' }));
      setStep4PreFetched(true); // Mark as already handled
    }
  }, [workflowState?.progress?.[3]?.isComplete]);

  // DISABLED: Pre-fetch Step 4 analysis when Step 3 completes
  // This was causing errors because Step 4 requires Step 3 to have challenges filled in
  // Now Step 4 analysis will only trigger when user navigates to Step 4
  useEffect(() => {
    // Pre-fetching disabled to prevent premature Step 4 analysis
    // Step 4 requires Step 3 challenges to be filled first
    console.log('[Workflow] Step 4 pre-fetching disabled - will analyze when user navigates to Step 4');
  }, [workflowState?.progress?.[2]?.isComplete]);

  // Auto-trigger Step 4 analysis when user navigates to Step 4
  useEffect(() => {
    const shouldTriggerStep4Analysis = 
      workflowState?.currentStep === 4 && 
      workflowState?.progress?.[2]?.isComplete && 
      !workflowState?.progress?.[3]?.isComplete && // Only if Step 4 not already complete
      meetingId && 
      isInitialized &&
      !isAnalyzing && // Don't trigger if already analyzing
      analysisStatuses[4] !== 'complete' && // Don't re-trigger if complete
      analysisStatuses[4] !== 'analyzing' && // Don't re-trigger if analyzing
      analysisStatuses[4] !== 'triggered'; // Don't re-trigger if already triggered

    if (shouldTriggerStep4Analysis) {
      console.log('[Workflow] Checking Step 3 data before triggering Step 4 analysis');
      
      // First check if Step 3 has the required challenges filled in
      const checkStep3Data = async () => {
        try {
          const step3Data = await getStepData(3);
          const hasChallenges = step3Data?.currentChallenges && 
                                step3Data.currentChallenges.length > 0;
          
          if (!hasChallenges) {
            console.log('[Workflow] Step 3 missing challenges, skipping Step 4 analysis');
            setAnalysisStatuses(prev => ({ ...prev, 4: 'idle' }));
            return;
          }
          
          // Step 3 has challenges, proceed with Step 4 analysis
          console.log('[Workflow] Step 3 has challenges, triggering Step 4 analysis');
          setAnalysisStatuses(prev => ({ ...prev, 4: 'triggered' }));
          
          setTimeout(async () => {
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
        } catch (error) {
          console.error('[Workflow] Failed to check Step 3 data:', error);
          setAnalysisStatuses(prev => ({ ...prev, 4: 'idle' }));
        }
      };
      
      checkStep3Data();
    }
  }, [workflowState?.progress?.[2]?.isComplete, workflowState?.progress?.[3]?.isComplete, workflowState?.currentStep, meetingId, isInitialized, isAnalyzing, analyzeStep, analysisStatuses, getStepData]);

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
    // For Step 4, we need to merge data to preserve objectives when other fields change
    setCurrentStepData(prevData => {
      const mergedData = stepNumber === 4 ? { ...prevData, ...data } : data;
      
      // Debug logging for Step 4 to track objectives
      if (stepNumber === 4) {
        console.log('[Step 4 Data Change] Previous data:', prevData);
        console.log('[Step 4 Data Change] New data:', data);
        console.log('[Step 4 Data Change] Merged data:', mergedData);
        if (data.coreObjectives) {
          console.log('[Step 4 Data Change] Core objectives count:', data.coreObjectives.length);
          console.log('[Step 4 Data Change] Core objectives:', data.coreObjectives);
        }
      }
      
      // Update the workflow data with the merged data
      updateStepData(stepNumber, mergedData);
      return mergedData;
    });
  }, [updateStepData]);

  // Handle AI analysis
  const handleAiAnalyze = (stepNumber: number) => {
    console.log(`[Workflow] handleAiAnalyze called with stepNumber: ${stepNumber}`);
    
    // Reset analysis status to idle before starting new analysis
    setAnalysisStatuses(prev => ({ ...prev, [stepNumber]: 'idle' }));
    
    // Clear session storage for step 4 to allow re-fetch after analysis
    if (stepNumber === 4 && shareToken) {
      const sessionKey = `step4-init-${shareToken}`;
      sessionStorage.removeItem(sessionKey);
    }
    
    // Call the specific step analysis
    setTimeout(() => {
      console.log(`[Workflow] Triggering analyzeStep for step ${stepNumber}`);
      setAnalysisStatuses(prev => ({ ...prev, [stepNumber]: 'analyzing' }));
      analyzeStep(stepNumber).then(async () => {
        console.log(`[Workflow] Step ${stepNumber} analysis completed successfully`);
        setAnalysisStatuses(prev => ({ ...prev, [stepNumber]: 'complete' }));
        
        // After AI analysis completes, fetch the updated step data
        // This is critical for Step 3 to show the AI-generated challenges
        try {
          const updatedData = await getStepData(stepNumber);
          if (updatedData) {
            // Update the current step data to trigger re-render with new data
            setCurrentStepData(updatedData);
            console.log(`[Workflow] Step ${stepNumber} data refreshed after AI analysis:`, updatedData);
          }
        } catch (error) {
          console.error(`Failed to refresh step ${stepNumber} data after AI analysis:`, error);
        }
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

  // Render guard for Step 1 - compute aligned data source and loading state  
  const getStep1RenderState = () => {
    if (currentStep !== 1) return { shouldShowLoading: false, shouldShowForm: false, readyData: null, showError: false };
    
    // MASTER LOADING CHECK: If analyzing ALL Steps 1-3, show loading
    if (isAllStepsAnalyzing) {
      return { shouldShowLoading: true, shouldShowForm: false, readyData: null, showError: false };
    }
    
    const cacheKey = `step-${shareToken}-1`;
    const cached = getCachedData(cacheKey);
    
    // Check if current step data has populated fields
    const hasCurrentData = Boolean(currentStepData && (
      currentStepData.fullName ||
      currentStepData.email ||
      currentStepData.passions ||
      currentStepData.personality
    ));
    
    // Check if cached data has populated fields
    const hasCachedData = Boolean(cached && (
      cached.fullName ||
      cached.email ||
      cached.passions ||
      cached.personality
    ));
    
    // CRITICAL: Also check if aiMetadata is complete before showing form
    const hasCompleteAiMetadata = Boolean(
      currentStepData?.aiMetadata &&
      currentStepData.aiMetadata.passions &&
      currentStepData.aiMetadata.personality &&
      currentStepData.aiMetadata.techComfortLevel &&
      currentStepData.aiMetadata.freeTimeActivities &&
      currentStepData.aiMetadata.currentReading
    );
    
    // Check cached aiMetadata as fallback
    const hasCachedCompleteAiMetadata = Boolean(
      cached?.aiMetadata &&
      cached.aiMetadata.passions &&
      cached.aiMetadata.personality &&
      cached.aiMetadata.techComfortLevel &&
      cached.aiMetadata.freeTimeActivities &&
      cached.aiMetadata.currentReading
    );
    
    // Compute ready data - prioritize current, fallback to cache, then null
    const readyData = hasCurrentData ? currentStepData : hasCachedData ? cached : null;
    
    // Only consider data ready if BOTH basic data AND aiMetadata are complete
    const hasCompleteData = (hasCurrentData && hasCompleteAiMetadata) || 
                           (hasCachedData && hasCachedCompleteAiMetadata);
    
    // Show loading if we don't have complete data (including aiMetadata) and polling isn't complete
    const shouldShowLoading = !step1Error && (isStep1Loading || (!hasCompleteData && !step1DonePolling));
    const shouldShowForm = !shouldShowLoading && !step1Error;
    const showError = Boolean(step1Error);
    
    console.log('[Workflow] Step 1 render state:', {
      currentStep,
      hasCurrentData,
      hasCachedData,
      hasCompleteAiMetadata,
      hasCachedCompleteAiMetadata,
      hasCompleteData,
      readyData: !!readyData,
      isStep1Loading,
      step1DonePolling,
      shouldShowLoading,
      shouldShowForm,
      showError,
      error: step1Error,
      aiMetadataFields: currentStepData?.aiMetadata ? Object.keys(currentStepData.aiMetadata) : []
    });
    
    return { shouldShowLoading, shouldShowForm, readyData, showError };
  };

  // Render guard for Step 2 - compute aligned data source and loading state
  const getStep2RenderState = () => {
    if (currentStep !== 2) return { shouldShowLoading: false, shouldShowForm: false, readyData: null };
    
    // MASTER LOADING CHECK: If analyzing ALL Steps 1-3, show loading
    if (isAllStepsAnalyzing) {
      return { shouldShowLoading: true, shouldShowForm: false, readyData: null };
    }
    
    const cacheKey = `step-${shareToken}-2`;
    const cached = getCachedData(cacheKey);
    
    // Check if current step data has populated arrays  
    const hasCurrentArrays = Boolean(currentStepData && (
      (currentStepData.primaryClientTypes && currentStepData.primaryClientTypes.length > 0) ||
      (currentStepData.coreCompanyValues && currentStepData.coreCompanyValues.length > 0) ||
      (currentStepData.currentSoftwareTools && currentStepData.currentSoftwareTools.length > 0)
    ));
    
    // Check if cached data has populated arrays
    const hasCachedArrays = Boolean(cached && (
      (cached.primaryClientTypes && cached.primaryClientTypes.length > 0) ||
      (cached.coreCompanyValues && cached.coreCompanyValues.length > 0) ||
      (cached.currentSoftwareTools && cached.currentSoftwareTools.length > 0)
    ));
    
    // Compute ready data - prioritize current, fallback to cache, then null
    const readyData = hasCurrentArrays ? currentStepData : hasCachedArrays ? cached : null;
    
    // Show loading if we don't have data and polling isn't complete
    const shouldShowLoading = isStep2Loading || (!readyData && !step2DonePolling);
    const shouldShowForm = !shouldShowLoading;
    
    console.log('[Workflow] Step 2 render state:', {
      currentStep,
      hasCurrentArrays,
      hasCachedArrays,
      hasReadyData: !!readyData,
      isStep2Loading,
      step2DonePolling,
      shouldShowLoading,
      shouldShowForm,
      currentStepDataKeys: currentStepData ? Object.keys(currentStepData) : 'null',
      cachedDataKeys: cached ? Object.keys(cached) : 'null'
    });
    
    return { shouldShowLoading, shouldShowForm, readyData };
  };

  // Render guard for Step 3 - respect master loading state
  const getStep3RenderState = () => {
    if (currentStep !== 3) return { shouldShowLoading: false, shouldShowForm: false, readyData: null };
    
    // MASTER LOADING CHECK: If analyzing ALL Steps 1-3, show loading
    if (isAllStepsAnalyzing) {
      return { shouldShowLoading: true, shouldShowForm: false, readyData: null };
    }
    
    const cacheKey = `step-${shareToken}-3`;
    const cached = getCachedData(cacheKey);
    
    const hasCurrentData = Boolean(currentStepData && (
      currentStepData.currentChallenges ||
      currentStepData.goals12Months ||
      currentStepData.adminWork !== undefined ||
      currentStepData.clientWork !== undefined
    ));
    
    const hasCachedData = Boolean(cached && (
      cached.currentChallenges ||
      cached.goals12Months ||
      cached.adminWork !== undefined ||
      cached.clientWork !== undefined
    ));
    
    const readyData = hasCurrentData ? currentStepData : hasCachedData ? cached : null;
    const shouldShowLoading = !readyData;
    const shouldShowForm = !shouldShowLoading;
    
    return { shouldShowLoading, shouldShowForm, readyData };
  };

  // Helper function to handle Step 1 manual analysis trigger
  const handleStep1ManualAnalyze = useCallback(async () => {
    console.log('[Workflow] Manual Step 1 analysis triggered');
    setStep1Error(null);
    setIsStep1Loading(true);
    setStep1DonePolling(false);
    step1AnalysisTriggeredRef.current = false; // Reset to allow retrigger
    
    // Set master loading state for comprehensive analysis
    setIsAllStepsAnalyzing(true);
    setAllStepsAnalysisComplete(false);
    setComprehensiveAnalysisStartTime(new Date());
    
    // Update status for all steps
    setAnalysisStatuses({
      1: 'analyzing',
      2: 'analyzing',
      3: 'analyzing',
      4: 'idle',
      5: 'idle'
    });
    
    try {
      await analyzeComprehensive();
      console.log('[Workflow] Manual Step 1 analysis triggered successfully');
      // Start polling for completion
      startComprehensiveAnalysisPolling();
    } catch (err) {
      console.error('[Workflow] Manual Step 1 analysis failed:', err);
      setStep1Error('Failed to analyze meeting transcript. Please try again.');
      setIsStep1Loading(false);
      setStep1DonePolling(true);
      setIsAllStepsAnalyzing(false);
      setComprehensiveAnalysisStartTime(null);
    }
  }, [analyzeComprehensive, startComprehensiveAnalysisPolling]);

  const renderCurrentStep = () => {
    const commonProps = {
      shareToken,
      onNext: nextStep,
      onBack: previousStep,
      isLoading: isAnalyzing,
      aiSuggestions: aiAnalysisResult?.analysisResult,
    };

    // Master loading state: Block ALL form rendering during comprehensive analysis
    if (isAllStepsAnalyzing && currentStep >= 1 && currentStep <= 3) {
      const elapsedTime = comprehensiveAnalysisStartTime 
        ? Math.floor((Date.now() - comprehensiveAnalysisStartTime.getTime()) / 1000)
        : 0;
      const estimatedMinutes = 8; // 6-8 minutes typical
      const estimatedSeconds = estimatedMinutes * 60;
      const progress = Math.min((elapsedTime / estimatedSeconds) * 100, 95); // Cap at 95% until actually complete
      
      return (
        <div className="flex flex-col items-center justify-center py-16 space-y-6">
          <div className="relative">
            <div className="h-20 w-20 rounded-full border-4 border-blue-200 animate-pulse" />
            <Loader2 className="h-20 w-20 animate-spin text-blue-600 absolute inset-0" />
          </div>
          
          <div className="text-center space-y-3 max-w-md">
            <h3 className="text-lg font-semibold text-gray-900">
              Analyzing Your Meeting Transcript
            </h3>
            <p className="text-gray-600">
              We're extracting comprehensive insights from your meeting. This typically takes 6-8 minutes 
              as we analyze personal profiles, business information, and operational details.
            </p>
            
            <div className="space-y-2 mt-6">
              <div className="flex justify-between text-sm text-gray-500">
                <span>Progress</span>
                <span>{Math.round(progress)}%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div 
                  className="bg-blue-600 h-2 rounded-full transition-all duration-1000"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="text-xs text-gray-500 mt-2">
                {elapsedTime < 60 
                  ? `${elapsedTime} seconds elapsed`
                  : `${Math.floor(elapsedTime / 60)} minutes ${elapsedTime % 60} seconds elapsed`
                }
              </p>
            </div>
            
            <div className="grid grid-cols-3 gap-3 mt-6">
              <div className={`p-3 rounded-lg border ${
                analysisStatuses[1] === 'complete' ? 'bg-green-50 border-green-300' : 
                analysisStatuses[1] === 'analyzing' ? 'bg-blue-50 border-blue-300 animate-pulse' : 
                'bg-gray-50 border-gray-200'
              }`}>
                <p className="text-xs font-medium text-gray-700">Step 1</p>
                <p className="text-xs text-gray-500">Personal Profile</p>
              </div>
              <div className={`p-3 rounded-lg border ${
                analysisStatuses[2] === 'complete' ? 'bg-green-50 border-green-300' : 
                analysisStatuses[2] === 'analyzing' ? 'bg-blue-50 border-blue-300 animate-pulse' : 
                'bg-gray-50 border-gray-200'
              }`}>
                <p className="text-xs font-medium text-gray-700">Step 2</p>
                <p className="text-xs text-gray-500">Business Core</p>
              </div>
              <div className={`p-3 rounded-lg border ${
                analysisStatuses[3] === 'complete' ? 'bg-green-50 border-green-300' : 
                analysisStatuses[3] === 'analyzing' ? 'bg-blue-50 border-blue-300 animate-pulse' : 
                'bg-gray-50 border-gray-200'
              }`}>
                <p className="text-xs font-medium text-gray-700">Step 3</p>
                <p className="text-xs text-gray-500">Operational</p>
              </div>
            </div>
            
            <Alert className="mt-6">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                Please keep this page open. The form will appear automatically once analysis is complete.
              </AlertDescription>
            </Alert>
          </div>
        </div>
      );
    }

    switch (currentStep) {
      case 1:
        const step1RenderState = getStep1RenderState();
        
        // Show error state
        if (step1RenderState.showError) {
          return (
            <div className="flex flex-col items-center justify-center py-12 space-y-4">
              <Alert className="max-w-md">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription className="space-y-4">
                  <p>{step1Error}</p>
                  <Button 
                    onClick={handleStep1ManualAnalyze}
                    size="sm"
                    className="w-full"
                  >
                    Retry Analysis
                  </Button>
                </AlertDescription>
              </Alert>
            </div>
          );
        }
        
        // Show loading state while waiting for data
        if (step1RenderState.shouldShowLoading) {
          // Show comprehensive loading screen if master analysis is running
          if (isAllStepsAnalyzing) {
            return (
              <div className="flex flex-col items-center justify-center py-12 space-y-6">
                <div className="relative">
                  <Loader2 className="h-12 w-12 animate-spin text-blue-600" />
                  <div className="absolute -inset-4 bg-blue-100 rounded-full opacity-30 animate-pulse" />
                </div>
                <div className="text-center space-y-4 max-w-md">
                  <h3 className="text-lg font-semibold text-gray-800">
                    Comprehensive AI Analysis in Progress
                  </h3>
                  <p className="text-gray-600">
                    We're analyzing your entire meeting transcript to extract all personal, business, and operational information.
                  </p>
                  <div className="bg-blue-50 rounded-lg p-4 space-y-2">
                    <p className="text-sm font-medium text-blue-900">Currently analyzing:</p>
                    <ul className="text-sm text-blue-800 space-y-1">
                      <li className="flex items-center gap-2">
                        {analysisStatuses[1] === 'complete' ? (
                          <CheckCircle className="w-4 h-4 text-green-600" />
                        ) : (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        )}
                        Step 1: Personal Profile & Preferences
                      </li>
                      <li className="flex items-center gap-2">
                        {analysisStatuses[2] === 'complete' ? (
                          <CheckCircle className="w-4 h-4 text-green-600" />
                        ) : (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        )}
                        Step 2: Business Core Information
                      </li>
                      <li className="flex items-center gap-2">
                        {analysisStatuses[3] === 'complete' ? (
                          <CheckCircle className="w-4 h-4 text-green-600" />
                        ) : (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        )}
                        Step 3: Operational Insights
                      </li>
                    </ul>
                  </div>
                  <p className="text-gray-500 text-sm">
                    This comprehensive analysis takes 6-8 minutes to ensure accurate and complete data extraction.
                  </p>
                </div>
              </div>
            );
          }
          
          // Fallback loading for non-master analysis scenarios
          return (
            <div className="flex flex-col items-center justify-center py-12 space-y-4">
              <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
              <div className="text-center space-y-2">
                <p className="text-gray-700 font-medium">Loading personal profile...</p>
                <p className="text-gray-500 text-sm">Please wait while we prepare your data</p>
              </div>
            </div>
          );
        }
        
        // Only show form when we have data or polling is complete
        if (step1RenderState.shouldShowForm) {
          // Use readyData for both the form and key computation to ensure alignment
          const formData = step1RenderState.readyData || currentStepData || {};
          
          return (
            <div>
              <StepPersonalProfile
                {...commonProps}
                meetingId={workflowData?.meetingId}
                initialData={formData}
                standardizedData={submissionData?.standardizedAnalysis}
                submissionData={submissionData}
                onDataChange={(data) => handleStepDataChange(1, data)}
                onAiAnalyze={() => handleAiAnalyze(1)}
              />
              <AnalysisStatusIndicator 
                nextStepNumber={2} 
                status={analysisStatuses[2]} 
              />
            </div>
          );
        }
        
        // Fallback (shouldn't normally reach here)
        return null;
      
      case 2:
        const { shouldShowLoading, shouldShowForm, readyData } = getStep2RenderState();
        
        // Show loading state while waiting for data
        if (shouldShowLoading) {
          return (
            <div className="flex flex-col items-center justify-center py-12 space-y-4">
              <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
              <div className="text-center space-y-2">
                <p className="text-gray-700 font-medium">Analyzing your business information...</p>
                <p className="text-gray-500 text-sm">This may take up to 30 seconds as we extract data from your meeting</p>
              </div>
            </div>
          );
        }
        
        // Only show form when we have data or polling is complete
        if (shouldShowForm) {
          // Use readyData for both the form and key computation to ensure alignment
          const formData = readyData || currentStepData || {};
          
          // Create a unique key based on array lengths to force remount when data changes
          const arrayLengths = [
            formData?.primaryClientTypes?.length || 0,
            formData?.coreCompanyValues?.length || 0,
            formData?.currentSoftwareTools?.length || 0
          ].join('-');
          
          const formKey = `step2-${arrayLengths}`;
          
          return (
            <div>
              <StepBusinessCore
                key={formKey}
                {...commonProps}
                meetingId={workflowData?.meetingId}
                initialData={formData}
                standardizedData={submissionData?.standardizedAnalysis}
                submissionData={submissionData}
                onDataChange={(data) => handleStepDataChange(2, data)}
                onAiAnalyze={() => handleAiAnalyze(2)}
              />
              <AnalysisStatusIndicator 
                nextStepNumber={3} 
                status={analysisStatuses[3]} 
              />
            </div>
          );
        }
        
        // Fallback - should not reach here
        return null;
      
      case 3:
        const step3RenderState = getStep3RenderState();
        
        // Show loading state while waiting for data
        if (step3RenderState.shouldShowLoading) {
          return (
            <div className="flex flex-col items-center justify-center py-12 space-y-4">
              <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
              <div className="text-center space-y-2">
                <p className="text-gray-700 font-medium">Loading operational insights...</p>
                <p className="text-gray-500 text-sm">Please wait while we prepare your data</p>
              </div>
            </div>
          );
        }
        
        // Only show form when we have data
        if (step3RenderState.shouldShowForm) {
          const formData = step3RenderState.readyData || currentStepData || {};
          
          return (
            <div>
              <StepOperationalInsights
                {...commonProps}
                meetingId={workflowData?.meetingId}
                initialData={formData}
                standardizedData={submissionData?.standardizedAnalysis}
                submissionData={submissionData}
                onDataChange={(data) => handleStepDataChange(3, data)}
                onAiAnalyze={() => handleAiAnalyze(3)}
                isTransitioning={showStep4VideoModal}
                onNext={(e?: any) => {
                  // Show Step 4 video modal instead of directly navigating
                  console.log('[Workflow] Step 3 Next clicked - showing Step 4 video modal');
                  console.log('[DEBUG] Current step before:', currentStep);
                  console.log('[DEBUG] showStep4VideoModal before:', showStep4VideoModal);
                  
                  // Prevent default behavior if event exists
                  if (e && e.preventDefault) {
                    e.preventDefault();
                  }
                  
                  // Set the modal to open
                  setShowStep4VideoModal(true);
                  console.log('[DEBUG] Set showStep4VideoModal to true');
                  
                  // Important: Don't call nextStep() here - let the video modal handle navigation
                  // This ensures we stay on Step 3 while the video plays
                }}
              />
              <AnalysisStatusIndicator 
                nextStepNumber={4} 
                status={analysisStatuses[4]} 
              />
            </div>
          );
        }
        
        return null;
      
      case 4:
      case 5:
        // Show Steps 4 and 5 as tabs for better organization
        return (
          <div className="space-y-4">
            {/* Tab navigation for Steps 4-5 */}
            <Tabs value={`step${currentStep}`} onValueChange={(value) => {
              const stepNum = parseInt(value.replace('step', ''));
              if (stepNum === 4 || stepNum === 5) {
                goToStep(stepNum);
              }
            }}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="step4" className="flex items-center gap-2">
                  <Target className="w-4 h-4" />
                  Core Role Objectives
                  {workflowState.progress[3]?.isComplete && (
                    <CheckCircle className="w-4 h-4 text-green-500" />
                  )}
                </TabsTrigger>
                <TabsTrigger value="step5" className="flex items-center gap-2">
                  <ListChecks className="w-4 h-4" />
                  Key Tasks
                  {workflowState.progress[4]?.isComplete && (
                    <CheckCircle className="w-4 h-4 text-green-500" />
                  )}
                </TabsTrigger>
              </TabsList>
              
              <TabsContent value="step4" className="mt-4">
                <StepRoleObjectives
                  {...commonProps}
                  meetingId={workflowData?.meetingId}
                  initialData={currentStep === 4 ? currentStepData : {}}
                  onDataChange={(data) => handleStepDataChange(4, data)}
                  onAiAnalyze={() => handleAiAnalyze(4)}
                  analysisStatus={analysisStatuses[4]}
                  isInVideoContext={showStep4VideoModal}
                  onNext={() => {
                    // Show Step 5 video modal instead of directly navigating
                    setShowStep5VideoModal(true);
                  }}
                />
              </TabsContent>
              
              <TabsContent value="step5" className="mt-4">
                <StepKeyTasks
                  {...commonProps}
                  meetingId={workflowData?.meetingId}
                  initialData={currentStep === 5 ? currentStepData : {}}
                  onDataChange={(data) => handleStepDataChange(5, data)}
                  onAiAnalyze={() => handleAiAnalyze(5)}
                  isInVideoContext={showStep5VideoModal}
                />
              </TabsContent>
            </Tabs>
            
            {/* Analysis status for next step */}
            {currentStep === 5 && (
              <div className="mt-4">
                <Button 
                  onClick={nextStep}
                  className="w-full"
                  disabled={!workflowState.canProceed}
                >
                  Continue to Final Review
                </Button>
              </div>
            )}
          </div>
        );
      
      case 6:
        // Step 6 just shows a thank you message - no data loading needed
        return (
          <StepFinalReview
            shareToken={shareToken || ''}
            workflowData={{}} // No data needed - just pass empty object
            ghlContactId={ghlContactId} // Pass the GHL contact ID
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
          <div className="px-4">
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
            
            {/* AI Metadata and Auto-trigger Status */}
            <div className="flex items-center justify-between mt-4">
              {/* Auto-trigger status indicator */}
              <div className="flex items-center gap-3">
                {autoTriggerStatus === 'triggered' && (
                  <div className="flex items-center gap-2 text-sm text-blue-600">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Automatically analyzing empty fields...
                  </div>
                )}
                {autoTriggerStatus === 'complete' && (
                  <div className="flex items-center gap-2 text-sm text-green-600">
                    <CheckCircle className="w-4 h-4" />
                    Auto-analysis complete
                  </div>
                )}
              </div>
              
              {/* AI Metadata Button - show when we have metadata */}
              {aiMetadata && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowMetadataModal(true)}
                  className="flex items-center gap-2"
                >
                  <Brain className="w-4 h-4" />
                  View AI Analysis Details
                  <Badge variant="secondary" className="ml-1">
                    {aiMetadata?.overallMetrics?.analyzedFields || 0}/32 fields
                  </Badge>
                </Button>
              )}
            </div>
          </div>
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

      {/* AI Metadata Details Modal */}
      <AIMetadataDetailsModal
        isOpen={showMetadataModal}
        onClose={() => setShowMetadataModal(false)}
        metadata={aiMetadata}
        analysisProgress={isAnalyzing ? 50 : 100}
        analysisStage={isAnalyzing ? 'analyzing' : 'complete'}
        showProgressOnly={isAnalyzing && !aiMetadata}
      />
      
      {/* Job Invite Modal */}
      <JobInviteModal
        isOpen={isJobInviteModalOpen}
        onClose={() => setIsJobInviteModalOpen(false)}
        shareToken={shareToken || ''}
        workflowData={null} // Step 6 doesn't load data anymore
      />
      
      {/* Step 4 Video Modal - Core Role Objectives */}
      <Step4VideoModal
        isOpen={showStep4VideoModal}
        onClose={() => setShowStep4VideoModal(false)}
        shareToken={shareToken || ''}
        meetingId={meetingId}
        onAnalysisComplete={() => {
          console.log('Step 4 Core Role Objectives analysis complete');
          setAnalysisStatuses(prev => ({ ...prev, 4: 'complete' }));
        }}
        onVideoComplete={() => {
          console.log('Step 4 video complete');
        }}
        onContinue={() => {
          // Navigate to Step 4 after video and analysis complete
          console.log('[Workflow] Step 4 video modal Continue clicked');
          console.log('[DEBUG] Current step:', currentStep);
          setShowStep4VideoModal(false);
          setStep4VideoShown(true);
          
          // Only navigate if we're still on Step 3
          if (currentStep === 3) {
            console.log('[DEBUG] Navigating from Step 3 to Step 4');
            nextStep(); // Move to Step 4
          }
          
          // Note: Step 4 analysis is already handled by the video modal itself
        }}
      />
      
      {/* Step 5 Video Modal - Key Tasks */}
      <Step5VideoModal
        isOpen={showStep5VideoModal}
        onClose={() => setShowStep5VideoModal(false)}
        shareToken={shareToken || ''}
        meetingId={meetingId?.toString()}
        onAnalysisComplete={() => {
          console.log('Step 5 Key Tasks analysis complete');
          setAnalysisStatuses(prev => ({ ...prev, 5: 'complete' }));
        }}
        onVideoComplete={() => {
          console.log('Step 5 video complete');
        }}
        onContinue={() => {
          // Navigate to Step 5 after video and analysis complete
          console.log('[Workflow] Step 5 video modal Continue clicked');
          console.log('[DEBUG] Current step:', currentStep);
          setShowStep5VideoModal(false);
          setStep5VideoShown(true);
          
          // Only navigate if we're still on Step 4
          if (currentStep === 4) {
            console.log('[DEBUG] Navigating from Step 4 to Step 5');
            nextStep(); // Move to Step 5
          }
          
          // Note: Step 5 analysis is already handled by the video modal itself
        }}
      />
    </div>
  );
}