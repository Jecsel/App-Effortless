// Optimized hook for loading all workflow step data in parallel with caching
import { useQuery, UseQueryResult } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { 
  PersonalProfile, 
  BusinessCore, 
  OperationalInsights, 
  RoleObjectives 
} from '../../../shared/types/sharedAnalysisWorkflow';

interface WorkflowStepData {
  step1: Partial<PersonalProfile>;
  step2: Partial<BusinessCore>;
  step3: Partial<OperationalInsights>;
  step4: Partial<RoleObjectives>;
  step5: any; // Step 5 data type
}

interface UseSharedWorkflowDataProps {
  shareToken: string;
  enabled?: boolean;
}

interface UseSharedWorkflowDataResult {
  data: WorkflowStepData | undefined;
  isLoading: boolean;
  isError: boolean;
  error: any;
  refetch: () => void;
  isFetching: boolean;
}

/**
 * Fetch all workflow step data in parallel for optimal performance
 * This hook reduces the 3-5 second delay when loading the workflow
 */
async function fetchAllStepsData(shareToken: string): Promise<WorkflowStepData> {
  // Create an array of promises for all step data fetches
  const stepPromises = [1, 2, 3, 4, 5].map(stepNum =>
    apiRequest(`/api/shared-workflow/${shareToken}/step/${stepNum}/data`, { 
      method: 'GET' 
    }).catch(error => {
      console.warn(`Failed to fetch step ${stepNum} data:`, error);
      // Return empty data for failed steps to prevent entire fetch from failing
      return { stepData: {} };
    })
  );

  try {
    // Execute all requests in parallel
    console.log('🚀 Fetching all workflow steps in parallel...');
    const startTime = performance.now();
    
    const results = await Promise.all(stepPromises);
    
    const endTime = performance.now();
    console.log(`✅ All workflow steps fetched in ${Math.round(endTime - startTime)}ms`);
    
    // Extract step data from responses
    const workflowData: WorkflowStepData = {
      step1: results[0]?.stepData || {},
      step2: results[1]?.stepData || {},
      step3: results[2]?.stepData || {},
      step4: results[3]?.stepData || {},
      step5: results[4]?.stepData || {},
    };
    
    return workflowData;
  } catch (error) {
    console.error('Failed to fetch workflow steps:', error);
    throw error;
  }
}

/**
 * Hook to load all workflow step data in parallel with caching
 * Uses React Query for automatic caching, refetching, and state management
 */
export function useSharedWorkflowData({ 
  shareToken, 
  enabled = true 
}: UseSharedWorkflowDataProps): UseSharedWorkflowDataResult {
  const queryResult = useQuery<WorkflowStepData>({
    queryKey: ['shared-workflow-all-steps', shareToken],
    queryFn: () => fetchAllStepsData(shareToken),
    enabled: enabled && !!shareToken,
    staleTime: 60000, // Consider data fresh for 1 minute
    gcTime: 300000, // Keep in cache for 5 minutes
    refetchOnWindowFocus: false, // Don't refetch when window regains focus
    refetchOnReconnect: true, // Refetch when internet connection is restored
    retry: 2, // Retry failed requests twice
  });

  return {
    data: queryResult.data,
    isLoading: queryResult.isLoading,
    isError: queryResult.isError,
    error: queryResult.error,
    refetch: queryResult.refetch,
    isFetching: queryResult.isFetching,
  };
}

/**
 * Hook to load specific step data with caching
 * Useful when you only need data from specific steps
 */
export function useSharedWorkflowStepData(
  shareToken: string,
  stepNumbers: number[],
  enabled: boolean = true
) {
  return useQuery({
    queryKey: ['shared-workflow-steps', shareToken, stepNumbers],
    queryFn: async () => {
      const stepPromises = stepNumbers.map(stepNum =>
        apiRequest(`/api/shared-workflow/${shareToken}/step/${stepNum}/data`, { 
          method: 'GET' 
        }).catch(error => {
          console.warn(`Failed to fetch step ${stepNum} data:`, error);
          return { stepData: {} };
        })
      );
      
      const results = await Promise.all(stepPromises);
      
      // Return a map of step number to step data
      return stepNumbers.reduce((acc, stepNum, index) => {
        acc[stepNum] = results[index]?.stepData || {};
        return acc;
      }, {} as Record<number, any>);
    },
    enabled: enabled && !!shareToken && stepNumbers.length > 0,
    staleTime: 60000,
    gcTime: 300000,
    refetchOnWindowFocus: false,
  });
}

// Helper function to prefetch all workflow data (useful for preloading)
export async function prefetchWorkflowData(
  queryClient: any, 
  shareToken: string
): Promise<void> {
  await queryClient.prefetchQuery({
    queryKey: ['shared-workflow-all-steps', shareToken],
    queryFn: () => fetchAllStepsData(shareToken),
    staleTime: 60000,
  });
}