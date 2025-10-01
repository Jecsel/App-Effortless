import Anthropic from '@anthropic-ai/sdk';
import { SharedAnalysisLogger } from '../utils/logger';
import { promptService } from './promptService';
import { configService } from './configService';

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
  analysisPrompt?: string;
  aiProvider?: string;
  aiModel?: string;
  analysisTimestamp?: string;
}

export class FreeTimeAnalysisService {
  async analyzeFreeTimeActivities(transcript: string): Promise<FreeTimeAnalysisResult> {
    SharedAnalysisLogger.info('Starting free time activities analysis', {
      transcriptType: typeof transcript,
    });

    try {
      const prompt = await this.buildFreeTimePrompt(transcript);
      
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
        let analysisResult;
        try {
          analysisResult = this.parseJSONWithRecovery(content.text);
        } catch (parseError) {
          SharedAnalysisLogger.error('JSON parsing failed in free time analysis', parseError);
          // Return fallback result
          return {
            freeTimeActivities: '',
            confidence: 0.1,
            sourceQuotes: [],
            summary: 'Analysis failed due to response parsing error'
          };
        }
        
        const result: FreeTimeAnalysisResult = {
          freeTimeActivities: analysisResult.freeTimeActivities || '',
          confidence: Math.min(analysisResult.confidence || 0.7, 0.95),
          sourceQuotes: analysisResult.sourceQuotes || [],
          summary: analysisResult.summary || 'Free time activities inferred from conversation context.',
          analysisPrompt: prompt,
          aiProvider: 'claude',
          aiModel: 'claude-3-5-sonnet-20241022',
          analysisTimestamp: new Date().toISOString()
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

  private parseJSONWithRecovery(jsonText: string): any {
    // Clean the response text to extract JSON
    let cleanedText = jsonText;
    
    // Remove code block markers if present
    if (cleanedText.includes('```json')) {
      cleanedText = cleanedText.replace(/```json\s*/g, '').replace(/```\s*$/g, '');
    } else if (cleanedText.includes('```')) {
      cleanedText = cleanedText.replace(/```\s*/g, '').replace(/```\s*$/g, '');
    }
    
    // Trim whitespace
    cleanedText = cleanedText.trim();
    
    try {
      return JSON.parse(cleanedText);
    } catch (parseError) {
      SharedAnalysisLogger.error('Initial JSON parse failed, attempting recovery', parseError);
      
      // Try to fix common JSON issues
      let fixedText = cleanedText;
      
      // Fix trailing commas
      fixedText = fixedText.replace(/,(\s*[}\]])/g, '$1');
      
      // Fix missing commas between array elements
      fixedText = fixedText.replace(/"\s+"/g, '", "');
      fixedText = fixedText.replace(/"\s+\]/g, '"]');
      fixedText = fixedText.replace(/}\s+"/g, '}, "');
      fixedText = fixedText.replace(/}\s+{/g, '}, {');
      
      try {
        return JSON.parse(fixedText);
      } catch (secondError) {
        // Progressive truncation to find valid JSON
        for (let i = fixedText.length - 1; i > fixedText.length / 2; i--) {
          if (fixedText[i] === '}') {
            const truncated = fixedText.substring(0, i + 1);
            try {
              return JSON.parse(truncated);
            } catch (error) {
              // Continue trying shorter versions
            }
          }
        }
        throw parseError;
      }
    }
  }

  private async buildFreeTimePrompt(transcript: string): Promise<string> {
    // Check if we should use hardcoded prompts
    const useHardcoded = await configService.useHardcodedPrompts();
    
    if (!useHardcoded) {
      // Try to use database prompt
      SharedAnalysisLogger.info('Attempting to use database prompt for free time activities analysis');
      const dbPrompt = await promptService.getPromptWithVariables('free_time', {
        transcript
      });
      
      if (dbPrompt) {
        SharedAnalysisLogger.info('Using database prompt for free time activities analysis');
        return dbPrompt;
      }
      
      SharedAnalysisLogger.warn('Database prompt not found, falling back to hardcoded prompt');
    } else {
      SharedAnalysisLogger.info('Using hardcoded prompt for free time activities analysis (toggle enabled)');
    }
    
    // Use hardcoded prompt
    return `
    Analyze the following meeting transcript to identify what the main speaker does in their free time or for leisure.

    Look for mentions of:
    - Hobbies and recreational activities (sports, fishing, hiking, gaming, reading)
    - Physical activities and fitness (gym, running, cycling, swimming, team sports)
    - Social activities and gatherings (hanging out with friends, family time, socializing)
    - Creative pursuits (art, music, crafts, photography, writing, cooking)
    - Entertainment preferences (movies, books, TV shows, podcasts, games)
    - Weekend or vacation activities (travel, outdoor adventures, relaxation)
    - Family time and personal interests (spending time with kids, pets, gardening)
    - Side projects or non-work pursuits (learning new skills, volunteering, personal projects)
    - Relaxation and downtime activities (watching TV, listening to music, meditation)

    IMPORTANT: Be liberal in extracting activities. Even brief mentions or casual references should be included if they suggest what someone does for enjoyment or relaxation. Look for:
    - Direct statements: "I love to...", "I enjoy...", "I like to..."
    - Casual mentions: "went to the gym yesterday", "watching Netflix", "playing with the kids"
    - Implied activities: references to sports teams, favorite shows, weekend plans
    - Lifestyle indicators: mentions of pets, hobbies, interests

    Extract specific activities mentioned and provide supporting quotes from the conversation.

    Transcript:
    ${transcript}

    CRITICAL: You must respond with ONLY valid JSON. No explanatory text before or after the JSON.
    
    Respond with JSON in this exact format:
    {
      "freeTimeActivities": "Descriptive text about their free time activities and interests based on what was mentioned in the conversation",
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
    
    FORMATTING REQUIREMENTS:
    - Return only valid JSON, no extra text or explanations
    - All string values must be properly escaped with double quotes
    - No trailing commas after the last element in arrays or objects
    - Ensure all brackets and braces are properly closed

    Be generous with extracting activities - even brief mentions should be included if they indicate leisure, personal interests, or non-work activities.
    If multiple activities are mentioned, include them all in a comprehensive description.
    `;
  }
}