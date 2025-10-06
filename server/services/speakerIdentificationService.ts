import { SharedAnalysisLogger } from '../utils/logger';
import { aiProvider, AIRequest, AIResponse } from './unifiedAIProvider';

/**
 * Service for identifying speakers in a transcript as agent or client
 * Uses multiple analysis techniques for accurate role identification
 */

export interface TranscriptEntry {
  speaker: string;
  text: string;
  timestamp?: string;
  duration?: number;
}

export interface SpeakerRoleIdentification {
  speakerMappings: Record<string, 'agent' | 'client'>;
  confidence: Record<string, number>;
  analysisDetails: {
    contextPatternScores: Record<string, number>;
    linguisticPatternScores: Record<string, number>;
    questionRatioScores: Record<string, number>;
    overallScores: Record<string, number>;
    reasoning: string;
  };
}

interface ContextPattern {
  pattern: RegExp;
  weight: number;
  roleIndicator: 'agent' | 'client';
  description: string;
}

interface SpeakerMetrics {
  totalUtterances: number;
  totalWords: number;
  questionCount: number;
  statementCount: number;
  averageResponseLength: number;
  contextScore: number;
  linguisticScore: number;
  questionRatio: number;
}

export class SpeakerIdentificationService {
  // Context patterns for identifying agents
  private readonly AGENT_CONTEXT_PATTERNS: ContextPattern[] = [
    { pattern: /\b(TradieVA|Tradie VA|virtual assistant)\b/i, weight: 10, roleIndicator: 'agent', description: 'Company name mention' },
    { pattern: /\b(we offer|our service|we provide|we help|we can assist)\b/i, weight: 8, roleIndicator: 'agent', description: 'Service offering language' },
    { pattern: /\b(let me explain|I can help you with|we specialize in)\b/i, weight: 7, roleIndicator: 'agent', description: 'Help offering phrases' },
    { pattern: /\b(our team|our company|our clients|our process)\b/i, weight: 6, roleIndicator: 'agent', description: 'Company reference' },
    { pattern: /\b(welcome to|thank you for joining|pleasure to speak with you)\b/i, weight: 8, roleIndicator: 'agent', description: 'Meeting opener' },
    { pattern: /\b(schedule|book|appointment|follow-up call)\b/i, weight: 5, roleIndicator: 'agent', description: 'Scheduling language' },
    { pattern: /\b(pricing|package|investment|cost structure)\b/i, weight: 6, roleIndicator: 'agent', description: 'Pricing discussion' },
    { pattern: /\b(how can I assist|what brings you here|tell me about your needs)\b/i, weight: 9, roleIndicator: 'agent', description: 'Discovery questions' },
    { pattern: /\b(value proposition|ROI|return on investment)\b/i, weight: 7, roleIndicator: 'agent', description: 'Sales terminology' }
  ];

  // Context patterns for identifying clients
  private readonly CLIENT_CONTEXT_PATTERNS: ContextPattern[] = [
    { pattern: /\b(my business|my company|my team|my employees)\b/i, weight: 9, roleIndicator: 'client', description: 'Business ownership' },
    { pattern: /\b(I started|I founded|I built|I've been running)\b/i, weight: 10, roleIndicator: 'client', description: 'Founder language' },
    { pattern: /\b(we're struggling with|our challenge is|we need help with)\b/i, weight: 8, roleIndicator: 'client', description: 'Problem statements' },
    { pattern: /\b(our customers|our clients|our market|our industry)\b/i, weight: 7, roleIndicator: 'client', description: 'Business context' },
    { pattern: /\b(years ago|when I started|back in|since then)\b/i, weight: 6, roleIndicator: 'client', description: 'Historical narrative' },
    { pattern: /\b(I'm looking for|I need|I want to|I'd like to)\b/i, weight: 8, roleIndicator: 'client', description: 'Need expressions' },
    { pattern: /\b(currently we|right now we|at the moment)\b/i, weight: 7, roleIndicator: 'client', description: 'Current state description' },
    { pattern: /\b(revenue|profit|growth|scaling|expanding)\b/i, weight: 6, roleIndicator: 'client', description: 'Business metrics' },
    { pattern: /\b(competitors|market share|customer acquisition)\b/i, weight: 7, roleIndicator: 'client', description: 'Market discussion' }
  ];

  // Linguistic patterns for agents (professional, structured)
  private readonly AGENT_LINGUISTIC_PATTERNS: RegExp[] = [
    /\b(certainly|absolutely|definitely|precisely)\b/i,
    /\b(furthermore|additionally|moreover|consequently)\b/i,
    /\b(let's|shall we|would you like to)\b/i,
    /\b(excellent question|great point|that's interesting)\b/i,
    /\b(to summarize|in summary|to recap)\b/i
  ];

  // Question patterns typical of agents
  private readonly AGENT_QUESTION_PATTERNS: RegExp[] = [
    /^(can you (tell|describe|explain)|could you (tell|describe|explain))/i,
    /^(what|how|when|where|why|who)\s+.*(your business|your company|you do)/i,
    /^(have you considered|have you tried|have you thought about)/i,
    /^(what are your|what's your|tell me about your)/i,
    /^(how long have you|how many|how much)/i,
    /^(do you have|are you using|is there)/i
  ];

  /**
   * Identify speaker roles in a transcript
   */
  async identifySpeakers(transcript: TranscriptEntry[]): Promise<SpeakerRoleIdentification> {
    SharedAnalysisLogger.info('Starting speaker identification', {
      totalEntries: transcript.length,
      uniqueSpeakers: this.getUniqueSpeakers(transcript).length
    });

    try {
      // Step 1: Get unique speakers
      const speakers = this.getUniqueSpeakers(transcript);
      
      if (speakers.length !== 2) {
        SharedAnalysisLogger.warn('Expected 2 speakers, found ' + speakers.length);
        // Handle edge case - still try to identify if more than 2
      }

      // Step 2: Calculate metrics for each speaker
      const speakerMetrics: Record<string, SpeakerMetrics> = {};
      for (const speaker of speakers) {
        speakerMetrics[speaker] = this.calculateSpeakerMetrics(transcript, speaker);
      }

      // Step 3: Use AI to enhance pattern recognition
      const aiEnhancedScores = await this.getAIEnhancedIdentification(transcript, speakers, speakerMetrics);

      // Step 4: Combine all scores for final identification
      const identification = this.combineScoringMethods(speakers, speakerMetrics, aiEnhancedScores);

      SharedAnalysisLogger.info('Speaker identification complete', {
        mappings: identification.speakerMappings,
        confidence: identification.confidence
      });

      return identification;
    } catch (error) {
      SharedAnalysisLogger.error('Error in speaker identification', error);
      throw error;
    }
  }

  /**
   * Get unique speaker labels from transcript
   */
  private getUniqueSpeakers(transcript: TranscriptEntry[]): string[] {
    return [...new Set(transcript.map(entry => entry.speaker))];
  }

  /**
   * Calculate comprehensive metrics for a speaker
   */
  private calculateSpeakerMetrics(transcript: TranscriptEntry[], speaker: string): SpeakerMetrics {
    const speakerEntries = transcript.filter(entry => entry.speaker === speaker);
    
    let totalWords = 0;
    let questionCount = 0;
    let statementCount = 0;
    let contextScore = 0;
    let linguisticScore = 0;

    for (const entry of speakerEntries) {
      const text = entry.text;
      const words = text.split(/\s+/).length;
      totalWords += words;

      // Check if it's a question
      if (this.isQuestion(text)) {
        questionCount++;
        // Check for agent-typical questions
        for (const pattern of this.AGENT_QUESTION_PATTERNS) {
          if (pattern.test(text)) {
            linguisticScore += 2;
          }
        }
      } else {
        statementCount++;
      }

      // Calculate context scores
      for (const pattern of this.AGENT_CONTEXT_PATTERNS) {
        const matches = text.match(pattern.pattern);
        if (matches) {
          contextScore += pattern.weight * matches.length;
        }
      }

      for (const pattern of this.CLIENT_CONTEXT_PATTERNS) {
        const matches = text.match(pattern.pattern);
        if (matches) {
          contextScore -= pattern.weight * matches.length;
        }
      }

      // Calculate linguistic scores
      for (const pattern of this.AGENT_LINGUISTIC_PATTERNS) {
        const matches = text.match(pattern);
        if (matches) {
          linguisticScore += matches.length;
        }
      }
    }

    const totalUtterances = speakerEntries.length;
    const averageResponseLength = totalWords / totalUtterances;
    const questionRatio = questionCount / totalUtterances;

    return {
      totalUtterances,
      totalWords,
      questionCount,
      statementCount,
      averageResponseLength,
      contextScore,
      linguisticScore,
      questionRatio
    };
  }

  /**
   * Check if a text is a question
   */
  private isQuestion(text: string): boolean {
    const trimmed = text.trim();
    // Check for question mark
    if (trimmed.endsWith('?')) return true;
    
    // Check for question starters
    const questionStarters = /^(what|how|when|where|why|who|which|can|could|would|should|do|does|did|are|is|was|were|have|has|had)\s+/i;
    return questionStarters.test(trimmed);
  }

  /**
   * Use AI to enhance speaker identification
   */
  private async getAIEnhancedIdentification(
    transcript: TranscriptEntry[], 
    speakers: string[], 
    metrics: Record<string, SpeakerMetrics>
  ): Promise<Record<string, number>> {
    try {
      // Prepare a condensed transcript for AI analysis
      const condensedTranscript = this.prepareCondensedTranscript(transcript, speakers);
      
      const prompt = `Analyze the following two-person conversation transcript and identify which speaker is the AGENT (TradieVA representative) and which is the CLIENT (business owner).

TRANSCRIPT:
${condensedTranscript}

METRICS:
${JSON.stringify(metrics, null, 2)}

Consider these factors:
1. Agents typically ask more discovery questions
2. Agents use service-offering language ("we offer", "our services")
3. Clients discuss their own business challenges and needs
4. Agents have more structured, professional speech patterns
5. Clients provide longer explanatory answers about their business

Return a JSON object with confidence scores (0-100) that each speaker is the agent:
{
  "${speakers[0]}": <confidence_score>,
  "${speakers[1]}": <confidence_score>
}

Only return the JSON, no explanation.`;

      const aiResponse = await aiProvider.getCompletion({
        prompt,
        systemPrompt: 'You are an expert at analyzing business conversations and identifying speaker roles.',
        responseFormat: 'json',
        maxTokens: 200,
        temperature: 0.3
      });

      const scores = JSON.parse(aiResponse.content);
      return scores;
    } catch (error) {
      SharedAnalysisLogger.warn('AI enhancement failed, using rule-based only', error);
      // Return neutral scores if AI fails
      const neutralScores: Record<string, number> = {};
      for (const speaker of speakers) {
        neutralScores[speaker] = 50;
      }
      return neutralScores;
    }
  }

  /**
   * Prepare a condensed version of transcript for AI analysis
   */
  private prepareCondensedTranscript(transcript: TranscriptEntry[], speakers: string[]): string {
    // Take first 10 and last 10 exchanges, plus some from middle
    const totalEntries = transcript.length;
    let selectedEntries: TranscriptEntry[] = [];
    
    if (totalEntries <= 30) {
      selectedEntries = transcript;
    } else {
      // Take first 10, middle 10, last 10
      selectedEntries = [
        ...transcript.slice(0, 10),
        ...transcript.slice(Math.floor(totalEntries/2) - 5, Math.floor(totalEntries/2) + 5),
        ...transcript.slice(-10)
      ];
    }

    return selectedEntries.map(entry => 
      `${entry.speaker}: ${entry.text.substring(0, 200)}${entry.text.length > 200 ? '...' : ''}`
    ).join('\n');
  }

  /**
   * Combine all scoring methods for final identification
   */
  private combineScoringMethods(
    speakers: string[], 
    metrics: Record<string, SpeakerMetrics>,
    aiScores: Record<string, number>
  ): SpeakerRoleIdentification {
    const contextPatternScores: Record<string, number> = {};
    const linguisticPatternScores: Record<string, number> = {};
    const questionRatioScores: Record<string, number> = {};
    const overallScores: Record<string, number> = {};
    
    // Calculate individual scores for each speaker
    for (const speaker of speakers) {
      const m = metrics[speaker];
      
      // Context pattern score (positive = agent, negative = client)
      contextPatternScores[speaker] = m.contextScore;
      
      // Linguistic pattern score (higher = more agent-like)
      linguisticPatternScores[speaker] = m.linguisticScore / m.totalUtterances;
      
      // Question ratio score (agents ask more questions)
      questionRatioScores[speaker] = m.questionRatio * 100;
      
      // Combine all scores with weights
      overallScores[speaker] = (
        (contextPatternScores[speaker] > 0 ? 30 : 0) +  // Context weight: 30%
        (linguisticPatternScores[speaker] * 10) +        // Linguistic weight: 20%
        (questionRatioScores[speaker] * 0.3) +           // Question ratio weight: 20%
        (aiScores[speaker] * 0.3)                        // AI score weight: 30%
      );
    }

    // Determine final mappings
    const speakerMappings: Record<string, 'agent' | 'client'> = {};
    const confidence: Record<string, number> = {};
    
    // Find the speaker with highest agent score
    let maxAgentScore = -Infinity;
    let agentSpeaker = '';
    
    for (const speaker of speakers) {
      if (overallScores[speaker] > maxAgentScore) {
        maxAgentScore = overallScores[speaker];
        agentSpeaker = speaker;
      }
    }

    // Assign roles
    for (const speaker of speakers) {
      if (speaker === agentSpeaker) {
        speakerMappings[speaker] = 'agent';
        confidence[speaker] = Math.min(95, Math.max(50, overallScores[speaker]));
      } else {
        speakerMappings[speaker] = 'client';
        confidence[speaker] = Math.min(95, Math.max(50, 100 - overallScores[speaker]));
      }
    }

    // Generate reasoning
    const reasoning = this.generateReasoning(speakers, metrics, speakerMappings, {
      contextPatternScores,
      linguisticPatternScores,
      questionRatioScores,
      aiScores
    });

    return {
      speakerMappings,
      confidence,
      analysisDetails: {
        contextPatternScores,
        linguisticPatternScores,
        questionRatioScores,
        overallScores,
        reasoning
      }
    };
  }

  /**
   * Generate human-readable reasoning for the identification
   */
  private generateReasoning(
    speakers: string[],
    metrics: Record<string, SpeakerMetrics>,
    mappings: Record<string, 'agent' | 'client'>,
    scores: {
      contextPatternScores: Record<string, number>;
      linguisticPatternScores: Record<string, number>;
      questionRatioScores: Record<string, number>;
      aiScores: Record<string, number>;
    }
  ): string {
    const agent = Object.entries(mappings).find(([_, role]) => role === 'agent')?.[0] || '';
    const client = Object.entries(mappings).find(([_, role]) => role === 'client')?.[0] || '';
    
    if (!agent || !client) return 'Unable to determine speaker roles';

    const agentMetrics = metrics[agent];
    const clientMetrics = metrics[client];

    const reasons = [];
    
    // Context pattern analysis
    if (scores.contextPatternScores[agent] > 0) {
      reasons.push(`${agent} uses service-offering language and company references`);
    }
    if (scores.contextPatternScores[client] < 0) {
      reasons.push(`${client} discusses their own business and challenges`);
    }

    // Question ratio analysis  
    if (agentMetrics.questionRatio > clientMetrics.questionRatio) {
      reasons.push(`${agent} asks ${Math.round(agentMetrics.questionRatio * 100)}% questions vs ${client}'s ${Math.round(clientMetrics.questionRatio * 100)}%`);
    }

    // Response length analysis
    if (clientMetrics.averageResponseLength > agentMetrics.averageResponseLength * 1.5) {
      reasons.push(`${client} provides longer explanatory responses (avg ${Math.round(clientMetrics.averageResponseLength)} words)`);
    }

    // AI confidence
    if (scores.aiScores[agent] > 70) {
      reasons.push(`AI analysis strongly indicates ${agent} as the service provider`);
    }

    return reasons.join('. ') + '.';
  }

  /**
   * Extract only client utterances from a transcript after identification
   */
  extractClientUtterances(transcript: TranscriptEntry[], identification: SpeakerRoleIdentification): TranscriptEntry[] {
    const clientSpeakers = Object.entries(identification.speakerMappings)
      .filter(([_, role]) => role === 'client')
      .map(([speaker, _]) => speaker);
    
    return transcript.filter(entry => clientSpeakers.includes(entry.speaker));
  }

  /**
   * Extract only agent utterances from a transcript after identification
   */
  extractAgentUtterances(transcript: TranscriptEntry[], identification: SpeakerRoleIdentification): TranscriptEntry[] {
    const agentSpeakers = Object.entries(identification.speakerMappings)
      .filter(([_, role]) => role === 'agent')
      .map(([speaker, _]) => speaker);
    
    return transcript.filter(entry => agentSpeakers.includes(entry.speaker));
  }
}

// Export singleton instance
export const speakerIdentificationService = new SpeakerIdentificationService();