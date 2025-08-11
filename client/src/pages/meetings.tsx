import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { VirtualizedMeetingsTable } from "@/components/virtualized-meetings-table";
import LoadingOverlay from "@/components/loading-overlay";
import { useAuth } from "@/hooks/use-auth";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getCacheSettings } from "@/lib/queryClient";
import { useQueryPrefetch } from "@/hooks/use-query-prefetch";
import type { Meeting } from "@shared/schema";

export default function Meetings() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [limit] = useState(30); // 30 meetings per page
  const { prefetchNextMeetingsPage } = useQueryPrefetch();
  
  const { data, isLoading, error } = useQuery<{
    meetings: Meeting[];
    pagination: {
      page: number;
      totalPages: number;
      total: number;
      limit: number;
    };
  }>({
    queryKey: ['/api/meetings', { page, limit }],
    enabled: !!user, // Only run query when user is authenticated
    ...getCacheSettings('dynamic'), // Meetings data changes occasionally
  });

  // Prefetch next page when current page loads
  useEffect(() => {
    if (data && page < data.pagination.totalPages) {
      prefetchNextMeetingsPage(page, limit);
    }
  }, [data, page, limit, prefetchNextMeetingsPage]);

  const meetings = data?.meetings || [];
  const pagination = data?.pagination;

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
        <p className="text-gray-600">View and analyze your Zoom meetings and uploaded transcript files</p>
      </div>
      
      {/* Pagination Controls at the top */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between bg-white p-4 rounded-lg shadow-sm border">
          <div className="text-sm text-gray-700">
            Showing{" "}
            <span className="font-medium">{(page - 1) * limit + 1}</span> to{" "}
            <span className="font-medium">
              {Math.min(page * limit, pagination.total)}
            </span>{" "}
            of <span className="font-medium">{pagination.total}</span> meetings
          </div>
          
          <div className="flex gap-2 items-center">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(page - 1)}
              disabled={page === 1}
              className="flex items-center gap-1"
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </Button>
            
            <span className="text-sm text-gray-700 px-3">
              Page {page} of {pagination.totalPages}
            </span>
            
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(page + 1)}
              disabled={page === pagination.totalPages}
              className="flex items-center gap-1"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
      
      <VirtualizedMeetingsTable meetings={meetings} />
      
      {/* Pagination Controls at the bottom for convenience */}
      {pagination && pagination.totalPages > 1 && meetings.length > 10 && (
        <div className="flex items-center justify-center gap-2 pb-4">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage(page - 1)}
            disabled={page === 1}
            className="flex items-center gap-1"
          >
            <ChevronLeft className="h-4 w-4" />
            Previous
          </Button>
          
          <span className="text-sm text-gray-700 px-3">
            Page {page} of {pagination.totalPages}
          </span>
          
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage(page + 1)}
            disabled={page === pagination.totalPages}
            className="flex items-center gap-1"
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
