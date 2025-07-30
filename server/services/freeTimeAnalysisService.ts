import Anthropic from '@anthropic-ai/sdk';
import { SharedAnalysisLogger } from '../utils/logger';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY
});

export interface FreeTimeAnalysisResult {
  freeTimeActivities: string;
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

export class FreeTimeAnalysisService {
  async analyzeFreeTimeActivities(transcript: string): Promise<FreeTimeAnalysisResult> {
    SharedAnalysisLogger.info('Starting free time activities analysis', {
      transcriptType: typeof transcript,
    });

    try {
      const prompt = this.buildFreeTimePrompt(transcript);
      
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
        
        const result: FreeTimeAnalysisResult = {
          freeTimeActivities: analysisResult.freeTimeActivities || '',
          confidence: Math.min(analysisResult.confidence || 0.6, 0.9),
          sourceQuotes: analysisResult.sourceQuotes || [],
          summary: analysisResult.summary || 'Free time activities inferred from conversation context.'
        };

        SharedAnalysisLogger.info('Free time activities analysis completed', {
          confidence: result.confidence,
          quotesFound: result.sourceQuotes.length,
          activitiesLength: result.freeTimeActivities.length
        });

        return result;
      }
    } catch (error) {
      SharedAnalysisLogger.error('Free time activities analysis failed', error);
      throw error;
    }

    throw new Error('Failed to analyze free time activities');
  }

  private buildFreeTimePrompt(transcript: string): string {
    return `
    Analyze the following meeting transcript to identify what the main speaker does in their free time or for leisure.

    Look for mentions of:
    - Hobbies and recreational activities
    - Sports or physical activities  
    - Social activities and gatherings
    - Creative pursuits (art, music, crafts, etc.)
    - Entertainment preferences (movies, books, games)
    - Weekend or vacation activities
    - Family time and personal interests
    - Side projects or non-work pursuits

    Extract specific activities mentioned and provide supporting quotes from the conversation.

    Transcript:
    ${transcript}

    Respond with JSON in this exact format:
    {
      "freeTimeActivities": "Descriptive text about their free time activities and interests",
      "confidence": 0.7,
      "sourceQuotes": [
        {
          "quote": "exact quote from transcript",
          "speaker": "speaker name", 
          "timestamp": "MM:SS or MM:SS.SSS if available",
          "reason": "explanation of how this quote relates to their free time activities",
          "confidence": 0.8
        }
      ],
      "summary": "Brief summary of their free time interests and activities"
    }

    Only include quotes that directly mention or clearly imply free time activities. Be specific about timestamps when available.
    If no clear free time activities are mentioned, return empty freeTimeActivities string and low confidence.
    `;
  }
}