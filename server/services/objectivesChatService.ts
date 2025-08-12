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
# Friendly Objectives Helper

You're here to help ${context.submissionData.talentName || 'this person'} figure out their work goals in a way that actually makes sense. No business jargon - just straight talk that helps them get clear on what they want to achieve.

## What you know about them:
${contextPrompt}

## What they're working with right now:
${currentObjectives.length > 0 
  ? currentObjectives.map((obj, i) => `${i + 1}. ${typeof obj === 'string' ? obj : obj.text || obj}`).join('\n')
  : 'They haven\'t set any objectives yet.'
}

## What they just asked:
"${message}"

## How to help them:
- Talk like a friend who gets business stuff, not a corporate consultant
- Use what you know about their situation to give real, practical suggestions
- If there's meeting notes, pull out the good bits that matter
- Help them make goals that are actually doable (not pie-in-the-sky stuff)
- Keep it simple and useful - no need to write essays
- When you suggest goals, make them specific enough that they'll know if they hit them

## Response Format:
Respond with a JSON object containing:
{
  "message": "Your friendly, down-to-earth response that actually helps",
  "suggestions": [ /* Array of ObjectiveSuggestion objects if you're suggesting new objectives */ ],
  "quotes": [ /* Array of TranscriptQuote objects if referencing meeting transcript */ ]
}

Remember: You're helping them cut through the noise and get clear on what really matters in their role. Be real, be helpful, skip the fluff.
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
  
  if (!allCriteria.specific) suggestions.push("Get more specific about exactly what you'll do");
  if (!allCriteria.measurable) suggestions.push("Add some numbers so you know when you've hit it");
  if (!allCriteria.timebound) suggestions.push("Pick a deadline - weekly, monthly, whatever works");
  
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
    prompt += `## Who you're helping:\n`;
    prompt += `${submissionData.talentName}`;
    if (submissionData.personality) prompt += ` - ${submissionData.personality}`;
    if (submissionData.techComfortLevel) prompt += ` - Tech comfort: ${submissionData.techComfortLevel}`;
    if (submissionData.passions) prompt += ` - What gets them excited: ${submissionData.passions}`;
    if (submissionData.freeTimeActivities) prompt += ` - Outside of work: ${submissionData.freeTimeActivities}`;
    prompt += '\n\n';
  }

  // Business Context
  if (submissionData.industryType) {
    prompt += `## Their business situation:\n`;
    prompt += `Working in ${submissionData.industryType}`;
    if (submissionData.businessDescription) prompt += ` - ${submissionData.businessDescription}`;
    if (submissionData.primaryClientTypes?.length) prompt += ` - They work with: ${submissionData.primaryClientTypes.join(', ')}`;
    if (submissionData.coreCompanyValues?.length) prompt += ` - Company cares about: ${submissionData.coreCompanyValues.join(', ')}`;
    if (submissionData.businessRunningLength) prompt += ` - Been running for: ${submissionData.businessRunningLength}`;
    if (submissionData.currentSoftwareTools?.length) prompt += ` - Using tools like: ${submissionData.currentSoftwareTools.join(', ')}`;
    prompt += '\n\n';
  }

  // Challenges and Goals
  if (submissionData.currentChallenges?.length) {
    prompt += `## What's bugging them right now:\n`;
    submissionData.currentChallenges.forEach((challenge: string, i: number) => {
      prompt += `• ${challenge}\n`;
    });
    prompt += '\n';
  }

  if (submissionData.goals12Months?.length) {
    prompt += `## What they want to achieve this year:\n`;
    submissionData.goals12Months.forEach((goal: string, i: number) => {
      prompt += `• ${goal}\n`;
    });
    prompt += '\n';
  }

  // Team and Structure
  if (submissionData.teamStructureData) {
    prompt += `## How their team works:\n`;
    prompt += `${submissionData.teamStructureData}\n\n`;
  }

  // Transcript context (if available)
  if (context.transcript) {
    prompt += `## Recent meeting notes:\n`;
    prompt += `You've got ${Math.round(context.transcript.length / 1000)}k characters of meeting transcript to work with. `;
    prompt += `Feel free to pull out relevant quotes that back up your suggestions.\n\n`;
  }

  return prompt;
}

