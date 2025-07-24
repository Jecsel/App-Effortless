import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';

interface AnalysisCacheService {
  getCachedAnalysis: (transcriptHash: string) => Promise<any>;
  setCachedAnalysis: (transcriptHash: string, analysis: any) => Promise<void>;
  clearCache: () => Promise<void>;
}

// Helper function to generate transcript hash
export function generateTranscriptHash(transcript: string): string {
  // Simple hash function for transcript content
  let hash = 0;
  for (let i = 0; i < transcript.length; i++) {
    const char = transcript.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  return Math.abs(hash).toString(36);
}

// Hook for cached AI analysis
export function useCachedAnalysis() {
  const queryClient = useQueryClient();

  const checkCache = useMutation({
    mutationFn: async (transcriptHash: string) => {
      // Check if analysis exists in cache
      const cached = queryClient.getQueryData([`analysis-cache-${transcriptHash}`]);
      return cached;
    }
  });

  const saveToCache = useMutation({
    mutationFn: async ({ transcriptHash, analysis }: { transcriptHash: string; analysis: any }) => {
      // Save analysis to cache with long stale time
      queryClient.setQueryData([`analysis-cache-${transcriptHash}`], analysis, {
        staleTime: 1000 * 60 * 60 * 24, // 24 hours
        cacheTime: 1000 * 60 * 60 * 24 * 7, // 7 days
      });
      return analysis;
    }
  });

  return {
    checkCache: checkCache.mutateAsync,
    saveToCache: saveToCache.mutateAsync,
    getCachedAnalysis: (transcriptHash: string) => {
      return queryClient.getQueryData([`analysis-cache-${transcriptHash}`]);
    }
  };
}

// Component to pre-cache analyses for common transcripts
export function AnalysisPreloader({ transcriptHashes }: { transcriptHashes: string[] }) {
  const { getCachedAnalysis } = useCachedAnalysis();

  // Pre-load analyses for given transcript hashes
  import { useEffect } from 'react';
  
  useEffect(() => {
    transcriptHashes.forEach(hash => {
      getCachedAnalysis(hash);
    });
  }, [transcriptHashes, getCachedAnalysis]);

  return null; // This is a utility component, no UI
}