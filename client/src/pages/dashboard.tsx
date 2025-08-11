import { useQuery } from "@tanstack/react-query";
import DashboardStats from "@/components/dashboard-stats";
import RecentMeetings from "@/components/recent-meetings";
import CallAnalytics from "@/components/call-analytics";
import KeyInsights from "@/components/key-insights";
import ZoomAccountsTable from "@/components/zoom-accounts-table";
import LoadingOverlay from "@/components/loading-overlay";
import { useAuth } from "@/hooks/use-auth";
import { getCacheSettings } from "@/lib/queryClient";
import type { Meeting, Analysis } from "@shared/schema";

interface DashboardData {
  stats: {
    totalCalls: number;
    avgTalkRatio: number;
    avgSentiment: number;
    avgDuration: number;
  };
  recentMeetings: Meeting[];
  analyses: Analysis[];
}

export default function Dashboard() {
  const { user, isLoading: authLoading } = useAuth();
  
  console.log('Dashboard: user =', user, 'authLoading =', authLoading);
  
  const { data: dashboardData, isLoading, error } = useQuery<DashboardData>({
    queryKey: ['/api/dashboard', user?.id], // Use authenticated user's ID
    enabled: !!user?.id, // Only fetch when user is available
    ...getCacheSettings('dynamic'), // Dashboard data updates occasionally
  });

  console.log('Dashboard query state:', { isLoading, error, hasData: !!dashboardData, enabled: !!user?.id });

  if (authLoading) {
    return <LoadingOverlay message="Checking authentication..." />;
  }

  if (isLoading) {
    return <LoadingOverlay message="Loading dashboard..." />;
  }

  if (!user) {
    return (
      <div className="space-y-8">
        <div className="text-center py-12">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Dashboard</h1>
          <p className="text-gray-500 mb-4">Please log in to view dashboard</p>
          <button onClick={() => window.location.reload()} className="px-4 py-2 bg-primary text-white rounded">
            Refresh
          </button>
        </div>
      </div>
    );
  }

  if (error) {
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
    hasStats: !!dashboardData?.stats, 
    totalCalls: dashboardData?.stats?.totalCalls,
    meetingsCount: dashboardData?.recentMeetings?.length,
    analysesCount: dashboardData?.analyses?.length 
  });

  return (
    <div className="space-y-8">
      <DashboardStats stats={dashboardData?.stats} />
      <ZoomAccountsTable />
      <RecentMeetings meetings={dashboardData?.recentMeetings || []} />
      <CallAnalytics analyses={dashboardData?.analyses || []} />
      <KeyInsights analyses={dashboardData?.analyses || []} />
    </div>
  );
}
