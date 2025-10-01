import Anthropic from '@anthropic-ai/sdk';
import { SharedAnalysisLogger } from '../utils/logger';
import { promptService } from './promptService';
import { configService } from './configService';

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
  analysisPrompt?: string;
  aiProvider?: string;
  aiModel?: string;
  analysisTimestamp?: string;
}

export class CurrentReadingAnalysisService {
  async analyzeCurrentReading(transcript: string): Promise<CurrentReadingAnalysisResult> {
    SharedAnalysisLogger.info('Starting current reading/learning analysis', {
      transcriptType: typeof transcript,
    });

    try {
      const prompt = await this.buildCurrentReadingPrompt(transcript);
      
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
          SharedAnalysisLogger.error('JSON parsing failed in current reading analysis', parseError);
          // Return fallback result
          return {
            currentReading: '',
            confidence: 0.1,
            sourceQuotes: [],
            summary: 'Analysis failed due to response parsing error'
          };
        }
        
        const result: CurrentReadingAnalysisResult = {
          currentReading: analysisResult.currentReading || '',
          confidence: Math.min(analysisResult.confidence || 0.6, 0.9),
          sourceQuotes: analysisResult.sourceQuotes || [],
          summary: analysisResult.summary || 'Current reading/learning interests inferred from conversation context.',
          analysisPrompt: prompt,
          aiProvider: 'claude',
          aiModel: 'claude-3-5-sonnet-20241022',
          analysisTimestamp: new Date().toISOString()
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

  private async buildCurrentReadingPrompt(transcript: string): Promise<string> {
    // Check if we should use hardcoded prompts
    const useHardcoded = await configService.useHardcodedPrompts();
    
    if (!useHardcoded) {
      // Try to use database prompt
      SharedAnalysisLogger.info('Attempting to use database prompt for current reading analysis');
      const dbPrompt = await promptService.getPromptWithVariables('current_reading', {
        transcript
      });
      
      if (dbPrompt) {
        SharedAnalysisLogger.info('Using database prompt for current reading analysis');
        return dbPrompt;
      }
      
      SharedAnalysisLogger.warn('Database prompt not found, falling back to hardcoded prompt');
    } else {
      SharedAnalysisLogger.info('Using hardcoded prompt for current reading analysis (toggle enabled)');
    }
    
    // Use hardcoded prompt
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

    CRITICAL: Your response must be ONLY valid JSON without any additional text, code blocks, or formatting. No markdown, no explanations - just the raw JSON object.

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

    FORMATTING REQUIREMENTS:
    - Return ONLY the JSON object - no markdown, no code blocks, no additional text
    - Ensure all arrays have proper comma separation between elements
    - Ensure all strings are properly quoted
    - Ensure all object properties are separated by commas
    - End all arrays and objects properly with ] and }
    - Double-check your JSON syntax before responding
    `;
  }
}