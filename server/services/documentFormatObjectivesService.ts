import Anthropic from '@anthropic-ai/sdk';
import { SharedAnalysisLogger } from '../utils/logger';
import { PromptService } from './promptService';

/*
<important_code_snippet_instructions>
The newest Anthropic model is "claude-sonnet-4-20250514", not "claude-3-7-sonnet-20250219", "claude-3-5-sonnet-20241022" nor "claude-3-sonnet-20240229". 
If the user doesn't specify a model, always prefer using "claude-sonnet-4-20250514" as it is the latest model.
</important_code_snippet_instructions>
*/

// <important_do_not_delete>
const DEFAULT_MODEL_STR = "claude-sonnet-4-20250514";
// </important_do_not_delete>

interface RecruitmentAnalysis {
  reasoningQuotes?: string[];
  recruitmentChallenges?: Array<{
    challenge: string;
    description: string;
  }>;
  splitRecommendation?: string;
  coreOutcomes: Array<{
    title: string;
    successMetrics: string[];
  }>;
  candidateProfile?: {
    mustHaves: string[];
    niceToHaves: string[];
  };
}

export class DocumentFormatObjectivesService {
  private static anthropic = new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY,
  });

  /**
   * Generate role objectives in document format
   */
  static async generateDocumentFormatObjectives(
    transcript: string,
    formData: any,
    meetingId?: number
  ): Promise<{
    analysis: RecruitmentAnalysis;
    confidence: number;
    metadata: any;
  }> {
    SharedAnalysisLogger.info('Starting document format objectives generation', {
      meetingId,
      hasTranscript: !!transcript,
      hasFormData: !!formData
    });

    try {
      // Build the prompt for document format
      const prompt = await this.buildDocumentFormatPrompt(transcript, formData);

      // Call AI to generate analysis
      const response = await this.anthropic.messages.create({
        model: DEFAULT_MODEL_STR,
        max_tokens: 4000,
        temperature: 0.7,
        messages: [
          {
            role: 'user',
            content: prompt
          }
        ]
      });

      const content = response.content[0]?.type === 'text' ? response.content[0].text : '';
      
      SharedAnalysisLogger.info('AI response received', {
        responseLength: content.length,
        hasContent: !!content
      });

      // Parse the AI response
      const analysis = this.parseDocumentFormatResponse(content);

      SharedAnalysisLogger.info('Document format objectives generation completed', {
        meetingId,
        hasQuotes: !!analysis.reasoningQuotes?.length,
        challengesCount: analysis.recruitmentChallenges?.length || 0,
        outcomesCount: analysis.coreOutcomes?.length || 0
      });

      return {
        analysis,
        confidence: 0.85,
        metadata: {
          model: DEFAULT_MODEL_STR,
          promptLength: prompt.length,
          responseLength: content.length,
          timestamp: new Date().toISOString()
        }
      };
    } catch (error) {
      SharedAnalysisLogger.error('Document format objectives generation failed', error);
      throw error;
    }
  }

  private static async buildDocumentFormatPrompt(transcript: string, formData: any): Promise<string> {
    // Try to get the prompt from database first
    let dbPrompt = null;
    try {
      const promptService = PromptService.getInstance();
      dbPrompt = await promptService.getPrompt('coreRoleObjectives');
    } catch (error) {
      SharedAnalysisLogger.warn('Could not fetch prompt from database, using default', { error });
    }

    const basePrompt = dbPrompt || `Act as a recruitment specialist for a virtual assistant agency. Analyze the transcript and data entered in the form to identify the key role outcomes of the client.`;

    // Extract relevant context from form data
    const businessContext = {
      businessName: formData.businessName || 'Not specified',
      industry: formData.industry || 'Not specified',
      description: formData.businessOverview || 'Not specified',
      challenges: formData.currentChallenges || [],
      goals: formData.goals12Months || [],
      teamSize: formData.teamStructure?.totalEmployees || 'Not specified',
      timeAllocation: formData.timeAllocation || {}
    };

    return `${basePrompt}

## Business Context:
- Business Name: ${businessContext.businessName}
- Industry: ${businessContext.industry}
- Description: ${businessContext.description}
- Current Challenges: ${JSON.stringify(businessContext.challenges)}
- 12-Month Goals: ${JSON.stringify(businessContext.goals)}
- Team Size: ${businessContext.teamSize}
- Time Allocation: Admin (${businessContext.timeAllocation.adminWork || 0}%), Client Work (${businessContext.timeAllocation.clientWork || 0}%), Business Development (${businessContext.timeAllocation.businessDevelopment || 0}%)

## TRANSCRIPT TO ANALYZE:
${transcript.substring(0, 8000)}

## REQUIRED OUTPUT FORMAT:

Structure the output EXACTLY as follows (return as valid JSON):

{
  "whyTheseSuggestions": {
    "quotes": [
      // List 4-8 direct quotes from the transcript that justify the role outcomes
      // Each quote should be exactly as stated in the transcript
    ]
  },
  "recruitmentChallenges": {
    "challenges": [
      // List 5-6 key challenges in recruiting for this role
      {
        "title": "Challenge Title",
        "description": "Detailed description of the challenge"
      }
    ]
  },
  "splitRecommendation": {
    "recommendation": "START with ONE [role type], then [future action]",
    "rationale": "Detailed rationale explaining why this approach is recommended"
  },
  "coreOutcomes": [
    // Generate exactly 5 outcomes
    {
      "title": "Clear, action-oriented outcome title",
      "successMetrics": [
        // Exactly 4 success metrics per outcome
        "Specific, measurable success metric 1",
        "Specific, measurable success metric 2",
        "Specific, measurable success metric 3",
        "Specific, measurable success metric 4"
      ]
    }
  ],
  "idealCandidate": {
    "mustHaves": [
      // List 5-7 essential requirements
      "Must-have requirement with specific details"
    ],
    "niceToHaves": [
      // List 3-5 desired but not essential qualities
      "Nice-to-have quality or skill"
    ]
  }
}

IMPORTANT:
- Extract ACTUAL quotes from the transcript, not paraphrased versions
- Make challenges specific to this business's context
- Success metrics must be measurable and specific
- Include timeline indicators where appropriate (e.g., "within 48 hours", "by 5th of each month")
- Focus on practical, implementable outcomes
- Consider the business owner's tech comfort level and current pain points`;
  }

  private static parseDocumentFormatResponse(content: string): RecruitmentAnalysis {
    try {
      // Try to extract JSON from the response
      let jsonStr = content;
      
      // If the response contains markdown code blocks, extract the JSON
      const jsonMatch = content.match(/```json\s*([\s\S]*?)\s*```/) || 
                       content.match(/```\s*([\s\S]*?)\s*```/) ||
                       content.match(/\{[\s\S]*\}/);
      
      if (jsonMatch) {
        jsonStr = jsonMatch[jsonMatch.length - 1];
      }

      const parsed = JSON.parse(jsonStr);

      // Transform the parsed data to match the schema structure
      const recruitmentChallenges = parsed.recruitmentChallenges?.challenges?.map((c: any) => ({
        challenge: c.title || c.challenge,
        description: c.description
      })) || [];
      
      // Combine split recommendation into a single string
      const splitRecommendation = parsed.splitRecommendation ? 
        `${parsed.splitRecommendation.recommendation}\n\n${parsed.splitRecommendation.rationale}` :
        undefined;

      // Validate and ensure structure matches schema
      return {
        reasoningQuotes: parsed.whyTheseSuggestions?.quotes || [],
        recruitmentChallenges,
        splitRecommendation,
        coreOutcomes: parsed.coreOutcomes || [],
        candidateProfile: parsed.idealCandidate ? {
          mustHaves: parsed.idealCandidate.mustHaves || [],
          niceToHaves: parsed.idealCandidate.niceToHaves || []
        } : undefined
      };
    } catch (error) {
      SharedAnalysisLogger.error('Failed to parse AI response', { error, content });
      
      // Return empty structure if parsing fails
      return {
        reasoningQuotes: [],
        recruitmentChallenges: [],
        splitRecommendation: undefined,
        coreOutcomes: [],
        candidateProfile: undefined
      };
    }
  }
}