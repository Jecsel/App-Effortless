// Enhanced AI-powered passion and interest analysis service
import Anthropic from '@anthropic-ai/sdk';
import { SharedAnalysisLogger } from '../utils/logger';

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

  private buildPassionAnalysisPrompt(transcript: string, participantName?: string): string {
    const participantContext = participantName 
      ? `Focus specifically on ${participantName}'s statements, but consider all speakers for context.`
      : 'Analyze all participants, but focus on the main client/customer being interviewed.';

    return `You are an expert at analyzing business conversations to extract personal passions and interests. Analyze this TradieVA strategy session transcript to identify the customer's passions, interests, hobbies, and what drives them personally.

${participantContext}

ANALYSIS REQUIREMENTS:
1. Extract genuine passions and interests mentioned directly or implied
2. Look for statements about:
   - What they love doing outside of work
   - Hobbies and personal interests
   - What motivates them personally
   - Family activities they enjoy
   - Sports, creative pursuits, learning interests
   - What they're passionate about in business (beyond just profit)
   - Personal values and what matters to them

3. Identify specific quotes that support your analysis
4. Provide confidence scores for each finding
5. Focus on personal/human elements, not just business interests

TRANSCRIPT:
${transcript}

Respond ONLY with valid JSON in this exact format:
{
  "passions": "A concise summary of their main passions and interests",
  "confidence": 0.85,
  "sourceQuotes": [
    {
      "quote": "exact quote from transcript",
      "speaker": "speaker name",
      "timestamp": "timestamp if available",
      "reason": "why this indicates a passion/interest",
      "confidence": 0.9
    }
  ],
  "summary": "Brief explanation of what drives this person personally"
}

If no clear passions are mentioned, respond with confidence below 0.3 and indicate what information is missing.`;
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

      const parsed = JSON.parse(jsonMatch[0]);
      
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
}