import { useQuery } from '@tanstack/react-query';
import { getCacheSettings } from '@/lib/queryClient';
import type { Transcript, Analysis } from '@shared/schema';

// Hook to lazy load transcript data only when needed
export function useLazyTranscript(meetingId: number, enabled: boolean = false) {
  return useQuery<Transcript[]>({
    queryKey: ['/api/transcripts', meetingId],
    enabled, // Only fetch when explicitly enabled
    ...getCacheSettings('static'), // Transcripts don't change, cache for longer
  });
}

// Hook to lazy load analysis data only when needed
export function useLazyAnalysis(meetingId: number, enabled: boolean = false) {
  return useQuery<Analysis[]>({
    queryKey: ['/api/analyses', meetingId],
    enabled, // Only fetch when explicitly enabled
    ...getCacheSettings('dynamic'), // Analysis might be updated
  });
}

// Hook to lazy load meeting details (combined transcript + analysis)
export function useLazyMeetingDetails(meetingId: number, enabled: boolean = false) {
  const transcript = useLazyTranscript(meetingId, enabled);
  const analysis = useLazyAnalysis(meetingId, enabled);
  
  return {
    transcript,
    analysis,
    isLoading: transcript.isLoading || analysis.isLoading,
    error: transcript.error || analysis.error,
  };
}