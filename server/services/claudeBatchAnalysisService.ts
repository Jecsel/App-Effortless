import Anthropic from '@anthropic-ai/sdk';
import { db } from '../db';
import { analysisShareLinks } from '../../shared/schema';
import { eq } from 'drizzle-orm';
import { SharedAnalysisLogger } from '../utils/logger';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export interface BatchAnalysisRequest {
  shareToken: string;
  meetingId: number;
  transcript: string;
}

export interface BatchAnalysisResult {
  passionResult?: any;
  personalityResult?: any;
  techComfortResult?: any;
  freeTimeResult?: any;
  currentReadingResult?: any;
}

export class ClaudeBatchAnalysisService {
  private static readonly MODEL = "claude-3-5-sonnet-20241022";
  private static readonly MAX_TOKENS = 1000;

  /**
   * Submit a batch job for comprehensive analysis of a meeting transcript
   */
  static async submitBatchAnalysis(request: BatchAnalysisRequest): Promise<string> {
    try {
      SharedAnalysisLogger.info('Submitting batch analysis job', { 
        shareToken: request.shareToken, 
        meetingId: request.meetingId,
        transcriptLength: request.transcript.length 
      });

      // Create batch requests for all 5 analysis types
      const batchRequests = this.createBatchRequests(request);

      // Submit the batch job
      const batch = await anthropic.batches.create({
        requests: batchRequests
      });

      SharedAnalysisLogger.info('Batch job submitted successfully', { 
        shareToken: request.shareToken, 
        batchId: batch.id,
        requestCount: batchRequests.length
      });

      return batch.id;
    } catch (error) {
      SharedAnalysisLogger.error('Failed to submit batch analysis', error, { 
        shareToken: request.shareToken, 
        meetingId: request.meetingId 
      });
      throw error;
    }
  }

  /**
   * Check batch job status and retrieve results when complete
   */
  static async checkBatchStatus(batchId: string, shareToken: string): Promise<{
    status: 'in_progress' | 'completed' | 'failed';
    results?: BatchAnalysisResult;
  }> {
    try {
      const batch = await anthropic.batches.retrieve(batchId);
      
      SharedAnalysisLogger.info('Batch status checked', { 
        shareToken, 
        batchId, 
        status: batch.processing_status,
        completedRequests: batch.request_counts?.completed || 0,
        totalRequests: batch.request_counts?.total || 0
      });

      if (batch.processing_status === 'completed') {
        // Retrieve and process results
        const results = await this.processBatchResults(batch.id, shareToken);
        return { status: 'completed', results };
      } else if (batch.processing_status === 'failed') {
        return { status: 'failed' };
      } else {
        return { status: 'in_progress' };
      }
    } catch (error) {
      SharedAnalysisLogger.error('Failed to check batch status', error, { shareToken, batchId });
      return { status: 'failed' };
    }
  }

  /**
   * Create batch requests for all analysis types
   */
  private static createBatchRequests(request: BatchAnalysisRequest): any[] {
    const { transcript } = request;

    return [
      {
        custom_id: "passion_analysis",
        method: "POST",
        url: "/v1/messages",
        body: {
          model: this.MODEL,
          max_tokens: this.MAX_TOKENS,
          temperature: 0.3,
          system: "You are an expert at analyzing meeting transcripts to identify personal interests and passions. Extract what drives and motivates the person beyond work.",
          messages: [{
            role: "user",
            content: `Analyze this meeting transcript and extract the person's passions and interests. Look for hobbies, activities they enjoy, things they're enthusiastic about, personal goals, or lifestyle preferences.

Transcript: ${transcript}

Respond with a JSON object containing:
{
  "passions": "Brief description of their main interests/passions",
  "confidence": 0.0-1.0,
  "summary": "Summary of findings",
  "sourceQuotes": [{"quote": "exact quote", "speaker": "speaker name", "reason": "why this indicates passion", "confidence": 0.0-1.0}]
}`
          }]
        }
      },
      {
        custom_id: "personality_analysis",
        method: "POST",
        url: "/v1/messages",
        body: {
          model: this.MODEL,
          max_tokens: this.MAX_TOKENS,
          temperature: 0.3,
          system: "You are an expert at analyzing personality traits and communication styles from meeting transcripts.",
          messages: [{
            role: "user",
            content: `Analyze this meeting transcript to understand the person's personality and communication style. Look for decision-making patterns, social preferences, work style, and communication approach.

Transcript: ${transcript}

Respond with a JSON object containing:
{
  "personality": "Description of personality traits and communication style",
  "confidence": 0.0-1.0,
  "summary": "Summary of personality insights",
  "sourceQuotes": [{"quote": "exact quote", "speaker": "speaker name", "reason": "personality indicator", "confidence": 0.0-1.0}]
}`
          }]
        }
      },
      {
        custom_id: "tech_comfort_analysis",
        method: "POST",
        url: "/v1/messages",
        body: {
          model: this.MODEL,
          max_tokens: this.MAX_TOKENS,
          temperature: 0.3,
          system: "You are an expert at assessing technology comfort levels from meeting conversations.",
          messages: [{
            role: "user",
            content: `Analyze this meeting transcript to assess the person's comfort level with technology. Look for mentions of software, tools, digital processes, automation, or tech-related challenges.

Transcript: ${transcript}

Respond with a JSON object containing:
{
  "techComfortLevel": "Description of their technology comfort and experience",
  "confidence": 0.0-1.0,
  "summary": "Summary of tech comfort assessment",
  "sourceQuotes": [{"quote": "exact quote", "speaker": "speaker name", "reason": "tech comfort indicator", "confidence": 0.0-1.0}]
}`
          }]
        }
      },
      {
        custom_id: "free_time_analysis",
        method: "POST",
        url: "/v1/messages",
        body: {
          model: this.MODEL,
          max_tokens: this.MAX_TOKENS,
          temperature: 0.3,
          system: "You are an expert at identifying how people spend their free time from meeting conversations.",
          messages: [{
            role: "user",
            content: `Analyze this meeting transcript to identify how the person spends their free time. Look for leisure activities, hobbies, family time, entertainment preferences, or personal pursuits.

Transcript: ${transcript}

Respond with a JSON object containing:
{
  "freeTimeActivities": "Description of how they spend free time and leisure activities",
  "confidence": 0.0-1.0,
  "summary": "Summary of free time activities",
  "sourceQuotes": [{"quote": "exact quote", "speaker": "speaker name", "reason": "free time indicator", "confidence": 0.0-1.0}]
}`
          }]
        }
      },
      {
        custom_id: "current_reading_analysis",
        method: "POST",
        url: "/v1/messages",
        body: {
          model: this.MODEL,
          max_tokens: this.MAX_TOKENS,
          temperature: 0.3,
          system: "You are an expert at identifying learning preferences and current reading from meeting conversations.",
          messages: [{
            role: "user",
            content: `Analyze this meeting transcript to identify what the person is currently reading or learning about. Look for books, courses, educational content, or learning activities.

Transcript: ${transcript}

Respond with a JSON object containing:
{
  "currentReading": "Description of what they're currently reading or learning",
  "confidence": 0.0-1.0,
  "summary": "Summary of current learning activities",
  "sourceQuotes": [{"quote": "exact quote", "speaker": "speaker name", "reason": "reading/learning indicator", "confidence": 0.0-1.0}]
}`
          }]
        }
      }
    ];
  }

  /**
   * Process batch results and extract analysis data
   */
  private static async processBatchResults(batchId: string, shareToken: string): Promise<BatchAnalysisResult> {
    try {
      // Retrieve batch results
      const results = await anthropic.batches.results(batchId);
      const analysisResults: BatchAnalysisResult = {};

      for await (const result of results) {
        if (result.result?.type === 'message') {
          const content = result.result.message.content[0];
          if (content.type === 'text') {
            try {
              const parsedResult = JSON.parse(content.text);
              
              switch (result.custom_id) {
                case 'passion_analysis':
                  analysisResults.passionResult = parsedResult;
                  break;
                case 'personality_analysis':
                  analysisResults.personalityResult = parsedResult;
                  break;
                case 'tech_comfort_analysis':
                  analysisResults.techComfortResult = parsedResult;
                  break;
                case 'free_time_analysis':
                  analysisResults.freeTimeResult = parsedResult;
                  break;
                case 'current_reading_analysis':
                  analysisResults.currentReadingResult = parsedResult;
                  break;
              }
            } catch (parseError) {
              SharedAnalysisLogger.error(`Failed to parse ${result.custom_id} result`, parseError, { shareToken, batchId });
            }
          }
        }
      }

      const successfulResults = Object.values(analysisResults).filter(result => result !== undefined).length;
      SharedAnalysisLogger.info('Batch results processed', { 
        shareToken, 
        batchId, 
        successfulResults, 
        totalExpected: 5 
      });

      return analysisResults;
    } catch (error) {
      SharedAnalysisLogger.error('Failed to process batch results', error, { shareToken, batchId });
      throw error;
    }
  }

  /**
   * Save batch job ID to database for tracking
   */
  static async saveBatchJobId(shareToken: string, batchId: string): Promise<void> {
    try {
      await db.update(analysisShareLinks)
        .set({
          analysisStatus: 'processing',
          analysisStartedAt: new Date(),
          // Store batch ID in a metadata field (we'll need to add this to schema)
          cachedAnalysisData: { batchId, status: 'submitted' }
        })
        .where(eq(analysisShareLinks.shareToken, shareToken));

      SharedAnalysisLogger.info('Batch job ID saved', { shareToken, batchId });
    } catch (error) {
      SharedAnalysisLogger.error('Failed to save batch job ID', error, { shareToken, batchId });
      throw error;
    }
  }
}