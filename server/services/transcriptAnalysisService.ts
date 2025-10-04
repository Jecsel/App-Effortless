import { db } from '../db';
import { meetings, transcripts, analysisPrompts } from '../../shared/schema';
import { eq, and, or, sql } from 'drizzle-orm';
import { SharedAnalysisLogger } from '../utils/logger';
import { aiProvider, AIResponse } from './unifiedAIProvider';
import { storage } from '../storage';

// TypeScript interfaces
export interface FieldAnalysisResult {
  fieldName: string;
  value: any;
  metadata: {
    dataSource: 'ai_analysis';
    analysisDetails: {
      prompt: string;
      model: string;
      provider: string;
      confidence: number;
      timestamp: string;
    };
    evidence: Array<{
      quote: string;
      speaker: string;
      timestamp: string;
      reasoning?: string;
    }>;
    emptyReason?: string;
  };
}

interface TranscriptEntry {
  speaker: string;
  text: string;
  timestamp?: string;
  duration?: number;
}

interface AnalysisFieldPrompt {
  fieldName: string;
  promptKey: string;
  promptTemplate: string;
  step: number;
  fieldConfig?: any;
}

interface TranscriptAnalysisResult {
  meetingId: number;
  analysisTimestamp: string;
  fields: FieldAnalysisResult[];
  errors: string[];
  status: 'success' | 'partial' | 'failed';
}

interface AIFieldAnalysisResponse {
  value: any;
  confidence: number;
  evidence: Array<{
    quote: string;
    speaker: string;
    timestamp: string;
    reasoning: string;
  }>;
  isEmpty?: boolean;
  emptyReason?: string;
}

export class TranscriptAnalysisService {
  private readonly CONFIDENCE_THRESHOLD = 0.3;
  private readonly MAX_RETRIES = 2;

  /**
   * Main entry point for transcript analysis
   */
  async analyzeTranscript(meetingId: number): Promise<TranscriptAnalysisResult> {
    const startTime = Date.now();
    const errors: string[] = [];
    const fields: FieldAnalysisResult[] = [];
    
    try {
      SharedAnalysisLogger.info('Starting transcript analysis', { meetingId });

      // Step 1: Validate and fetch transcript
      const transcript = await this.fetchTranscript(meetingId);
      if (!transcript) {
        const error = `No transcript found for meeting ID ${meetingId}`;
        SharedAnalysisLogger.error(error);
        return {
          meetingId,
          analysisTimestamp: new Date().toISOString(),
          fields: [],
          errors: [error],
          status: 'failed'
        };
      }

      // Step 2: Fetch prompts for Steps 1-3
      const fieldPrompts = await this.fetchFieldPrompts();
      if (fieldPrompts.length === 0) {
        const error = 'No analysis prompts configured for Steps 1-3';
        SharedAnalysisLogger.error(error);
        return {
          meetingId,
          analysisTimestamp: new Date().toISOString(),
          fields: [],
          errors: [error],
          status: 'failed'
        };
      }

      SharedAnalysisLogger.info('Found field prompts', { 
        count: fieldPrompts.length,
        fields: fieldPrompts.map(p => p.fieldName)
      });

      // Step 3: Analyze each field
      const transcriptText = this.formatTranscriptForAnalysis(transcript);
      const analysisPromises = fieldPrompts.map(fieldPrompt => 
        this.analyzeField(fieldPrompt, transcriptText, transcript)
          .catch(error => {
            const errorMsg = `Failed to analyze field ${fieldPrompt.fieldName}: ${error.message}`;
            SharedAnalysisLogger.error(errorMsg, error);
            errors.push(errorMsg);
            return null;
          })
      );

      const analysisResults = await Promise.all(analysisPromises);
      
      // Filter out failed analyses and add successful ones
      for (const result of analysisResults) {
        if (result) {
          fields.push(result);
        }
      }

      // Determine overall status
      let status: 'success' | 'partial' | 'failed';
      if (fields.length === fieldPrompts.length) {
        status = 'success';
      } else if (fields.length > 0) {
        status = 'partial';
      } else {
        status = 'failed';
      }

      SharedAnalysisLogger.info('Transcript analysis completed', {
        meetingId,
        fieldsAnalyzed: fields.length,
        totalFields: fieldPrompts.length,
        errors: errors.length,
        status,
        duration: Date.now() - startTime
      });

      return {
        meetingId,
        analysisTimestamp: new Date().toISOString(),
        fields,
        errors,
        status
      };

    } catch (error) {
      const errorMsg = `Unexpected error during transcript analysis: ${error.message}`;
      SharedAnalysisLogger.error(errorMsg, error);
      return {
        meetingId,
        analysisTimestamp: new Date().toISOString(),
        fields,
        errors: [...errors, errorMsg],
        status: 'failed'
      };
    }
  }

  /**
   * Fetch transcript from database
   */
  private async fetchTranscript(meetingId: number): Promise<TranscriptEntry[] | null> {
    try {
      const [result] = await db
        .select({
          content: transcripts.content,
          rawText: transcripts.rawText
        })
        .from(transcripts)
        .where(eq(transcripts.meetingId, meetingId))
        .limit(1);

      if (!result) {
        return null;
      }

      // Content is stored as JSON array of transcript entries
      if (result.content && Array.isArray(result.content)) {
        return result.content as TranscriptEntry[];
      }

      // Fallback: parse raw text if structured content is not available
      if (result.rawText) {
        return this.parseRawTranscript(result.rawText);
      }

      return null;
    } catch (error) {
      SharedAnalysisLogger.error(`Failed to fetch transcript for meeting ${meetingId}`, error);
      return null;
    }
  }

  /**
   * Parse raw transcript text into structured entries
   */
  private parseRawTranscript(rawText: string): TranscriptEntry[] {
    const lines = rawText.split('\n');
    const entries: TranscriptEntry[] = [];
    
    for (const line of lines) {
      const colonIndex = line.indexOf(':');
      if (colonIndex > 0 && colonIndex < 50) {
        const speaker = line.substring(0, colonIndex).trim();
        const text = line.substring(colonIndex + 1).trim();
        if (text) {
          entries.push({
            speaker,
            text,
            timestamp: undefined
          });
        }
      } else if (line.trim()) {
        // Line without speaker - add to last entry or create generic one
        if (entries.length > 0) {
          entries[entries.length - 1].text += ' ' + line.trim();
        } else {
          entries.push({
            speaker: 'Participant',
            text: line.trim(),
            timestamp: undefined
          });
        }
      }
    }
    
    return entries;
  }

  /**
   * Fetch all field prompts for Steps 1-3
   */
  private async fetchFieldPrompts(): Promise<AnalysisFieldPrompt[]> {
    try {
      const prompts = await db
        .select({
          fieldName: analysisPrompts.fieldName,
          promptKey: analysisPrompts.promptKey,
          promptTemplate: analysisPrompts.promptTemplate,
          fieldConfig: analysisPrompts.fieldConfig,
          fieldOrder: analysisPrompts.fieldOrder
        })
        .from(analysisPrompts)
        .where(
          and(
            eq(analysisPrompts.isActive, true),
            sql`${analysisPrompts.fieldConfig}->>'step' IN ('1', '2', '3')`
          )
        )
        .orderBy(analysisPrompts.fieldOrder);

      return prompts.map(p => ({
        fieldName: p.fieldName || p.promptKey,
        promptKey: p.promptKey,
        promptTemplate: p.promptTemplate,
        step: p.fieldConfig?.step || 1,
        fieldConfig: p.fieldConfig
      }));
    } catch (error) {
      SharedAnalysisLogger.error('Failed to fetch field prompts', error);
      // Return empty array to allow graceful degradation
      return [];
    }
  }

  /**
   * Format transcript for AI analysis
   */
  private formatTranscriptForAnalysis(transcript: TranscriptEntry[]): string {
    return transcript
      .map(entry => {
        const timestamp = entry.timestamp ? `[${entry.timestamp}]` : '';
        return `${timestamp} ${entry.speaker}: ${entry.text}`;
      })
      .join('\n');
  }

  /**
   * Analyze a single field using AI
   */
  private async analyzeField(
    fieldPrompt: AnalysisFieldPrompt,
    transcriptText: string,
    transcriptEntries: TranscriptEntry[]
  ): Promise<FieldAnalysisResult> {
    const startTime = Date.now();
    
    try {
      SharedAnalysisLogger.info(`Analyzing field: ${fieldPrompt.fieldName}`);

      // Build the analysis prompt
      const analysisPrompt = this.buildFieldAnalysisPrompt(
        fieldPrompt.promptTemplate,
        transcriptText,
        fieldPrompt.fieldName
      );

      // Call AI service
      const aiResponse = await aiProvider.getCompletion({
        prompt: analysisPrompt,
        maxTokens: 2000,
        temperature: 0.1,
        responseFormat: 'json'
      });

      // Parse AI response
      const analysisResult = this.parseAIResponse(aiResponse.content, fieldPrompt.fieldName);

      // Validate and extract evidence from actual transcript
      const validatedEvidence = this.validateEvidence(
        analysisResult.evidence,
        transcriptEntries
      );

      // Build the field result
      const fieldResult: FieldAnalysisResult = {
        fieldName: fieldPrompt.fieldName,
        value: analysisResult.isEmpty ? null : analysisResult.value,
        metadata: {
          dataSource: 'ai_analysis',
          analysisDetails: {
            prompt: fieldPrompt.promptTemplate,
            model: aiResponse.model,
            provider: aiResponse.provider,
            confidence: analysisResult.confidence,
            timestamp: new Date().toISOString()
          },
          evidence: validatedEvidence,
          emptyReason: analysisResult.emptyReason
        }
      };

      SharedAnalysisLogger.info(`Field analysis completed: ${fieldPrompt.fieldName}`, {
        confidence: analysisResult.confidence,
        evidenceCount: validatedEvidence.length,
        isEmpty: analysisResult.isEmpty,
        duration: Date.now() - startTime
      });

      return fieldResult;

    } catch (error) {
      SharedAnalysisLogger.error(`Failed to analyze field ${fieldPrompt.fieldName}`, error);
      throw error;
    }
  }

  /**
   * Build the analysis prompt for a specific field
   */
  private buildFieldAnalysisPrompt(
    promptTemplate: string,
    transcript: string,
    fieldName: string
  ): string {
    // Replace placeholders in the prompt template
    let prompt = promptTemplate
      .replace(/\{\{transcript\}\}/gi, transcript)
      .replace(/\{\{fieldName\}\}/gi, fieldName);

    // Add structured output instructions
    prompt += `\n\nIMPORTANT: Return your analysis as valid JSON with this exact structure:
{
  "value": <extracted value or null if not found>,
  "confidence": <number between 0 and 1>,
  "evidence": [
    {
      "quote": "exact quote from transcript",
      "speaker": "speaker name",
      "timestamp": "timestamp if available",
      "reasoning": "why this quote supports the extracted value"
    }
  ],
  "isEmpty": <true if no relevant information found>,
  "emptyReason": <explanation if isEmpty is true>
}

Rules:
- Extract the EXACT quotes from the transcript
- Include speaker names as they appear in the transcript
- Confidence should reflect how certain you are about the extraction
- If no relevant information is found, set isEmpty to true and provide emptyReason
- Value can be a string, array, object, or null depending on what makes sense for the field`;

    return prompt;
  }

  /**
   * Parse AI response JSON
   */
  private parseAIResponse(responseContent: string, fieldName: string): AIFieldAnalysisResponse {
    try {
      // Extract JSON from response (in case there's extra text)
      const jsonMatch = responseContent.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No valid JSON found in AI response');
      }

      const parsed = JSON.parse(jsonMatch[0]);
      
      // Validate and normalize the response
      return {
        value: parsed.value !== undefined ? parsed.value : null,
        confidence: typeof parsed.confidence === 'number' 
          ? Math.min(Math.max(parsed.confidence, 0), 1) 
          : 0.5,
        evidence: Array.isArray(parsed.evidence) 
          ? parsed.evidence.map((e: any) => ({
              quote: String(e.quote || ''),
              speaker: String(e.speaker || 'Unknown'),
              timestamp: e.timestamp ? String(e.timestamp) : undefined,
              reasoning: String(e.reasoning || '')
            }))
          : [],
        isEmpty: Boolean(parsed.isEmpty),
        emptyReason: parsed.emptyReason ? String(parsed.emptyReason) : undefined
      };
    } catch (error) {
      SharedAnalysisLogger.error(`Failed to parse AI response for field ${fieldName}`, error);
      // Return a default empty response
      return {
        value: null,
        confidence: 0,
        evidence: [],
        isEmpty: true,
        emptyReason: `Failed to parse AI response: ${error.message}`
      };
    }
  }

  /**
   * Validate evidence quotes against actual transcript
   */
  private validateEvidence(
    evidence: Array<{ quote: string; speaker: string; timestamp?: string; reasoning: string }>,
    transcriptEntries: TranscriptEntry[]
  ): Array<{ quote: string; speaker: string; timestamp: string; reasoning?: string }> {
    const validated: Array<{ quote: string; speaker: string; timestamp: string; reasoning?: string }> = [];
    
    for (const item of evidence) {
      // Try to find the quote in the actual transcript
      const matchingEntry = this.findMatchingTranscriptEntry(item.quote, item.speaker, transcriptEntries);
      
      if (matchingEntry) {
        validated.push({
          quote: item.quote,
          speaker: matchingEntry.speaker,
          timestamp: matchingEntry.timestamp || 'Unknown',
          reasoning: item.reasoning
        });
      } else {
        // If exact match not found, try fuzzy matching
        const fuzzyMatch = this.fuzzyFindTranscriptEntry(item.quote, transcriptEntries);
        if (fuzzyMatch) {
          validated.push({
            quote: fuzzyMatch.matchedText,
            speaker: fuzzyMatch.entry.speaker,
            timestamp: fuzzyMatch.entry.timestamp || 'Unknown',
            reasoning: item.reasoning
          });
        } else {
          // Include anyway but mark as approximate
          validated.push({
            quote: item.quote,
            speaker: item.speaker,
            timestamp: item.timestamp || 'Unknown',
            reasoning: item.reasoning ? `${item.reasoning} [Quote approximate]` : '[Quote approximate]'
          });
        }
      }
    }
    
    return validated;
  }

  /**
   * Find exact matching transcript entry
   */
  private findMatchingTranscriptEntry(
    quote: string,
    speaker: string,
    entries: TranscriptEntry[]
  ): TranscriptEntry | null {
    const normalizedQuote = quote.toLowerCase().trim();
    
    for (const entry of entries) {
      const normalizedText = entry.text.toLowerCase().trim();
      if (normalizedText.includes(normalizedQuote) || normalizedQuote.includes(normalizedText)) {
        // Also check if speaker matches (fuzzy match)
        const speakerMatches = speaker.toLowerCase().includes(entry.speaker.toLowerCase()) ||
                              entry.speaker.toLowerCase().includes(speaker.toLowerCase());
        if (speakerMatches || speaker === 'Unknown') {
          return entry;
        }
      }
    }
    
    return null;
  }

  /**
   * Fuzzy find transcript entry (for partial matches)
   */
  private fuzzyFindTranscriptEntry(
    quote: string,
    entries: TranscriptEntry[]
  ): { entry: TranscriptEntry; matchedText: string } | null {
    const words = quote.toLowerCase().split(/\s+/).filter(w => w.length > 3);
    if (words.length < 3) return null;
    
    let bestMatch: { entry: TranscriptEntry; score: number; matchedText: string } | null = null;
    
    for (const entry of entries) {
      const entryText = entry.text.toLowerCase();
      let matchCount = 0;
      let firstMatchIndex = -1;
      let lastMatchIndex = -1;
      
      for (const word of words) {
        const index = entryText.indexOf(word);
        if (index !== -1) {
          matchCount++;
          if (firstMatchIndex === -1) firstMatchIndex = index;
          lastMatchIndex = Math.max(lastMatchIndex, index + word.length);
        }
      }
      
      const score = matchCount / words.length;
      if (score > 0.5 && (!bestMatch || score > bestMatch.score)) {
        // Extract the matched portion
        let matchedText = entry.text;
        if (firstMatchIndex !== -1 && lastMatchIndex !== -1) {
          matchedText = entry.text.substring(
            Math.max(0, firstMatchIndex - 20),
            Math.min(entry.text.length, lastMatchIndex + 20)
          );
          if (firstMatchIndex > 20) matchedText = '...' + matchedText;
          if (lastMatchIndex + 20 < entry.text.length) matchedText = matchedText + '...';
        }
        
        bestMatch = {
          entry,
          score,
          matchedText
        };
      }
    }
    
    return bestMatch ? { entry: bestMatch.entry, matchedText: bestMatch.matchedText } : null;
  }

  /**
   * Batch analyze multiple meetings
   */
  async batchAnalyzeTranscripts(meetingIds: number[]): Promise<Map<number, TranscriptAnalysisResult>> {
    const results = new Map<number, TranscriptAnalysisResult>();
    
    SharedAnalysisLogger.info(`Starting batch analysis for ${meetingIds.length} meetings`);
    
    // Process in parallel with reasonable concurrency limit
    const BATCH_SIZE = 3;
    for (let i = 0; i < meetingIds.length; i += BATCH_SIZE) {
      const batch = meetingIds.slice(i, i + BATCH_SIZE);
      const batchPromises = batch.map(meetingId => 
        this.analyzeTranscript(meetingId)
          .then(result => results.set(meetingId, result))
          .catch(error => {
            SharedAnalysisLogger.error(`Batch analysis failed for meeting ${meetingId}`, error);
            results.set(meetingId, {
              meetingId,
              analysisTimestamp: new Date().toISOString(),
              fields: [],
              errors: [`Batch analysis failed: ${error.message}`],
              status: 'failed'
            });
          })
      );
      
      await Promise.all(batchPromises);
    }
    
    SharedAnalysisLogger.info(`Batch analysis completed for ${results.size} meetings`);
    return results;
  }
}

// Export singleton instance
export const transcriptAnalysisService = new TranscriptAnalysisService();