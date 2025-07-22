import { useQuery } from "@tanstack/react-query";
import DashboardStats from "@/components/dashboard-stats";
import RecentMeetings from "@/components/recent-meetings";
import CallAnalytics from "@/components/call-analytics";
import KeyInsights from "@/components/key-insights";
import LoadingOverlay from "@/components/loading-overlay";

export default function Dashboard() {
  const { data: dashboardData, isLoading } = useQuery({
    queryKey: ['/api/dashboard/1'], // Using hardcoded user ID for demo
  });

  if (isLoading) {
    return <LoadingOverlay message="Loading dashboard..." />;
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
