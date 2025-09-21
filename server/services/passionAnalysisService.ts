// Enhanced AI-powered passion and interest analysis service
import Anthropic from '@anthropic-ai/sdk';
import { SharedAnalysisLogger } from '../utils/logger';
import { UnifiedMetadataGenerator } from '../utils/unifiedMetadataGenerator';

interface PassionAnalysisResult {
  passions: {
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

export class PassionAnalysisService {
  private anthropic: Anthropic;

  constructor() {
    // Defer API key validation to call time for better fallback handling
    this.anthropic = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY || 'dummy-key',
    });
  }

  async analyzePassionsAndInterests(
    transcript: string | TranscriptEntry[],
    participantName?: string
  ): Promise<PassionAnalysisResult> {
    try {
      // Check for API key at call time
      if (!process.env.ANTHROPIC_API_KEY) {
        return this.fallbackAnalysis(
          Array.isArray(transcript) ? this.formatTranscriptEntries(transcript) : transcript,
          'ANTHROPIC_API_KEY not configured'
        );
      }

      SharedAnalysisLogger.info('Starting passion analysis', { 
        transcriptType: Array.isArray(transcript) ? 'structured' : 'text',
        participantName
      });

      // Convert transcript to text if it's an array
      const transcriptText = Array.isArray(transcript) 
        ? this.formatTranscriptEntries(transcript)
        : transcript;

      // Create AI analysis prompt
      const prompt = this.buildPassionAnalysisPrompt(transcriptText, participantName);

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
      
      // Generate comprehensive metadata using UnifiedMetadataGenerator
      const metadata = UnifiedMetadataGenerator.generateMetadata({
        transcript: transcriptText,
        analysisValue: result.passions,
        confidence: result.confidence,
        fieldName: 'passionAnalysis',
        analysisPrompt: prompt,
        extractSourceQuotes: true,
        aiModel: 'claude-3-5-sonnet-20241022',
        aiProvider: 'anthropic'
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
      
      SharedAnalysisLogger.info('Passion analysis completed', {
        confidence: result.confidence,
        quotesFound: result.sourceQuotes.length,
        passionsLength: result.passions.length
      });

      // Return result with properly nested structure for UI
      return {
        passions: {
          value: result.passions,
          confidence: result.confidence,
          summary: result.summary,
          details: {
            ...metadata,
            sourceQuotes: result.sourceQuotes
          }
        }
      };

    } catch (error) {
      SharedAnalysisLogger.error('Passion analysis failed', error);
      
      // Fallback to basic analysis if AI fails
      return this.fallbackAnalysis(
        Array.isArray(transcript) ? this.formatTranscriptEntries(transcript) : transcript
      );
    }
  }

  private formatTranscriptEntries(entries: TranscriptEntry[]): string {
    return entries
      .map(entry => `[${entry.timestamp || 'Unknown'}] ${entry.speaker}: ${entry.text}`)
      .join('\n');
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

  private buildPassionAnalysisPrompt(transcript: string, participantName?: string): string {
    const participantContext = participantName 
      ? `Focus specifically on ${participantName}'s statements, but consider all speakers for context.`
      : 'Analyze all participants, but focus on the main client/customer being interviewed.';

    return `I want you to find out what this person is really passionate about - the stuff that lights them up outside of work. This is a TradieVA strategy session, so let's dig into what makes them tick as a person.

${participantContext}

Here's what I'm after:
1. What do they actually love doing? Not just work stuff - the real personal interests
2. Listen for:
   - What they do for fun
   - Hobbies and interests they mention
   - What gets them excited
   - Family stuff they enjoy
   - Sports, creative things, learning
   - What they're genuinely passionate about in business (not just making money)
   - What really matters to them

3. Give me the actual quotes where they talk about this stuff
4. How sure are you about each one?
5. Focus on the human side - we want to know who they are, not just what they do

TRANSCRIPT:
${transcript}

Just give me clean JSON - no chatter:

{
  "passions": "What they're really into (keep it simple and clear)",
  "confidence": 0.85,
  "sourceQuotes": [
    {
      "quote": "exactly what they said",
      "speaker": "who said it",
      "timestamp": "when they said it",
      "reason": "why this shows what they're passionate about",
      "confidence": 0.9
    }
  ],
  "summary": "What really drives them as a person"
}

Keep it clean:
- Just JSON, nothing else
- Use their exact words
- Make sure it's properly formatted

If you can't find much about their passions, keep confidence low (under 0.3) and tell me what's missing.`;
  }

  private parseAnalysisResponse(content: any): any {
    try {
      let responseText = '';
      
      if (typeof content === 'string') {
        responseText = content;
      } else if (content.type === 'text') {
        responseText = content.text;
      } else {
        throw new Error('Unexpected response format');
      }

      // Extract JSON from response (in case there's extra text)
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No valid JSON found in response');
      }

      const parsed = this.parseJSONWithRecovery(jsonMatch[0]);
      
      // Validate required fields
      if (!parsed.passions || typeof parsed.confidence !== 'number') {
        throw new Error('Invalid response structure');
      }

      return {
        passions: parsed.passions || '',
        confidence: Math.min(Math.max(parsed.confidence || 0, 0), 1),
        sourceQuotes: Array.isArray(parsed.sourceQuotes) ? parsed.sourceQuotes.map((quote: any) => ({
          quote: quote.quote || '',
          speaker: quote.speaker || 'Unknown',
          timestamp: quote.timestamp,
          reason: quote.reason || '',
          confidence: Math.min(Math.max(quote.confidence || 0, 0), 1)
        })) : [],
        summary: parsed.summary || parsed.passions || ''
      };

    } catch (error) {
      SharedAnalysisLogger.error('Failed to parse AI response', error);
      throw new Error('Failed to parse AI analysis response');
    }
  }

  private fallbackAnalysis(transcript: string, reason?: string): any {
    // Simple keyword-based fallback if AI analysis fails
    const passionKeywords = [
      'love', 'enjoy', 'passionate', 'hobby', 'interest', 'like to', 'fun',
      'excited about', 'care about', 'value', 'important to me'
    ];

    const sentences = transcript.split(/[.!?]+/);
    const relevantSentences = sentences.filter(sentence => 
      passionKeywords.some(keyword => 
        sentence.toLowerCase().includes(keyword.toLowerCase())
      )
    ).slice(0, 3);

    const passions = relevantSentences.length > 0
      ? relevantSentences.join('. ').trim()
      : 'No clear passions or interests mentioned in the conversation.';

    const confidence = relevantSentences.length > 0 ? 0.4 : 0.1;

    // Generate comprehensive metadata even for fallback analysis
    const metadata = UnifiedMetadataGenerator.generateMetadata({
      transcript,
      analysisValue: passions,
      confidence,
      fieldName: 'passionAnalysis',
      analysisPrompt: 'Fallback keyword-based analysis (AI analysis failed)',
      customSummary: `Fallback analysis identified ${relevantSentences.length} passion-related mentions`,
      extractSourceQuotes: false,
      aiModel: 'fallback-keyword-analysis',
      aiProvider: 'system'
    });

    // Override with keyword-based sourceQuotes
    const keywordQuotes = relevantSentences.map(sentence => ({
      quote: sentence.trim(),
      speaker: 'Unknown',
      reason: 'Contains passion-related keywords',
      confidence: 0.4
    }));

    if (keywordQuotes.length > 0) {
      metadata.sourceQuotes = keywordQuotes;
    }

    // Return result with properly nested structure for UI
    return {
      passions: {
        value: passions,
        confidence,
        summary: passions,
        details: {
          ...metadata,
          sourceQuotes: keywordQuotes
        }
      }
    };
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