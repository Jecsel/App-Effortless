import { useQuery } from "@tanstack/react-query";
import { lazy, Suspense } from "react";
import LoadingOverlay from "@/components/loading-overlay";
import { useAuth } from "@/hooks/use-auth";
import type { Meeting, Analysis } from "@shared/schema";

// Lazy load dashboard components for better performance
const DashboardStats = lazy(() => import("@/components/dashboard-stats"));
const InteractiveV2Launch = lazy(() => import("@/components/interactive-v2-launch"));
const InteractiveV2Results = lazy(() => import("@/components/interactive-v2-results"));
const RecentMeetings = lazy(() => import("@/components/recent-meetings"));
const CallAnalytics = lazy(() => import("@/components/call-analytics"));
const KeyInsights = lazy(() => import("@/components/key-insights"));
const ZoomAccountsTable = lazy(() => import("@/components/zoom-accounts-table"));

// Component skeleton for loading states
function ComponentSkeleton({ className = "" }: { className?: string }) {
  return (
    <div className={`animate-pulse bg-gray-200 rounded-lg ${className}`}>
      <div className="h-4 bg-gray-300 rounded w-3/4 mb-4"></div>
      <div className="space-y-2">
        <div className="h-4 bg-gray-300 rounded"></div>
        <div className="h-4 bg-gray-300 rounded w-5/6"></div>
      </div>
    </div>
  );
}

interface DashboardStats {
  totalCalls: number;
  avgTalkRatio: number;
  avgSentiment: number;
  avgDuration: number;
}

export default function Dashboard() {
  const { user, isLoading: authLoading } = useAuth();
  
  console.log('Dashboard: user =', user, 'authLoading =', authLoading);
  
  // Progressive loading: stats first (fastest)
  const { data: stats, isLoading: statsLoading, error: statsError } = useQuery<DashboardStats>({
    queryKey: ['/api/dashboard', user?.id, 'stats'],
    enabled: !!user?.id,
    staleTime: 30000, // Cache for 30 seconds
  });

  // Then meetings (medium priority)
  const { data: meetings, isLoading: meetingsLoading } = useQuery<Meeting[]>({
    queryKey: ['/api/dashboard', user?.id, 'meetings'],
    enabled: !!user?.id,
    staleTime: 60000, // Cache for 1 minute
  });

  // Finally analytics (can load last)
  const { data: analyses, isLoading: analyticsLoading } = useQuery<Analysis[]>({
    queryKey: ['/api/dashboard', user?.id, 'analytics'],
    enabled: !!user?.id,
    staleTime: 120000, // Cache for 2 minutes
  });

  console.log('Dashboard query state:', { 
    statsLoading, meetingsLoading, analyticsLoading, 
    error: statsError, hasStats: !!stats, 
    enabled: !!user?.id 
  });

  if (authLoading) {
    return <LoadingOverlay message="Checking authentication..." />;
  }

  if (!user) {
    return <LoadingOverlay message="Checking authentication..." />;
  }

  if (statsError) {
    return (
      <div className="space-y-8">
        <div className="text-center py-12">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Dashboard</h1>
          <p className="text-gray-500 mb-4">Failed to load dashboard data</p>
          <p className="text-sm text-gray-400 mb-4">User: {user?.username} (ID: {user?.id})</p>
          <button onClick={() => window.location.reload()} className="px-4 py-2 bg-primary text-white rounded">
            Retry
          </button>
        </div>
      </div>
    );
  }

  // Add debug information to see what data we have
  console.log('Dashboard render:', { 
    hasStats: !!stats, 
    totalCalls: stats?.totalCalls,
    meetingsCount: meetings?.length,
    analysesCount: analyses?.length 
  });

  return (
    <div className="space-y-8">
      {/* Stats load first with skeleton fallback */}
      <Suspense fallback={<ComponentSkeleton className="h-32" />}>
        {statsLoading ? (
          <ComponentSkeleton className="h-32" />
        ) : (
          <DashboardStats stats={stats} />
        )}
      </Suspense>

      {/* Interactive V2 Launch - Prominent placement after stats */}
      <Suspense fallback={<ComponentSkeleton className="h-48" />}>
        <InteractiveV2Launch />
      </Suspense>

      {/* Interactive V2 Results - Show completed analyses */}
      <Suspense fallback={<ComponentSkeleton className="h-64" />}>
        <InteractiveV2Results />
      </Suspense>

      {/* Zoom accounts can load independently */}
      <Suspense fallback={<ComponentSkeleton className="h-48" />}>
        <ZoomAccountsTable />
      </Suspense>

      {/* Recent meetings with progressive loading */}
      <Suspense fallback={<ComponentSkeleton className="h-64" />}>
        {meetingsLoading ? (
          <ComponentSkeleton className="h-64" />
        ) : (
          <RecentMeetings meetings={meetings || []} />
        )}
      </Suspense>

      {/* Analytics components load last */}
      <Suspense fallback={<ComponentSkeleton className="h-80" />}>
        {analyticsLoading ? (
          <ComponentSkeleton className="h-80" />
        ) : (
          <>
            <CallAnalytics analyses={analyses || []} />
            <KeyInsights analyses={analyses || []} />
          </>
        )}
      </Suspense>
    </div>
  );
}
