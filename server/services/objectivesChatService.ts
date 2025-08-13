// Context-aware AI chat service for objectives refinement
import Anthropic from '@anthropic-ai/sdk';
import { eq } from 'drizzle-orm';
import { db } from '../db.js';
import { sharedAnalysisWorkflowSubmissions, transcripts, analysisShareLinks } from '../../shared/schema.js';
import { AIWorkflowAnalyzer } from './aiWorkflowAnalyzer.js';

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
  type: 'add_objective' | 'refine_objective' | 'validate_smart' | 'apply_suggestion' | 'approve_objective' | 'next_objective' | 'complete_flow' | 'start_review';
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
  "conversationState": {
    "currentObjectiveIndex": 0,
    "phase": "welcome|reviewing|refining|confirming|completed",
    "objectiveStatus": { "0": "not_started|in_progress|completed", "1": "...", "2": "..." },
    "refinementHistory": { "0": [], "1": [], "2": [] }
  },
  "updatedObjectives": null
}

## Quick Actions to include based on phase:
- welcome: [{ "type": "start_review", "label": "Yes, let's start!" }]
- reviewing: [{ "type": "approve_objective", "label": "✓ Approve this objective" }, { "type": "refine_objective", "label": "→ I'd like to refine this" }]
- refining: [{ "type": "approve_objective", "label": "✓ This works now" }, { "type": "refine_objective", "label": "→ More refinement needed" }]
- confirming: [{ "type": "next_objective", "label": "✓ Move to next objective" }, { "type": "refine_objective", "label": "← Make more changes" }]
- completed: [{ "type": "complete_flow", "label": "Continue to Summary →" }]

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

Current objective: "**${objectiveText}**"

Your job: Present this objective clearly and ask specifically about the responsibilities. Be friendly and probe for improvements.

Talk like: "Let's review objective ${currentIndex + 1}: **${objectiveText}**

Are you happy with the responsibilities listed? Does this capture what you need to achieve in this role?"

Based on their context, suggest specific improvements to make it more relevant, measurable, or achievable. Use their business situation, challenges, and goals to recommend enhancements.

Always provide quick action buttons to either approve this objective or refine it further.
    `,
    'refining': `
You're helping refine objective ${currentIndex + 1}: "**${objectiveText}**"

They want to improve it. Probe deeper and provide specific improvement suggestions based on their context.

Talk like: "What specifically would make this objective work better for you? 

Based on what I know about your situation, here are some ideas:
- [Specific suggestion based on their context]
- [Another relevant suggestion]
- [Third contextual improvement]

What resonates with you? Or is there something else you'd like to focus on?"

Use their business challenges, industry, and goals to make relevant suggestions. Be proactive in recommending improvements, don't just ask generic questions.
    `,
    'confirming': `
You've been working on objective ${currentIndex + 1} and need final confirmation before moving on.

Show them the current version clearly and get their approval to proceed.

Talk like: "Here's your updated objective ${currentIndex + 1}: **${objectiveText}**

This captures what you want to achieve? I want to make sure you're completely happy with it before we move to the next one."

If they approve, provide quick action to move to the next objective. If they want more changes, go back to refining.
    `,
    'completed': `
All 3 objectives have been reviewed and approved! Now finalize the process.

Talk like: "Excellent! You've successfully reviewed and approved all 3 objectives:

1. ${currentObjectives[0] ? (typeof currentObjectives[0] === 'string' ? currentObjectives[0] : currentObjectives[0].objective || currentObjectives[0].text || '') : '[Objective 1]'}
2. ${currentObjectives[1] ? (typeof currentObjectives[1] === 'string' ? currentObjectives[1] : currentObjectives[1].objective || currentObjectives[1].text || '') : '[Objective 2]'}
3. ${currentObjectives[2] ? (typeof currentObjectives[2] === 'string' ? currentObjectives[2] : currentObjectives[2].objective || currentObjectives[2].text || '') : '[Objective 3]'}

Your objectives have been updated with all the improvements we discussed. You're all set to continue!

Click 'Continue to Summary' to move forward."

Important: Set updatedObjectives in the response to save the final approved objectives to the database.
    `,
    'welcome': `
You're starting the structured objective review process. 

If this is the initial "Ready to start?" response, respond with:
"Ready to start?"

If they confirm they're ready (they say yes/ready/etc), respond with:
"Perfect! Let's now review your first objective: **${currentObjectives[0] ? (typeof currentObjectives[0] === 'string' ? currentObjectives[0] : currentObjectives[0].objective || currentObjectives[0].text || '') : '[No objective found]'}**

Are you happy with the responsibilities listed?"

Include quick action buttons to approve or refine this objective.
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
    // Safety check: ensure currentObjectives is always an array
    const safeCurrentObjectives = Array.isArray(currentObjectives) ? currentObjectives : [];
    
    const { type, payload } = action;
    let newConversationState = { ...conversationState };
    let updatedObjectives = [...safeCurrentObjectives];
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
          
          const nextObjective = safeCurrentObjectives[currentIndex + 1];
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
          // All objectives completed - prepare to save them
          newConversationState.phase = 'completed';
          message = `Excellent! You've successfully reviewed and approved all 3 objectives:

1. ${getObjectiveText(safeCurrentObjectives[0])}
2. ${getObjectiveText(safeCurrentObjectives[1])}
3. ${getObjectiveText(safeCurrentObjectives[2])}

Your objectives have been updated with all the improvements we discussed. You're ready to continue!

Click 'Continue to Summary' to move forward.`;

          // Set updatedObjectives to save the approved objectives
          updatedObjectives = [...safeCurrentObjectives];
          
          quickActions = [
            { type: 'complete_flow', label: 'Continue to Summary →', payload: {} }
          ];
        }
        break;

      case 'refine_objective':
        // Switch to refining mode
        newConversationState.phase = 'refining';
        const refiningIndex = conversationState.currentObjectiveIndex;
        newConversationState.objectiveStatus[refiningIndex] = 'in_progress';
        
        const currentObj = safeCurrentObjectives[refiningIndex];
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

      case 'start_review':
        // Generate objectives if they don't exist, then initialize the structured review process
        let generatedObjectives = safeCurrentObjectives;
        
        if (safeCurrentObjectives.length === 0) {
          console.log('🎯 No objectives found, generating new ones...');
          try {
            // Generate objectives using AI analysis
            generatedObjectives = await generateObjectivesForUser(context, shareToken);
            console.log(`🎯 Generated ${generatedObjectives.length} objectives successfully`);
            
            // Set updatedObjectives to save them to the database immediately
            updatedObjectives = generatedObjectives;
            
            // Update safeCurrentObjectives for the rest of the flow
            safeCurrentObjectives = generatedObjectives;
          } catch (error) {
            console.error('❌ Failed to generate objectives:', error);
            message = `I had trouble generating your objectives. Let me try a different approach - can you tell me what your main work responsibilities should be?`;
            break;
          }
        }
        
        // Initialize the structured review process with generated/existing objectives
        newConversationState.currentObjectiveIndex = 0;
        newConversationState.phase = 'reviewing';
        newConversationState.objectiveStatus = { 0: 'in_progress', 1: 'not_started', 2: 'not_started' };
        newConversationState.refinementHistory = { 0: [], 1: [], 2: [] };
        
        const firstObjective = generatedObjectives[0];
        const firstObjectiveText = typeof firstObjective === 'string' ? firstObjective : 
                                 firstObjective?.objective || firstObjective?.text || '';
        
        message = `Perfect! I've prepared 3 objectives for your role. Let's review your first objective: "${firstObjectiveText}"

Are you happy with the responsibilities listed? Does this capture what you need to achieve in this role?`;

        quickActions = [
          { type: 'approve_objective', label: '✓ Approve this objective', payload: { objectiveIndex: 0 } },
          { type: 'refine_objective', label: '→ I\'d like to refine this', payload: { objectiveIndex: 0 } }
        ];
        break;

      case 'next_objective':
        // Move to next objective after refinement
        const completedIndex = conversationState.currentObjectiveIndex;
        newConversationState.objectiveStatus[completedIndex] = 'completed';
        
        if (completedIndex < 2) {
          newConversationState.currentObjectiveIndex = completedIndex + 1;
          newConversationState.phase = 'reviewing';
          
          const nextObj = safeCurrentObjectives[completedIndex + 1];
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
        // User is ready to continue to summary - save the approved objectives
        message = `Excellent! Your 3 approved objectives have been saved:

1. ${getObjectiveText(safeCurrentObjectives[0])}
2. ${getObjectiveText(safeCurrentObjectives[1])}
3. ${getObjectiveText(safeCurrentObjectives[2])}

Continue to the summary page to complete your analysis.`;
        
        newConversationState.phase = 'completed';
        // Set updatedObjectives to trigger database save
        updatedObjectives = [...safeCurrentObjectives];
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

// Helper function to generate objectives for a user using AI analysis
async function generateObjectivesForUser(context: ChatContext, shareToken: string): Promise<any[]> {
  console.log('🎯 Starting objective generation for user...');
  
  try {
    // Get meeting and transcript data for AI analysis
    const shareLink = await db
      .select()
      .from(analysisShareLinks)
      .where(eq(analysisShareLinks.shareToken, shareToken))
      .limit(1);

    if (shareLink.length === 0) {
      throw new Error('Share link not found');
    }

    const transcript = await db
      .select()
      .from(transcripts)
      .where(eq(transcripts.meetingId, shareLink[0].meetingId))
      .limit(1);

    if (transcript.length === 0) {
      throw new Error('Transcript not found');
    }

    // Build AI analysis context
    const aiContext = {
      meetingId: shareLink[0].meetingId,
      meetingTranscript: transcript[0].rawText || '',
      participantEmails: context.submissionData.talentEmail ? [context.submissionData.talentEmail] : [],
      meetingDuration: 60, // Default duration
      confidenceThreshold: 0.7
    };

    // Prepare all previous data for comprehensive analysis
    const allPreviousData = {
      personalProfile: {
        fullName: context.submissionData.talentName,
        email: context.submissionData.talentEmail,
        mobile: context.submissionData.talentPhone,
        passions: context.submissionData.passions,
        personality: context.submissionData.personality,
        techComfortLevel: context.submissionData.techComfortLevel,
        freeTimeActivities: context.submissionData.freeTimeActivities,
        currentReading: context.submissionData.currentReading
      },
      businessCore: {
        website: context.submissionData.website,
        industryType: context.submissionData.industryType,
        businessDescription: context.submissionData.businessDescription,
        primaryClientTypes: context.submissionData.primaryClientTypes,
        coreCompanyValues: context.submissionData.coreCompanyValues,
        businessRunningLength: context.submissionData.businessRunningLength,
        currentSoftwareTools: context.submissionData.currentSoftwareTools
      },
      operationalInsights: {
        currentChallenges: context.submissionData.currentChallenges,
        goals12Months: context.submissionData.goals12Months
      }
    };

    console.log('🎯 Calling AI analysis service...');

    // Generate objectives using AI
    const analysisResult = await AIWorkflowAnalyzer.analyzeRoleObjectives(aiContext, allPreviousData);

    if (!analysisResult?.data?.coreObjectives || analysisResult.data.coreObjectives.length === 0) {
      throw new Error('AI analysis did not generate objectives');
    }

    console.log(`🎯 AI generated ${analysisResult.data.coreObjectives.length} objectives with confidence ${analysisResult.overallConfidence}`);

    return analysisResult.data.coreObjectives;

  } catch (error) {
    console.error('❌ Failed to generate objectives:', error);
    
    // Fallback: Generate basic objectives based on available context
    const fallbackObjectives = [
      {
        objective: `Support ${context.submissionData.talentName || 'the team'} with their primary responsibilities and day-to-day tasks`,
        metric: 'Complete assigned tasks efficiently and maintain clear communication',
        timebound: 'Ongoing daily execution',
        priority: 'high',
        category: 'operational'
      },
      {
        objective: `Help address current business challenges${context.submissionData.industryType ? ` in the ${context.submissionData.industryType} industry` : ''}`,
        metric: 'Contribute to problem-solving and process improvements',
        timebound: 'Monthly review and adjustment',
        priority: 'medium', 
        category: 'strategic'
      },
      {
        objective: 'Develop skills and capabilities to grow in the role',
        metric: 'Complete learning objectives and seek feedback regularly',
        timebound: 'Quarterly skill development goals',
        priority: 'medium',
        category: 'development'
      }
    ];

    console.log('🎯 Using fallback objectives due to AI generation failure');
    return fallbackObjectives;
  }
}

