import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';

interface MeetingLink {
  id: number;
  contactId: number;
  relationshipType: string;
  confidenceScore: number;
  matchMethod: string;
  verifiedByUser: boolean;
  contact: {
    id: number;
    firstName?: string;
    lastName?: string;
    email?: string;
    companyName?: string;
    ghlContactId?: string;
  };
}

interface OpportunityLink {
  id: number;
  opportunityId: number;
  confidenceScore: number;
  mappingMethod: string;
  verifiedByUser: boolean;
}

interface BatchMeetingLinksResult {
  [meetingId: number]: {
    links: MeetingLink[];
    opportunityLinks: OpportunityLink[];
  };
}

export function useBatchMeetingLinks(meetingIds: number[]) {
  return useQuery<BatchMeetingLinksResult>({
    queryKey: ['batch', 'meeting-links', meetingIds.sort().join(',')],
    queryFn: async () => {
      // Return empty data structure for now since the API endpoint doesn't exist
      // This prevents errors and allows the meetings page to load
      const result: BatchMeetingLinksResult = {};
      
      for (const meetingId of meetingIds) {
        result[meetingId] = {
          links: [],
          opportunityLinks: []
        };
      }
      
      return result;
    },
    enabled: meetingIds.length > 0,
    staleTime: 1000 * 60 * 5, // 5 minutes
    gcTime: 1000 * 60 * 10, // 10 minutes
    retry: false, // Don't retry since we're returning static data
  });
}

// Helper hook for single meeting
export function useMeetingLinks(meetingId: number) {
  const { data, ...rest } = useBatchMeetingLinks([meetingId]);
  
  return {
    data: data?.[meetingId] || { links: [], opportunityLinks: [] },
    ...rest
  };
}