// Current Challenges Analysis Service - AI-powered extraction of business challenges
import { Anthropic } from '@anthropic-ai/sdk';
import { promptService } from './promptService';
import { configService } from './configService';

export interface CurrentChallengesAnalysisResult {
  challenges: string[];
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

export class CurrentChallengesAnalysisService {
  private anthropicClient: Anthropic;

  constructor(
    private readonly meetingId: number,
    private readonly transcript: string
  ) {
    this.anthropicClient = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY!
    });
  }

  async analyzeCurrentChallenges(): Promise<CurrentChallengesAnalysisResult> {
    try {
      console.log('[CurrentChallengesAnalysisService] Starting current challenges analysis');
      
      const prompt = await this.buildCurrentChallengesPrompt();
      
      const response = await this.anthropicClient.messages.create({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 4000,
        temperature: 0.1,
        messages: [{
          role: 'user',
          content: prompt
        }]
      });

      const responseText = response.content[0]?.type === 'text' ? response.content[0].text : '';
      
      const analysis = this.parseAnalysisResponse(responseText);
      
      // Add metadata
      analysis.analysisPrompt = prompt;
      analysis.aiProvider = 'Anthropic';
      analysis.aiModel = 'claude-3-5-sonnet-20241022';
      analysis.analysisTimestamp = new Date().toISOString();
      
      console.log(`✅ Current challenges analysis completed:`, {
        challengesFound: analysis.challenges.length,
        confidence: analysis.confidence
      });

      return analysis;
    } catch (error) {
      console.error('[CurrentChallengesAnalysisService] Analysis failed:', error);
      return this.getDefaultAnalysis();
    }
  }

  private async buildCurrentChallengesPrompt(): Promise<string> {
    // Check if we should use hardcoded prompts
    const useHardcoded = await configService.useHardcodedPrompts();
    
    let finalPrompt: string;
    
    if (!useHardcoded) {
      // Try to use database prompt
      console.log('[CurrentChallengesAnalysisService] Attempting to use database prompt for current challenges');
      const dbPrompt = await promptService.getPromptWithVariables('current_challenges', {
        transcriptText: this.transcript,
        timestamp: new Date().toISOString()
      });
      
      if (dbPrompt) {
        console.log('[CurrentChallengesAnalysisService] Using database prompt for current challenges analysis');
        finalPrompt = dbPrompt;
      } else {
        console.log('[CurrentChallengesAnalysisService] Database prompt not found, falling back to hardcoded prompt');
        finalPrompt = this.getHardcodedPrompt();
      }
    } else {
      console.log('[CurrentChallengesAnalysisService] Using hardcoded prompts (toggle enabled)');
      finalPrompt = this.getHardcodedPrompt();
    }
    
    return finalPrompt;
  }

  private getHardcodedPrompt(): string {
    return `
Analyze this business meeting transcript to extract current challenges and pain points.

**TRANSCRIPT:**
${this.transcript}

**EXTRACTION REQUIREMENTS:**

1. **CURRENT CHALLENGES:**
   - Business operational challenges
   - Process inefficiencies
   - Customer service issues
   - Time management problems
   - Resource constraints
   - Technology gaps
   - Communication issues
   - Growth bottlenecks
   
   Common challenge patterns in trades:
   - Quote response times
   - Job scheduling conflicts
   - Customer communication delays
   - Paperwork/admin burden
   - Staff management issues
   - Cash flow management
   - Quality control problems
   - Supplier coordination

2. **EVIDENCE REQUIREMENTS:**
   - Quote exact phrases from transcript
   - Include speaker name when identifiable
   - Rate confidence (0.0-1.0) based on clarity
   - Focus on explicitly stated problems

**RESPONSE FORMAT (JSON only):**
{
  "challenges": [
    "Challenge 1 as stated in conversation",
    "Challenge 2 as stated in conversation",
    "Challenge 3 as stated in conversation"
  ],
  "confidence": 0.0-1.0,
  "sourceQuotes": [
    {
      "quote": "exact transcript quote about this challenge",
      "speaker": "name or null",
      "reason": "why this indicates a challenge",
      "confidence": 0.0-1.0
    }
  ],
  "summary": "Brief summary of main challenges identified"
}

**QUALITY CHECKS:**
- Extract 3-7 specific challenges
- Use actual words from transcript, not interpretations
- Focus on problems they explicitly mention
- Include supporting evidence for each

Analyze the transcript now and provide the JSON response:`;
  }

  private parseAnalysisResponse(responseText: string): CurrentChallengesAnalysisResult {
    try {
      // First, try to extract JSON from response
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      
      if (jsonMatch) {
        // Try to parse as JSON
        try {
          const parsed = JSON.parse(jsonMatch[0]);
          
          return {
            challenges: Array.isArray(parsed.challenges) ? parsed.challenges : [],
            confidence: parsed.confidence || 0.5,
            sourceQuotes: Array.isArray(parsed.sourceQuotes) ? parsed.sourceQuotes : [],
            summary: parsed.summary || 'Analysis of current business challenges'
          };
        } catch (jsonError) {
          // JSON parsing failed, treat as text
          console.log('[CurrentChallengesAnalysisService] JSON parsing failed, treating as text response');
        }
      }
      
      // If no JSON found or parsing failed, treat as structured text response
      if (responseText && responseText.trim().length > 0) {
        console.log('[CurrentChallengesAnalysisService] Handling as structured text response');
        
        // Return the full text as a single "challenge" entry
        // The frontend will display this as-is in the textarea
        return {
          challenges: [responseText.trim()],
          confidence: 0.85, // High confidence for structured text responses
          sourceQuotes: [],
          summary: 'Comprehensive business challenges analysis in structured format'
        };
      }
      
      throw new Error('Empty response received');
    } catch (error) {
      console.error('[CurrentChallengesAnalysisService] Failed to parse response:', error);
      return this.getDefaultAnalysis();
    }
  }

  private getDefaultAnalysis(): CurrentChallengesAnalysisResult {
    return {
      challenges: [],
      confidence: 0,
      sourceQuotes: [],
      summary: 'No challenges identified',
      analysisTimestamp: new Date().toISOString()
    };
  }
}