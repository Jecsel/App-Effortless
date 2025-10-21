import { useQuery } from "@tanstack/react-query";

interface CroChatResponse {
  hasChatUrl: boolean;
  chatUrl?: string;
  conversationId?: string;
  sentAt?: string;
  responseReceivedAt?: string;
}

export function useCroChatUrl(meetingId: number | null | undefined) {
  return useQuery<CroChatResponse>({
    queryKey: ['/api/meetings', meetingId, 'cro-chat'],
    enabled: !!meetingId && meetingId > 0,
    retry: false, // Don't retry if chat URL doesn't exist
    staleTime: 5 * 60 * 1000, // 5 minutes - chat URLs don't change frequently
  });
}
