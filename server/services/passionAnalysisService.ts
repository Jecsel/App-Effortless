// Enhanced AI-powered passion and interest analysis service
import Anthropic from '@anthropic-ai/sdk';
import { SharedAnalysisLogger } from '../utils/logger';
import { promptService } from './promptService';
import { configService } from './configService';

interface PassionAnalysisResult {
  passions: string;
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

interface TranscriptEntry {
  speaker: string;
  text: string;
  timestamp?: string;
}

export class PassionAnalysisService {
  private anthropic: Anthropic;

  constructor() {
    if (!process.env.ANTHROPIC_API_KEY) {
      throw new Error('ANTHROPIC_API_KEY is required for passion analysis');
    }
    
    this.anthropic = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY,
    });
  }

  async analyzePassionsAndInterests(
    transcript: string | TranscriptEntry[],
    participantName?: string
  ): Promise<PassionAnalysisResult> {
    try {
      SharedAnalysisLogger.info('Starting passion analysis', { 
        transcriptType: Array.isArray(transcript) ? 'structured' : 'text',
        participantName
      });

      // Convert transcript to text if it's an array
      const transcriptText = Array.isArray(transcript) 
        ? this.formatTranscriptEntries(transcript)
        : transcript;

      // Create AI analysis prompt
      const prompt = await this.buildPassionAnalysisPrompt(transcriptText, participantName);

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
      
      // Add prompt and metadata
      result.analysisPrompt = prompt;
      result.aiProvider = 'claude';
      result.aiModel = 'claude-3-5-sonnet-20241022';
      result.analysisTimestamp = new Date().toISOString();
      
      SharedAnalysisLogger.info('Passion analysis completed', {
        confidence: result.confidence,
        quotesFound: result.sourceQuotes.length,
        passionsLength: result.passions.length
      });

      return result;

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

  private async buildPassionAnalysisPrompt(transcript: string, participantName?: string): Promise<string> {
    // Check if we should use hardcoded prompts
    const useHardcoded = await configService.useHardcodedPrompts();
    
    const participantContext = participantName 
      ? `Focus specifically on ${participantName}'s statements, but consider all speakers for context.`
      : 'Analyze all participants, but focus on the main client/customer being interviewed.';

    if (!useHardcoded) {
      // Try to use database prompt
      SharedAnalysisLogger.info('Attempting to use database prompt for passion analysis');
      const dbPrompt = await promptService.getPromptWithVariables('passion', {
        participantContext,
        transcript
      });
      
      if (dbPrompt) {
        SharedAnalysisLogger.info('Using database prompt for passion analysis');
        return dbPrompt;
      }
      
      SharedAnalysisLogger.warn('Database prompt not found, falling back to hardcoded prompt');
    } else {
      SharedAnalysisLogger.info('Using hardcoded prompt for passion analysis (toggle enabled)');
    }

    // Use hardcoded prompt
    return `I want you to find out what this person is really passionate about - the stuff that lights them up outside of work. This is a TradieVA strategy session, so let's dig into what makes them tick as a person.

${participantContext}

Analyze the transcript and provide a single paragraph (maximum 7 sentences) describing what the client is passionate about and interested in outside of their work. Include: (1) hobbies or recreational activities mentioned, (2) personal interests or topics they get excited about, (3) activities they do for fun or relaxation, (4) things they care deeply about (family, causes, sports teams, etc.), and (5) any dreams, goals, or aspirations beyond their business. Look for moments where they light up, speak enthusiastically, or share personal anecdotes. If no personal interests are explicitly mentioned, note what can be inferred from their values and priorities.

TRANSCRIPT:
${transcript}

Respond in JSON format:

{
  "passions": "A single paragraph (max 7 sentences) describing their personal passions, hobbies, and interests outside of work based on the criteria above",
  "confidence": 0.85,
  "sourceQuotes": [
    {
      "quote": "exactly what they said that reveals their interests",
      "speaker": "who said it",
      "timestamp": "when they said it",
      "reason": "what this reveals about their passions and personal interests",
      "confidence": 0.9
    }
  ],
  "summary": "Brief summary of their core passions and interests"
}

Keep it clean:
- Just JSON, nothing else
- Use their exact words in quotes
- Make sure it's properly formatted

If you can't find enough evidence, keep confidence low (under 0.3) and tell me what's missing.`;
  }

  private parseAnalysisResponse(content: any): PassionAnalysisResult {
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

  private fallbackAnalysis(transcript: string): PassionAnalysisResult {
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

    return {
      passions,
      confidence: relevantSentences.length > 0 ? 0.4 : 0.1,
      sourceQuotes: relevantSentences.map(sentence => ({
        quote: sentence.trim(),
        speaker: 'Unknown',
        reason: 'Contains passion-related keywords',
        confidence: 0.4
      })),
      summary: passions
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