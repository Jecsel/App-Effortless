/**
 * Interactive V2 API Helpers and Endpoint Definitions
 * 
 * React Query helpers and API endpoints for Interactive V2 workflow.
 * All functions use V2-specific query keys and types.
 * Completely independent from V1 API functions.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryClient, apiRequest } from '@/lib/queryClient';
import type {
  InteractiveV2WorkflowV2,
  WorkflowStateV2,
  WorkflowStepV2,
  PersonalProfileV2,
  BusinessCoreV2,
  OperationalInsightsV2,
  CreateWorkflowRequestV2,
  CreateWorkflowResponseV2,
  UpdateWorkflowStepRequestV2,
  UpdateWorkflowStepResponseV2,
  GetWorkflowResponseV2,
  CompleteWorkflowRequestV2,
  CompleteWorkflowResponseV2,
  ApiResponseV2,
  AutoSaveRequestV2,
  AutoSaveResponseV2
} from '@shared/types/interactiveV2';

// =============================================================================
// API ENDPOINTS
// =============================================================================

const API_BASE = '/api/v2/interactive';

export const ENDPOINTS = {
  CREATE_WORKFLOW: `${API_BASE}/workflow`,
  GET_WORKFLOW: (workflowId: string) => `${API_BASE}/workflow/${workflowId}`,
  UPDATE_STEP: (workflowId: string) => `${API_BASE}/workflow/${workflowId}/step`,
  COMPLETE_WORKFLOW: (workflowId: string) => `${API_BASE}/workflow/${workflowId}/complete`,
  AUTO_SAVE: (workflowId: string) => `${API_BASE}/workflow/${workflowId}/auto-save`,
  VALIDATE_STEP: `${API_BASE}/validate`,
} as const;

// =============================================================================
// QUERY KEYS
// =============================================================================

export const QUERY_KEYS = {
  v2Interactive: ['/api/v2/interactive'] as const,
  workflow: (workflowId: string) => ['/api/v2/interactive/workflow', workflowId] as const,
  workflowStep: (workflowId: string, step: WorkflowStepV2) => 
    ['/api/v2/interactive/workflow', workflowId, 'step', step] as const,
  validation: (workflowId: string) => ['/api/v2/interactive/validation', workflowId] as const,
  autoSave: (workflowId: string) => ['/api/v2/interactive/auto-save', workflowId] as const,
} as const;


// =============================================================================
// WORKFLOW QUERIES
// =============================================================================

/**
 * Create a new Interactive V2 workflow
 */
export function useCreateWorkflowV2() {
  return useMutation({
    mutationFn: async (request: CreateWorkflowRequestV2): Promise<CreateWorkflowResponseV2> => {
      return await apiRequest(
        ENDPOINTS.CREATE_WORKFLOW,
        {
          method: 'POST',
          data: request,
        }
      );
    },
    onSuccess: (data) => {
      // Cache the new workflow
      queryClient.setQueryData(
        QUERY_KEYS.workflow(data.workflowId),
        {
          workflow: data.workflow,
          state: data.state,
          progress: {
            totalSteps: 3,
            currentStepNumber: 1,
            completionPercentage: 0,
            estimatedTimeRemaining: 15,
            stepLabels: {
              step1: 'Personal Profile',
              step2: 'Business Core',
              step3: 'Operational Insights',
              review: 'Review',
              complete: 'Complete'
            }
          },
          lastModified: new Date().toISOString()
        }
      );
    },
  });
}

/**
 * Get an existing Interactive V2 workflow
 */
export function useWorkflowV2(workflowId: string, enabled = true) {
  return useQuery<GetWorkflowResponseV2>({
    queryKey: QUERY_KEYS.workflow(workflowId),
    enabled: enabled && !!workflowId,
    staleTime: 30000, // Consider data fresh for 30 seconds
    gcTime: 300000, // Keep in cache for 5 minutes
  });
}

/**
 * Update a workflow step
 */
export function useUpdateWorkflowStepV2() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (request: UpdateWorkflowStepRequestV2): Promise<UpdateWorkflowStepResponseV2> => {
      return await apiRequest(
        ENDPOINTS.UPDATE_STEP(request.workflowId),
        {
          method: 'PATCH',
          data: request,
        }
      );
    },
    onSuccess: (data, variables) => {
      // Update the workflow cache
      queryClient.setQueryData(
        QUERY_KEYS.workflow(variables.workflowId),
        (old: GetWorkflowResponseV2 | undefined) => {
          if (!old) return old;
          return {
            ...old,
            workflow: data.workflow,
            state: data.state,
            lastModified: new Date().toISOString()
          };
        }
      );

      // Invalidate related queries
      queryClient.invalidateQueries({
        queryKey: ['/api/v2/interactive/workflow', variables.workflowId, 'step']
      });
    },
  });
}

/**
 * Complete the workflow
 */
export function useCompleteWorkflowV2() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (request: CompleteWorkflowRequestV2): Promise<CompleteWorkflowResponseV2> => {
      return await apiRequest(
        ENDPOINTS.COMPLETE_WORKFLOW(request.workflowId),
        {
          method: 'POST',
          data: request,
        }
      );
    },
    onSuccess: (data, variables) => {
      // Update the workflow cache
      queryClient.setQueryData(
        QUERY_KEYS.workflow(variables.workflowId),
        (old: GetWorkflowResponseV2 | undefined) => {
          if (!old) return old;
          return {
            ...old,
            workflow: data.workflow,
            state: data.state,
            lastModified: new Date().toISOString()
          };
        }
      );

      // Invalidate all related queries
      queryClient.invalidateQueries({
        queryKey: ['/api/v2/interactive']
      });
    },
  });
}

// =============================================================================
// AUTO-SAVE FUNCTIONALITY
// =============================================================================

/**
 * Auto-save workflow data
 */
export function useAutoSaveV2() {
  return useMutation({
    mutationFn: async (request: AutoSaveRequestV2): Promise<AutoSaveResponseV2> => {
      return await apiRequest(
        ENDPOINTS.AUTO_SAVE(request.workflowId),
        {
          method: 'POST',
          data: request,
        }
      );
    },
    // Don't show loading states for auto-save
    onMutate: () => {
      // Optimistically update timestamp
      return { timestamp: new Date().toISOString() };
    },
  });
}

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

/**
 * Clear all Interactive V2 cache data
 */
export function clearInteractiveV2Cache(): void {
  queryClient.invalidateQueries({
    queryKey: ['/api/v2/interactive']
  });
}

/**
 * Prefetch workflow data
 */
export async function prefetchWorkflowV2(workflowId: string): Promise<void> {
  await queryClient.prefetchQuery({
    queryKey: QUERY_KEYS.workflow(workflowId),
    staleTime: 30000,
  });
}

/**
 * Get cached workflow data without triggering a fetch
 */
export function getCachedWorkflowV2(workflowId: string): GetWorkflowResponseV2 | undefined {
  return queryClient.getQueryData(QUERY_KEYS.workflow(workflowId));
}

/**
 * Set workflow data in cache
 */
export function setCachedWorkflowV2(workflowId: string, data: GetWorkflowResponseV2): void {
  queryClient.setQueryData(QUERY_KEYS.workflow(workflowId), data);
}

// =============================================================================
// EXPORT QUERY CLIENT FOR DIRECT ACCESS
// =============================================================================

export { queryClient };