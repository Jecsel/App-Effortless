// Enhanced AI-powered personality and communication style analysis service
import Anthropic from '@anthropic-ai/sdk';
import { SharedAnalysisLogger } from '../utils/logger';

interface PersonalityAnalysisResult {
  personality: string;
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

interface TranscriptEntry {
  speaker: string;
  text: string;
  timestamp?: string;
}

export class PersonalityAnalysisService {
  private anthropic: Anthropic;

  constructor() {
    if (!process.env.ANTHROPIC_API_KEY) {
      throw new Error('ANTHROPIC_API_KEY is required for personality analysis');
    }
    
    this.anthropic = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY,
    });
  }

  async analyzePersonalityAndCommunication(
    transcript: string | TranscriptEntry[],
    participantName?: string
  ): Promise<PersonalityAnalysisResult> {
    try {
      SharedAnalysisLogger.info('Starting personality analysis', { 
        transcriptType: Array.isArray(transcript) ? 'structured' : 'text',
        participantName
      });

      // Convert transcript to text if it's an array
      const transcriptText = Array.isArray(transcript) 
        ? this.formatTranscriptEntries(transcript)
        : transcript;

      // Create AI analysis prompt
      const prompt = this.buildPersonalityAnalysisPrompt(transcriptText, participantName);

      // Call Claude API
      const response = await this.anthropic.messages.create({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 2000,
        temperature: 0.1,
        messages: [{
          role: 'user',
          content: prompt
        }]
      });

      // Parse the response
      const result = this.parseAnalysisResponse(response.content[0]);
      
      SharedAnalysisLogger.info('Personality analysis completed', {
        confidence: result.confidence,
        quotesFound: result.sourceQuotes.length,
        personalityLength: result.personality.length
      });

      return result;

    } catch (error) {
      SharedAnalysisLogger.error('Personality analysis failed', { error: error instanceof Error ? error.message : String(error) });
      throw new Error(`Personality analysis failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  private formatTranscriptEntries(entries: TranscriptEntry[]): string {
    return entries
      .map(entry => `[${entry.timestamp || 'Unknown'}] ${entry.speaker}: ${entry.text}`)
      .join('\n');
  }

  private buildPersonalityAnalysisPrompt(transcript: string, participantName?: string): string {
    const targetSpeaker = participantName || 'the client';
    
    return `
You are an expert personality and communication style analyst. Analyze this sales call transcript to extract personality traits and communication patterns for ${targetSpeaker}.

TRANSCRIPT:
${transcript}

ANALYSIS REQUIREMENTS:
1. Identify personality characteristics and communication style for ${targetSpeaker}
2. Focus on traits like: introvert/extrovert, detail-oriented/big picture, direct/diplomatic, technical/non-technical, formal/casual
3. Look for communication preferences: email vs phone, quick decisions vs deliberation, likes structure vs flexibility
4. Extract 2-3 specific supporting quotes that demonstrate these traits
5. Provide confidence scores for each quote (0.1-1.0)

CRITICAL: You must respond with ONLY valid JSON. No explanatory text before or after the JSON.

RESPONSE FORMAT (valid JSON only):
{
  "personality": "Brief description of personality traits and communication style (2-3 sentences)",
  "confidence": 0.75,
  "sourceQuotes": [
    {
      "quote": "Exact quote from transcript",
      "speaker": "Speaker name",
      "timestamp": "Time if available",
      "reason": "Why this quote demonstrates personality/communication style",
      "confidence": 0.8
    }
  ],
  "summary": "One sentence summary of key personality insights"
}

ANALYSIS FOCUS:
- Communication patterns (direct, indirect, technical, casual)
- Decision-making style (quick, deliberative, collaborative)
- Personality traits (analytical, relationship-focused, detail-oriented)
- Work style preferences (structured, flexible, independent)
- Interaction preferences (formal, casual, technical discussion)

FORMATTING REQUIREMENTS:
- Return only valid JSON, no extra text or explanations
- All string values must be properly escaped with double quotes
- No trailing commas after the last element in arrays or objects
- Ensure all brackets and braces are properly closed
- Quotes must be verbatim from the transcript`;
  }

  private parseAnalysisResponse(content: any): PersonalityAnalysisResult {
    try {
      let textContent = '';
      
      if (typeof content === 'string') {
        textContent = content;
      } else if (content && content.text) {
        textContent = content.text;
      } else {
        throw new Error('Invalid response format');
      }

      // Extract JSON from the response
      const jsonMatch = textContent.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No JSON found in response');
      }

      const parsed = this.parseJSONWithRecovery(jsonMatch[0]);

      // Validate response structure
      if (!parsed.personality || !Array.isArray(parsed.sourceQuotes)) {
        throw new Error('Invalid response structure');
      }

      // Ensure all required fields exist with defaults
      return {
        personality: parsed.personality || '',
        confidence: Math.min(parsed.confidence || 0.5, 0.90), // Cap at 90%
        sourceQuotes: (parsed.sourceQuotes || []).map((quote: any) => ({
          quote: quote.quote || '',
          speaker: quote.speaker || 'Unknown',
          timestamp: quote.timestamp || '',
          reason: quote.reason || '',
          confidence: Math.min(quote.confidence || 0.5, 0.90) // Cap individual quotes at 90%
        })),
        summary: parsed.summary || ''
      };

    } catch (error) {
      SharedAnalysisLogger.error('Failed to parse personality analysis response', { error: error instanceof Error ? error.message : String(error) });
      
      // Return fallback result
      return {
        personality: '',
        confidence: 0.0,
        sourceQuotes: [],
        summary: 'Analysis could not be completed'
      };
    }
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
}