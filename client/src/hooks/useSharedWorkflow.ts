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

  // Debug logging
  console.log('🔍 useSharedWorkflow hook initialized:', { shareToken, meetingId, isInitialized });

  // Determine API path based on whether we have shareToken or meetingId
  const apiPath = shareToken ? `/api/shared-workflow/${shareToken}` : `/api/shared-workflow/meeting/${meetingId}`;

  // Initialize workflow
  const initializeMutation = useMutation({
    mutationFn: async () => {
      console.log('🚀 Starting workflow initialization for:', { shareToken, meetingId });
      const response = await apiRequest(`${apiPath}/initialize`, {
        method: 'POST'
      });
      console.log('✅ Initialization response:', response);
      return response;
    },
    onSuccess: (data) => {
      console.log('✅ Workflow initialized successfully:', data);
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
      console.log('🔄 Fetching workflow state for:', { shareToken, meetingId });
      const response = await apiRequest(`${apiPath}/state`);
      console.log('✅ Workflow state response:', response);
      // Extract workflowState from the response structure
      return response.workflowState || response;
    },
    enabled: isInitialized,
    staleTime: 30000, // 30 seconds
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
      console.log(`🎉 Step ${stepNumber} AI analysis completed - refreshing workflow state for auto-trigger detection`);
      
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

  // Auto-initialize on mount
  useEffect(() => {
    console.log('🔄 Auto-initialization check:', { 
      shareToken: !!shareToken, 
      isInitialized, 
      isPending: initializeMutation.isPending 
    });
    
    if (shareToken && !isInitialized && !initializeMutation.isPending) {
      console.log('🚀 Triggering auto-initialization');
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
    isAnalyzing: aiAnalysisMutation.isPending,
    
    // Data management
    updateStepData,
    getStepData,
    
    // Navigation
    goToStep,
    nextStep,
    previousStep,
    
    // AI features
    analyzeStep,
    aiAnalysisResult: aiAnalysisMutation.data,
    
    // Completion
    markStepComplete: markCompleteMutation.mutate,
    completeWorkflow: completeWorkflowMutation.mutate,
    isCompleting: completeWorkflowMutation.isPending,
    
    // Error states
    error: initializeMutation.error || transitionMutation.error || aiAnalysisMutation.error,
  };
}