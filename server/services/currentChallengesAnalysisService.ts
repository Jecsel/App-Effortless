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

**CRITICAL SPEAKER IDENTIFICATION RULES:**
1. Identify the PRIMARY RESPONDENT (the person being interviewed/analyzed)
2. Only analyze challenges from the RESPONDENT, NOT the interviewer
3. If interviewer mentions their own business challenges, EXCLUDE those
4. Focus on the person seeking help or being assessed

**TRANSCRIPT:**
${this.transcript}

**EXTRACTION REQUIREMENTS:**

1. **BUSINESS STAGE DETECTION:**
   Determine the business stage first:
   - STARTUP/PRE-OPERATIONAL: Registration phase, not yet trading, setting up
   - EARLY STAGE: 0-2 years, establishing processes, finding first clients
   - GROWTH: 2-5 years, scaling operations, hiring staff
   - ESTABLISHED: 5+ years, optimizing efficiency, market expansion

2. **CURRENT CHALLENGES BY STAGE:**

   STARTUP/PRE-OPERATIONAL challenges to detect:
   - Registration/licensing barriers ("can't issue drawings yet", "getting registered")
   - Market entry obstacles ("trying to break into", "need to establish")
   - Initial positioning ("want to differentiate", "market differently")
   - Resource limitations ("working for someone else while", "partnering until")
   - Client acquisition planning ("need to find clients", "targeting market")
   
   EARLY STAGE challenges:
   - Building reputation and trust
   - Establishing consistent processes
   - Finding reliable suppliers/partners
   - Managing cash flow while growing
   - Balancing quality with volume
   
   OPERATIONAL challenges (any stage):
   - Quote response times
   - Job scheduling conflicts
   - Customer communication delays
   - Paperwork/admin burden
   - Staff management issues
   - Technology adoption
   - Quality control
   - Time management

3. **IMPLICIT CHALLENGE DETECTION:**
   Convert opportunity statements to underlying challenges:
   - "I want to market differently" → Challenge: Standing out in competitive market
   - "Trying to convert volume builders" → Challenge: Changing established customer behaviors
   - "Need to be more automated" → Challenge: Current manual processes are inefficient
   - "Looking to scale up" → Challenge: Current capacity constraints
   - "Want better systems" → Challenge: Existing processes are inadequate
   - "Planning to expand" → Challenge: Limited market reach
   - "Hope to streamline" → Challenge: Current workflow bottlenecks

4. **EVIDENCE REQUIREMENTS:**
   - Quote exact phrases from transcript
   - Include speaker name (confirm it's the respondent)
   - For implicit challenges, explain the conversion logic
   - Rate confidence (0.0-1.0) based on clarity
   - Include both explicit problems AND implied challenges

**RESPONSE FORMAT (JSON only):**
{
  "businessStage": "STARTUP|EARLY|GROWTH|ESTABLISHED",
  "challenges": [
    "Challenge 1 - explicit or derived from opportunity statement",
    "Challenge 2 - explicit or derived from opportunity statement",
    "Challenge 3 - explicit or derived from opportunity statement"
  ],
  "confidence": 0.0-1.0,
  "sourceQuotes": [
    {
      "quote": "exact transcript quote",
      "speaker": "respondent name",
      "challengeType": "explicit|implicit",
      "reason": "why this indicates a challenge (especially for implicit)",
      "confidence": 0.0-1.0
    }
  ],
  "summary": "Brief summary addressing business stage and main challenges"
}

**QUALITY CHECKS:**
- Verify ALL challenges come from the RESPONDENT only
- Extract 3-7 specific challenges
- Include startup/pre-operational challenges if applicable
- Convert positive goals to underlying challenges
- Use actual words from transcript as evidence
- Consider business stage when identifying challenges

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
          
          // Add business stage info to summary if available
          let summary = parsed.summary || 'Analysis of current business challenges';
          if (parsed.businessStage) {
            summary = `${parsed.businessStage} stage business: ${summary}`;
          }
          
          return {
            challenges: Array.isArray(parsed.challenges) ? parsed.challenges : [],
            confidence: parsed.confidence || 0.5,
            sourceQuotes: Array.isArray(parsed.sourceQuotes) ? parsed.sourceQuotes : [],
            summary: summary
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