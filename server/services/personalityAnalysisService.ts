// Enhanced AI-powered personality and communication style analysis service
import { SharedAnalysisLogger } from '../utils/logger';
import { aiProvider, AIResponse } from './unifiedAIProvider';
import { UnifiedMetadataGenerator } from '../utils/unifiedMetadataGenerator';

interface PersonalityAnalysisResult {
  personality: {
    value: string;
    confidence: number;
    summary: string;
    details: {
      aiModel?: string;
      aiProvider?: string;
      analysisPrompt?: string;
      analysisTimestamp?: string;
      confidence: number;
      logicSummary?: string;
      sourceQuotes: Array<{
        quote: string;
        speaker: string;
        timestamp?: string;
        reason: string;
        confidence: number;
      }>;
      summary: string;
    };
  };
}

interface TranscriptEntry {
  speaker: string;
  text: string;
  timestamp?: string;
}

export class PersonalityAnalysisService {
  constructor() {
    // No longer need to check for ANTHROPIC_API_KEY specifically
    // The unified AI provider will handle availability checks
  }

  async analyzePersonalityAndCommunication(
    transcript: string | TranscriptEntry[],
    participantName?: string
  ): Promise<PersonalityAnalysisResult> {
    // Convert transcript to text if it's an array (moved outside try for catch access)
    const transcriptText = Array.isArray(transcript) 
      ? this.formatTranscriptEntries(transcript)
      : transcript;

    try {
      SharedAnalysisLogger.info('Starting personality analysis', { 
        transcriptType: Array.isArray(transcript) ? 'structured' : 'text',
        participantName
      });

      // Create AI analysis prompt
      const prompt = this.buildPersonalityAnalysisPrompt(transcriptText, participantName);

      // Call unified AI provider (will use Claude first, fallback to OpenAI if needed)
      const response = await aiProvider.getCompletion({
        prompt,
        maxTokens: 2000,
        temperature: 0.1,
        responseFormat: 'json'
      });

      // Parse the response
      const result = this.parseAnalysisResponse(response.content);
      
      // Generate comprehensive metadata using UnifiedMetadataGenerator
      const metadata = UnifiedMetadataGenerator.generateMetadata({
        transcript: transcriptText,
        analysisValue: result.personality,
        confidence: result.confidence,
        fieldName: 'personalityAnalysis',
        analysisPrompt: prompt,
        extractSourceQuotes: true,
        aiModel: response.model,
        aiProvider: response.provider
      });
      
      // Add comprehensive metadata to result
      result.analysisPrompt = metadata.analysisPrompt;
      result.aiProvider = metadata.aiProvider;
      result.aiModel = metadata.aiModel;
      result.analysisTimestamp = metadata.analysisTimestamp;
      // Keep existing sourceQuotes from AI analysis but enhance with metadata structure
      if (result.sourceQuotes && result.sourceQuotes.length > 0) {
        metadata.sourceQuotes = result.sourceQuotes;
      }
      
      SharedAnalysisLogger.info('Personality analysis completed', {
        confidence: result.confidence,
        quotesFound: result.sourceQuotes.length,
        personalityLength: result.personality.length,
        aiModel: response.model,
        aiProvider: response.provider,
        processingTime: response.processingTime
      });

      // Return result with properly nested structure for UI
      return {
        personality: {
          value: result.personality,
          confidence: result.confidence,
          summary: result.summary,
          details: {
            ...metadata,
            confidence: metadata.confidence || result.confidence || 0.0,
            sourceQuotes: result.sourceQuotes
          }
        }
      };

    } catch (error) {
      SharedAnalysisLogger.error('Personality analysis failed', { error: error instanceof Error ? error.message : String(error) });
      // Return fallback result with unified metadata instead of throwing
      return this.createFallbackResult(transcriptText, `AI analysis failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  private formatTranscriptEntries(entries: TranscriptEntry[]): string {
    return entries
      .map(entry => `[${entry.timestamp || 'Unknown'}] ${entry.speaker}: ${entry.text}`)
      .join('\n');
  }

  private createFallbackResult(transcript: string, reason: string): any {
    // Generate comprehensive metadata even for fallback analysis
    const metadata = UnifiedMetadataGenerator.generateMetadata({
      transcript,
      analysisValue: '',
      confidence: 0.1,
      fieldName: 'personalityAnalysis',
      analysisPrompt: `Fallback analysis (${reason})`,
      customSummary: `Fallback personality analysis: ${reason}`,
      extractSourceQuotes: false,
      aiModel: 'fallback-keyword-analysis',
      aiProvider: 'system'
    });

    // Return result with properly nested structure for UI
    return {
      personality: {
        value: '',
        confidence: 0.1,
        summary: `Analysis failed: ${reason}`,
        details: {
          ...metadata,
          sourceQuotes: []
        }
      }
    };
  }

  private parseTranscriptToEntries(transcriptText: string): TranscriptEntry[] {
    const lines = transcriptText.split('\n');
    return lines.map(line => {
      const match = line.match(/^\[([^\]]*)\]\s*([^:]+):\s*(.+)$/);
      if (match) {
        return {
          timestamp: match[1],
          speaker: match[2].trim(),
          text: match[3].trim()
        };
      }
      return {
        speaker: 'Unknown',
        text: line.trim()
      };
    }).filter(entry => entry.text.length > 0);
  }

  private buildPersonalityAnalysisPrompt(transcript: string, participantName?: string): string {
    const targetSpeaker = participantName || 'the client';
    
    return `
Hey there! I need you to dig into this conversation and figure out what ${targetSpeaker} is really like as a person. What makes them tick? How do they communicate?

Here's what we're working with:
${transcript}

What I'm looking for:
1. What's ${targetSpeaker}'s personality like? Are they chatty or quiet? Detail person or big picture thinker? Straight shooter or more diplomatic?
2. How do they like to communicate? Quick phone calls or detailed emails? Fast decisions or need time to think it through?
3. Give me 2-3 real examples from the conversation that show these traits
4. How confident are you about each example? (Rate it 0.1 to 1.0)

Just give me the straight JSON - no fluff, no explanations:

{
  "personality": "Tell me what they're like in plain English (2-3 sentences)",
  "confidence": 0.75,
  "sourceQuotes": [
    {
      "quote": "Exactly what they said",
      "speaker": "Who said it",
      "timestamp": "When they said it",
      "reason": "Why this shows their personality",
      "confidence": 0.8
    }
  ],
  "summary": "Bottom line: what's their style?"
}

Focus on:
- How do they talk? Direct or beat around the bush? Tech-heavy or keep it simple?
- Quick decision maker or need to sleep on it?
- People person or task-focused? Detail lover or big picture?
- Like structure or go with the flow?

Keep it real:
- Just JSON, nothing else
- Use their exact words from the conversation
- Make it clean and error-free`;
  }

  private parseAnalysisResponse(content: any): any {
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