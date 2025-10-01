import Anthropic from '@anthropic-ai/sdk';
import { SharedAnalysisLogger } from '../utils/logger';
import { promptService } from './promptService';
import { configService } from './configService';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY
});

export interface TechComfortAnalysisResult {
  techComfortLevel: string;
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
      const prompt = await this.buildTechComfortPrompt(transcript);
      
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
          // Return fallback result
          return {
            techComfortLevel: 'intermediate',
            confidence: 0.1,
            sourceQuotes: [],
            summary: 'Analysis failed due to response parsing error'
          };
        }
        
        const result: TechComfortAnalysisResult = {
          techComfortLevel: analysisResult.techComfortLevel || 'intermediate',
          confidence: Math.min(analysisResult.confidence || 0.7, 0.9),
          sourceQuotes: analysisResult.sourceQuotes || [],
          summary: analysisResult.summary || 'Technology comfort level inferred from conversation context.',
          analysisPrompt: prompt,
          aiProvider: 'claude',
          aiModel: 'claude-3-5-sonnet-20241022',
          analysisTimestamp: new Date().toISOString()
        };

        SharedAnalysisLogger.info('Tech comfort analysis completed', {
          confidence: result.confidence,
          quotesFound: result.sourceQuotes.length,
          techLevel: result.techComfortLevel
        });

        return result;
      }
    } catch (error) {
      SharedAnalysisLogger.error('Tech comfort analysis failed', error);
      throw error;
    }

    throw new Error('Failed to analyze tech comfort level');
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

  private async buildTechComfortPrompt(transcript: string): Promise<string> {
    // Check if we should use hardcoded prompts
    const useHardcoded = await configService.useHardcodedPrompts();
    
    if (!useHardcoded) {
      // Try to use database prompt
      SharedAnalysisLogger.info('Attempting to use database prompt for tech comfort analysis');
      const dbPrompt = await promptService.getPromptWithVariables('tech_comfort', {
        transcript
      });
      
      if (dbPrompt) {
        SharedAnalysisLogger.info('Using database prompt for tech comfort analysis');
        return dbPrompt;
      }
      
      SharedAnalysisLogger.warn('Database prompt not found, falling back to hardcoded prompt');
    } else {
      SharedAnalysisLogger.info('Using hardcoded prompt for tech comfort analysis (toggle enabled)');
    }
    
    // Use hardcoded prompt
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