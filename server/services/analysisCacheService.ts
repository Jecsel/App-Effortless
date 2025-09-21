import { db } from '../db';
import { analysisShareLinks, transcripts, meetings } from '../../shared/schema';
import { eq, and, isNull, lt } from 'drizzle-orm';
import { SharedAnalysisLogger } from '../utils/logger';
import { ClaudeBatchAnalysisService } from './claudeBatchAnalysisService';
import { PassionAnalysisService } from './passionAnalysisService';
import { PersonalityAnalysisService } from './personalityAnalysisService';
import { TechComfortAnalysisService } from './techComfortAnalysisService';
import { FreeTimeAnalysisService } from './freeTimeAnalysisService';
import { CurrentReadingAnalysisService } from './currentReadingAnalysisService';

export interface CachedAnalysisData {
  passions?: { 
    value: string; 
    confidence: number; 
    dataSource: string;
    summary: string; 
    details: {
      analysisPrompt: string;
      sourceQuotes: any[];
      aiModel: string;
      aiProvider: string;
      logicSummary: string;
      analysisTimestamp: string;
      confidence: number;
      summary: string;
    };
  };
  personality?: { 
    value: string; 
    confidence: number; 
    dataSource: string;
    summary: string; 
    details: {
      analysisPrompt: string;
      sourceQuotes: any[];
      aiModel: string;
      aiProvider: string;
      logicSummary: string;
      analysisTimestamp: string;
      confidence: number;
      summary: string;
    };
  };
  techComfort?: { 
    value: string; 
    confidence: number; 
    dataSource: string;
    summary: string; 
    details: {
      analysisPrompt: string;
      sourceQuotes: any[];
      aiModel: string;
      aiProvider: string;
      logicSummary: string;
      analysisTimestamp: string;
      confidence: number;
      summary: string;
    };
  };
  freeTime?: { 
    value: string; 
    confidence: number; 
    dataSource: string;
    summary: string; 
    details: {
      analysisPrompt: string;
      sourceQuotes: any[];
      aiModel: string;
      aiProvider: string;
      logicSummary: string;
      analysisTimestamp: string;
      confidence: number;
      summary: string;
    };
  };
  currentReading?: { 
    value: string; 
    confidence: number; 
    dataSource: string;
    summary: string; 
    details: {
      analysisPrompt: string;
      sourceQuotes: any[];
      aiModel: string;
      aiProvider: string;
      logicSummary: string;
      analysisTimestamp: string;
      confidence: number;
      summary: string;
    };
  };
  analysisVersion?: string;
  processedAt?: string;
}

export interface AnalysisCacheResult {
  status: 'cache_hit' | 'cache_miss' | 'processing' | 'failed';
  data?: CachedAnalysisData;
  isStale?: boolean;
  processingStartedAt?: Date;
}

export class AnalysisCacheService {
  private static readonly CACHE_FRESH_HOURS = 24;
  private static readonly CURRENT_VERSION = 'v3.3.2';

  /**
   * Check if there's a batch processing operation in progress for this meeting
   */
  static async isMeetingInBatchProcessing(meetingId: number): Promise<boolean> {
    try {
      const processingLink = await db
        .select()
        .from(analysisShareLinks)
        .where(
          and(
            eq(analysisShareLinks.meetingId, meetingId),
            eq(analysisShareLinks.analysisStatus, 'processing')
          )
        )
        .limit(1);

      return processingLink.length > 0;
    } catch (error) {
      SharedAnalysisLogger.error('Error checking batch processing status', error, { meetingId });
      return false;
    }
  }

  /**
   * Handle conflicts between batch processing and manual share requests
   */
  static async handleShareConflict(shareToken: string, meetingId: number): Promise<{
    conflict: boolean;
    action: 'wait_for_batch' | 'queue_manual' | 'proceed';
    message: string;
    estimatedWaitTime?: string;
  }> {
    try {
      const isBatchProcessing = await this.isMeetingInBatchProcessing(meetingId);
      
      if (isBatchProcessing) {
        // Check if this specific share token is being processed in the batch
        const shareLink = await db
          .select()
          .from(analysisShareLinks)
          .where(eq(analysisShareLinks.shareToken, shareToken))
          .limit(1);

        if (shareLink.length > 0 && shareLink[0].analysisStatus === 'processing') {
          return {
            conflict: true,
            action: 'wait_for_batch',
            message: 'This analysis is already being processed in a batch operation. Please wait for completion.',
            estimatedWaitTime: '2-10 minutes'
          };
        } else {
          // Different share token, but same meeting - queue for batch
          return {
            conflict: true,
            action: 'queue_manual',
            message: 'This meeting is being processed in a batch. Your request will be queued.',
            estimatedWaitTime: '2-10 minutes'
          };
        }
      }

      return {
        conflict: false,
        action: 'proceed',
        message: 'No conflicts detected. Processing can proceed.'
      };

    } catch (error) {
      SharedAnalysisLogger.error('Error handling share conflict', error, { shareToken, meetingId });
      return {
        conflict: false,
        action: 'proceed',
        message: 'Unable to detect conflicts. Proceeding with caution.'
      };
    }
  }

  /**
   * Check if analysis is cached and return results or initiate processing
   */
  static async getAnalysisForShare(shareToken: string, meetingId?: number): Promise<AnalysisCacheResult> {
    try {
      SharedAnalysisLogger.info('Checking analysis cache', { shareToken, meetingId });

      // Get the share link with cache data
      const shareLink = await db
        .select()
        .from(analysisShareLinks)
        .where(eq(analysisShareLinks.shareToken, shareToken))
        .limit(1);

      if (shareLink.length === 0) {
        throw new Error('Share link not found');
      }

      const link = shareLink[0];
      const actualMeetingId = meetingId || link.meetingId;

      // Check cache status
      switch (link.analysisStatus) {
        case 'complete':
          return this.handleCompleteCache(link);
        
        case 'processing':
          return this.handleProcessingCache(link);
        
        case 'failed':
          // Retry failed analysis
          await this.initiateAnalysis(shareToken, actualMeetingId);
          return { status: 'processing', processingStartedAt: new Date() };
        
        case 'pending':
        default:
          // Start analysis for the first time
          await this.initiateAnalysis(shareToken, actualMeetingId);
          return { status: 'processing', processingStartedAt: new Date() };
      }

    } catch (error) {
      SharedAnalysisLogger.error('Error checking analysis cache', error, { shareToken, meetingId });
      return { status: 'failed' };
    }
  }

  /**
   * Handle cache hit scenario
   */
  private static handleCompleteCache(link: any): AnalysisCacheResult {
    const cacheAge = link.cacheUpdatedAt ? 
      (Date.now() - new Date(link.cacheUpdatedAt).getTime()) / (1000 * 60 * 60) : 
      Infinity;

    const isStale = cacheAge > this.CACHE_FRESH_HOURS || 
                   link.analysisVersion !== this.CURRENT_VERSION;

    SharedAnalysisLogger.info('Cache hit', { 
      shareToken: link.shareToken,
      isStale,
      cacheAge: `${cacheAge.toFixed(1)}h`,
      version: link.analysisVersion
    });

    // If stale, trigger background refresh
    if (isStale) {
      this.initiateBackgroundRefresh(link.shareToken, link.meetingId);
    }

    return {
      status: 'cache_hit',
      data: link.cachedAnalysisData,
      isStale
    };
  }

  /**
   * Handle currently processing cache
   */
  private static handleProcessingCache(link: any): AnalysisCacheResult {
    // Check if processing has been stuck for too long (>5 minutes)
    const processingAge = link.analysisStartedAt ? 
      (Date.now() - new Date(link.analysisStartedAt).getTime()) / (1000 * 60) : 
      0;

    if (processingAge > 5) {
      SharedAnalysisLogger.warn('Analysis processing timeout, restarting', { 
        shareToken: link.shareToken,
        processingAge: `${processingAge.toFixed(1)}min`
      });
      
      // Restart processing
      this.initiateAnalysis(link.shareToken, link.meetingId);
    }

    return {
      status: 'processing',
      processingStartedAt: link.analysisStartedAt
    };
  }

  /**
   * Start AI analysis process
   */
  private static async initiateAnalysis(shareToken: string, meetingId: number): Promise<void> {
    try {
      SharedAnalysisLogger.info('Starting AI analysis', { shareToken, meetingId });

      // Mark as processing
      await db.update(analysisShareLinks)
        .set({
          analysisStatus: 'processing',
          analysisStartedAt: new Date()
        })
        .where(eq(analysisShareLinks.shareToken, shareToken));

      // Run analysis in background (don't await)
      this.performAnalysis(shareToken, meetingId).catch(error => {
        SharedAnalysisLogger.error('Background analysis failed', error, { shareToken, meetingId });
      });

    } catch (error) {
      SharedAnalysisLogger.error('Failed to initiate analysis', error, { shareToken, meetingId });
      
      // Mark as failed
      await db.update(analysisShareLinks)
        .set({ analysisStatus: 'failed' })
        .where(eq(analysisShareLinks.shareToken, shareToken));
    }
  }

  /**
   * Trigger background refresh for stale cache
   */
  private static async initiateBackgroundRefresh(shareToken: string, meetingId: number): Promise<void> {
    SharedAnalysisLogger.info('Triggering background cache refresh', { shareToken, meetingId });
    
    // Run refresh in background without blocking current request
    setTimeout(() => {
      this.performAnalysis(shareToken, meetingId).catch(error => {
        SharedAnalysisLogger.error('Background refresh failed', error, { shareToken, meetingId });
      });
    }, 1000);
  }

  /**
   * Perform the actual AI analysis using Claude Batch API
   */
  private static async performAnalysis(shareToken: string, meetingId: number): Promise<void> {
    try {
      SharedAnalysisLogger.info('Performing AI analysis using Claude Batch API', { shareToken, meetingId });

      // Get transcript
      const transcript = await this.getTranscriptText(meetingId);
      if (!transcript) {
        throw new Error('Transcript not found');
      }

      // Submit batch job for analysis
      const batchId = await ClaudeBatchAnalysisService.submitBatchAnalysis({
        shareToken,
        meetingId,
        transcript
      });

      // Save batch job ID to database
      await ClaudeBatchAnalysisService.saveBatchJobId(shareToken, batchId);

      SharedAnalysisLogger.info('Batch job submitted, starting polling', { shareToken, meetingId, batchId });

      // Poll for batch completion (with timeout)
      const maxWaitTime = 10 * 60 * 1000; // 10 minutes max wait
      const pollInterval = 30 * 1000; // Poll every 30 seconds
      const startTime = Date.now();

      while (Date.now() - startTime < maxWaitTime) {
        await new Promise(resolve => setTimeout(resolve, pollInterval));

        const batchStatus = await ClaudeBatchAnalysisService.checkBatchStatus(batchId, shareToken);

        if (batchStatus.status === 'completed' && batchStatus.results) {
          SharedAnalysisLogger.info('Batch analysis completed', { shareToken, meetingId, batchId });
          
          // Extract results from batch
          const { passionResult, personalityResult, techComfortResult, freeTimeResult, currentReadingResult } = batchStatus.results;

          // Build cached data
          const cachedData: CachedAnalysisData = {
            analysisVersion: this.CURRENT_VERSION,
            processedAt: new Date().toISOString()
          };

          if (passionResult) {
            cachedData.passions = {
              value: passionResult.passions,
              confidence: passionResult.confidence,
              dataSource: 'ai_analysis',
              summary: passionResult.summary,
              details: {
                analysisPrompt: passionResult.analysisPrompt || '',
                sourceQuotes: passionResult.sourceQuotes || [],
                aiModel: passionResult.aiModel || 'claude-3-5-sonnet-20241022',
                aiProvider: passionResult.aiProvider || 'claude',
                logicSummary: passionResult.summary || '',
                analysisTimestamp: passionResult.analysisTimestamp || new Date().toISOString(),
                confidence: passionResult.confidence || 0.5,
                summary: passionResult.summary || ''
              }
            };
          }

          if (personalityResult) {
            cachedData.personality = {
              value: personalityResult.personality,
              confidence: personalityResult.confidence,
              dataSource: 'ai_analysis',
              summary: personalityResult.summary,
              details: {
                analysisPrompt: personalityResult.analysisPrompt || '',
                sourceQuotes: personalityResult.sourceQuotes || [],
                aiModel: personalityResult.aiModel || 'claude-3-5-sonnet-20241022',
                aiProvider: personalityResult.aiProvider || 'claude',
                logicSummary: personalityResult.summary || '',
                analysisTimestamp: personalityResult.analysisTimestamp || new Date().toISOString(),
                confidence: personalityResult.confidence || 0.5,
                summary: personalityResult.summary || ''
              }
            };
          }

          if (techComfortResult) {
            cachedData.techComfort = {
              value: techComfortResult.techComfortLevel,
              confidence: techComfortResult.confidence,
              dataSource: 'ai_analysis',
              summary: techComfortResult.summary,
              details: {
                analysisPrompt: techComfortResult.analysisPrompt || '',
                sourceQuotes: techComfortResult.sourceQuotes || [],
                aiModel: techComfortResult.aiModel || 'claude-3-5-sonnet-20241022',
                aiProvider: techComfortResult.aiProvider || 'claude',
                logicSummary: techComfortResult.summary || '',
                analysisTimestamp: techComfortResult.analysisTimestamp || new Date().toISOString(),
                confidence: techComfortResult.confidence || 0.5,
                summary: techComfortResult.summary || ''
              }
            };
          }

          if (freeTimeResult) {
            cachedData.freeTime = {
              value: freeTimeResult.freeTimeActivities,
              confidence: freeTimeResult.confidence,
              dataSource: 'ai_analysis',
              summary: freeTimeResult.summary,
              details: {
                analysisPrompt: freeTimeResult.analysisPrompt || '',
                sourceQuotes: freeTimeResult.sourceQuotes || [],
                aiModel: freeTimeResult.aiModel || 'claude-3-5-sonnet-20241022',
                aiProvider: freeTimeResult.aiProvider || 'claude',
                logicSummary: freeTimeResult.summary || '',
                analysisTimestamp: freeTimeResult.analysisTimestamp || new Date().toISOString(),
                confidence: freeTimeResult.confidence || 0.5,
                summary: freeTimeResult.summary || ''
              }
            };
          }

          if (currentReadingResult) {
            cachedData.currentReading = {
              value: currentReadingResult.currentReading,
              confidence: currentReadingResult.confidence,
              dataSource: 'ai_analysis',
              summary: currentReadingResult.summary,
              details: {
                analysisPrompt: currentReadingResult.analysisPrompt || '',
                sourceQuotes: currentReadingResult.sourceQuotes || [],
                aiModel: currentReadingResult.aiModel || 'claude-3-5-sonnet-20241022',
                aiProvider: currentReadingResult.aiProvider || 'claude',
                logicSummary: currentReadingResult.summary || '',
                analysisTimestamp: currentReadingResult.analysisTimestamp || new Date().toISOString(),
                confidence: currentReadingResult.confidence || 0.5,
                summary: currentReadingResult.summary || ''
              }
            };
          }

          // Validate that we have sufficient analysis data before marking as complete
          const essentialFields = ['passions', 'personality', 'techComfort', 'freeTime', 'currentReading'];
          const analyzedFields = Object.keys(cachedData).filter(k => k !== 'analysisVersion' && k !== 'processedAt');
          const missingFields = essentialFields.filter(field => !analyzedFields.includes(field));
          
          if (missingFields.length > 2) {
            // If more than 2 essential fields are missing, mark as failed instead of incomplete
            SharedAnalysisLogger.warn('Analysis incomplete - too many failed services', { 
              shareToken, 
              meetingId,
              analyzedFields,
              missingFields,
              successCount: analyzedFields.length,
              requiredCount: essentialFields.length
            });
            
            await db.update(analysisShareLinks)
              .set({ 
                analysisStatus: 'failed',
                analysisCompletedAt: new Date(),
                cachedAnalysisData: cachedData, // Save partial data for debugging
                analysisVersion: this.CURRENT_VERSION,
                cacheUpdatedAt: new Date()
              })
              .where(eq(analysisShareLinks.shareToken, shareToken));
            
            return; // Exit the method
          }

          // Save to cache only if we have sufficient data
          await db.update(analysisShareLinks)
            .set({
              analysisStatus: 'complete',
              analysisCompletedAt: new Date(),
              cachedAnalysisData: cachedData,
              analysisVersion: this.CURRENT_VERSION,
              cacheUpdatedAt: new Date()
            })
            .where(eq(analysisShareLinks.shareToken, shareToken));

          SharedAnalysisLogger.info('AI analysis completed and cached', { 
            shareToken, 
            meetingId,
            fieldsAnalyzed: Object.keys(cachedData).filter(k => k !== 'analysisVersion' && k !== 'processedAt').length
          });

          return; // Exit the method successfully

        } else if (batchStatus.status === 'failed') {
          SharedAnalysisLogger.error('Batch analysis failed', new Error('Batch processing failed'), { shareToken, meetingId, batchId });
          throw new Error('Batch analysis failed');
        }
      }

      // If we reach here, the batch didn't complete within the timeout
      SharedAnalysisLogger.warn('Batch analysis timeout', { shareToken, meetingId, batchId, maxWaitTime });
      throw new Error('Batch analysis timeout');

    } catch (error) {
      SharedAnalysisLogger.error('AI analysis failed', error, { shareToken, meetingId });
      
      // Mark as failed
      await db.update(analysisShareLinks)
        .set({ 
          analysisStatus: 'failed',
          analysisCompletedAt: new Date()
        })
        .where(eq(analysisShareLinks.shareToken, shareToken));
    }
  }

  /**
   * Run analysis services with rate limit handling and exponential backoff
   */
  private static async runAnalysisWithRateLimit(transcript: string, shareToken: string, meetingId: number): Promise<{
    passionResult: any;
    personalityResult: any;
    techComfortResult: any;
    freeTimeResult: any;
    currentReadingResult: any;
  }> {
    const services = [
      { name: 'passion', service: () => new PassionAnalysisService().analyzePassionsAndInterests(transcript) },
      { name: 'personality', service: () => new PersonalityAnalysisService().analyzePersonalityAndCommunication(transcript) },
      { name: 'techComfort', service: () => new TechComfortAnalysisService().analyzeTechComfort(transcript) },
      { name: 'freeTime', service: () => new FreeTimeAnalysisService().analyzeFreeTimeActivities(transcript) },
      { name: 'currentReading', service: () => new CurrentReadingAnalysisService().analyzeCurrentReading(transcript) }
    ];

    const results: any = {};
    let rateLimitHit = false;
    let consecutiveFailures = 0;

    // Process services sequentially to avoid hitting rate limits
    for (const { name, service } of services) {
      if (rateLimitHit && consecutiveFailures >= 3) {
        SharedAnalysisLogger.warn(`Stopping analysis due to rate limits`, { shareToken, meetingId, failedServices: consecutiveFailures });
        break;
      }

      try {
        // Add exponential backoff if we've hit rate limits
        if (rateLimitHit) {
          const delay = Math.min(30000, 5000 * Math.pow(2, consecutiveFailures)); // 5s, 10s, 20s, max 30s
          SharedAnalysisLogger.info(`Rate limit backoff: waiting ${delay}ms before ${name} analysis`, { shareToken, meetingId });
          await new Promise(resolve => setTimeout(resolve, delay));
        }

        SharedAnalysisLogger.info(`Starting ${name} analysis`, { shareToken, meetingId });
        const result = await service();
        results[`${name}Result`] = result;
        consecutiveFailures = 0; // Reset on success
        rateLimitHit = false;
        
        // Add small delay between successful calls to avoid rate limits
        await new Promise(resolve => setTimeout(resolve, 2000));
        
      } catch (error: any) {
        SharedAnalysisLogger.error(`${name} analysis failed`, error, { shareToken, meetingId });
        
        // Check if it's a rate limit error
        if (error.message && error.message.includes('rate_limit_error')) {
          rateLimitHit = true;
          consecutiveFailures++;
          SharedAnalysisLogger.warn(`Rate limit hit for ${name} analysis`, { shareToken, meetingId, consecutiveFailures });
        } else {
          // For non-rate-limit errors, still try other services
          consecutiveFailures++;
        }
        
        results[`${name}Result`] = null;
      }
    }

    // Check if we have enough successful results
    const successfulResults = Object.values(results).filter(result => result !== null).length;
    SharedAnalysisLogger.info(`Analysis batch completed`, { 
      shareToken, 
      meetingId, 
      successfulResults, 
      totalServices: services.length,
      rateLimitEncountered: rateLimitHit
    });

    return results;
  }

  /**
   * Get transcript text for analysis
   */
  private static async getTranscriptText(meetingId: number): Promise<string | null> {
    try {
      const transcript = await db
        .select()
        .from(transcripts)
        .where(eq(transcripts.meetingId, meetingId))
        .limit(1);

      return transcript.length > 0 ? transcript[0].rawText : null;
    } catch (error) {
      SharedAnalysisLogger.error('Failed to get transcript', error, { meetingId });
      return null;
    }
  }

  /**
   * Invalidate cache for a meeting (when transcript changes)
   */
  static async invalidateMeetingCache(meetingId: number): Promise<void> {
    try {
      await db.update(analysisShareLinks)
        .set({
          analysisStatus: 'pending',
          cachedAnalysisData: null,
          analysisStartedAt: null,
          analysisCompletedAt: null,
          cacheUpdatedAt: null
        })
        .where(eq(analysisShareLinks.meetingId, meetingId));

      SharedAnalysisLogger.info('Cache invalidated for meeting', { meetingId });
    } catch (error) {
      SharedAnalysisLogger.error('Failed to invalidate cache', error, { meetingId });
    }
  }

  /**
   * Get cache statistics
   */
  static async getCacheStats(): Promise<{
    total: number;
    pending: number;
    processing: number;
    complete: number;
    failed: number;
    stale: number;
  }> {
    try {
      const links = await db.select().from(analysisShareLinks);
      
      const staleThreshold = new Date(Date.now() - this.CACHE_FRESH_HOURS * 60 * 60 * 1000);
      
      return {
        total: links.length,
        pending: links.filter(l => l.analysisStatus === 'pending').length,
        processing: links.filter(l => l.analysisStatus === 'processing').length,
        complete: links.filter(l => l.analysisStatus === 'complete').length,
        failed: links.filter(l => l.analysisStatus === 'failed').length,
        stale: links.filter(l => 
          l.analysisStatus === 'complete' && 
          (!l.cacheUpdatedAt || l.cacheUpdatedAt < staleThreshold || l.analysisVersion !== this.CURRENT_VERSION)
        ).length
      };
    } catch (error) {
      SharedAnalysisLogger.error('Failed to get cache stats', error);
      return { total: 0, pending: 0, processing: 0, complete: 0, failed: 0, stale: 0 };
    }
  }
}