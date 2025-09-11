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
      
      // Immediately refetch state after initialization
      setTimeout(() => refetchState(), 100);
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

  // Get workflow state
  const { data: workflowState, isLoading: stateLoading, error: stateError, refetch: refetchState } = useQuery({
    queryKey: [shareToken ? `/api/shared-workflow/${shareToken}/state` : `/api/shared-workflow/meeting/${meetingId}/state`],
    queryFn: async () => {
      const response = await apiRequest(`${apiPath}/state`);
      // Extract workflowState from the response structure
      return response.workflowState || response;
    },
    enabled: isInitialized,
    staleTime: 30000, // Cache for 30 seconds for better performance
    gcTime: 300000, // Keep in cache for 5 minutes
    retry: 3,
    refetchOnWindowFocus: false, // Prevent unnecessary refetches on window focus
  });

  // Transition to step
  const transitionMutation = useMutation({
    mutationFn: async (stepNumber: number) => {
      return apiRequest(`/api/shared-workflow/${shareToken}/step/${stepNumber}`, {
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
      return apiRequest(`/api/shared-workflow/${shareToken}/step/${stepNumber}`, {
        method: 'PATCH',
        data: data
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
      // Calling AI analysis API
      return apiRequest(`/api/shared-workflow/${shareToken}/step/${stepNumber}/analyze`, {
        method: 'POST'
      });
    },
    onSuccess: (data, stepNumber) => {
      // Invalidate all shared workflow queries to force fresh data
      queryClient.invalidateQueries({ 
        queryKey: [shareToken ? `/api/shared-workflow/${shareToken}` : `/api/shared-workflow/meeting/${meetingId}`] 
      });
      
      // Also invalidate the specific step data to ensure it refreshes
      queryClient.invalidateQueries({ 
        queryKey: [`/api/shared-workflow/${shareToken}/step/${stepNumber}`] 
      });
      
      // Force refetch the specific step data
      queryClient.refetchQueries({ 
        queryKey: [`/api/shared-workflow/${shareToken}/step/${stepNumber}`] 
      });
      
      toast({
        title: "AI Analysis Complete",
        description: `Step ${stepNumber} analysis completed with suggestions`
      });
      
      // Refresh workflow state to detect step completion for auto-triggers (reduced delay)
      setTimeout(() => {
        refetchState();
        // Also trigger a refetch of step data
        if (stepNumber === 5) {
          queryClient.refetchQueries({ 
            queryKey: [`/api/shared-workflow/${shareToken}/step/5`] 
          });
        }
      }, 200);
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
      return apiRequest(`/api/shared-workflow/${shareToken}/analyze-comprehensive`, {
        method: 'POST'
      });
    },
    onSuccess: (data) => {
      // Invalidate all shared workflow queries to force fresh data
      queryClient.invalidateQueries({ 
        queryKey: [shareToken ? `/api/shared-workflow/${shareToken}` : `/api/shared-workflow/meeting/${meetingId}`] 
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
      return apiRequest(`/api/shared-workflow/${shareToken}/step/${stepNumber}/complete`, {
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
      return apiRequest(`/api/shared-workflow/${shareToken}/complete`, {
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

  // Get step data
  const getStepData = useCallback(async (stepNumber: number) => {
    try {
      const data = await apiRequest(`/api/shared-workflow/${shareToken}/step/${stepNumber}/data`);
      return data.stepData;
    } catch (error) {
      // Failed to get step data
      return null;
    }
  }, [shareToken]);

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
          queryKey: [shareToken ? `/api/shared-workflow/${shareToken}/step/${stepNumber}` : `/api/shared-workflow/meeting/${meetingId}/step/${stepNumber}`] 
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
    if (shareToken && !isInitialized && !initializeMutation.isPending) {
      console.log('🚀 Starting parallel initialization for faster loading');
      initializeMutation.mutate();
      
      // Prefetch state data in parallel (don't wait for initialization to complete)
      // This reduces sequential loading time significantly
      setTimeout(() => {
        queryClient.prefetchQuery({
          queryKey: [`/api/shared-workflow/${shareToken}/state`],
          queryFn: async () => {
            const response = await apiRequest(`/api/shared-workflow/${shareToken}/state`);
            return response.workflowState || response;
          }
        });
      }, 50); // Small delay to ensure initialization starts first
    }
  }, [shareToken, isInitialized, initializeMutation]);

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
    markStepComplete: markCompleteMutation.mutate,
    completeWorkflow: completeWorkflowMutation.mutate,
    isCompleting: completeWorkflowMutation.isPending,
    
    // Error states
    error: initializeMutation.error || transitionMutation.error || aiAnalysisMutation.error,
  };
}