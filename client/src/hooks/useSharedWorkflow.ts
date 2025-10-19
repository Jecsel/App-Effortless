// Custom hook for managing 6-step shared analysis workflow
import { useState, useCallback, useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { 
  WorkflowState, 
  PersonalProfile, 
  BusinessCore, 
  OperationalInsights, 
  RoleObjectives 
} from '../../../shared/types/sharedAnalysisWorkflow';

interface UseSharedWorkflowProps {
  shareToken?: string;
  meetingId?: number;
}

interface WorkflowData {
  meetingId?: number;
  step1?: Partial<PersonalProfile>;
  step2?: Partial<BusinessCore>;
  step3?: Partial<OperationalInsights>;
  step4?: Partial<RoleObjectives>;
}

export function useSharedWorkflow({ shareToken, meetingId }: UseSharedWorkflowProps) {
  const [workflowData, setWorkflowData] = useState<WorkflowData>({});
  const [isInitialized, setIsInitialized] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  // Autosave with debouncing - using useRef to avoid closure issues
  const autosaveTimeouts = useRef<Record<number, NodeJS.Timeout>>({});
  const autosaveRetryTimeouts = useRef<Record<number, NodeJS.Timeout>>({});



  // Determine API path based on whether we have shareToken or meetingId
  const apiPath = shareToken ? `/api/shared-workflow/${shareToken}` : `/api/shared-workflow/meeting/${meetingId}`;

  // Initialize workflow
  const initializeMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest(`${apiPath}/initialize`, {
        method: 'POST'
      });
      return response;
    },
    onSuccess: (data) => {
      setIsInitialized(true);
      
      // Set meeting ID in workflow data if available
      if (data.meetingId || meetingId) {
        setWorkflowData(prev => ({
          ...prev,
          meetingId: data.meetingId || meetingId
        }));
      }
      
      // Immediately refetch state after initialization with no delay
      refetchState();
    },
    onError: (error: any) => {
      // Workflow initialization failed
      toast({
        title: "Initialization Failed",
        description: error.message || "Failed to initialize workflow",
        variant: "destructive"
      });
    }
  });

  // Get workflow state and submission data
  const { data: workflowResponse, isLoading: stateLoading, error: stateError, refetch: refetchState } = useQuery({
    queryKey: [shareToken ? `/api/shared-workflow/${shareToken}/state` : `/api/shared-workflow/meeting/${meetingId}/state`],
    queryFn: async () => {
      console.log('[useSharedWorkflow] Query starting - isInitialized:', isInitialized, 'apiPath:', apiPath);
      
      try {
        console.log('[useSharedWorkflow] Fetching state from:', `${apiPath}/state`);
        
        // Fetch directly with a longer timeout for large responses
        const res = await fetch(`${apiPath}/state`, {
          method: 'GET',
          headers: {
            'Accept': 'application/json'
          },
          credentials: 'include'
        });
        
        console.log('[useSharedWorkflow] Response status:', res.status, 'Content-Length:', res.headers.get('content-length'));
        
        if (!res.ok) {
          const errorText = await res.text();
          console.error('[useSharedWorkflow] Error response:', errorText);
          throw new Error(`Failed to fetch state: ${res.status}`);
        }
        
        const contentType = res.headers.get('content-type');
        if (!contentType?.includes('application/json')) {
          console.error('[useSharedWorkflow] Non-JSON response. Content-Type:', contentType);
          throw new Error('Invalid response format');
        }
        
        // Parse the JSON response
        const response = await res.json();
        
        // CRITICAL DEBUGGING - Log the actual response
        console.log('[useSharedWorkflow] RAW RESPONSE:', response);
        console.log('[useSharedWorkflow] Response JSON stringified:', JSON.stringify(response, null, 2));
        
        console.log('[useSharedWorkflow] State response parsed:', {
          hasResponse: !!response,
          responseType: typeof response,
          isArray: Array.isArray(response),
          hasWorkflowState: !!response?.workflowState,
          currentStep: response?.workflowState?.currentStep,
          hasSubmissionData: !!response?.submissionData,
          responseKeys: response ? Object.keys(response) : [],
          hasSuccess: 'success' in (response || {}),
          successValue: response?.success,
          // Check the actual structure
          workflowStateType: typeof response?.workflowState,
          workflowStateKeys: response?.workflowState ? Object.keys(response.workflowState) : [],
          // Debug nested properties
          workflowStateCurrentStep: response?.workflowState?.currentStep,
          workflowStateIsComplete: response?.workflowState?.isComplete,
          workflowStateStepCompletionStatus: response?.workflowState?.stepCompletionStatus
        });
        
        // If response doesn't have workflowState, log more details
        if (!response?.workflowState) {
          console.error('[useSharedWorkflow] CRITICAL: Response missing workflowState!');
          console.error('[useSharedWorkflow] Full response keys:', Object.keys(response || {}));
          
          // Check if response has success:false which might indicate an error
          if (response?.success === false) {
            console.error('[useSharedWorkflow] API returned success:false with message:', response?.message);
            throw new Error(response?.message || 'Failed to get workflow state');
          }
        }
        
        return response; // Return full response to access both workflowState and submissionData
      } catch (error) {
        console.error('[useSharedWorkflow] Error fetching state:', error);
        throw error;
      }
    },
    enabled: true, // TEMP: Always run query to debug issue (was: isInitialized)
    staleTime: 0, // Always consider data stale to ensure fresh data
    gcTime: 300000, // Keep in cache for 5 minutes
    retry: 3,
    refetchInterval: false, // Disable automatic refetching
    refetchOnWindowFocus: false // Disable refetch on window focus to prevent unexpected data changes
  });

  // DEBUG: Comprehensive logging of initialization and query flow
  useEffect(() => {
    console.log('[useSharedWorkflow] State Update:', {
      shareToken,
      isInitialized,
      isInitializing: initializeMutation.isPending,
      stateLoading,
      workflowResponseExists: !!workflowResponse,
      workflowResponse,
      queryEnabled: isInitialized, // This controls whether query runs
      queryKey: shareToken ? `/api/shared-workflow/${shareToken}/state` : `/api/shared-workflow/meeting/${meetingId}/state`
    });
  }, [shareToken, isInitialized, initializeMutation.isPending, stateLoading, workflowResponse, meetingId]);
  
  // Extract workflowState, submissionData, and ghlContactId from response
  const workflowState = workflowResponse?.workflowState;
  const submissionData = workflowResponse?.submissionData;
  const ghlContactId = workflowResponse?.ghlContactId;
  
  // DEBUG: Log extraction details
  console.log('[useSharedWorkflow] EXTRACTION DEBUG:', {
    workflowResponseExists: !!workflowResponse,
    workflowResponseType: typeof workflowResponse,
    workflowResponseKeys: workflowResponse ? Object.keys(workflowResponse) : 'response is null/undefined',
    extractedWorkflowState: workflowState,
    extractedSubmissionData: submissionData ? 'exists' : 'null/undefined',
    extractedGhlContactId: ghlContactId,
    // Direct property access test
    directWorkflowState: workflowResponse ? workflowResponse.workflowState : 'response is null',
    directSuccess: workflowResponse ? workflowResponse.success : 'response is null'
  });
  
  // Log the extracted values for debugging
  if (workflowResponse && !workflowState) {
    console.warn('[useSharedWorkflow] Response received but workflowState is missing:', {
      response: workflowResponse,
      workflowStateExtracted: workflowState,
      isInitialized,
      stateLoading,
      // Try different ways of accessing
      tryDirect: workflowResponse.workflowState,
      tryBracket: workflowResponse['workflowState'],
      responseStringified: JSON.stringify(workflowResponse).substring(0, 500)
    });
  }

  // Transition to step
  const transitionMutation = useMutation({
    mutationFn: async (stepNumber: number) => {
      return apiRequest(`${apiPath}/step/${stepNumber}`, {
        method: 'POST'
      });
    },
    onSuccess: () => {
      refetchState();
    },
    onError: (error: any) => {
      // Show user-friendly error message without redundant technical details
      const userMessage = error.message || "Unable to navigate to this step";
      
      toast({
        title: "Complete Previous Step",
        description: userMessage,
        variant: "destructive",
        duration: 6000, // Longer duration for helpful messages
      });
    }
  });

  // Retry autosave with exponential backoff
  const retryAutosave = useCallback((stepNumber: number, data: any, attemptNumber: number) => {
    const maxAttempts = 3;
    
    if (attemptNumber > maxAttempts) {
      console.error(`[Autosave] Maximum retry attempts (${maxAttempts}) reached for Step ${stepNumber}`);
      
      // Silently fail - don't show error toast to users
      // The retry logic will continue to work in the background
      return;
    }
    
    // Calculate exponential backoff delay: 1s, 2s, 4s
    const delay = Math.pow(2, attemptNumber - 1) * 1000;
    
    console.log(`[Autosave] Retrying Step ${stepNumber} save (attempt ${attemptNumber}/${maxAttempts}) in ${delay}ms`);
    
    const timeoutId = setTimeout(() => {
      // Retry the save
      apiRequest(`${apiPath}/step/${stepNumber}`, {
        method: 'PATCH',
        data: data
      })
      .then(() => {
        console.log(`[Autosave] Step ${stepNumber} saved successfully on retry attempt ${attemptNumber}`);
      })
      .catch((error) => {
        console.error(`[Autosave] Retry attempt ${attemptNumber} failed for Step ${stepNumber}:`, error);
        // Try again with next attempt
        retryAutosave(stepNumber, data, attemptNumber + 1);
      });
    }, delay);
    
    // Store timeout for cleanup
    if (!autosaveRetryTimeouts.current) {
      autosaveRetryTimeouts.current = {};
    }
    autosaveRetryTimeouts.current[stepNumber] = timeoutId;
  }, [apiPath]);
  
  // Autosave step data with retry logic
  const autosaveMutation = useMutation({
    mutationFn: async ({ stepNumber, data }: { stepNumber: number; data: any }) => {
      return apiRequest(`${apiPath}/step/${stepNumber}`, {
        method: 'PATCH',
        data: data
      });
    },
    onSuccess: (response, { stepNumber, data }) => {
      // Version tracking is now handled atomically by the server
      // No separate API call needed
      console.log(`[Autosave] Step ${stepNumber} saved successfully`);
    },
    onError: (error: any, variables) => {
      // Autosave failed - trigger retry with exponential backoff
      console.error(`[Autosave] Failed to save Step ${variables.stepNumber}:`, error);
      retryAutosave(variables.stepNumber, variables.data, 1);
    },
    retry: false // We'll handle retries manually
  });

  // AI analysis
  const aiAnalysisMutation = useMutation({
    mutationFn: async (stepNumber: number) => {
      // Calling AI analysis API with standardized format request
      return apiRequest(`${apiPath}/step/${stepNumber}/analyze?format=standardized`, {
        method: 'POST'
      });
    },
    onSuccess: (data, stepNumber) => {
      // Invalidate all shared workflow queries to force fresh data
      queryClient.invalidateQueries({ 
        queryKey: [apiPath] 
      });
      
      // Also invalidate the specific step data to ensure it refreshes
      queryClient.invalidateQueries({ 
        queryKey: [`${apiPath}/step/${stepNumber}`] 
      });
      
      // Force refetch the specific step data
      queryClient.refetchQueries({ 
        queryKey: [`${apiPath}/step/${stepNumber}`] 
      });
      
      toast({
        title: "AI Analysis Complete",
        description: `Step ${stepNumber} analysis completed with suggestions`
      });
      
      // Immediately refresh workflow state to detect step completion
      refetchState();
      // Also trigger immediate refetch of step data
      if (stepNumber === 5) {
        queryClient.refetchQueries({ 
          queryKey: [`${apiPath}/step/5`] 
        });
      }
    },
    onError: (error: any) => {
      toast({
        title: "AI Analysis Failed",
        description: error.message || "Failed to analyze transcript",
        variant: "destructive"
      });
    }
  });

  // Comprehensive AI analysis mutation
  const comprehensiveAnalysisMutation = useMutation({
    mutationFn: async () => {
      return apiRequest(`${apiPath}/analyze-comprehensive?format=standardized`, {
        method: 'POST'
      });
    },
    onSuccess: (data) => {
      // Invalidate all shared workflow queries to force fresh data
      queryClient.invalidateQueries({ 
        queryKey: [apiPath] 
      });
      
      toast({
        title: "Comprehensive Analysis Complete",
        description: "All form fields have been analyzed and populated with AI insights"
      });
      
      // Refresh workflow state after delay to ensure all fields are updated (reduced delay)
      setTimeout(() => refetchState(), 300);
    },
    onError: (error: any) => {
      toast({
        title: "Comprehensive Analysis Failed",
        description: error.message || "Failed to perform comprehensive analysis",
        variant: "destructive"
      });
    }
  });

  // Mark step complete
  const markCompleteMutation = useMutation({
    mutationFn: async (stepNumber: number) => {
      return apiRequest(`${apiPath}/step/${stepNumber}/complete`, {
        method: 'POST'
      });
    },
    onSuccess: () => {
      refetchState();
    }
  });

  // Complete workflow
  const completeWorkflowMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest(`${apiPath}/complete`, {
        method: 'POST'
      });
      console.log('[useSharedWorkflow] Complete workflow response:', response);
      return response;
    },
    onSuccess: (data) => {
      // Store the GHL contact ID if returned
      if (data.ghlContactId) {
        console.log('[useSharedWorkflow] Got GHL contact ID from completion:', data.ghlContactId);
        // The GHL contact ID will be available in the returned data for the caller to use
      }
      
      // Check if sync was successful
      if (data.syncStatus) {
        if (data.syncStatus.success) {
          toast({
            title: "Workflow Complete",
            description: `Thank you for completing your analysis! ${data.syncStatus.itemsAdded} tasks have been synced.`
          });
        } else {
          // Sync failed but workflow is still complete
          toast({
            title: "Workflow Complete",
            description: "Your analysis is complete. Note: Task synchronization encountered an issue but your data has been saved.",
            variant: "default"
          });
        }
      } else {
        // No sync status in response (backwards compatibility)
        toast({
          title: "Workflow Complete",
          description: "Thank you for completing your analysis!"
        });
      }
    },
    onError: (error: any) => {
      toast({
        title: "Failed to complete workflow",
        description: error.message || "An error occurred while completing the workflow",
        variant: "destructive"
      });
    }
  });

  // Get step data - with force refresh for Step 2
  const getStepData = useCallback(async (stepNumber: number) => {
    try {
      // For Step 2, always invalidate cache before fetching to ensure fresh data
      if (stepNumber === 2) {
        await queryClient.invalidateQueries({ 
          queryKey: [`${apiPath}/step/2/data`],
          exact: false
        });
      }
      
      // Add cache buster to URL to ensure fresh data
      const cacheBuster = stepNumber === 2 ? `?t=${Date.now()}` : '';
      const data = await apiRequest(`${apiPath}/step/${stepNumber}/data${cacheBuster}`);
      return data.stepData;
    } catch (error) {
      // Failed to get step data
      return null;
    }
  }, [apiPath, queryClient]);


  const autosaveStepData = useCallback((stepNumber: number, data: any, immediate?: boolean) => {
    // Clear existing timeout for this step
    if (autosaveTimeouts.current[stepNumber]) {
      clearTimeout(autosaveTimeouts.current[stepNumber]);
    }

    // For approval status changes (step 4), save immediately
    const delay = immediate || stepNumber === 4 ? 100 : 1000; // 100ms for immediate, 1s for normal

    // Set new timeout for autosave
    const timeout = setTimeout(() => {
      console.log(`[Autosave] Saving Step ${stepNumber} data...`, data);
      
      // Special logging for Step 4 to track objectives
      if (stepNumber === 4 && data.coreObjectives) {
        console.log(`[Autosave] Step 4 has ${data.coreObjectives.length} core objectives`);
        console.log(`[Autosave] Step 4 objectives:`, data.coreObjectives);
      }
      
      autosaveMutation.mutate({ stepNumber, data });
    }, delay);

    autosaveTimeouts.current[stepNumber] = timeout;
  }, [autosaveMutation]);

  // Update workflow data
  const updateStepData = useCallback((stepNumber: number, data: any) => {
    setWorkflowData(prev => ({
      ...prev,
      [`step${stepNumber}`]: data
    }));
    
    // Trigger autosave
    autosaveStepData(stepNumber, data);
  }, [autosaveStepData]);

  // Check upstream changes before navigating
  const checkUpstreamChanges = useCallback(async (stepNumber: number) => {
    try {
      const response = await apiRequest(`${apiPath}/check-step-version`, {
        method: 'POST',
        data: { stepNumber }
      });
      return response;
    } catch (error) {
      console.error('Failed to check upstream changes:', error);
      return { hasUpstreamChanges: false, upstreamSteps: [] };
    }
  }, [apiPath]);

  // Navigation helpers with upstream change detection
  const goToStep = useCallback(async (stepNumber: number) => {
    // Check for upstream changes before navigating
    const { hasUpstreamChanges, upstreamSteps } = await checkUpstreamChanges(stepNumber);
    
    if (hasUpstreamChanges && upstreamSteps.length > 0) {
      // Show user-friendly notification about upstream changes
      toast({
        title: "Upstream Changes Detected",
        description: `Step ${upstreamSteps.join(', ')} ${upstreamSteps.length > 1 ? 'have' : 'has'} been updated. Step ${stepNumber} will be re-analyzed with the latest information.`,
        duration: 4000,
      });
      
      // Invalidate the current step to trigger re-analysis
      try {
        await apiRequest(`${apiPath}/invalidate-step-version`, {
          method: 'POST',
          data: { stepNumber }
        });
        
        // Invalidate queries to force fresh data
        queryClient.invalidateQueries({ 
          queryKey: [`${apiPath}/step/${stepNumber}`] 
        });
      } catch (error) {
        console.error('Failed to invalidate step version:', error);
      }
    }
    
    // Proceed with normal step navigation
    transitionMutation.mutate(stepNumber);
  }, [transitionMutation, checkUpstreamChanges, apiPath, shareToken, meetingId, toast, queryClient]);

  const nextStep = useCallback(async () => {
    if (workflowState?.currentStep && workflowState.currentStep < 6) {
      // Mark current step as complete before moving to next step
      // (except for Step 6 which is just a thank you page)
      if (workflowState.currentStep < 6) {
        try {
          console.log(`[useSharedWorkflow] Marking Step ${workflowState.currentStep} as complete before moving to next step`);
          await markCompleteMutation.mutateAsync(workflowState.currentStep);
          console.log(`[useSharedWorkflow] Step ${workflowState.currentStep} marked complete successfully`);
        } catch (error) {
          console.error(`[useSharedWorkflow] Failed to mark Step ${workflowState.currentStep} as complete:`, error);
          // Continue with navigation even if marking complete fails
        }
      }
      
      // Now navigate to the next step
      goToStep(workflowState.currentStep + 1);
    }
  }, [workflowState, goToStep, markCompleteMutation]);

  const previousStep = useCallback(() => {
    if (workflowState?.currentStep && workflowState.currentStep > 1) {
      goToStep(workflowState.currentStep - 1);
    }
  }, [workflowState, goToStep]);

  // AI analysis helpers
  const analyzeStep = useCallback(async (stepNumber: number) => {
    return new Promise<void>((resolve, reject) => {
      aiAnalysisMutation.mutate(stepNumber, {
        onSuccess: () => resolve(),
        onError: (error) => reject(error)
      });
    });
  }, [aiAnalysisMutation]);

  const analyzeComprehensive = useCallback(async () => {
    return new Promise<void>((resolve, reject) => {
      comprehensiveAnalysisMutation.mutate(undefined, {
        onSuccess: () => resolve(),
        onError: (error) => reject(error)
      });
    });
  }, [comprehensiveAnalysisMutation]);

  // Auto-initialize on mount
  useEffect(() => {
    console.log('[useSharedWorkflow] Auto-init check:', {
      shareToken,
      meetingId,
      isInitialized,
      isPending: initializeMutation.isPending,
      shouldInitialize: (shareToken || meetingId) && !isInitialized && !initializeMutation.isPending
    });
    
    if ((shareToken || meetingId) && !isInitialized && !initializeMutation.isPending) {
      console.log('🚀 Starting parallel initialization for faster loading');
      initializeMutation.mutate();
      
      // Prefetch state data in parallel (don't wait for initialization to complete)
      // This reduces sequential loading time significantly
      setTimeout(() => {
        queryClient.prefetchQuery({
          queryKey: [`${apiPath}/state`],
          queryFn: async () => {
            const response = await apiRequest(`${apiPath}/state`);
            return response.workflowState || response;
          }
        });
      }, 50); // Small delay to ensure initialization starts first
    }
  }, [shareToken, meetingId, isInitialized, initializeMutation, apiPath, queryClient]);

  // Cleanup timeouts on unmount
  useEffect(() => {
    return () => {
      // Clear all pending autosave timeouts when unmounting
      Object.values(autosaveTimeouts.current).forEach(timeout => clearTimeout(timeout));
      // Clear retry timeouts as well
      if (autosaveRetryTimeouts.current) {
        Object.values(autosaveRetryTimeouts.current).forEach(timeout => clearTimeout(timeout));
      }
    };
  }, []);

  return {
    // State
    workflowState: workflowState as WorkflowState,
    workflowData,
    submissionData, // Include structured data like coreObjectives
    ghlContactId, // Include the GHL contact ID
    isInitialized,
    
    // Loading states
    isInitializing: initializeMutation.isPending,
    isStateLoading: stateLoading,
    isTransitioning: transitionMutation.isPending,
    isAutoSaving: autosaveMutation.isPending,
    isAnalyzing: aiAnalysisMutation.isPending || comprehensiveAnalysisMutation.isPending,
    
    // Data management
    updateStepData,
    getStepData,
    
    // Navigation
    goToStep,
    nextStep,
    previousStep,
    
    // AI features
    analyzeStep,
    analyzeComprehensive,
    aiAnalysisResult: aiAnalysisMutation.data,
    
    // Completion
    markStepComplete: markCompleteMutation.mutateAsync, // Use mutateAsync to return a promise for proper await handling
    completeWorkflow: completeWorkflowMutation.mutateAsync, // Use mutateAsync to return a promise
    isCompleting: completeWorkflowMutation.isPending,
    
    // Error states
    error: initializeMutation.error || transitionMutation.error || aiAnalysisMutation.error,
  };
}