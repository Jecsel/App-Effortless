// Custom hook for managing 6-step shared analysis workflow
import { useState, useCallback, useEffect } from 'react';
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
  const [cachedAllStepsData, setCachedAllStepsData] = useState<Record<number, any>>({});
  const [isLoadingAllSteps, setIsLoadingAllSteps] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();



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
      const response = await apiRequest(`${apiPath}/state`);
      return response; // Return full response to access both workflowState and submissionData
    },
    enabled: isInitialized,
    staleTime: 0, // Always consider data stale to ensure fresh data
    gcTime: 300000, // Keep in cache for 5 minutes
    retry: 3,
    refetchInterval: false, // Disable automatic refetching
    refetchOnWindowFocus: false // Disable refetch on window focus to prevent unexpected data changes
  });

  // Extract workflowState and submissionData from response
  const workflowState = workflowResponse?.workflowState;
  const submissionData = workflowResponse?.submissionData;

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

  // Autosave step data
  const autosaveMutation = useMutation({
    mutationFn: async ({ stepNumber, data }: { stepNumber: number; data: any }) => {
      // For Step 3, ensure numeric fields are actually numbers
      let processedData = data;
      if (stepNumber === 3) {
        processedData = { ...data };
        
        // Convert timeAllocation values to numbers
        if (data.timeAllocation) {
          processedData.timeAllocation = {
            adminWork: Number(data.timeAllocation.adminWork) || 0,
            clientWork: Number(data.timeAllocation.clientWork) || 0,
            businessDevelopment: Number(data.timeAllocation.businessDevelopment) || 0,
            other: Number(data.timeAllocation.other) || 0
          };
        }
        
        // Convert teamStructure.totalEmployees to number
        if (data.teamStructure && data.teamStructure.totalEmployees !== undefined) {
          processedData.teamStructure = {
            ...data.teamStructure,
            totalEmployees: Number(data.teamStructure.totalEmployees) || 0
          };
        }
      }
      
      return apiRequest(`${apiPath}/step/${stepNumber}`, {
        method: 'PATCH',
        data: processedData
      });
    },
    onSuccess: (response, { stepNumber, data }) => {
      // Version tracking is now handled atomically by the server
      // No separate API call needed
    },
    onError: (error: any) => {
      // Autosave failed
    }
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
      return apiRequest(`${apiPath}/complete`, {
        method: 'POST'
      });
    },
    onSuccess: () => {
      toast({
        title: "Workflow Complete",
        description: "Thank you for completing your analysis!"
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

  // Load all workflow steps data at once with caching
  const loadAllStepsData = useCallback(async (forceRefresh = false) => {
    // Return cached data if available and not forcing refresh
    if (!forceRefresh && Object.keys(cachedAllStepsData).length >= 4) {
      console.log('🚀 Returning cached workflow data');
      return cachedAllStepsData;
    }
    
    // If already loading, wait for the current load to complete
    if (isLoadingAllSteps) {
      console.log('⏳ Waiting for current load to complete');
      return new Promise((resolve) => {
        const checkInterval = setInterval(() => {
          if (!isLoadingAllSteps) {
            clearInterval(checkInterval);
            resolve(cachedAllStepsData);
          }
        }, 100);
      });
    }
    
    setIsLoadingAllSteps(true);
    console.log('🚀 Loading all workflow steps in parallel');
    
    try {
      // Load all steps in parallel for maximum performance
      const [step1Data, step2Data, step3Data, step4Data] = await Promise.all([
        apiRequest(`${apiPath}/step/1/data`, { method: 'GET' }).catch(err => ({ stepData: null, error: err })),
        apiRequest(`${apiPath}/step/2/data`, { method: 'GET' }).catch(err => ({ stepData: null, error: err })),
        apiRequest(`${apiPath}/step/3/data`, { method: 'GET' }).catch(err => ({ stepData: null, error: err })),
        apiRequest(`${apiPath}/step/4/data`, { method: 'GET' }).catch(err => ({ stepData: null, error: err }))
      ]);
      
      const allData = {
        1: step1Data, // Return full response including aiMetadata
        2: step2Data, // Return full response including aiMetadata
        3: step3Data, // Return full response including aiMetadata
        4: step4Data  // Return full response including aiMetadata
      };
      
      // Cache the data
      setCachedAllStepsData(allData);
      setIsLoadingAllSteps(false);
      
      console.log('✅ All workflow steps loaded successfully');
      return allData;
    } catch (error) {
      console.error('❌ Failed to load all workflow steps:', error);
      setIsLoadingAllSteps(false);
      return cachedAllStepsData; // Return existing cache on error
    }
  }, [apiPath, cachedAllStepsData, isLoadingAllSteps]);

  // Prefetch all steps data when workflow initializes
  useEffect(() => {
    if (isInitialized && !Object.keys(cachedAllStepsData).length) {
      // Prefetch all steps data in the background
      loadAllStepsData().catch(err => {
        console.error('Failed to prefetch workflow data:', err);
      });
    }
  }, [isInitialized, loadAllStepsData, cachedAllStepsData]);

  // Autosave with debouncing
  const [autosaveTimeouts, setAutosaveTimeouts] = useState<Record<number, NodeJS.Timeout>>({});

  const autosaveStepData = useCallback((stepNumber: number, data: any) => {
    // Clear existing timeout for this step
    if (autosaveTimeouts[stepNumber]) {
      clearTimeout(autosaveTimeouts[stepNumber]);
    }

    // Set new timeout for autosave
    const timeout = setTimeout(() => {
      autosaveMutation.mutate({ stepNumber, data });
    }, 1000); // 1 second debounce

    setAutosaveTimeouts(prev => ({
      ...prev,
      [stepNumber]: timeout
    }));
  }, [autosaveMutation, autosaveTimeouts]);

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

  const nextStep = useCallback(() => {
    if (workflowState?.currentStep && workflowState.currentStep < 6) {
      goToStep(workflowState.currentStep + 1);
    }
  }, [workflowState, goToStep]);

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
      Object.values(autosaveTimeouts).forEach(timeout => clearTimeout(timeout));
    };
  }, [autosaveTimeouts]);

  return {
    // State
    workflowState: workflowState as WorkflowState,
    workflowData,
    submissionData, // Include structured data like coreObjectives
    isInitialized,
    
    // Loading states
    isInitializing: initializeMutation.isPending,
    isStateLoading: stateLoading,
    isTransitioning: transitionMutation.isPending,
    isAutoSaving: autosaveMutation.isPending,
    isAnalyzing: aiAnalysisMutation.isPending || comprehensiveAnalysisMutation.isPending,
    isLoadingAllSteps, // New loading state for parallel data fetch
    
    // Data management
    updateStepData,
    getStepData,
    loadAllStepsData, // New function for parallel data loading with caching
    cachedAllStepsData, // Expose cached data
    
    // Navigation
    goToStep,
    nextStep,
    previousStep,
    
    // AI features
    analyzeStep,
    analyzeComprehensive,
    aiAnalysisResult: aiAnalysisMutation.data,
    
    // Completion
    markStepComplete: markCompleteMutation.mutate,
    completeWorkflow: completeWorkflowMutation.mutate,
    isCompleting: completeWorkflowMutation.isPending,
    
    // Error states
    error: initializeMutation.error || transitionMutation.error || aiAnalysisMutation.error,
  };
}