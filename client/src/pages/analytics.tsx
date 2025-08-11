import { useQuery } from "@tanstack/react-query";
import CallAnalytics from "@/components/call-analytics";
import KeyInsights from "@/components/key-insights";
import LoadingOverlay from "@/components/loading-overlay";
import { useAuth } from "@/hooks/use-auth";
import { getCacheSettings } from "@/lib/queryClient";
import type { Analysis } from "@shared/schema";

interface AnalyticsData {
  analyses: Analysis[];
}

export default function Analytics() {
  const { user } = useAuth();
  
  const { data: dashboardData, isLoading, error } = useQuery<AnalyticsData>({
    queryKey: ['/api/dashboard', user?.id], // Use authenticated user's ID
    enabled: !!user?.id, // Only fetch when user is available
    ...getCacheSettings('dynamic'), // Analytics data updates occasionally
  });

  if (isLoading) {
    return <LoadingOverlay message="Loading analytics..." />;
  }

  if (error) {
    return (
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Analytics</h1>
          <p className="text-gray-600">Deep insights from your sales calls and meetings</p>
        </div>
        <div className="text-center py-12">
          <p className="text-gray-500 mb-4">Failed to load analytics data</p>
          <button onClick={() => window.location.reload()} className="px-4 py-2 bg-primary text-white rounded">
            Retry
          </button>
        </div>
      </div>
    );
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
