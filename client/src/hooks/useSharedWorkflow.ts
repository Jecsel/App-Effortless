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
  shareToken: string;
}

interface WorkflowData {
  step1?: Partial<PersonalProfile>;
  step2?: Partial<BusinessCore>;
  step3?: Partial<OperationalInsights>;
  step4?: Partial<RoleObjectives>;
}

export function useSharedWorkflow({ shareToken }: UseSharedWorkflowProps) {
  const [workflowData, setWorkflowData] = useState<WorkflowData>({});
  const [isInitialized, setIsInitialized] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Initialize workflow
  const initializeMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest(`/api/shared-workflow/${shareToken}/initialize`, {
        method: 'POST'
      });
      return response;
    },
    onSuccess: (data) => {
      setIsInitialized(true);
      console.log('✅ Workflow initialized:', data);
    },
    onError: (error: any) => {
      toast({
        title: "Initialization Failed",
        description: error.message || "Failed to initialize workflow",
        variant: "destructive"
      });
    }
  });

  // Get workflow state
  const { data: workflowState, isLoading: stateLoading, refetch: refetchState } = useQuery({
    queryKey: [`/api/shared-workflow/${shareToken}/state`],
    enabled: isInitialized,
    staleTime: 30000, // 30 seconds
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
        body: data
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
      toast({
        title: "AI Analysis Complete",
        description: `Step ${stepNumber} analysis completed with suggestions`
      });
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
  const analyzeStep = useCallback((stepNumber: number) => {
    aiAnalysisMutation.mutate(stepNumber);
  }, [aiAnalysisMutation]);

  // Initialize on mount
  useEffect(() => {
    if (!isInitialized) {
      initializeMutation.mutate();
    }
  }, [initializeMutation, isInitialized]);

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