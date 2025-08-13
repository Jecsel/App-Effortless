// Context-aware AI chat service for objectives refinement
import Anthropic from '@anthropic-ai/sdk';

interface ChatContext {
  transcript?: string;
  currentStep: number;
  submissionData: any;
  currentObjectives?: any[];
}

interface ConversationState {
  currentObjectiveIndex: number; // 0, 1, 2 for the three objectives
  phase: 'welcome' | 'reviewing' | 'refining' | 'confirming' | 'completed';
  objectiveStatus: {
    [key: number]: 'not_started' | 'in_progress' | 'completed';
  };
  refinementHistory: {
    [key: number]: string[]; // Track refinement attempts per objective
  };
}

interface ChatRequest {
  message: string;
  currentObjectives: any[];
  context: ChatContext;
  shareToken: string;
  conversationState?: ConversationState;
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
  type: 'add_objective' | 'refine_objective' | 'validate_smart' | 'apply_suggestion' | 'approve_objective' | 'next_objective' | 'complete_flow';
  label: string;
  payload: any;
  confidence?: number;
}

export async function generateObjectivesChat({
  message,
  currentObjectives,
  context,
  shareToken,
  conversationState
}: ChatRequest) {
  try {
    // Build comprehensive context prompt
    const contextPrompt = buildContextPrompt(context);
    
    // Build structured conversation prompt based on state
    const conversationPrompt = conversationState 
      ? buildStructuredConversationPrompt(context, currentObjectives, message, conversationState)
      : buildGeneralConversationPrompt(context, currentObjectives, message);
    
    // Add response format instructions
    const fullPrompt = `${conversationPrompt}

Respond with a JSON object containing:
{
  "message": "Your friendly, down-to-earth response that actually helps",
  "suggestions": [],
  "quotes": [],
  "smartValidation": null,
  "quickActions": [],
  "conversationState": null,
  "updatedObjectives": null
}

Remember: Talk like a friend who gets business stuff, not a corporate consultant. Keep it real and useful.`;

    const anthropic = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY,
    });

    const response = await anthropic.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 2000,
      messages: [
        {
          role: 'user',
          content: fullPrompt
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
        quotes: [],
        smartValidation: null,
        quickActions: [],
        conversationState,
        updatedObjectives: null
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

// Build structured conversation prompt based on current state
function buildStructuredConversationPrompt(
  context: ChatContext, 
  currentObjectives: any[], 
  message: string, 
  conversationState: ConversationState
): string {
  const currentIndex = conversationState.currentObjectiveIndex;
  const currentObjective = currentObjectives[currentIndex];
  const objectiveText = typeof currentObjective === 'string' ? currentObjective : 
                       currentObjective?.objective || currentObjective?.text || '';

  const phase = conversationState.phase;
  const contextPrompt = buildContextPrompt(context);

  const phaseInstructions = {
    'reviewing': `
You're working with ${context.submissionData.talentName || 'them'} on objective ${currentIndex + 1} of 3.

Current objective: "${objectiveText}"

Your job: Ask if they're happy with this objective. If not, help them improve it. Be friendly and direct.

Talk like: "Here's objective ${currentIndex + 1}: '${objectiveText}' - how does this sound to you? Does it capture what you want to achieve?"
    `,
    'refining': `
You're helping refine objective ${currentIndex + 1}: "${objectiveText}"

They want to improve it. Help them make it better by asking what specifically needs changing and suggesting improvements based on their context.

Talk like: "What would make this objective work better for you? I can help make it more specific, add some numbers, or adjust the focus."
    `,
    'confirming': `
You've been refining objective ${currentIndex + 1} and need final confirmation before moving on.

Show them the improved version and confirm they're satisfied before moving to the next objective.

Talk like: "Here's the updated objective: '${objectiveText}' - this feel right to you? Ready to move on to the next one?"
    `,
    'completed': `
All 3 objectives are complete! Congratulate them and tell them to continue to the summary.

Talk like: "Perfect! You've got your 3 objectives all set. Head over to 'Continue to Summary' to wrap this up."
    `,
    'welcome': `
Starting the structured objective review process. Guide them through working on each objective one by one.
    `
  };

  return `
# Structured Objectives Coach - ${phase} Phase

${phaseInstructions[phase]}

## Context about ${context.submissionData.talentName || 'them'}:
${contextPrompt}

## Current Progress:
- Working on objective ${currentIndex + 1} of 3
- Phase: ${phase}
- Objective ${currentIndex + 1}: ${conversationState.objectiveStatus[currentIndex]}

## Their message:
"${message}"

## How to respond:
- Stay focused on the current objective
- Be friendly and conversational (no corporate speak)
- Use their context to make suggestions relevant
- Help them feel confident about their decisions
- Keep responses concise and actionable

Respond as their helpful objectives coach working through this step by step.
  `;
}

// Build general conversation prompt for non-structured conversations
function buildGeneralConversationPrompt(context: ChatContext, currentObjectives: any[], message: string): string {
  const contextPrompt = buildContextPrompt(context);
  
  return `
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
  `;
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

// Handle structured quick actions for conversation flow
export async function handleQuickAction({
  action,
  currentObjectives,
  conversationState,
  context,
  shareToken,
  submission
}: {
  action: any;
  currentObjectives: any[];
  conversationState: ConversationState;
  context: ChatContext;
  shareToken: string;
  submission: any;
}) {
  try {
    const { type, payload } = action;
    let newConversationState = { ...conversationState };
    let updatedObjectives = [...currentObjectives];
    let message = '';
    let quickActions: QuickAction[] = [];

    switch (type) {
      case 'approve_objective':
        // Mark current objective as completed and move to next
        const currentIndex = conversationState.currentObjectiveIndex;
        newConversationState.objectiveStatus[currentIndex] = 'completed';
        
        if (currentIndex < 2) {
          // Move to next objective
          newConversationState.currentObjectiveIndex = currentIndex + 1;
          newConversationState.phase = 'reviewing';
          newConversationState.objectiveStatus[currentIndex + 1] = 'in_progress';
          
          const nextObjective = currentObjectives[currentIndex + 1];
          const nextObjectiveText = typeof nextObjective === 'string' ? nextObjective : 
                                   nextObjective?.objective || nextObjective?.text || '';
          
          message = `Perfect! Objective ${currentIndex + 1} is locked in.

Now let's look at objective ${currentIndex + 2}: "${nextObjectiveText}"

How does this one sound? Does it capture what you want to achieve in this area?`;

          quickActions = [
            { type: 'approve_objective', label: 'This looks good', payload: { objectiveIndex: currentIndex + 1 } },
            { type: 'refine_objective', label: 'Let\'s improve it', payload: { objectiveIndex: currentIndex + 1 } }
          ];
        } else {
          // All objectives completed
          newConversationState.phase = 'completed';
          message = `Awesome! You've got all 3 objectives locked in:

1️⃣ ${getObjectiveText(currentObjectives[0])}
2️⃣ ${getObjectiveText(currentObjectives[1])}
3️⃣ ${getObjectiveText(currentObjectives[2])}

You're all set! Head over to "Continue to Summary" to wrap this up.`;

          quickActions = [
            { type: 'complete_flow', label: 'Continue to Summary', payload: {} }
          ];
        }
        break;

      case 'refine_objective':
        // Switch to refining mode
        newConversationState.phase = 'refining';
        const refiningIndex = conversationState.currentObjectiveIndex;
        newConversationState.objectiveStatus[refiningIndex] = 'in_progress';
        
        const currentObj = currentObjectives[refiningIndex];
        const objText = typeof currentObj === 'string' ? currentObj : 
                       currentObj?.objective || currentObj?.text || '';
        
        message = `Let's make objective ${refiningIndex + 1} work better for you.

Current version: "${objText}"

What would you like to change? I can help make it:
• More specific (clearer action steps)
• More measurable (add numbers or targets)
• Better aligned with your challenges
• More realistic for your timeline

What's not quite right about it?`;
        
        // Don't provide quick actions here - wait for their input
        break;

      case 'next_objective':
        // Move to next objective after refinement
        const completedIndex = conversationState.currentObjectiveIndex;
        newConversationState.objectiveStatus[completedIndex] = 'completed';
        
        if (completedIndex < 2) {
          newConversationState.currentObjectiveIndex = completedIndex + 1;
          newConversationState.phase = 'reviewing';
          
          const nextObj = currentObjectives[completedIndex + 1];
          const nextText = typeof nextObj === 'string' ? nextObj : 
                          nextObj?.objective || nextObj?.text || '';
          
          message = `Great! Now let's tackle objective ${completedIndex + 2}: "${nextText}"

Ready to review this one?`;

          quickActions = [
            { type: 'approve_objective', label: 'Looks good', payload: { objectiveIndex: completedIndex + 1 } },
            { type: 'refine_objective', label: 'Let\'s improve it', payload: { objectiveIndex: completedIndex + 1 } }
          ];
        } else {
          newConversationState.phase = 'completed';
          message = `Perfect! All objectives are now complete. Time to move to the summary!`;
          quickActions = [{ type: 'complete_flow', label: 'Continue to Summary', payload: {} }];
        }
        break;

      case 'complete_flow':
        // User is ready to continue to summary
        message = `You're all set! Your 3 objectives are ready. Continue to the summary page to complete your analysis.`;
        newConversationState.phase = 'completed';
        break;

      default:
        message = `I'm not sure how to handle that action yet. Let me know what you'd like to work on!`;
    }

    return {
      message,
      quickActions,
      conversationState: newConversationState,
      updatedObjectives: updatedObjectives.length > 0 ? updatedObjectives : null,
      suggestions: [],
      quotes: [],
      smartValidation: null
    };

  } catch (error) {
    console.error('Quick action handling error:', error);
    throw new Error(`Failed to handle quick action: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

// Helper function to extract objective text
function getObjectiveText(objective: any): string {
  if (!objective) return '';
  if (typeof objective === 'string') return objective;
  if (objective.objective) return objective.objective;
  if (objective.text) return objective.text;
  return '';
}

