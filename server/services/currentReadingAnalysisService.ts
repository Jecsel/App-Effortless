import Anthropic from '@anthropic-ai/sdk';
import { SharedAnalysisLogger } from '../utils/logger';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY
});

export interface CurrentReadingAnalysisResult {
  currentReading: string;
  confidence: number;
  sourceQuotes: Array<{
    quote: string;
    speaker: string;
    timestamp?: string;
    reason: string;
    confidence: number;
  }>;
  summary: string;
}

export class CurrentReadingAnalysisService {
  async analyzeCurrentReading(transcript: string): Promise<CurrentReadingAnalysisResult> {
    SharedAnalysisLogger.info('Starting current reading/learning analysis', {
      transcriptType: typeof transcript,
    });

    try {
      const prompt = this.buildCurrentReadingPrompt(transcript);
      
      const response = await anthropic.messages.create({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 4000,
        temperature: 0.3,
        messages: [
          {
            role: 'user',
            content: prompt
          }
        ]
      });

      const content = response.content[0];
      if (content.type === 'text') {
        const analysisResult = JSON.parse(content.text);
        
        const result: CurrentReadingAnalysisResult = {
          currentReading: analysisResult.currentReading || '',
          confidence: Math.min(analysisResult.confidence || 0.6, 0.9),
          sourceQuotes: analysisResult.sourceQuotes || [],
          summary: analysisResult.summary || 'Current reading/learning interests inferred from conversation context.'
        };

        SharedAnalysisLogger.info('Current reading analysis completed', {
          confidence: result.confidence,
          quotesFound: result.sourceQuotes.length,
          readingLength: result.currentReading.length
        });

        return result;
      }
    } catch (error) {
      SharedAnalysisLogger.error('Current reading analysis failed', error);
      throw error;
    }

    throw new Error('Failed to analyze current reading');
  }

  private buildCurrentReadingPrompt(transcript: string): string {
    return `
    Analyze the following meeting transcript to identify what the main speaker is currently reading, learning, or studying.

    Look for mentions of:
    - Books they're currently reading or recently read
    - Articles, blogs, or publications they follow
    - Online courses, training, or educational content
    - Professional development or skill building
    - Industry resources or learning materials
    - Podcasts, videos, or other learning formats
    - Certifications or qualifications they're pursuing
    - Research topics of interest

    Extract specific learning activities and provide supporting quotes from the conversation.

    Transcript:
    ${transcript}

    Respond with JSON in this exact format:
    {
      "currentReading": "Description of what they're currently reading or learning about",
      "confidence": 0.7,
      "sourceQuotes": [
        {
          "quote": "exact quote from transcript",
          "speaker": "speaker name",
          "timestamp": "MM:SS or MM:SS.SSS if available", 
          "reason": "explanation of how this quote relates to their reading/learning interests",
          "confidence": 0.8
        }
      ],
      "summary": "Brief summary of their current reading and learning interests"
    }

    Only include quotes that directly mention or clearly imply reading, learning, or educational activities.
    Be specific about timestamps when available.
    If no clear reading/learning activities are mentioned, return empty currentReading string and low confidence.
    `;
  }
}