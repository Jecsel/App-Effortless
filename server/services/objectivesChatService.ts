// Context-aware AI chat service for objectives refinement
import Anthropic from '@anthropic-ai/sdk';

interface ChatContext {
  transcript?: string;
  currentStep: number;
  submissionData: any;
}

interface ChatRequest {
  message: string;
  currentObjectives: any[];
  context: ChatContext;
  shareToken: string;
}

interface ObjectiveSuggestion {
  id: string;
  text: string;
  reasoning: string;
  priority: 'high' | 'medium' | 'low';
  smartAnalysis: {
    specific: boolean;
    measurable: boolean;
    achievable: boolean;
    relevant: boolean;
    timebound: boolean;
  };
}

interface TranscriptQuote {
  id: string;
  text: string;
  speaker: string;
  timestamp: string;
  relevance: string;
}

export async function generateObjectivesChat({
  message,
  currentObjectives,
  context,
  shareToken
}: ChatRequest) {
  try {
    // Build comprehensive context prompt
    const contextPrompt = buildContextPrompt(context);
    
    // Build conversation prompt
    const conversationPrompt = `
# Context-Aware Objectives Coach

You are an expert business coach helping ${context.submissionData.talentName || 'this person'} create and refine their core role objectives. You have deep context about their situation and should provide specific, actionable guidance.

## Your Context:
${contextPrompt}

## Current Objectives:
${currentObjectives.length > 0 
  ? currentObjectives.map((obj, i) => `${i + 1}. ${typeof obj === 'string' ? obj : obj.text || obj}`).join('\n')
  : 'No objectives created yet.'
}

## User Message:
"${message}"

## Your Response Guidelines:
- Be conversational and supportive, like a friendly business coach
- Reference specific context from their profile, business, or meeting when relevant
- If transcript is available, quote relevant parts that support your suggestions
- Provide specific, actionable advice based on their industry and challenges
- Help make objectives SMART (Specific, Measurable, Achievable, Relevant, Time-bound)
- Suggest concrete objectives when appropriate
- Keep responses focused and not too long

## Response Format:
Respond with a JSON object containing:
{
  "message": "Your conversational response as their coach",
  "suggestions": [ /* Array of ObjectiveSuggestion objects if you're suggesting new objectives */ ],
  "quotes": [ /* Array of TranscriptQuote objects if referencing meeting transcript */ ]
}

Remember: You're their coach, not just an AI assistant. Be specific, helpful, and reference their actual context.
`;

    const anthropic = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY,
    });

    const response = await anthropic.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 2000,
      messages: [
        {
          role: 'user',
          content: conversationPrompt
        }
      ],
      temperature: 0.7
    });

    const responseText = response.content[0].type === 'text' ? response.content[0].text : '';
    
    try {
      // Try to parse as JSON first
      const parsedResponse = JSON.parse(responseText);
      
      // Validate and enhance suggestions
      if (parsedResponse.suggestions) {
        parsedResponse.suggestions = parsedResponse.suggestions.map((suggestion: any, index: number) => ({
          id: `suggestion-${Date.now()}-${index}`,
          text: suggestion.text || suggestion,
          reasoning: suggestion.reasoning || 'AI-generated suggestion based on your context',
          priority: suggestion.priority || 'medium',
          smartAnalysis: suggestion.smartAnalysis || analyzeSMARTCriteria(suggestion.text || suggestion)
        }));
      }

      // Validate and enhance quotes
      if (parsedResponse.quotes) {
        parsedResponse.quotes = parsedResponse.quotes.map((quote: any, index: number) => ({
          id: `quote-${Date.now()}-${index}`,
          text: quote.text || quote,
          speaker: quote.speaker || 'Meeting Participant',
          timestamp: quote.timestamp || 'During meeting',
          relevance: quote.relevance || 'Relevant to your objectives'
        }));
      }

      return parsedResponse;
      
    } catch (parseError) {
      // If JSON parsing fails, return as plain message
      return {
        message: responseText,
        suggestions: [],
        quotes: []
      };
    }

  } catch (error) {
    console.error('Objectives chat generation error:', error);
    throw new Error(`Failed to generate chat response: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

function buildContextPrompt(context: ChatContext): string {
  const { submissionData } = context;
  
  let prompt = '';

  // Personal Profile Context
  if (submissionData.talentName) {
    prompt += `### Personal Profile:\n`;
    prompt += `- Name: ${submissionData.talentName}\n`;
    if (submissionData.personality) prompt += `- Personality: ${submissionData.personality}\n`;
    if (submissionData.techComfortLevel) prompt += `- Tech Comfort: ${submissionData.techComfortLevel}\n`;
    if (submissionData.passions) prompt += `- What drives them: ${submissionData.passions}\n`;
    if (submissionData.freeTimeActivities) prompt += `- Free time: ${submissionData.freeTimeActivities}\n`;
    prompt += '\n';
  }

  // Business Context
  if (submissionData.industryType) {
    prompt += `### Business Context:\n`;
    prompt += `- Industry: ${submissionData.industryType}\n`;
    if (submissionData.businessDescription) prompt += `- What they do: ${submissionData.businessDescription}\n`;
    if (submissionData.primaryClientTypes?.length) prompt += `- Client types: ${submissionData.primaryClientTypes.join(', ')}\n`;
    if (submissionData.coreCompanyValues?.length) prompt += `- Company values: ${submissionData.coreCompanyValues.join(', ')}\n`;
    if (submissionData.businessRunningLength) prompt += `- Business age: ${submissionData.businessRunningLength}\n`;
    if (submissionData.currentSoftwareTools?.length) prompt += `- Current tools: ${submissionData.currentSoftwareTools.join(', ')}\n`;
    prompt += '\n';
  }

  // Challenges and Goals
  if (submissionData.currentChallenges?.length) {
    prompt += `### Current Challenges:\n`;
    submissionData.currentChallenges.forEach((challenge: string, i: number) => {
      prompt += `${i + 1}. ${challenge}\n`;
    });
    prompt += '\n';
  }

  if (submissionData.goals12Months?.length) {
    prompt += `### 12-Month Goals:\n`;
    submissionData.goals12Months.forEach((goal: string, i: number) => {
      prompt += `${i + 1}. ${goal}\n`;
    });
    prompt += '\n';
  }

  // Team and Structure
  if (submissionData.teamStructureData) {
    prompt += `### Team Structure:\n`;
    prompt += `${submissionData.teamStructureData}\n\n`;
  }

  // Transcript context (if available)
  if (context.transcript) {
    prompt += `### Meeting Transcript Available:\n`;
    prompt += `Full transcript of ${context.transcript.length} characters available for reference.\n`;
    prompt += `Use this to find specific quotes and moments that support objective suggestions.\n\n`;
  }

  return prompt;
}

function analyzeSMARTCriteria(objectiveText: string) {
  // Basic SMART analysis - could be enhanced with more sophisticated checking
  const text = objectiveText.toLowerCase();
  
  return {
    specific: text.includes('increase') || text.includes('reduce') || text.includes('improve') || text.includes('develop') || text.includes('create'),
    measurable: /\d+|percent|%|by|to/.test(text),
    achievable: text.length > 20, // Basic check for detail/thoughtfulness
    relevant: true, // Assume relevant since it's in context
    timebound: /week|month|quarter|year|by|within|daily|weekly|monthly/.test(text)
  };
}