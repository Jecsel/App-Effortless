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
      console.error('❌ Workflow initialization failed:', error);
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
    staleTime: 0, // Force fresh data every time - was causing caching issues
    gcTime: 0, // Don't cache at all for shared workflow state (cacheTime renamed to gcTime in v5)
    retry: 3,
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
      toast({
        title: "Navigation Failed",
        description: error.message || "Failed to navigate to step",
        variant: "destructive"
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
    onError: (error: any) => {
      console.error('Autosave failed:', error);
    }
  });

  // AI analysis
  const aiAnalysisMutation = useMutation({
    mutationFn: async (stepNumber: number) => {
      return apiRequest(`/api/shared-workflow/${shareToken}/step/${stepNumber}/analyze`, {
        method: 'POST'
      });
    },
    onSuccess: (data, stepNumber) => {
      // Invalidate all shared workflow queries to force fresh data
      queryClient.invalidateQueries({ 
        queryKey: [shareToken ? `/api/shared-workflow/${shareToken}` : `/api/shared-workflow/meeting/${meetingId}`] 
      });
      
      toast({
        title: "AI Analysis Complete",
        description: `Step ${stepNumber} analysis completed with suggestions`
      });
      
      // Refresh workflow state to detect step completion for auto-triggers
      setTimeout(() => refetchState(), 500);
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
      
      // Also invalidate specific step data queries
      for (let step = 1; step <= 4; step++) {
        queryClient.invalidateQueries({ 
          queryKey: [shareToken ? `/api/shared-workflow/${shareToken}/step/${step}/data` : `/api/shared-workflow/meeting/${meetingId}/step/${step}/data`] 
        });
      }
      
      toast({
        title: "Comprehensive Analysis Complete", 
        description: "All form fields have been analyzed and populated with AI insights"
      });
      
      // Refresh workflow state and refetch all step data after delay
      setTimeout(() => {
        refetchState();
        // Force refetch of all step data
        for (let step = 1; step <= 4; step++) {
          queryClient.refetchQueries({ 
            queryKey: [shareToken ? `/api/shared-workflow/${shareToken}/step/${step}/data` : `/api/shared-workflow/meeting/${meetingId}/step/${step}/data`] 
          });
        }
      }, 1000);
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
      console.error(`Failed to get step ${stepNumber} data:`, error);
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

  // Navigation helpers
  const goToStep = useCallback((stepNumber: number) => {
    transitionMutation.mutate(stepNumber);
  }, [transitionMutation]);

  const nextStep = useCallback(() => {
    if (workflowState?.currentStep && workflowState.currentStep < 5) {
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
      initializeMutation.mutate();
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