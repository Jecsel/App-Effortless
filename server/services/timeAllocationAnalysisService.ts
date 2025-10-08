// Time Allocation Analysis Service - AI-powered extraction of time allocation data
import { Anthropic } from '@anthropic-ai/sdk';
import { promptService } from './promptService';
import { configService } from './configService';

export interface TimeAllocationAnalysisResult {
  timeAllocation: {
    adminWork: number;
    clientWork: number;
    businessDevelopment: number;
    other: number;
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

export class TimeAllocationAnalysisService {
  private anthropicClient: Anthropic;

  constructor(
    private readonly meetingId: number,
    private readonly transcript: string
  ) {
    this.anthropicClient = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY!
    });
  }

  async analyzeTimeAllocation(): Promise<TimeAllocationAnalysisResult> {
    try {
      console.log('[TimeAllocationAnalysisService] Starting time allocation analysis');
      
      const prompt = await this.buildTimeAllocationPrompt();
      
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
      
      console.log(`✅ Time allocation analysis completed:`, {
        adminWork: analysis.timeAllocation.adminWork,
        clientWork: analysis.timeAllocation.clientWork,
        businessDevelopment: analysis.timeAllocation.businessDevelopment,
        other: analysis.timeAllocation.other,
        confidence: analysis.confidence
      });

      return analysis;
    } catch (error) {
      console.error('[TimeAllocationAnalysisService] Analysis failed:', error);
      return this.getDefaultAnalysis();
    }
  }

  private async buildTimeAllocationPrompt(): Promise<string> {
    // Check if we should use hardcoded prompts
    const useHardcoded = await configService.useHardcodedPrompts();
    
    let finalPrompt: string;
    
    if (!useHardcoded) {
      // Try to use database prompt
      console.log('[TimeAllocationAnalysisService] Attempting to use database prompt for time allocation');
      const dbPrompt = await promptService.getPromptWithVariables('time_allocation', {
        transcript: this.transcript,
        timestamp: new Date().toISOString()
      });
      
      if (dbPrompt) {
        console.log('[TimeAllocationAnalysisService] Using database prompt for time allocation analysis');
        finalPrompt = dbPrompt;
      } else {
        console.log('[TimeAllocationAnalysisService] Database prompt not found, falling back to hardcoded prompt');
        finalPrompt = this.getHardcodedPrompt();
      }
    } else {
      console.log('[TimeAllocationAnalysisService] Using hardcoded prompts (toggle enabled)');
      finalPrompt = this.getHardcodedPrompt();
    }
    
    return finalPrompt;
  }

  private getHardcodedPrompt(): string {
    return `
Analyze this business meeting transcript to extract how they allocate their time across different business activities.

**TRANSCRIPT:**
${this.transcript}

**EXTRACTION REQUIREMENTS:**

Identify how they spend their time across these 4 categories (must total 100%):

1. **ADMIN WORK (Administrative tasks):**
   - Paperwork, documentation, filing
   - Emails, phone calls, scheduling
   - Bookkeeping, invoicing, payments
   - Compliance, permits, reports
   - Office organization

2. **CLIENT WORK (Direct service delivery):**
   - On-site work, job execution
   - Client meetings and consultations
   - Service delivery, installations
   - Project management on-site
   - Direct customer service

3. **BUSINESS DEVELOPMENT (Growth activities):**
   - Quoting, estimates, proposals
   - Marketing, advertising, networking
   - Sales calls, lead generation
   - Partnership development
   - Strategic planning

4. **OTHER (Everything else):**
   - Training, education, skills development
   - Equipment maintenance
   - Supplier management
   - Team meetings, staff management
   - Travel time between jobs

**ANALYSIS APPROACH:**
- Look for mentions of daily/weekly schedules
- Time complaints (e.g., "spending too much time on...")
- Work distribution descriptions
- Typical day/week descriptions
- Pain points about time management

If not explicitly stated, infer from:
- Their main complaints (indicates where time is going)
- Business size and type (typical patterns)
- Team structure (who does what)

**RESPONSE FORMAT (JSON only):**
{
  "timeAllocation": {
    "adminWork": 25,
    "clientWork": 50,
    "businessDevelopment": 15,
    "other": 10
  },
  "confidence": 0.0-1.0,
  "sourceQuotes": [
    {
      "quote": "exact transcript quote about time usage",
      "speaker": "name or null",
      "reason": "what this reveals about time allocation",
      "confidence": 0.0-1.0
    }
  ],
  "summary": "Brief description of how they allocate time",
  "logicSummary": "How these percentages were determined"
}

**CRITICAL RULES:**
- All 4 percentages MUST sum to exactly 100
- Use whole numbers only (no decimals)
- If uncertain, use industry typical: Admin 30%, Client 45%, Business Dev 15%, Other 10%
- Adjust based on specific evidence from transcript

Analyze the transcript now and provide the JSON response:`;
  }

  private parseAnalysisResponse(responseText: string): TimeAllocationAnalysisResult {
    try {
      // Extract JSON from response
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No JSON found in response');
      }

      const parsed = JSON.parse(jsonMatch[0]);
      
      // Ensure percentages sum to 100
      const allocation = parsed.timeAllocation || {};
      let total = (allocation.adminWork || 0) + (allocation.clientWork || 0) + 
                  (allocation.businessDevelopment || 0) + (allocation.other || 0);
      
      if (total !== 100) {
        // Use default allocation if invalid
        allocation.adminWork = 30;
        allocation.clientWork = 45;
        allocation.businessDevelopment = 15;
        allocation.other = 10;
      }
      
      return {
        timeAllocation: {
          adminWork: allocation.adminWork || 30,
          clientWork: allocation.clientWork || 45,
          businessDevelopment: allocation.businessDevelopment || 15,
          other: allocation.other || 10
        },
        confidence: parsed.confidence || 0.5,
        sourceQuotes: Array.isArray(parsed.sourceQuotes) ? parsed.sourceQuotes : [],
        summary: parsed.summary || 'Analysis of time allocation across business activities',
        logicSummary: parsed.logicSummary || 'Time allocation determined from transcript analysis'
      };
    } catch (error) {
      console.error('[TimeAllocationAnalysisService] Failed to parse response:', error);
      return this.getDefaultAnalysis();
    }
  }

  private getDefaultAnalysis(): TimeAllocationAnalysisResult {
    return {
      timeAllocation: {
        adminWork: 30,
        clientWork: 45,
        businessDevelopment: 15,
        other: 10
      },
      confidence: 0,
      sourceQuotes: [],
      summary: 'Default industry-standard time allocation',
      logicSummary: 'Using typical industry allocation due to insufficient data',
      analysisTimestamp: new Date().toISOString()
    };
  }
}