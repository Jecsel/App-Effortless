import Anthropic from '@anthropic-ai/sdk';
import { SharedAnalysisLogger } from '../utils/logger';
import { UnifiedMetadataGenerator } from '../utils/unifiedMetadataGenerator';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY
});

export interface CurrentReadingAnalysisResult {
  currentReading: {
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

export class CurrentReadingAnalysisService {
  async analyzeCurrentReading(transcript: string): Promise<CurrentReadingAnalysisResult> {
    SharedAnalysisLogger.info('Starting current reading/learning analysis', {
      transcriptType: typeof transcript,
    });

    try {
      const prompt = this.buildCurrentReadingPrompt(transcript);
      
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
          // Return fallback result with unified metadata
          return this.createFallbackResult(transcript, 'JSON parsing failed');
        }
        
        // Generate comprehensive metadata using UnifiedMetadataGenerator
        const metadata = UnifiedMetadataGenerator.generateMetadata({
          transcript,
          analysisValue: analysisResult.currentReading || '',
          confidence: Math.min(analysisResult.confidence || 0.6, 0.9),
          fieldName: 'currentReadingAnalysis',
          analysisPrompt: prompt,
          extractSourceQuotes: true,
          aiModel: 'claude-3-5-sonnet-20241022',
          aiProvider: 'anthropic'
        });
        
        // Preserve AI-generated sourceQuotes if available
        if (analysisResult.sourceQuotes && analysisResult.sourceQuotes.length > 0) {
          metadata.sourceQuotes = analysisResult.sourceQuotes;
        }
        
        SharedAnalysisLogger.info('Current reading analysis completed', {
          confidence: Math.min(analysisResult.confidence || 0.6, 0.9),
          quotesFound: (analysisResult.sourceQuotes || []).length,
          readingLength: (analysisResult.currentReading || '').length
        });
        
        // Return result with properly nested structure for UI
        return {
          currentReading: {
            value: analysisResult.currentReading || '',
            confidence: Math.min(analysisResult.confidence || 0.6, 0.9),
            summary: analysisResult.summary || 'Current reading/learning interests inferred from conversation context.',
            details: {
              ...metadata,
              confidence: metadata.confidence || Math.min(analysisResult.confidence || 0.6, 0.9) || 0.0,
              sourceQuotes: analysisResult.sourceQuotes || []
            }
          }
        };
      }
    } catch (error) {
      SharedAnalysisLogger.error('Current reading analysis failed', error);
      // Return fallback result with unified metadata instead of throwing
      return this.createFallbackResult(transcript, `AI analysis failed: ${error instanceof Error ? error.message : String(error)}`);
    }

    // Should not reach here but return fallback if needed
    return this.createFallbackResult(transcript, 'Analysis completed without valid response');
  }

  private createFallbackResult(transcript: string, reason: string): any {
    // Generate comprehensive metadata even for fallback analysis
    const metadata = UnifiedMetadataGenerator.generateMetadata({
      transcript,
      analysisValue: '',
      confidence: 0.1,
      fieldName: 'currentReadingAnalysis',
      analysisPrompt: `Fallback analysis (${reason})`,
      customSummary: `Fallback current reading analysis: ${reason}`,
      extractSourceQuotes: false,
      aiModel: 'fallback-keyword-analysis',
      aiProvider: 'system'
    });

    // Return result with properly nested structure for UI
    return {
      currentReading: {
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

  private buildCurrentReadingPrompt(transcript: string): string {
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