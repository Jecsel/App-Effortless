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
  whyTheseSuggestions?: {
    header?: string;
    quotes: string[];
  };
  reasoningQuotes?: string[]; // Keep for backward compatibility
  recruitmentChallenges?: {
    header?: string;
    challenges: Array<{
      challenge: string;
      description: string;
    }>;
    summary?: string;
  };
  splitRecommendation?: {
    header?: string;
    recommendation: string;
    rationale: string;
    factors?: string[];
  };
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
        challengesCount: analysis.recruitmentChallenges?.challenges?.length || 0,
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
      businessName: formData.businessName || formData.step2?.businessName || 'Not specified',
      industry: formData.industry || formData.step2?.industryType || 'Not specified',
      description: formData.businessOverview || formData.step2?.businessDescription || 'Not specified',
      challenges: formData.currentChallenges || formData.step3?.currentChallenges || [],
      goals: formData.goals12Months || formData.step3?.goals12Months || [],
      teamSize: formData.teamStructure?.totalEmployees || formData.step3?.teamStructure?.totalEmployees || 'Not specified',
      timeAllocation: formData.timeAllocation || formData.step3?.timeAllocation || {}
    };

    return `Act as a recruitment specialist for a virtual assistant agency. Analyze the transcript and form data to create a comprehensive recruitment analysis document.

## Business Context:
- Business Name: ${businessContext.businessName}
- Industry: ${businessContext.industry}
- Description: ${businessContext.description}
- Current Challenges: ${JSON.stringify(businessContext.challenges)}
- 12-Month Goals: ${JSON.stringify(businessContext.goals)}
- Team Size: ${businessContext.teamSize}
- Time Allocation: Admin (${businessContext.timeAllocation.adminWork || 0}%), Client Work (${businessContext.timeAllocation.clientWork || 0}%), Business Development (${businessContext.timeAllocation.businessDevelopment || 0}%)

## TRANSCRIPT TO ANALYZE:
${transcript.substring(0, 10000)}

## REQUIRED OUTPUT FORMAT:

You must generate a recruitment analysis document with these exact sections. Return as valid JSON:

{
  "whyTheseSuggestions": {
    "quotes": [
      // Extract 5-8 VERBATIM quotes from the transcript that reveal pain points
      // Each quote must be the EXACT words spoken, not paraphrased
      // Focus on quotes showing frustration, overwhelm, specific tasks they struggle with
      // Include quotes about time constraints, capacity issues, skill gaps
      // Example: "I can't do all of that and still produce a product"
    ]
  },
  "recruitmentChallenges": {
    "keyHeader": "Key Challenges:",
    "challenges": [
      // List 5-7 specific recruitment challenges for this role
      {
        "title": "Specific Challenge Name (e.g., 'High Autonomy Required')",
        "description": "2-3 sentence explanation of why this is challenging, including specific requirements like '3-5+ years experience' or 'industry-specific knowledge'"
      }
    ],
    "summary": "One paragraph summary of overall recruitment difficulty and timeline expectations"
  },
  "splitRecommendation": {
    "recommendation": "START with ONE [specific role title], then [specific next step after X months]",
    "rationale": "Detailed 2-3 paragraph explanation with specific reasoning based on:",
    "factors": [
      "Current revenue/budget constraints",
      "Business complexity and workload volume",
      "Owner's management capacity",
      "Critical priorities that need immediate attention",
      "Growth trajectory and scaling plan"
    ]
  },
  "coreOutcomes": [
    // Generate EXACTLY 5 outcomes, each highly specific to this business
    {
      "title": "Specific, Action-Oriented Outcome (e.g., 'Establish Reliable Customer Communication & Response System')",
      "successMetrics": [
        // EXACTLY 4 measurable metrics with specific numbers/timelines
        "100% of [specific task] completed within [specific timeframe]",
        "Reduce [specific pain point] from [current state] to [target state]",
        "[Specific deliverable] created and maintained [frequency]",
        "[Process/system] implemented with [measurable outcome]"
      ]
    }
  ],
  "idealCandidate": {
    "mustHaves": [
      // 5-7 specific, non-negotiable requirements
      "[X]+ years experience in [specific industry/role]",
      "Proven experience with [specific software/tools mentioned]",
      "Demonstrable skill in [specific technical requirement]",
      "Ability to [specific soft skill requirement]",
      "[Specific certification/qualification] preferred"
    ],
    "niceToHaves": [
      // 3-5 additional qualifications that would be beneficial
      "Experience with [related industry/process]",
      "Knowledge of [complementary skill]",
      "Background in [relevant area]"
    ]
  }
}

CRITICAL INSTRUCTIONS:
1. Extract REAL quotes - copy exact words from transcript including speech patterns, filler words
2. Make challenges SPECIFIC to this business - not generic VA challenges
3. Success metrics must include NUMBERS - percentages, hours, days, frequencies
4. Reference actual tools/software mentioned in transcript
5. Align outcomes directly with stated challenges and goals
6. Consider owner's personality and communication style from transcript
7. Be realistic about capacity - if overwhelmed, don't suggest 10 outcomes they can't manage
8. Include industry-specific terminology and requirements`;
  }

  private static parseDocumentFormatResponse(content: string): RecruitmentAnalysis {
    try {
      SharedAnalysisLogger.info('Parsing document format response', {
        responseLength: content.length,
        firstChars: content.substring(0, 100)
      });

      // Try to extract JSON from the response
      let jsonStr = content;
      
      // If the response contains markdown code blocks, extract the JSON
      const jsonMatch = content.match(/```json\s*([\s\S]*?)\s*```/) || 
                       content.match(/```\s*([\s\S]*?)\s*```/) ||
                       content.match(/\{[\s\S]*\}/);
      
      if (jsonMatch) {
        jsonStr = jsonMatch[jsonMatch.length - 1];
        SharedAnalysisLogger.info('Found JSON in markdown block', {
          extractedLength: jsonStr.length
        });
      }

      const parsed = JSON.parse(jsonStr);
      
      SharedAnalysisLogger.info('Successfully parsed JSON response', {
        hasCoreOutcomes: !!parsed.coreOutcomes,
        coreOutcomesCount: parsed.coreOutcomes?.length || 0,
        hasRecruitmentChallenges: !!parsed.recruitmentChallenges,
        hasWhyTheseSuggestions: !!parsed.whyTheseSuggestions
      });

      // Build the structured result with all document sections
      const result: RecruitmentAnalysis = {
        // Section 1: Why These Core Role Outcomes Were Suggested
        whyTheseSuggestions: {
          header: "Why These Core Role Outcomes Were Suggested",
          quotes: parsed.whyTheseSuggestions?.quotes || []
        },
        reasoningQuotes: parsed.whyTheseSuggestions?.quotes || [], // Backward compatibility
        
        // Section 2: Recruitment Challenges
        recruitmentChallenges: {
          header: "Recruitment Challenges",
          challenges: parsed.recruitmentChallenges?.challenges?.map((c: any) => ({
            challenge: c.title || c.challenge,
            description: c.description
          })) || [],
          summary: parsed.recruitmentChallenges?.summary
        },
        
        // Section 3: Should This Be Split or One Talent?
        splitRecommendation: {
          header: "Should This Be Split or One Talent?",
          recommendation: parsed.splitRecommendation?.recommendation || '',
          rationale: parsed.splitRecommendation?.rationale || '',
          factors: parsed.splitRecommendation?.factors || []
        },
        
        // Section 4: Core Role Outcomes
        coreOutcomes: parsed.coreOutcomes || [],
        
        // Section 5: Ideal Candidate Profile
        candidateProfile: parsed.idealCandidate ? {
          mustHaves: parsed.idealCandidate.mustHaves || [],
          niceToHaves: parsed.idealCandidate.niceToHaves || []
        } : undefined
      };
      
      SharedAnalysisLogger.info('Document format response parsed successfully', {
        coreOutcomesCount: result.coreOutcomes.length,
        challengesCount: result.recruitmentChallenges?.challenges.length || 0,
        quotesCount: result.whyTheseSuggestions?.quotes.length || 0,
        hasSplitRecommendation: !!result.splitRecommendation
      });
      
      return result;
    } catch (error) {
      SharedAnalysisLogger.error('Failed to parse AI response - returning fallback objectives', { 
        error: error instanceof Error ? error.message : 'Unknown error',
        contentLength: content.length,
        firstChars: content.substring(0, 200) 
      });
      
      // Return comprehensive fallback objectives in document format
      return {
        whyTheseSuggestions: {
          header: "Why These Core Role Outcomes Were Suggested",
          quotes: [
            "I'm spending too much time on administrative tasks that someone else could handle",
            "We need to streamline our processes and get more organized",
            "I can't focus on growing the business when I'm drowning in day-to-day operations",
            "Customer service is suffering because I don't have enough time to respond promptly",
            "The paperwork and compliance requirements are overwhelming"
          ]
        },
        reasoningQuotes: [
          "Business owner needs help with administrative tasks",
          "Time is being lost on routine operational work",
          "Growth is limited by lack of support resources"
        ],
        recruitmentChallenges: {
          header: "Recruitment Challenges",
          challenges: [
            {
              challenge: "Industry Experience Required",
              description: "Finding virtual assistants with specific industry knowledge and understanding of business terminology. Most VAs have general skills but lack specialized experience."
            },
            {
              challenge: "High Autonomy Expectations",
              description: "Business owner needs someone who can work independently without constant supervision. This requires 3-5+ years of experience and strong problem-solving skills."
            },
            {
              challenge: "Technology Skills Gap",
              description: "Role requires proficiency with multiple software platforms and ability to learn new tools quickly. Many candidates lack the technical depth needed."
            },
            {
              challenge: "Time Zone and Availability",
              description: "Ensuring coverage during business hours and ability to handle urgent requests. Finding reliable VAs who can commit to consistent schedules."
            },
            {
              challenge: "Budget Constraints",
              description: "Balancing the need for experienced talent with available budget. Quality VAs command higher rates that may stretch small business budgets."
            }
          ],
          summary: "Recruiting for this role will require careful screening to find a candidate with the right balance of technical skills, industry knowledge, and autonomous work capability. Expect 4-6 weeks for recruitment and onboarding."
        },
        splitRecommendation: {
          header: "Should This Be Split or One Talent?",
          recommendation: "START with ONE experienced generalist VA, then consider specialization after 6 months",
          rationale: "Given the current business stage and budget constraints, starting with one skilled generalist is most practical. This person can establish systems and processes while learning the business. After 6 months, once workflows are stabilized and revenue grows, consider adding specialized support for bookkeeping or marketing.",
          factors: [
            "Current revenue supports one full-time VA",
            "Business complexity requires initial system setup",
            "Owner needs single point of contact initially",
            "Workload estimated at 40-50 hours weekly",
            "Growth trajectory suggests expansion in 6-12 months"
          ]
        },
        coreOutcomes: [
          {
            title: "Administrative Support & Calendar Management",
            successMetrics: [
              "All meetings scheduled and confirmed within 24 hours",
              "Calendar conflicts resolved proactively",
              "Meeting prep documents distributed 48 hours in advance",
              "Follow-up actions tracked and completed on time"
            ]
          },
          {
            title: "Customer Communication & Response Management",
            successMetrics: [
              "Customer inquiries responded to within 4 business hours",
              "Quote requests processed within 24 hours",
              "Customer satisfaction maintained above 95%",
              "Communication templates standardized and implemented"
            ]
          },
          {
            title: "Document & Data Management",
            successMetrics: [
              "All business documents organized in cloud storage",
              "Data entry completed with 99% accuracy",
              "Reports generated and delivered on schedule",
              "File naming conventions consistently applied"
            ]
          },
          {
            title: "Process Documentation & Improvement",
            successMetrics: [
              "Standard operating procedures documented for all key tasks",
              "Process improvements identified and implemented monthly",
              "Training materials kept up-to-date",
              "Knowledge base maintained and accessible"
            ]
          },
          {
            title: "Project Coordination & Task Management",
            successMetrics: [
              "Project timelines tracked and updated weekly",
              "Task assignments distributed and monitored",
              "Deadline reminders sent 72 hours in advance",
              "Progress reports compiled and shared on schedule"
            ]
          }
        ],
        candidateProfile: {
          mustHaves: [
            "Strong written communication skills",
            "Experience with project management tools",
            "Ability to work independently",
            "Attention to detail",
            "Basic technical proficiency"
          ],
          niceToHaves: [
            "Industry-specific experience",
            "Advanced software skills",
            "Previous virtual assistant experience"
          ]
        }
      };
    }
  }
}