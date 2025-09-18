/**
 * Interactive V2 Workflow State Management Hook
 * 
 * Comprehensive state management hook for Interactive V2 workflow.
 * Handles navigation, validation, auto-save, and progress tracking.
 * Completely independent from V1 state management.
 */

import { useState, useCallback, useEffect, useMemo } from 'react';
import { useLocation } from 'wouter';
import { useToast } from '@/hooks/use-toast';
import {
  useWorkflowV2,
  useUpdateWorkflowStepV2,
  useCompleteWorkflowV2,
  useAutoSaveV2,
  useCreateWorkflowV2,
} from '../api';
import type {
  InteractiveV2WorkflowV2,
  WorkflowStateV2,
  WorkflowStepV2,
  PersonalProfileV2,
  BusinessCoreV2,
  OperationalInsightsV2,
  WorkflowNavigationV2,
  WorkflowProgressV2,
  WorkflowValidationResultV2,
} from '@shared/types/interactiveV2';
import {
  DEFAULT_WORKFLOW_V2,
  DEFAULT_WORKFLOW_STATE_V2,
  validateStepV2,
} from '@shared/types/interactiveV2';

// =============================================================================
// HOOK CONFIGURATION
// =============================================================================

interface UseInteractiveV2Options {
  workflowId?: string;
  currentStep?: WorkflowStepV2; // URL-driven current step
  autoSave?: boolean;
  autoSaveDelay?: number;
  enableNavigation?: boolean;
}

interface UseInteractiveV2Result {
  // Workflow Data
  workflow: InteractiveV2WorkflowV2;
  workflowState: WorkflowStateV2;
  progress: WorkflowProgressV2;

  // Loading States
  isLoading: boolean;
  isSaving: boolean;
  isAutoSaving: boolean;
  isCompleting: boolean;

  // Navigation
  navigation: WorkflowNavigationV2;
  currentStep: WorkflowStepV2;
  canNavigateNext: boolean;
  canNavigatePrevious: boolean;

  // Actions
  goToStep: (step: WorkflowStepV2) => void;
  goNext: () => void;
  goPrevious: () => void;
  updateStep: <T extends WorkflowStepV2>(
    step: T,
    data: T extends 'step1' ? PersonalProfileV2 : 
          T extends 'step2' ? BusinessCoreV2 : 
          T extends 'step3' ? OperationalInsightsV2 : 
          never
  ) => Promise<void>;
  completeWorkflow: () => Promise<void>;
  validateCurrentStep: () => WorkflowValidationResultV2;
  resetWorkflow: () => void;

  // Validation
  validation: WorkflowValidationResultV2 | null;
  isValid: boolean;
  hasErrors: boolean;
  
  // Auto-save
  lastSaved: string | null;
  isDirty: boolean;
  saveStatus: 'idle' | 'saving' | 'saved' | 'error';
}

// =============================================================================
// MAIN HOOK
// =============================================================================

export function useInteractiveV2({
  workflowId,
  currentStep: urlCurrentStep = 'step1',
  autoSave = true,
  autoSaveDelay = 2000,
  enableNavigation = true,
}: UseInteractiveV2Options = {}): UseInteractiveV2Result {
  const { toast } = useToast();
  const [, navigate] = useLocation();

  // Local state
  const [localWorkflow, setLocalWorkflow] = useState<InteractiveV2WorkflowV2>(DEFAULT_WORKFLOW_V2);
  const [localState, setLocalState] = useState<WorkflowStateV2>(DEFAULT_WORKFLOW_STATE_V2);
  const [validation, setValidation] = useState<WorkflowValidationResultV2 | null>(null);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [isDirty, setIsDirty] = useState(false);

  // API hooks
  const { data: workflowData, isLoading: isLoadingWorkflow } = useWorkflowV2(
    workflowId || '',
    !!workflowId
  );
  const createWorkflowMutation = useCreateWorkflowV2();
  const updateStepMutation = useUpdateWorkflowStepV2();
  const completeWorkflowMutation = useCompleteWorkflowV2();
  const autoSaveMutation = useAutoSaveV2();

  // Derived state
  const workflow = workflowData?.workflow || localWorkflow;
  const workflowState = workflowData?.state || localState;
  const isLoading = isLoadingWorkflow || createWorkflowMutation.isPending;
  const isSaving = updateStepMutation.isPending;
  const isAutoSaving = autoSaveMutation.isPending;
  const isCompleting = completeWorkflowMutation.isPending;

  // URL-driven current step (URL is source of truth)
  const currentStep = urlCurrentStep;

  // =============================================================================
  // SYNC WORKFLOW STATE WITH URL
  // =============================================================================
  
  // Sync workflowState.currentStep with URL-driven currentStep when it changes
  useEffect(() => {
    if (currentStep && workflowState.currentStep !== currentStep) {
      setLocalState(prev => ({
        ...prev,
        currentStep: currentStep,
      }));
    }
  }, [currentStep, workflowState.currentStep]);

  // =============================================================================
  // PROGRESS CALCULATION
  // =============================================================================

  const progress = useMemo((): WorkflowProgressV2 => {
    const stepOrder: WorkflowStepV2[] = ['step1', 'step2', 'step3'];
    const currentStepIndex = stepOrder.indexOf(currentStep);
    const completedCount = workflowState.completedSteps.length;
    
    return {
      totalSteps: 3,
      currentStepNumber: Math.max(1, currentStepIndex + 1),
      completionPercentage: Math.round((completedCount / 3) * 100),
      estimatedTimeRemaining: Math.max(0, (3 - completedCount) * 5), // 5 minutes per step
      stepLabels: {
        step1: 'Personal Profile',
        step2: 'Business Core',
        step3: 'Operational Insights',
        review: 'Review',
        complete: 'Complete',
      },
    };
  }, [currentStep, workflowState.completedSteps]);

  // =============================================================================
  // NAVIGATION LOGIC
  // =============================================================================

  const navigation = useMemo((): WorkflowNavigationV2 => {
    const stepOrder: WorkflowStepV2[] = ['step1', 'step2', 'step3', 'review', 'complete'];
    const currentIndex = stepOrder.indexOf(currentStep);

    const canNavigateToStep = (targetStep: WorkflowStepV2): boolean => {
      if (!enableNavigation) return false;
      
      const targetIndex = stepOrder.indexOf(targetStep);
      const isCompleted = workflowState.completedSteps.includes(targetStep);
      const isPrevious = targetIndex < currentIndex;
      
      // Can navigate to completed steps or previous steps
      return isCompleted || isPrevious || targetIndex === currentIndex;
    };

    const canNavigateNext = (): boolean => {
      return currentIndex < stepOrder.length - 1 && !workflowState.hasErrors;
    };

    const canNavigatePrevious = (): boolean => {
      return currentIndex > 0;
    };

    const getNextStep = (): WorkflowStepV2 | null => {
      return canNavigateNext() ? stepOrder[currentIndex + 1] : null;
    };

    const getPreviousStep = (): WorkflowStepV2 | null => {
      return canNavigatePrevious() ? stepOrder[currentIndex - 1] : null;
    };

    return {
      canNavigateToStep,
      canNavigateNext,
      canNavigatePrevious,
      getNextStep,
      getPreviousStep,
    };
  }, [currentStep, workflowState.completedSteps, workflowState.hasErrors, enableNavigation]);

  // =============================================================================
  // VALIDATION
  // =============================================================================

  const validateCurrentStep = useCallback((): WorkflowValidationResultV2 => {
    let stepData: PersonalProfileV2 | BusinessCoreV2 | OperationalInsightsV2;

    switch (currentStep) {
      case 'step1':
        stepData = workflow.step1;
        break;
      case 'step2':
        stepData = workflow.step2;
        break;
      case 'step3':
        stepData = workflow.step3;
        break;
      default:
        return {
          isValid: true,
          step: currentStep,
          errors: {},
          warnings: {},
        };
    }

    const validationResult = validateStepV2(currentStep, stepData);
    setValidation(validationResult);
    return validationResult;
  }, [workflow, currentStep]);

  // =============================================================================
  // NAVIGATION ACTIONS
  // =============================================================================

  // Helper function to convert step key to step number
  const getStepNumber = useCallback((step: WorkflowStepV2): string => {
    switch (step) {
      case 'step1': return '1';
      case 'step2': return '2';
      case 'step3': return '3';
      case 'review': return 'review';
      case 'complete': return 'complete';
      default: return '1';
    }
  }, []);

  const goToStep = useCallback((step: WorkflowStepV2) => {
    if (!navigation.canNavigateToStep(step)) {
      toast({
        title: 'Navigation Restricted',
        description: 'Please complete the current step before proceeding.',
        variant: 'destructive',
      });
      return;
    }

    setLocalState(prev => ({
      ...prev,
      currentStep: step,
    }));

    if (enableNavigation && workflowId) {
      const stepNumber = getStepNumber(step);
      navigate(`/interactive-v2/${workflowId}/step/${stepNumber}`);
    }
  }, [navigation, toast, enableNavigation, workflowId, navigate, getStepNumber]);

  const goNext = useCallback(() => {
    const nextStep = navigation.getNextStep();
    if (nextStep) {
      goToStep(nextStep);
    }
  }, [navigation, goToStep]);

  const goPrevious = useCallback(() => {
    const previousStep = navigation.getPreviousStep();
    if (previousStep) {
      goToStep(previousStep);
    }
  }, [navigation, goToStep]);

  // =============================================================================
  // DATA UPDATE ACTIONS
  // =============================================================================

  const updateStep = useCallback(async <T extends WorkflowStepV2>(
    step: T,
    data: T extends 'step1' ? PersonalProfileV2 : 
          T extends 'step2' ? BusinessCoreV2 : 
          T extends 'step3' ? OperationalInsightsV2 : 
          never
  ): Promise<void> => {
    try {
      setSaveStatus('saving');
      setIsDirty(true);

      // Update local state immediately for better UX
      setLocalWorkflow(prev => ({
        ...prev,
        [step]: data,
      }));

      if (workflowId) {
        await updateStepMutation.mutateAsync({
          workflowId,
          step,
          data,
          validate: true,
        });

        // Mark step as completed
        setLocalState(prev => ({
          ...prev,
          completedSteps: prev.completedSteps.includes(step) 
            ? prev.completedSteps 
            : [...prev.completedSteps, step],
          lastSaved: new Date().toISOString(),
          isDirty: false,
        }));

        setSaveStatus('saved');
        setIsDirty(false);

        toast({
          title: 'Progress Saved',
          description: 'Your changes have been saved successfully.',
        });
      }
    } catch (error) {
      setSaveStatus('error');
      toast({
        title: 'Save Failed',
        description: 'Failed to save your progress. Please try again.',
        variant: 'destructive',
      });
      throw error;
    }
  }, [workflowId, updateStepMutation, toast]);

  // =============================================================================
  // WORKFLOW COMPLETION
  // =============================================================================

  const completeWorkflow = useCallback(async (): Promise<void> => {
    if (!workflowId) return;

    try {
      await completeWorkflowMutation.mutateAsync({
        workflowId,
      });

      setLocalState(prev => ({
        ...prev,
        currentStep: 'complete',
      }));

      toast({
        title: 'Workflow Complete!',
        description: 'Your Interactive V2 workflow has been completed successfully.',
      });

      if (enableNavigation) {
        navigate(`/interactive-v2/${workflowId}/step/complete`);
      }
    } catch (error) {
      toast({
        title: 'Completion Failed',
        description: 'Failed to complete the workflow. Please try again.',
        variant: 'destructive',
      });
      throw error;
    }
  }, [workflowId, completeWorkflowMutation, toast, enableNavigation, navigate]);

  // =============================================================================
  // RESET WORKFLOW
  // =============================================================================

  const resetWorkflow = useCallback(() => {
    setLocalWorkflow(DEFAULT_WORKFLOW_V2);
    setLocalState(DEFAULT_WORKFLOW_STATE_V2);
    setValidation(null);
    setSaveStatus('idle');
    setIsDirty(false);
  }, []);

  // =============================================================================
  // AUTO-SAVE EFFECT
  // =============================================================================

  useEffect(() => {
    if (!autoSave || !workflowId || !isDirty) return;

    const timeoutId = setTimeout(async () => {
      try {
        const currentStepData = workflow[workflowState.currentStep as keyof InteractiveV2WorkflowV2];
        if (currentStepData) {
          await autoSaveMutation.mutateAsync({
            workflowId,
            step: workflowState.currentStep,
            data: currentStepData,
            debounceMs: autoSaveDelay,
          });
          
          setIsDirty(false);
          setLocalState(prev => ({
            ...prev,
            lastSaved: new Date().toISOString(),
          }));
        }
      } catch (error) {
        console.warn('Auto-save failed:', error);
      }
    }, autoSaveDelay);

    return () => clearTimeout(timeoutId);
  }, [autoSave, workflowId, isDirty, workflow, workflowState.currentStep, autoSaveDelay, autoSaveMutation]);

  // =============================================================================
  // RETURN HOOK RESULT
  // =============================================================================

  return {
    // Workflow Data
    workflow,
    workflowState,
    progress,

    // Loading States
    isLoading,
    isSaving,
    isAutoSaving,
    isCompleting,

    // Navigation
    navigation,
    currentStep: currentStep,
    canNavigateNext: navigation.canNavigateNext(),
    canNavigatePrevious: navigation.canNavigatePrevious(),

    // Actions
    goToStep,
    goNext,
    goPrevious,
    updateStep,
    completeWorkflow,
    validateCurrentStep,
    resetWorkflow,

    // Validation
    validation,
    isValid: validation?.isValid ?? true,
    hasErrors: workflowState.hasErrors,

    // Auto-save
    lastSaved: workflowState.lastSaved,
    isDirty,
    saveStatus,
  };
}

// =============================================================================
// EXPORT UTILITY HOOKS
// =============================================================================

/**
 * Hook to get workflow step data by step name
 */
export function useWorkflowStepDataV2(
  workflowId: string,
  step: WorkflowStepV2
): PersonalProfileV2 | BusinessCoreV2 | OperationalInsightsV2 {
  const { workflow } = useInteractiveV2({ workflowId });
  return workflow[step as keyof typeof workflow] as PersonalProfileV2 | BusinessCoreV2 | OperationalInsightsV2;
}

/**
 * Hook for read-only access to workflow progress
 */
export function useWorkflowProgressV2(workflowId?: string) {
  const { progress, workflowState } = useInteractiveV2({ 
    workflowId, 
    autoSave: false, 
    enableNavigation: false 
  });
  
  return {
    progress,
    currentStep: workflowState.currentStep,
    completedSteps: workflowState.completedSteps,
  };
}