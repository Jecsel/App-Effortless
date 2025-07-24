import { useQuery } from "@tanstack/react-query";
import { VirtualizedMeetingsTable } from "@/components/virtualized-meetings-table";
import LoadingOverlay from "@/components/loading-overlay";
import type { Meeting } from "@shared/schema";

export default function Meetings() {
  const { data: meetings = [], isLoading, error } = useQuery<Meeting[]>({
    queryKey: ['/api/meetings/1'], // Using hardcoded user ID for demo
  });

  if (isLoading) {
    return <LoadingOverlay message="Loading meetings..." />;
  }

  if (error) {
    return (
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Meetings</h1>
          <p className="text-gray-600">View and analyze your Zoom meeting transcripts</p>
        </div>
        <div className="text-center py-12">
          <p className="text-gray-500 mb-4">Failed to load meetings data</p>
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
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Meetings</h1>
        <p className="text-gray-600">View and analyze your Zoom meeting transcripts</p>
      </div>
      <VirtualizedMeetingsTable meetings={meetings} />
    </div>
  );
}
