import { useQuery } from "@tanstack/react-query";
import DashboardStats from "@/components/dashboard-stats";
import RecentMeetings from "@/components/recent-meetings";
import CallAnalytics from "@/components/call-analytics";
import KeyInsights from "@/components/key-insights";
import LoadingOverlay from "@/components/loading-overlay";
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
  const { data: dashboardData, isLoading, error } = useQuery<DashboardData>({
    queryKey: ['/api/dashboard/1'], // Using hardcoded user ID for demo
  });

  if (isLoading) {
    return <LoadingOverlay message="Loading dashboard..." />;
  }

  if (error) {
    return (
      <div className="space-y-8">
        <div className="text-center py-12">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Dashboard</h1>
          <p className="text-gray-500 mb-4">Failed to load dashboard data</p>
          <button onClick={() => window.location.reload()} className="px-4 py-2 bg-primary text-white rounded">
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <DashboardStats stats={dashboardData?.stats} />
      <RecentMeetings meetings={dashboardData?.recentMeetings || []} />
      <CallAnalytics analyses={dashboardData?.analyses || []} />
      <KeyInsights analyses={dashboardData?.analyses || []} />
    </div>
  );
}
