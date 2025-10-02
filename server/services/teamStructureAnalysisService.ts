// Team Structure Analysis Service - AI-powered extraction of team composition and operational impact
import { Anthropic } from '@anthropic-ai/sdk';
import type { TeamStructure, BusyImpactAnalysis } from '../../shared/types/operationalAnalysis';

export interface TeamStructureAnalysisResult {
  teamStructure: TeamStructure & { evidence: string[]; confidence: number };
  busyImpact: BusyImpactAnalysis & { evidence: string[]; confidence: number };
}

export class TeamStructureAnalysisService {
  private anthropicClient: Anthropic;

  constructor(
    private readonly meetingId: number,
    private readonly transcript: string
  ) {
    this.anthropicClient = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY!
    });
  }

  async analyzeTeamStructureAndImpact(): Promise<TeamStructureAnalysisResult> {
    try {
      
      
      const prompt = this.buildTeamAnalysisPrompt();
      
      const response = await this.anthropicClient.messages.create({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 4000,
        messages: [{
          role: 'user',
          content: prompt
        }]
      });

      const responseText = response.content[0]?.type === 'text' ? response.content[0].text : '';
      

      // Parse the JSON response
      const analysis = this.parseAnalysisResponse(responseText);
      
      console.log(`✅ Team structure analysis completed:`, {
        totalEmployees: analysis.teamStructure.totalEmployees,
        quoteResponse: analysis.busyImpact.quoteResponseTime,
        communicationQuality: analysis.busyImpact.customerCommunicationQuality
      });

      return analysis;
    } catch (error) {
      
      return this.getDefaultAnalysis();
    }
  }

  private buildTeamAnalysisPrompt(): string {
    return `
Analyze this business meeting transcript to extract team structure information and busy impact analysis. Focus on operational details about how the business is structured and how being busy affects operations.

**TRANSCRIPT:**
${this.transcript}

**ANALYSIS TASK:**
Extract the following information with supporting evidence from the transcript:

1. **TEAM STRUCTURE:**
   - Total employees (including the business owner)
   - Roles: Extract as an ARRAY of individual role strings. CRITICAL INSTRUCTIONS:
     * If they say "4 apprentices", add ["Apprentice", "Apprentice", "Apprentice", "Apprentice"]
     * If they say "1 foreman and 1 carpenter", add ["Foreman", "Carpenter"]
     * Include each person's role separately in the array
     * Common roles: Owner, Manager, Foreman, Apprentice, Carpenter, Tradesperson, Admin, Bookkeeper, VA
   - Other team details (remote arrangements, contractors, future hiring plans, etc. - NOT roles)

2. **BUSY IMPACT ANALYSIS:**
   - Quote response times (how quickly they respond to quote requests)
   - Job update frequency (how often they update clients on job progress)
   - Customer communication quality (overall quality of client communication)

**IMPORTANT INSTRUCTIONS:**
- Only extract information that is explicitly mentioned or strongly implied in the transcript
- Use direct quotes from the transcript as evidence
- If information is not available, leave those fields empty
- For busy impact analysis, use standard options where possible:
  - Quote response times: "Same day", "1-2 days", "3-5 days", "1+ weeks"
  - Job update frequency: "Daily updates", "Weekly updates", "At milestones", "When complete"
  - Communication quality: "Excellent", "Good", "Fair", "Needs improvement"
- If custom descriptions are needed, provide them in the appropriate fields

**RESPONSE FORMAT (JSON only):**
{
  "teamStructure": {
    "totalEmployees": number or null,
    "roles": ["Role1", "Role2", "Role3"] or [],
    "otherTeamDetails": "string description or null",
    "evidence": ["quote 1", "quote 2"],
    "confidence": 0.0-1.0
  },
  "busyImpact": {
    "quoteResponseTime": "standard option or custom text or null",
    "jobUpdateFrequency": "standard option or custom text or null", 
    "customerCommunicationQuality": "standard option or custom text or null",
    "evidence": ["quote 1", "quote 2"],
    "confidence": 0.0-1.0
  }
}

Analyze the transcript now and provide the JSON response:`;
  }

  private parseAnalysisResponse(responseText: string): TeamStructureAnalysisResult {
    try {
      // Extract JSON from response
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No JSON found in response');
      }

      const analysis = JSON.parse(jsonMatch[0]);
      
      // Validate and structure the response
      return {
        teamStructure: {
          totalEmployees: analysis.teamStructure?.totalEmployees || undefined,
          roles: Array.isArray(analysis.teamStructure?.roles) ? analysis.teamStructure.roles : [],
          otherTeamDetails: analysis.teamStructure?.otherTeamDetails || undefined,
          evidence: Array.isArray(analysis.teamStructure?.evidence) ? analysis.teamStructure.evidence : [],
          confidence: analysis.teamStructure?.confidence || 0
        },
        busyImpact: {
          quoteResponseTime: analysis.busyImpact?.quoteResponseTime || undefined,
          jobUpdateFrequency: analysis.busyImpact?.jobUpdateFrequency || undefined,
          customerCommunicationQuality: analysis.busyImpact?.customerCommunicationQuality || undefined,
          evidence: Array.isArray(analysis.busyImpact?.evidence) ? analysis.busyImpact.evidence : [],
          confidence: analysis.busyImpact?.confidence || 0
        }
      };
    } catch (error) {
      
      return this.getDefaultAnalysis();
    }
  }

  private getDefaultAnalysis(): TeamStructureAnalysisResult {
    return {
      teamStructure: {
        totalEmployees: undefined,
        roles: [],
        otherTeamDetails: undefined,
        evidence: [],
        confidence: 0
      },
      busyImpact: {
        quoteResponseTime: undefined,
        jobUpdateFrequency: undefined,
        customerCommunicationQuality: undefined,
        evidence: [],
        confidence: 0
      }
    };
  }
}