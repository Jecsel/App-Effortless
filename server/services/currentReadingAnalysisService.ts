import Anthropic from '@anthropic-ai/sdk';
import { SharedAnalysisLogger } from '../utils/logger';
import { promptService } from './promptService';
import { configService } from './configService';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY
});

interface TranscriptEntry {
  speaker: string;
  text: string;
  timestamp?: string;
}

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
  async analyzeCurrentReading(transcript: string | TranscriptEntry[]): Promise<CurrentReadingAnalysisResult> {
    SharedAnalysisLogger.info('Starting current reading/learning analysis', {
      transcriptType: Array.isArray(transcript) ? 'structured' : 'text',
      entryCount: Array.isArray(transcript) ? transcript.length : undefined
    });

    // Convert transcript to text if it's an array
    const transcriptText = Array.isArray(transcript) 
      ? this.formatTranscriptEntries(transcript)
      : transcript;

    try {
      const prompt = await this.buildCurrentReadingPrompt(transcriptText);
      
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

  private formatTranscriptEntries(entries: TranscriptEntry[]): string {
    return entries
      .map(entry => `[${entry.timestamp || 'Unknown'}] ${entry.speaker}: ${entry.text}`)
      .join('\n');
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
Analyze the transcript and provide a single paragraph (maximum 7 sentences) describing what the client is currently reading, learning about, or engaged with professionally. Include: (1) any business methodologies or frameworks mentioned, (2) courses, conferences, or events attended, (3) books, podcasts, or educational content referenced, (4) systems or tools they're learning to implement, and (5) what's notably absent from the conversation. Use specific quotes from the transcript when relevant. If no learning activities are mentioned, explicitly state this.

Transcript:
${transcript}

Return your analysis as JSON with supporting evidence:

{
  "currentReading": "Your single paragraph analysis here (7 sentences max)",
  "confidence": 0.7,
  "sourceQuotes": [
    {
      "quote": "exact quote that shows their learning/reading interests",
      "speaker": "speaker name",
      "timestamp": "MM:SS or MM:SS.SSS if available", 
      "reason": "why this reveals their learning activities",
      "confidence": 0.8
    }
  ],
  "summary": "One-sentence summary of their current learning focus"
}

Just give me clean JSON, nothing else.`;
  }
}