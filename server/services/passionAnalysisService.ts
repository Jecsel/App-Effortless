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
    
    SharedAnalysisLogger.info('🔍 [PASSION] Checking prompt mode', {
      useHardcodedPrompts: useHardcoded,
      participantName: participantName || 'none',
      timestamp: new Date().toISOString()
    });
    
    const participantContext = participantName 
      ? `Focus specifically on ${participantName}'s statements, but consider all speakers for context.`
      : 'Analyze all participants, but focus on the main client/customer being interviewed.';

    if (!useHardcoded) {
      // Try to use database prompt
      SharedAnalysisLogger.info('📊 [PASSION] Attempting to use DATABASE prompt', {
        promptKey: 'passions',
        hasParticipantName: !!participantName
      });
      
      const dbPrompt = await promptService.getPromptWithVariables('passions', {
        participantContext,
        transcript
      });
      
      if (dbPrompt) {
        SharedAnalysisLogger.info('✅ [PASSION] Successfully using DATABASE prompt', {
          promptLength: dbPrompt.length,
          promptPreview: dbPrompt.substring(0, 100) + '...'
        });
        return dbPrompt;
      }
      
      SharedAnalysisLogger.warn('⚠️ [PASSION] Database prompt not found, falling back to HARDCODED prompt', {
        reason: 'No database prompt available for key: passion'
      });
    } else {
      SharedAnalysisLogger.info('📝 [PASSION] Using HARDCODED prompt (toggle enabled)', {
        reason: 'useHardcodedPrompts toggle is set to true'
      });
    }

    // Use hardcoded prompt
    return `I want you to find out what this person is passionate about - both personal interests AND what drives them in their work. This is a TradieVA strategy session, so we need to understand what makes them tick.

${participantContext}

Analyze the transcript to identify passions in this priority order:
1. PERSONAL INTERESTS: Hobbies, sports, family activities, recreational pursuits mentioned
2. CRAFT PRIDE: What aspects of their trade/work they take pride in or enjoy
3. BUSINESS PASSION: What excites them about their business or industry
4. VALUES & DRIVERS: What they care deeply about (quality, relationships, growth)

Write a single paragraph (maximum 7 sentences) as if answering "What are you passionate about?" 
- If personal hobbies are mentioned, focus on those
- If not, describe their passion for their craft/trade/work
- Always find SOMETHING they care about, even if it's work-related

TRANSCRIPT:
${transcript}

CRITICAL INSTRUCTIONS:
1. Respond ONLY with valid JSON - no explanations, no text before or after
2. Start your response with { and end with }
3. Never return placeholder text like "List your passions..." 
4. If no personal hobbies found, describe work passions instead

{
  "passions": "A single paragraph describing what they're passionate about - personal interests if mentioned, otherwise their craft/work passions. NEVER use placeholder text.",
  "confidence": 0.85,
  "sourceQuotes": [
    {
      "quote": "exactly what they said that reveals their interests",
      "speaker": "who said it",
      "timestamp": "when they said it",
      "reason": "what this reveals about their passions",
      "confidence": 0.9
    }
  ],
  "summary": "2-3 sentences explaining what type of passions were found (personal vs work) and confidence level"
}

Remember: 
- Always find something they care about, even if work-related
- Never return "List your passions..." or similar placeholder text
- Pure JSON only`;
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

      // Log the raw response for debugging
      SharedAnalysisLogger.info('Raw Claude response for passions', {
        responseType: typeof responseText,
        responseLength: responseText.length,
        responsePreview: responseText.substring(0, 200)
      });

      let parsed = null;
      
      // Strategy 1: Look for JSON in code blocks
      const codeBlockMatch = responseText.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
      if (codeBlockMatch) {
        try {
          parsed = this.parseJSONWithRecovery(codeBlockMatch[1]);
          SharedAnalysisLogger.info('Successfully parsed JSON from code block');
        } catch (e) {
          SharedAnalysisLogger.warn('Failed to parse JSON from code block', { error: e });
        }
      }
      
      // Strategy 2: Find complete JSON object (improved regex)
      if (!parsed) {
        const jsonMatch = responseText.match(/\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/);
        if (jsonMatch) {
          try {
            parsed = this.parseJSONWithRecovery(jsonMatch[0]);
            SharedAnalysisLogger.info('Successfully parsed standalone JSON object');
          } catch (e) {
            SharedAnalysisLogger.warn('Failed to parse standalone JSON', { error: e });
          }
        }
      }
      
      // Strategy 3: Extract from end of response (AI often puts JSON at end)
      if (!parsed) {
        const lastBrace = responseText.lastIndexOf('{');
        if (lastBrace !== -1) {
          const possibleJson = responseText.substring(lastBrace);
          try {
            parsed = this.parseJSONWithRecovery(possibleJson);
            SharedAnalysisLogger.info('Successfully parsed JSON from end of response');
          } catch (e) {
            SharedAnalysisLogger.warn('Failed to parse JSON from end', { error: e });
          }
        }
      }
      
      // Strategy 4: Try the entire response as JSON (in case it's pure JSON)
      if (!parsed) {
        try {
          parsed = this.parseJSONWithRecovery(responseText);
          SharedAnalysisLogger.info('Successfully parsed entire response as JSON');
        } catch (e) {
          SharedAnalysisLogger.error('All JSON extraction strategies failed');
          throw new Error('No valid JSON found in response');
        }
      }
      
      // Handle field name variations and extract passions field
      let passions = '';
      
      // Try different field names and structures
      if (parsed.passions) {
        if (typeof parsed.passions === 'string') {
          passions = parsed.passions;
        } else if (typeof parsed.passions === 'object') {
          // Handle nested structure
          if (parsed.passions.text) {
            passions = String(parsed.passions.text);
          } else if (parsed.passions.content) {
            passions = String(parsed.passions.content);
          } else if (Array.isArray(parsed.passions)) {
            passions = parsed.passions.join(' ');
          } else {
            passions = JSON.stringify(parsed.passions);
          }
        }
      } else if (parsed.passion) {
        passions = String(parsed.passion);
      } else if (parsed.interests) {
        passions = String(parsed.interests);
      }
      
      // Log the extracted passions for debugging
      SharedAnalysisLogger.info('Extracted passions field', {
        fieldType: typeof passions,
        fieldLength: passions.length,
        fieldPreview: passions.substring(0, 200),
        parsedKeys: Object.keys(parsed)
      });
      
      // Use let for confidence so we can update it if needed
      let confidence = parsed.confidence || parsed.confidence_score || parsed.score || 0;
      const sourceQuotes = parsed.sourceQuotes || parsed.source_quotes || parsed.quotes || [];
      
      // Generate a better summary if missing or enhance existing one
      let summary = parsed.summary || '';
      
      // Check for unhelpful/generic summaries that just repeat the prompt
      const isUnhelpfulSummary = !summary || 
        summary.length < 20 || 
        summary.toLowerCase().includes('list your passions') ||
        summary.toLowerCase().includes('identified passions:') ||
        summary.toLowerCase().includes('what are you passionate') ||
        summary.toLowerCase().startsWith('passions:') ||
        summary.toLowerCase() === 'passions' ||
        summary.length < 50;
      
      if (isUnhelpfulSummary) {
        // Generate meaningful summary based on confidence level and what was found
        if (confidence < 0.3) {
          summary = `No clear personal passions or interests were discussed in this conversation. The transcript appears to focus primarily on business topics without revealing personal hobbies or interests. To get better insights, consider asking directly about hobbies, weekend activities, or personal goals.`;
        } else if (confidence < 0.6) {
          if (sourceQuotes.length > 0) {
            summary = `Some hints of personal interests were detected in the conversation but without enough detail for high confidence. ${sourceQuotes.length} relevant quote${sourceQuotes.length > 1 ? 's were' : ' was'} found that suggested possible interests, but more specific discussion about hobbies and passions would provide clearer insights.`;
          } else {
            summary = `Limited evidence of personal interests found. The conversation touched on some areas that might indicate passions but didn't explore them in detail. More direct questions about hobbies, sports, family activities, or personal goals would help identify clear passions.`;
          }
        } else {
          if (passions && passions.length > 20) {
            const passionPreview = passions.substring(0, 150).replace(/\s+/g, ' ').trim();
            summary = `Strong evidence of personal interests found in the conversation. The analysis identified clear passions including: ${passionPreview}${passions.length > 150 ? '...' : ''}. These were mentioned with enough detail and context to have high confidence in the analysis.`;
          } else if (sourceQuotes.length > 0) {
            summary = `Clear indicators of personal interests were found based on ${sourceQuotes.length} specific quote${sourceQuotes.length > 1 ? 's' : ''} from the conversation. The person showed enthusiasm when discussing these topics, providing good confidence in identifying their passions.`;
          } else {
            summary = `Personal interests were identified with good confidence based on the conversation content. The discussion revealed clear areas of passion and enthusiasm outside of work.`;
          }
        }
      }
      
      // Validate we have at least some content
      if (!passions && !summary) {
        SharedAnalysisLogger.error('No passion content found', {
          parsedKeys: Object.keys(parsed),
          parsedStructure: JSON.stringify(parsed).substring(0, 500)
        });
        throw new Error('No passion content found in parsed response');
      }

      // Check for placeholder text and replace with meaningful content
      if (passions.toLowerCase().includes('list your passions') || 
          passions.toLowerCase().includes('your passions and interests') ||
          passions.length < 20) {
        SharedAnalysisLogger.warn('Placeholder or insufficient passion text detected, generating work-focused passions', {
          originalPassions: passions,
          confidence: confidence
        });
        
        // Generate a meaningful response about work passion
        passions = `While personal hobbies weren't discussed in this conversation, there's clear passion for quality craftsmanship and building strong client relationships. The focus appears to be on delivering exceptional work and maintaining high professional standards. Understanding work-life balance and personal interests would require a more personal conversation about activities outside of business hours.`;
        
        // Lower confidence since we're making assumptions
        confidence = Math.min(confidence, 0.3);
      }

      // Clean up conversational prefixes from the passions text
      const cleanedPassions = this.removeConversationalPrefixes(passions);
      const cleanedSummary = this.removeConversationalPrefixes(summary);

      return {
        passions: cleanedPassions,
        confidence: Math.min(Math.max(confidence, 0), 1),
        sourceQuotes: Array.isArray(sourceQuotes) ? sourceQuotes.map((quote: any) => ({
          quote: quote.quote || '',
          speaker: quote.speaker || 'Unknown',
          timestamp: quote.timestamp,
          reason: quote.reason || '',
          confidence: Math.min(Math.max(quote.confidence || 0, 0), 1)
        })) : [],
        summary: cleanedSummary
      };

    } catch (error) {
      SharedAnalysisLogger.error('Failed to parse AI response', error);
      // Log the actual response for debugging
      SharedAnalysisLogger.error('Raw response that failed to parse:', { 
        response: typeof content === 'object' ? JSON.stringify(content).substring(0, 500) : String(content).substring(0, 500)
      });
      throw new Error('Failed to parse AI analysis response');
    }
  }

  private removeConversationalPrefixes(text: any): string {
    // Handle non-string inputs
    if (!text) return '';
    
    // Convert to string if not already
    let textStr = '';
    if (typeof text === 'string') {
      textStr = text;
    } else if (typeof text === 'object') {
      // Handle object/array responses from AI
      if (Array.isArray(text)) {
        // If it's an array, join the elements
        textStr = text.map(item => typeof item === 'string' ? item : JSON.stringify(item)).join(' ');
      } else if (text.text) {
        // If it has a text property, use that
        textStr = String(text.text);
      } else if (text.content) {
        // If it has a content property, use that
        textStr = String(text.content);
      } else if (text.passions) {
        // If it has a passions property (nested structure), use that
        textStr = String(text.passions);
      } else {
        // Otherwise convert to string
        textStr = JSON.stringify(text);
      }
    } else {
      // For any other type, convert to string
      textStr = String(text);
    }
    
    // Log the conversion for debugging
    SharedAnalysisLogger.info('Converting text for prefix removal', {
      originalType: typeof text,
      isArray: Array.isArray(text),
      convertedLength: textStr.length,
      preview: textStr.substring(0, 100)
    });
    
    // Common prefixes to remove (case insensitive)
    const prefixPatterns = [
      /^Based on the conversation,?\s*/i,
      /^From the discussion,?\s*/i,
      /^From the transcript,?\s*/i,
      /^According to the conversation,?\s*/i,
      /^In the conversation,?\s*/i,
      /^During the discussion,?\s*/i,
      /^The client appears to\s*/i,
      /^The person appears to\s*/i,
      /^They appear to\s*/i,
      /^It appears that\s*/i,
      /^It seems that\s*/i,
      /^Looking at the transcript,?\s*/i,
      /^From what was discussed,?\s*/i,
      /^In the meeting,?\s*/i,
      /^Throughout the conversation,?\s*/i
    ];
    
    let cleanedText = textStr.trim();
    
    // Remove any matching prefix
    for (const pattern of prefixPatterns) {
      cleanedText = cleanedText.replace(pattern, '');
    }
    
    // Ensure first letter is capitalized after cleaning
    if (cleanedText.length > 0) {
      cleanedText = cleanedText[0].toUpperCase() + cleanedText.slice(1);
    }
    
    return cleanedText;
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