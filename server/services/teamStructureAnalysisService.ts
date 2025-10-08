// Team Structure Analysis Service - AI-powered extraction of team composition and operational impact
import { Anthropic } from '@anthropic-ai/sdk';
import type { TeamStructure, BusyImpactAnalysis } from '../../shared/types/operationalAnalysis';
import { promptService } from './promptService';
import { configService } from './configService';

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
      
      
      const prompt = await this.buildTeamAnalysisPrompt();
      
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

  private async buildTeamAnalysisPrompt(): Promise<string> {
    // Check if we should use hardcoded prompts
    const useHardcoded = await configService.useHardcodedPrompts();
    
    let finalPrompt: string;
    
    if (!useHardcoded) {
      // Try to use database prompt
      console.log('[TeamStructureAnalysisService] Attempting to use database prompt for team structure');
      const dbPrompt = await promptService.getPromptWithVariables('team_structure_description', {
        transcript: this.transcript,
        timestamp: new Date().toISOString(),
        transcriptLength: this.transcript.length
      });
      
      if (dbPrompt) {
        console.log('[TeamStructureAnalysisService] Using database prompt for team structure analysis');
        finalPrompt = dbPrompt;
      } else {
        console.log('[TeamStructureAnalysisService] Database prompt not found, falling back to hardcoded prompt');
        finalPrompt = this.getHardcodedPrompt();
      }
    } else {
      console.log('[TeamStructureAnalysisService] Using hardcoded prompts for team structure analysis (toggle enabled)');
      finalPrompt = this.getHardcodedPrompt();
    }
    
    return finalPrompt;
  }

  private getHardcodedPrompt(): string {
    return `
Analyze this business meeting transcript to extract comprehensive team structure information. Focus on operational details about team composition, specializations, and work arrangements.

**TRANSCRIPT:**
${this.transcript}

**EXTRACTION REQUIREMENTS:**

1. **TEAM COMPOSITION:**
   - Total team size (including owner/founder)
   - Employee vs contractor breakdown
   - Full-time vs part-time staff counts

2. **ROLES & SPECIALIZATIONS:**
   Extract each team member as detailed role information:
   - Role/Title (e.g., "Senior Carpenter", "Apprentice Electrician", "Office Manager")
   - Specialization/Trade (e.g., "Framing", "Plumbing", "Electrical", "Administration")
   - Experience Level (Senior/Mid/Junior/Apprentice/Entry)
   - Employment Type (Employee/Contractor/Casual/Part-time)
   
   CRITICAL: If they say "4 apprentices", create 4 separate role entries
   Common roles: Owner, Manager, Foreman, Supervisor, Apprentice, Carpenter, Electrician, Plumber, Admin, Bookkeeper, VA, Office Staff

3. **WORK ARRANGEMENTS:**
   - Primary work model (Onsite/Remote/Hybrid/Field-based)
   - Remote work policy if mentioned
   - Geographic distribution (single location vs distributed)
   - Time zones if relevant

4. **ORGANIZATIONAL INSIGHTS:**
   - Reporting structure (who reports to whom)
   - Team divisions or departments
   - Leadership/management structure
   - Decision-making approach

5. **CAPACITY & GROWTH:**
   - Current capacity or workload
   - Hiring plans or needs mentioned
   - Skills gaps or training needs
   - Future team expansion plans

6. **BUSY IMPACT ANALYSIS:**
   - Quote response times (how quickly they respond to quote requests)
   - Job update frequency (how often they update clients on job progress)
   - Customer communication quality (overall quality of client communication)
   
   Standard options for busy impact:
   - Quote response times: "Same day", "1-2 days", "3-5 days", "1+ weeks"
   - Job update frequency: "Daily updates", "Weekly updates", "At milestones", "When complete"
   - Communication quality: "Excellent", "Good", "Fair", "Needs improvement"

**EVIDENCE REQUIREMENTS:**
- Quote exact phrases from transcript that support each data point
- Include speaker name when identifiable
- Rate confidence (0.0-1.0) based on clarity of information
- Distinguish between explicit statements and inferred information

**RESPONSE FORMAT (JSON only):**
{
  "teamStructure": {
    "totalEmployees": number or null,
    "breakdown": {
      "employees": number or null,
      "contractors": number or null,
      "fullTime": number or null,
      "partTime": number or null
    },
    "roles": ["Role1", "Role2", "Role3"] or [],
    "roleDetails": [
      {
        "title": "string",
        "specialization": "string or null",
        "level": "Senior|Mid|Junior|Apprentice|Entry|null",
        "employmentType": "Employee|Contractor|Casual|Part-time|null"
      }
    ],
    "workArrangements": {
      "primaryModel": "Onsite|Remote|Hybrid|Field-based|null",
      "remotePolicy": "string or null",
      "geographic": "Single location|Multiple locations|Distributed|null"
    },
    "organizationalStructure": {
      "reportingLines": "description or null",
      "departments": ["dept1"] or null,
      "managementStyle": "Hierarchical|Flat|Matrix|null"
    },
    "capacityAndGrowth": {
      "currentCapacity": "description or null",
      "hiringPlans": "description or null",
      "skillsGaps": ["skill1"] or null
    },
    "otherTeamDetails": "additional context or null",
    "evidence": [
      {
        "quote": "exact transcript quote",
        "speaker": "name or null",
        "supportsField": "which field this evidence supports"
      }
    ],
    "confidence": 0.0-1.0
  },
  "busyImpact": {
    "quoteResponseTime": "standard option or custom text or null",
    "jobUpdateFrequency": "standard option or custom text or null", 
    "customerCommunicationQuality": "standard option or custom text or null",
    "evidence": [
      {
        "quote": "exact transcript quote",
        "speaker": "name or null",
        "supportsField": "which field this evidence supports"
      }
    ],
    "confidence": 0.0-1.0
  },
  "metadata": {
    "analysisTimestamp": "${new Date().toISOString()}",
    "aiModel": "claude-3-5-sonnet-20241022",
    "aiProvider": "Anthropic",
    "transcriptLength": ${this.transcript.length},
    "analysisPrompt": "Team Structure and Busy Impact Analysis"
  }
}

**QUALITY CHECKS:**
- Ensure all arrays are properly formatted
- Use null for missing data, not empty strings
- Include supporting evidence for each extracted data point
- Validate JSON structure before returning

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
      
      // Transform evidence array to simple string format for backward compatibility
      const teamEvidence = Array.isArray(analysis.teamStructure?.evidence) 
        ? analysis.teamStructure.evidence.map((e: any) => 
            typeof e === 'string' ? e : e.quote || '')
        : [];
      
      const busyEvidence = Array.isArray(analysis.busyImpact?.evidence)
        ? analysis.busyImpact.evidence.map((e: any) => 
            typeof e === 'string' ? e : e.quote || '')
        : [];
      
      // Validate and structure the response with enhanced metadata
      const result = {
        teamStructure: {
          totalEmployees: analysis.teamStructure?.totalEmployees || undefined,
          roles: Array.isArray(analysis.teamStructure?.roles) ? analysis.teamStructure.roles : [],
          otherTeamDetails: analysis.teamStructure?.otherTeamDetails || undefined,
          evidence: teamEvidence,
          confidence: analysis.teamStructure?.confidence || 0,
          // Store additional structured data for metadata
          breakdown: analysis.teamStructure?.breakdown || {},
          roleDetails: analysis.teamStructure?.roleDetails || [],
          workArrangements: analysis.teamStructure?.workArrangements || {},
          organizationalStructure: analysis.teamStructure?.organizationalStructure || {},
          capacityAndGrowth: analysis.teamStructure?.capacityAndGrowth || {},
          // Store structured evidence for metadata
          structuredEvidence: analysis.teamStructure?.evidence || []
        },
        busyImpact: {
          quoteResponseTime: analysis.busyImpact?.quoteResponseTime || undefined,
          jobUpdateFrequency: analysis.busyImpact?.jobUpdateFrequency || undefined,
          customerCommunicationQuality: analysis.busyImpact?.customerCommunicationQuality || undefined,
          evidence: busyEvidence,
          confidence: analysis.busyImpact?.confidence || 0,
          // Store structured evidence for metadata
          structuredEvidence: analysis.busyImpact?.evidence || []
        },
        // Include metadata for transparency
        metadata: analysis.metadata || {
          analysisTimestamp: new Date().toISOString(),
          aiModel: 'claude-3-5-sonnet-20241022',
          aiProvider: 'Anthropic',
          transcriptLength: this.transcript.length,
          analysisPrompt: 'Team Structure and Busy Impact Analysis'
        }
      };
      
      return result as TeamStructureAnalysisResult;
    } catch (error) {
      console.error('Error parsing team structure analysis response:', error);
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