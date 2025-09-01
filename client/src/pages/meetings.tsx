import { useQuery } from "@tanstack/react-query";
import { VirtualizedMeetingsTable } from "@/components/virtualized-meetings-table";
import LoadingOverlay from "@/components/loading-overlay";
import { useAuth } from "@/hooks/use-auth";
import { CheckSquare, ListTodo, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import type { Meeting } from "@shared/schema";

export default function Meetings() {
  const { user } = useAuth();
  
  const { data, isLoading, error } = useQuery<{meetings: Meeting[]}>({
    queryKey: ['/api/meetings'],
    enabled: !!user, // Only run query when user is authenticated
  });

  const meetings = data?.meetings || [];

  if (isLoading) {
    return <LoadingOverlay message="Loading meetings..." />;
  }

  if (error) {
    return (
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2 flex items-center gap-2">
            <CheckSquare className="h-7 w-7 text-primary" />
            Meetings
          </h1>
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
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2 flex items-center gap-2">
            <CheckSquare className="h-7 w-7 text-primary" />
            Meetings
          </h1>
          <p className="text-gray-600">View and analyze your Zoom meetings and uploaded transcript files</p>
        </div>
        <Link href="/analytics">
          <Button 
            className="flex items-center gap-2 bg-primary hover:bg-primary/90"
            data-testid="button-redirect-tasks"
          >
            <ListTodo className="h-4 w-4" />
            View Tasks
            <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>
      <VirtualizedMeetingsTable meetings={meetings} />
    </div>
  );
}
