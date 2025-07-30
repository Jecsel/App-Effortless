import Anthropic from '@anthropic-ai/sdk';
import { SharedAnalysisLogger } from '../utils/logger';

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
        const analysisResult = JSON.parse(content.text);
        
        const result: TechComfortAnalysisResult = {
          techComfortLevel: analysisResult.techComfortLevel || 'intermediate',
          confidence: Math.min(analysisResult.confidence || 0.7, 0.9),
          sourceQuotes: analysisResult.sourceQuotes || [],
          summary: analysisResult.summary || 'Technology comfort level inferred from conversation context.'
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

  private buildTechComfortPrompt(transcript: string): string {
    return `
    Analyze the following meeting transcript to determine the speaker's technology comfort level and extract supporting evidence.

    Look for indicators of their relationship with technology, software, digital tools, and technical concepts:
    - How they discuss technology (confident, hesitant, frustrated, excited)
    - Mentions of software tools, apps, or digital processes
    - Technical problem-solving approaches
    - Comfort with learning new systems
    - Tech-related challenges or successes

    Based on the evidence, categorize their tech comfort level as one of:
    - "beginner": Needs help with basics, avoids technology, frequently struggles
    - "intermediate": Comfortable with familiar tools, can learn with guidance  
    - "advanced": Tech savvy, quick to adopt new tools, troubleshoots independently
    - "expert": Loves exploring new tech, helps others, very comfortable with complexity

    Transcript:
    ${transcript}

    Respond with JSON in this exact format:
    {
      "techComfortLevel": "beginner|intermediate|advanced|expert",
      "confidence": 0.8,
      "sourceQuotes": [
        {
          "quote": "exact quote from transcript",
          "speaker": "speaker name",
          "timestamp": "MM:SS or MM:SS.SSS if available",
          "reason": "explanation of how this quote indicates tech comfort level",
          "confidence": 0.85
        }
      ],
      "summary": "Brief summary of their tech comfort level based on the evidence"
    }

    Only include quotes that directly relate to technology comfort. Be specific about timestamps when available.
    `;
  }
}