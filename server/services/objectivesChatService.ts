// Context-aware AI chat service for objectives refinement
import Anthropic from '@anthropic-ai/sdk';

interface ChatContext {
  transcript?: string;
  currentStep: number;
  submissionData: any;
  currentObjectives?: any[];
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
  relevance: 'high' | 'medium' | 'low';
  context: string;
  confidence: number;
}

interface SMARTValidation {
  specific: boolean;
  measurable: boolean;
  achievable: boolean;
  relevant: boolean;
  timebound: boolean;
  score: number;
  suggestions: string[];
}

interface QuickAction {
  type: 'add_objective' | 'refine_objective' | 'validate_smart' | 'apply_suggestion';
  label: string;
  payload: any;
  confidence?: number;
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

// Phase 2: Enhanced transcript quote extraction
function extractTranscriptQuotes(text: string, transcript?: string): TranscriptQuote[] {
  if (!transcript) return [];
  
  const quotes: TranscriptQuote[] = [];
  const sentences = transcript.split(/[.!?]+/).filter(s => s.trim().length > 20);
  
  // Look for relevant sentences based on keywords in the response
  const keywords = extractKeywords(text);
  
  sentences.forEach((sentence, index) => {
    const relevanceScore = calculateRelevance(sentence, keywords);
    if (relevanceScore > 0.6) {
      quotes.push({
        id: `quote-${Date.now()}-${index}`,
        text: sentence.trim(),
        speaker: extractSpeaker(sentence) || 'Meeting Participant',
        timestamp: `${Math.floor(index * 30)}s`,
        relevance: relevanceScore > 0.8 ? 'high' : 'medium',
        context: getQuoteContext(sentence, sentences, index),
        confidence: relevanceScore
      });
    }
  });
  
  return quotes.slice(0, 3); // Return top 3 most relevant quotes
}

// Phase 3: SMART validation for objectives
function validateSMARTObjectives(objectives: any[]): SMARTValidation {
  const validations = objectives.map(obj => {
    const text = typeof obj === 'string' ? obj : obj.text || obj.objective || '';
    return analyzeSMARTCriteria(text);
  });
  
  const avgScore = validations.reduce((sum, v) => sum + calculateSMARTScore(v), 0) / Math.max(validations.length, 1);
  
  return {
    specific: validations.every(v => v.specific),
    measurable: validations.every(v => v.measurable),
    achievable: validations.every(v => v.achievable),
    relevant: validations.every(v => v.relevant),
    timebound: validations.every(v => v.timebound),
    score: avgScore,
    suggestions: generateSMARTSuggestions(validations)
  };
}

function analyzeSMARTCriteria(objective: string) {
  const text = objective.toLowerCase();
  
  return {
    specific: /\b(reduce|increase|improve|implement|create|develop)\b/.test(text) && text.length > 15,
    measurable: /\d+|%|percent|by\s+\d|metric|measure/.test(text),
    achievable: !/impossible|unrealistic|never/.test(text) && text.length < 200,
    relevant: true, // Assume relevant in this context
    timebound: /\b(by|within|daily|weekly|monthly|quarterly|annual)\b/.test(text)
  };
}

function calculateSMARTScore(criteria: any): number {
  const total = Object.values(criteria).filter(Boolean).length;
  return total / 5;
}

function generateSMARTSuggestions(validations: any[]): string[] {
  const suggestions = [];
  const allCriteria = validations.reduce((acc, v) => {
    Object.keys(v).forEach(key => {
      acc[key] = acc[key] && v[key];
    });
    return acc;
  }, { specific: true, measurable: true, achievable: true, relevant: true, timebound: true });
  
  if (!allCriteria.specific) suggestions.push("Make objectives more specific with clear action words");
  if (!allCriteria.measurable) suggestions.push("Add measurable metrics or percentages");
  if (!allCriteria.timebound) suggestions.push("Include timeframes like 'weekly' or 'by month end'");
  
  return suggestions;
}

function extractKeywords(text: string): string[] {
  const words = text.toLowerCase().match(/\b\w{4,}\b/g) || [];
  return words.filter(word => !['this', 'that', 'with', 'have', 'will', 'your', 'they', 'them'].includes(word));
}

function calculateRelevance(sentence: string, keywords: string[]): number {
  const sentenceWords = sentence.toLowerCase().split(/\W+/);
  const matches = keywords.filter(keyword => sentenceWords.some(word => word.includes(keyword))).length;
  return Math.min(matches / Math.max(keywords.length, 1), 1);
}

function extractSpeaker(sentence: string): string | null {
  const speakerMatch = sentence.match(/^([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?):?\s/);
  return speakerMatch ? speakerMatch[1] : null;
}

function getQuoteContext(sentence: string, allSentences: string[], index: number): string {
  const prevSentence = index > 0 ? allSentences[index - 1].slice(-50) : '';
  const nextSentence = index < allSentences.length - 1 ? allSentences[index + 1].slice(0, 50) : '';
  return `${prevSentence}... ${nextSentence}...`.trim();
}

function extractObjectivesFromText(text: string): string[] {
  const objectives = [];
  const lines = text.split('\n');
  
  for (const line of lines) {
    // Look for bullet points, numbered lists, or objective-like patterns
    const match = line.match(/^[\s]*[-*•]\s*(.+)|^[\s]*\d+\.\s*(.+)|"([^"]+)"/);
    if (match) {
      const objective = match[1] || match[2] || match[3];
      if (objective && objective.length > 10 && objective.length < 100) {
        objectives.push(objective.trim());
      }
    }
  }
  
  return objectives.slice(0, 3);
}

async function enhanceResponse(jsonResponse: any, context: ChatContext) {
  // Add transcript quotes if not provided but transcript is available
  if (!jsonResponse.transcriptQuotes && context.transcript) {
    jsonResponse.transcriptQuotes = extractTranscriptQuotes(jsonResponse.message, context.transcript);
  }
  
  // Add SMART validation if not provided but objectives exist
  if (!jsonResponse.smartValidation && context.currentObjectives?.length) {
    jsonResponse.smartValidation = validateSMARTObjectives(context.currentObjectives);
  }
  
  // Generate quick actions based on suggestions
  if (jsonResponse.suggestions && !jsonResponse.quickActions) {
    jsonResponse.quickActions = jsonResponse.suggestions.map((suggestion: string, index: number) => ({
      type: 'add_objective',
      label: `Add: "${suggestion.slice(0, 30)}..."`,
      payload: suggestion,
      confidence: 0.8
    }));
  }
  
  return jsonResponse;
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

