import { useQuery } from "@tanstack/react-query";
import CallAnalytics from "@/components/call-analytics";
import KeyInsights from "@/components/key-insights";
import LoadingOverlay from "@/components/loading-overlay";

export default function Analytics() {
  const { data: dashboardData, isLoading } = useQuery({
    queryKey: ['/api/dashboard/1'], // Using hardcoded user ID for demo
  });

  if (isLoading) {
    return <LoadingOverlay message="Loading analytics..." />;
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Analytics</h1>
        <p className="text-gray-600">Deep insights from your sales calls and meetings</p>
      </div>
      <CallAnalytics analyses={dashboardData?.analyses || []} />
      <KeyInsights analyses={dashboardData?.analyses || []} />
    </div>
  );
}
