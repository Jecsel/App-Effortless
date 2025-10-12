// 12-Month Goals Analysis Service - AI-powered extraction of business goals
import { Anthropic } from '@anthropic-ai/sdk';
import { promptService } from './promptService';
import { configService } from './configService';

export interface Goals12MonthsAnalysisResult {
  goals12Months: {
    transcriptGoals: string[];
    industryBenchmarkGoals: string[];
    suggestedGoals: string[];
  };
  confidence: number;
  sourceQuotes: Array<{
    quote: string;
    speaker: string;
    timestamp?: string;
    reason: string;
    confidence: number;
  }>;
  summary: string;
  logicSummary: string;
  analysisPrompt?: string;
  aiProvider?: string;
  aiModel?: string;
  analysisTimestamp?: string;
}

export class Goals12MonthsAnalysisService {
  private anthropicClient: Anthropic;

  constructor(
    private readonly meetingId: number,
    private readonly transcript: string
  ) {
    this.anthropicClient = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY!
    });
  }

  async analyzeGoals12Months(): Promise<Goals12MonthsAnalysisResult> {
    try {
      console.log('[Goals12MonthsAnalysisService] Starting 12-month goals analysis');
      
      const prompt = await this.buildGoalsPrompt();
      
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
      
      console.log(`✅ 12-month goals analysis completed:`, {
        transcriptGoals: analysis.goals12Months.transcriptGoals.length,
        suggestedGoals: analysis.goals12Months.suggestedGoals.length,
        confidence: analysis.confidence
      });

      return analysis;
    } catch (error) {
      console.error('[Goals12MonthsAnalysisService] Analysis failed:', error);
      return this.getDefaultAnalysis();
    }
  }

  private async buildGoalsPrompt(): Promise<string> {
    // Check if we should use hardcoded prompts
    const useHardcoded = await configService.useHardcodedPrompts();
    
    let finalPrompt: string;
    
    if (!useHardcoded) {
      // Try to use database prompt
      console.log('[Goals12MonthsAnalysisService] Attempting to use database prompt for 12-month goals');
      const dbPrompt = await promptService.getPromptWithVariables('goals_12_months', {
        transcriptText: this.transcript,
        timestamp: new Date().toISOString()
      });
      
      if (dbPrompt) {
        console.log('[Goals12MonthsAnalysisService] Using database prompt for 12-month goals analysis');
        finalPrompt = dbPrompt;
      } else {
        console.log('[Goals12MonthsAnalysisService] Database prompt not found, falling back to hardcoded prompt');
        finalPrompt = this.getHardcodedPrompt();
      }
    } else {
      console.log('[Goals12MonthsAnalysisService] Using hardcoded prompts (toggle enabled)');
      finalPrompt = this.getHardcodedPrompt();
    }
    
    return finalPrompt;
  }

  private getHardcodedPrompt(): string {
    return `
Analyze this business meeting transcript to extract and suggest 12-month goals.

**TRANSCRIPT:**
${this.transcript}

**EXTRACTION REQUIREMENTS:**

1. **TRANSCRIPT GOALS (What they actually said):**
   - Goals explicitly mentioned in conversation
   - Targets or milestones they discussed
   - Growth plans they expressed
   - Problems they want to solve
   - Improvements they're planning

2. **INDUSTRY BENCHMARK GOALS (Standard for their industry):**
   Based on the business type identified, suggest typical industry goals:
   - Revenue growth targets
   - Customer acquisition goals
   - Operational efficiency metrics
   - Quality improvement targets
   - Market expansion goals

3. **SUGGESTED GOALS (Based on their challenges):**
   Based on challenges and opportunities mentioned, suggest:
   - Goals that address their specific pain points
   - Efficiency improvements that match their situation
   - Growth opportunities aligned with their capabilities
   - Strategic objectives for their business stage

**RESPONSE FORMAT (JSON only):**
{
  "goals12Months": {
    "transcriptGoals": [
      "Goal explicitly mentioned in conversation",
      "Another goal they discussed"
    ],
    "industryBenchmarkGoals": [
      "Typical industry goal 1",
      "Typical industry goal 2",
      "Typical industry goal 3"
    ],
    "suggestedGoals": [
      "Suggested goal based on their situation",
      "Another relevant suggestion",
      "Strategic goal for their context"
    ]
  },
  "confidence": 0.0-1.0,
  "sourceQuotes": [
    {
      "quote": "exact transcript quote about goals",
      "speaker": "name or null",
      "reason": "why this indicates this goal",
      "confidence": 0.0-1.0
    }
  ],
  "summary": "Brief summary of their 12-month vision",
  "logicSummary": "How these goals were identified and suggested"
}

**QUALITY CHECKS:**
- transcriptGoals: Only what was actually said
- industryBenchmarkGoals: 3-5 standard industry goals
- suggestedGoals: 3-5 personalized recommendations
- Include evidence quotes for transcript goals
- Make goals specific and measurable where possible

Analyze the transcript now and provide the JSON response:`;
  }

  private parseAnalysisResponse(responseText: string): Goals12MonthsAnalysisResult {
    try {
      // Extract JSON from response
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No JSON found in response');
      }

      const parsed = JSON.parse(jsonMatch[0]);
      
      return {
        goals12Months: {
          transcriptGoals: Array.isArray(parsed.goals12Months?.transcriptGoals) 
            ? parsed.goals12Months.transcriptGoals : [],
          industryBenchmarkGoals: Array.isArray(parsed.goals12Months?.industryBenchmarkGoals) 
            ? parsed.goals12Months.industryBenchmarkGoals : [],
          suggestedGoals: Array.isArray(parsed.goals12Months?.suggestedGoals) 
            ? parsed.goals12Months.suggestedGoals : []
        },
        confidence: parsed.confidence || 0.5,
        sourceQuotes: Array.isArray(parsed.sourceQuotes) ? parsed.sourceQuotes : [],
        summary: parsed.summary || 'Analysis of 12-month business goals',
        logicSummary: parsed.logicSummary || 'Goals identified from transcript and industry standards'
      };
    } catch (error) {
      console.error('[Goals12MonthsAnalysisService] Failed to parse response:', error);
      return this.getDefaultAnalysis();
    }
  }

  private getDefaultAnalysis(): Goals12MonthsAnalysisResult {
    return {
      goals12Months: {
        transcriptGoals: [],
        industryBenchmarkGoals: [],
        suggestedGoals: []
      },
      confidence: 0,
      sourceQuotes: [],
      summary: 'No goals identified',
      logicSummary: 'Unable to extract goals from transcript',
      analysisTimestamp: new Date().toISOString()
    };
  }
}