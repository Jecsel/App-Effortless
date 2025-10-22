import { useState, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { VirtualizedMeetingsTable } from "@/components/virtualized-meetings-table";
import LoadingOverlay from "@/components/loading-overlay";
import { useAuth } from "@/hooks/use-auth";
import { CheckSquare, ListTodo, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { WebhookHealthIndicator } from "@/components/webhook-health-indicator";
import type { Meeting } from "@shared/schema";

interface MeetingsResponse {
  meetings: Meeting[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export default function Meetings() {
  const { user } = useAuth();
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [searchTerm, setSearchTerm] = useState("");
  const abortControllerRef = useRef<AbortController | null>(null);
  
  const { data, isLoading, error, isFetching } = useQuery<MeetingsResponse>({
    queryKey: ['/api/meetings', currentPage, pageSize, searchTerm],
    queryFn: async ({ signal }) => {
      // Cancel previous request if it exists
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      
      // Create new abort controller
      abortControllerRef.current = new AbortController();
      
      const params = new URLSearchParams({
        page: currentPage.toString(),
        pageSize: pageSize.toString(),
      });
      if (searchTerm) {
        params.append('search', searchTerm);
      }
      
      try {
        const response = await fetch(`/api/meetings?${params.toString()}`, {
          credentials: 'include',
          signal: signal || abortControllerRef.current.signal,
        });
        
        if (!response.ok) throw new Error('Failed to fetch meetings');
        return response.json();
      } catch (error: any) {
        // Don't throw error if request was cancelled
        if (error.name === 'AbortError') {
          throw { name: 'AbortError' };
        }
        throw error;
      }
    },
    enabled: !!user, // Only run query when user is authenticated
    keepPreviousData: true, // Keep showing old data while fetching new data
    retry: (failureCount, error: any) => {
      // Don't retry if the request was cancelled
      if (error?.name === 'AbortError') {
        return false;
      }
      return failureCount < 3;
    },
  });

  const meetings = data?.meetings || [];
  const totalPages = data?.totalPages || 1;
  const totalCount = data?.totalCount || 0;

  // Only show loading overlay on initial load, not on searches
  if (isLoading && !data) {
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
            Meetings ({totalCount})
          </h1>
          <p className="text-gray-600">View and analyze your Zoom meetings and uploaded transcript files</p>
        </div>
        <div className="flex items-center gap-2">
          <WebhookHealthIndicator />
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
      </div>
      <VirtualizedMeetingsTable 
        meetings={meetings} 
        currentPage={currentPage}
        totalPages={totalPages}
        pageSize={pageSize}
        totalCount={totalCount}
        searchTerm={searchTerm}
        onPageChange={setCurrentPage}
        onPageSizeChange={(newPageSize) => {
          setPageSize(newPageSize);
          setCurrentPage(1);
        }}
        onSearchChange={(newSearchTerm) => {
          setSearchTerm(newSearchTerm);
          setCurrentPage(1);
        }}
        isSearching={isFetching && !!searchTerm}
      />
    </div>
  );
}
