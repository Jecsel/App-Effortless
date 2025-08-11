import { useCallback } from 'react';
import { queryClient, getCacheSettings } from '@/lib/queryClient';
import { useAuth } from '@/hooks/use-auth';

// Hook to prefetch data for predictable navigation patterns
export function useQueryPrefetch() {
  const { user } = useAuth();

  // Prefetch meetings data for a specific page
  const prefetchMeetings = useCallback(async (page: number = 1, limit: number = 30) => {
    if (!user) return;
    
    await queryClient.prefetchQuery({
      queryKey: ['/api/meetings', { page, limit }],
      ...getCacheSettings('dynamic'),
    });
  }, [user]);

  // Prefetch dashboard data
  const prefetchDashboard = useCallback(async () => {
    if (!user) return;
    
    await queryClient.prefetchQuery({
      queryKey: ['/api/dashboard', user.id],
      ...getCacheSettings('dynamic'),
    });
  }, [user]);

  // Prefetch analytics data
  const prefetchAnalytics = useCallback(async () => {
    if (!user) return;
    
    await queryClient.prefetchQuery({
      queryKey: ['/api/dashboard', user.id],
      ...getCacheSettings('dynamic'),
    });
  }, [user]);

  // Prefetch contacts data
  const prefetchContacts = useCallback(async () => {
    if (!user) return;
    
    await queryClient.prefetchQuery({
      queryKey: ['/api/contacts'],
      ...getCacheSettings('static'), // Contacts change less frequently
    });
  }, [user]);

  // Prefetch multiple resources at once (for initial load)
  const prefetchCommonData = useCallback(async () => {
    if (!user) return;

    // Prefetch common data in parallel
    await Promise.all([
      prefetchDashboard(),
      prefetchMeetings(1, 30), // First page of meetings
      queryClient.prefetchQuery({
        queryKey: ['/api/zoom/accounts-status'],
        ...getCacheSettings('static'),
      }),
    ]);
  }, [user, prefetchDashboard, prefetchMeetings]);

  // Prefetch next page of meetings (for pagination)
  const prefetchNextMeetingsPage = useCallback(async (currentPage: number, limit: number = 30) => {
    if (!user) return;
    
    const nextPage = currentPage + 1;
    await queryClient.prefetchQuery({
      queryKey: ['/api/meetings', { page: nextPage, limit }],
      ...getCacheSettings('dynamic'),
    });
  }, [user]);

  return {
    prefetchMeetings,
    prefetchDashboard,
    prefetchAnalytics,
    prefetchContacts,
    prefetchCommonData,
    prefetchNextMeetingsPage,
  };
}