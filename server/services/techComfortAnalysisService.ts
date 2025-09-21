import Anthropic from '@anthropic-ai/sdk';
import { SharedAnalysisLogger } from '../utils/logger';
import { UnifiedMetadataGenerator } from '../utils/unifiedMetadataGenerator';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY
});

export interface TechComfortAnalysisResult {
  techComfortLevel: {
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

export class TechComfortAnalysisService {
  private static readonly TECH_COMFORT_LEVELS = {
    'beginner': 'Beginner - Need help with basics',
    'intermediate': 'Intermediate - Comfortable with most tools', 
    'advanced': 'Advanced - Tech savvy and quick learner',
    'expert': 'Expert - Love learning new tech'
  };

  async analyzeTechComfort(transcript: string): Promise<TechComfortAnalysisResult> {
    SharedAnalysisLogger.info('Starting tech comfort analysis', {
      transcriptType: typeof transcript,
    });

    try {
      const prompt = this.buildTechComfortPrompt(transcript);
      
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
          SharedAnalysisLogger.error('JSON parsing failed in tech comfort analysis', parseError);
          // Return fallback result with unified metadata
          return this.createFallbackResult(transcript, 'JSON parsing failed');
        }
        
        // Generate comprehensive metadata using UnifiedMetadataGenerator
        const metadata = UnifiedMetadataGenerator.generateMetadata({
          transcript,
          analysisValue: analysisResult.techComfortLevel || 'intermediate',
          confidence: Math.min(analysisResult.confidence || 0.7, 0.9),
          fieldName: 'techComfortAnalysis',
          analysisPrompt: prompt,
          extractSourceQuotes: true,
          aiModel: 'claude-3-5-sonnet-20241022',
          aiProvider: 'anthropic'
        });
        
        // Preserve AI-generated sourceQuotes if available
        if (analysisResult.sourceQuotes && analysisResult.sourceQuotes.length > 0) {
          metadata.sourceQuotes = analysisResult.sourceQuotes;
        }
        
        SharedAnalysisLogger.info('Tech comfort analysis completed', {
          confidence: Math.min(analysisResult.confidence || 0.7, 0.9),
          quotesFound: (analysisResult.sourceQuotes || []).length,
          techLevel: analysisResult.techComfortLevel || 'intermediate'
        });
        
        // Return result with properly nested structure for UI
        return {
          techComfortLevel: {
            value: analysisResult.techComfortLevel || 'intermediate',
            confidence: Math.min(analysisResult.confidence || 0.7, 0.9),
            summary: analysisResult.summary || 'Technology comfort level inferred from conversation context.',
            details: {
              ...metadata,
              confidence: metadata.confidence || Math.min(analysisResult.confidence || 0.7, 0.9) || 0.0,
              sourceQuotes: analysisResult.sourceQuotes || []
            }
          }
        };
      }
    } catch (error) {
      SharedAnalysisLogger.error('Tech comfort analysis failed', error);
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
      analysisValue: 'intermediate',
      confidence: 0.1,
      fieldName: 'techComfortAnalysis',
      analysisPrompt: `Fallback analysis (${reason})`,
      customSummary: `Fallback tech comfort analysis: ${reason}`,
      extractSourceQuotes: false,
      aiModel: 'fallback-keyword-analysis',
      aiProvider: 'system'
    });

    // Return result with properly nested structure for UI
    return {
      techComfortLevel: {
        value: 'intermediate',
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

  private buildTechComfortPrompt(transcript: string): string {
    return `
    Analyze the following meeting transcript to determine the speaker's DIGITAL TECHNOLOGY COMFORT LEVEL with everyday apps, software, and digital tools.

    FOCUS SPECIFICALLY ON DIGITAL TECHNOLOGY COMFORT, NOT PROFESSIONAL/DOMAIN EXPERTISE:
    
    Look for evidence of comfort with:
    ✓ Apps and mobile technology 
    ✓ Software and digital tools (CRM, project management, communication tools)
    ✓ Video calling and online meeting platforms (how they handle this Zoom call)
    ✓ AI tools and automation
    ✓ Learning new digital systems
    ✓ Online processes and workflows
    ✓ Digital communication preferences
    ✓ Troubleshooting tech issues
    ✓ Adoption of new digital solutions

    IGNORE professional domain expertise (electrical work, trades, industry-specific technical knowledge).

    Indicators to look for:
    - How comfortable they seem on this video call
    - Mentions of using apps, software, or digital tools in their business
    - Attitudes toward automation or new technology adoption
    - How they describe learning or using digital systems
    - References to online tools, platforms, or processes
    - Tech-related frustrations or ease of use
    - Willingness to try new digital solutions

    Based on DIGITAL TECHNOLOGY evidence, categorize as:
    - "beginner": Needs help with basic apps/software, avoids digital tools, prefers traditional methods
    - "intermediate": Comfortable with familiar apps/software, can learn new digital tools with guidance
    - "advanced": Tech savvy with apps/software, quickly adopts new digital tools, troubleshoots independently  
    - "expert": Loves exploring new apps/digital tools, helps others with technology, very comfortable with digital complexity

    Transcript:
    ${transcript}

    CRITICAL: You must respond with ONLY valid JSON. No explanatory text before or after the JSON.
    
    Respond with JSON in this exact format:
    {
      "techComfortLevel": "beginner|intermediate|advanced|expert",
      "confidence": 0.8,
      "sourceQuotes": [
        {
          "quote": "exact quote from transcript",
          "speaker": "speaker name", 
          "timestamp": "MM:SS or MM:SS.SSS if available",
          "reason": "explanation of how this quote indicates DIGITAL TECHNOLOGY comfort level",
          "confidence": 0.85
        }
      ],
      "summary": "Brief summary of their comfort with apps, software, video calling, AI, and digital tools based on evidence"
    }
    
    FORMATTING REQUIREMENTS:
    - Return only valid JSON, no extra text or explanations
    - All string values must be properly escaped with double quotes
    - No trailing commas after the last element in arrays or objects
    - Ensure all brackets and braces are properly closed

    Only include quotes about DIGITAL TECHNOLOGY comfort (apps, software, digital tools), NOT professional domain expertise.
    `;
  }
}