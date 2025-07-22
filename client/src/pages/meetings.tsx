import { useQuery } from "@tanstack/react-query";
import RecentMeetings from "@/components/recent-meetings";
import LoadingOverlay from "@/components/loading-overlay";
import type { Meeting } from "@shared/schema";

export default function Meetings() {
  const { data: meetings = [], isLoading } = useQuery<Meeting[]>({
    queryKey: ['/api/meetings/1'], // Using hardcoded user ID for demo
  });

  if (isLoading) {
    return <LoadingOverlay message="Loading meetings..." />;
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Meetings</h1>
        <p className="text-gray-600">View and analyze your Zoom meeting transcripts</p>
      </div>
      <RecentMeetings meetings={meetings} />
    </div>
  );
}
