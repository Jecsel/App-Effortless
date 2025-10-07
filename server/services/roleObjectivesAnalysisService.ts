// AI-powered role objectives analysis service for Step 4 auto-population
import { eq } from 'drizzle-orm';
import { db } from '../db';
import { transcripts } from '../../shared/schema';
import { promptService } from './promptService';
import { configService } from './configService';

interface RoleObjectivesAnalysis {
  coreObjectives?: string[];
  keyTasks?: string[];
  confidence: number;
  source: 'transcript' | 'combined';
  sourceDetails?: any;
  metadata?: {
    analysisPrompt?: string;
    sourceQuotes?: Array<{
      quote: string;
      speaker?: string;
      timestamp?: string;
      reason: string;
      confidence: number;
    }>;
    aiModel?: string;
    aiProvider?: string;
    logicSummary?: string;
    analysisTimestamp?: string;
  };
}

export class RoleObjectivesAnalysisService {
  
  /**
   * Comprehensive analysis of role objectives from transcript
   */
  static async analyzeRoleObjectives(meetingId: number): Promise<RoleObjectivesAnalysis> {
    try {
      // Get transcript data
      const transcriptData = await this.getTranscriptForMeeting(meetingId);
      
      if (!transcriptData || !transcriptData.rawText) {
        return {
          confidence: 0,
          source: 'transcript'
        };
      }

      // Analyze transcript for role objectives
      const analysis = await this.analyzeTranscriptForRoleObjectives(transcriptData);
      
      return analysis || {
        confidence: 0,
        source: 'transcript'
      };
      
    } catch (error) {
      
      return {
        confidence: 0,
        source: 'transcript'
      };
    }
  }

  /**
   * Get transcript for meeting
   */
  private static async getTranscriptForMeeting(meetingId: number) {
    const transcript = await db
      .select()
      .from(transcripts)
      .where(eq(transcripts.meetingId, meetingId))
      .limit(1);
    
    return transcript.length > 0 ? transcript[0] : null;
  }

  /**
   * Analyze transcript using Claude API for role objectives
   */
  private static async analyzeTranscriptForRoleObjectives(transcript: any): Promise<RoleObjectivesAnalysis | null> {
    try {
      const transcriptText = transcript.rawText || transcript.content || '';
      if (!transcriptText || transcriptText.length < 200) {
        return null;
      }

      // Check if we should use hardcoded prompts
      const useHardcoded = await configService.useHardcodedPrompts();
      
      let prompt: string;
      let usingDatabasePrompt = false;
      
      if (!useHardcoded) {
        // Try to get prompt from database
        console.log('Attempting to use database prompt for core role objectives');
        const dbPrompt = await promptService.getPromptWithVariables('core_role_objectives', {
          transcriptText: transcriptText
        });
        
        if (dbPrompt) {
          console.log('Using database prompt for core role objectives');
          usingDatabasePrompt = true;
          prompt = `${dbPrompt}

Return ONLY a JSON object with these fields (use empty arrays if not found):
{
  "coreObjectives": ["Objective 1", "Objective 2"],
  "keyTasks": ["Task 1", "Task 2", "Task 3", "Task 4", "Task 5"],
  "confidence": 0.7,
  "evidence": [
    {
      "quote": "Relevant quote from transcript",
      "reason": "Why this supports the objectives",
      "confidence": 0.8
    }
  ]
}`;
        } else {
          console.log('Database prompt not found, falling back to hardcoded prompt');
          prompt = `Analyze this business conversation and create core role objectives:

TRANSCRIPT:
${transcriptText}

Core Role Objectives Format:
Create 4 comprehensive core role outcomes that group related activities logically. For each outcome, include specific quantitative context from the transcript (hours, volumes, frequencies mentioned). Structure as:

**[Outcome Number]. [Outcome Name]**
* [Detailed task description with current pain point context]
* [Related task with specific reference to client's situation]
* [Supporting task that addresses mentioned challenge]

*Success Metrics:*
* [Specific, measurable outcome with before/after context]
* [Clear business impact tied to client's stated concerns]
* [Quantifiable improvement in time/efficiency/quality]

Key Priorities/Outcomes: List the main responsibilities and expected results of the outsourced role:
1. Communication: Timely responses to inquiries, keeping clients informed, qualifying leads, providing quotes.
2. Bookkeeping: Matching invoices to jobs, generating invoices, ensuring timely payments.
3. Operations/Compliance: Organizing documents, scheduling jobs, maintaining compliance records.
4. Systems/Processes: Documenting and updating SOPs for all tasks.

Return ONLY a JSON object with these fields:
{
  "coreObjectives": [
    "1. Communication Excellence - Respond to all client inquiries within 30 minutes, qualify leads accurately, provide detailed quotes",
    "2. Financial Operations - Match all invoices to jobs daily, generate invoices within 24 hours of job completion, follow up on overdue payments",
    "3. Operational Compliance - Maintain organized job documentation, schedule resources efficiently, ensure 100% compliance with requirements",
    "4. Systems Documentation - Document all workflows, create comprehensive SOPs, maintain updated process library"
  ],
  "keyTasks": [
    "Respond to client communications with current job status",
    "Process and match invoices to ensure accurate job costing",
    "Maintain compliance documentation and pass random audits",
    "Create and update standard operating procedures for all tasks",
    "Schedule jobs and coordinate resources effectively"
  ],
  "confidence": 0.7,
  "evidence": [
    {
      "quote": "Relevant quote from transcript about pain points",
      "reason": "Why this supports the objectives",
      "confidence": 0.8
    }
  ],
  "explanations": {
    "whySuggested": "These objectives address the specific pain points mentioned including [reference specific issues from transcript]",
    "recruitmentChallenges": "Key challenges include finding someone with capacity to handle [volume], skills in [specific areas], and specialization in [industry]",
    "talentStructure": "This can be handled by one skilled VA with [requirements] or split into [suggested split if needed]. Sourcing difficulty: [1-5 scale]"
  }
}

Note: Always ensure the fourth objective is centered around Systems and Process documentation. Extract specific numbers, timeframes, and volumes from the transcript wherever mentioned.`;
        }
      } else {
        console.log('Using hardcoded prompt for core role objectives (toggle enabled)');
        prompt = `Analyze this business conversation and create core role objectives:

TRANSCRIPT:
${transcriptText}

Core Role Objectives Format:
Create 4 comprehensive core role outcomes that group related activities logically. For each outcome, include specific quantitative context from the transcript (hours, volumes, frequencies mentioned). Structure as:

**[Outcome Number]. [Outcome Name]**
* [Detailed task description with current pain point context]
* [Related task with specific reference to client's situation]
* [Supporting task that addresses mentioned challenge]

*Success Metrics:*
* [Specific, measurable outcome with before/after context]
* [Clear business impact tied to client's stated concerns]
* [Quantifiable improvement in time/efficiency/quality]

Key Priorities/Outcomes: List the main responsibilities and expected results of the outsourced role:
1. Communication: Timely responses to inquiries, keeping clients informed, qualifying leads, providing quotes.
2. Bookkeeping: Matching invoices to jobs, generating invoices, ensuring timely payments.
3. Operations/Compliance: Organizing documents, scheduling jobs, maintaining compliance records.
4. Systems/Processes: Documenting and updating SOPs for all tasks.

Return ONLY a JSON object with these fields:
{
  "coreObjectives": [
    "1. Communication Excellence - Respond to all client inquiries within 30 minutes, qualify leads accurately, provide detailed quotes",
    "2. Financial Operations - Match all invoices to jobs daily, generate invoices within 24 hours of job completion, follow up on overdue payments",
    "3. Operational Compliance - Maintain organized job documentation, schedule resources efficiently, ensure 100% compliance with requirements",
    "4. Systems Documentation - Document all workflows, create comprehensive SOPs, maintain updated process library"
  ],
  "keyTasks": [
    "Respond to client communications with current job status",
    "Process and match invoices to ensure accurate job costing",
    "Maintain compliance documentation and pass random audits",
    "Create and update standard operating procedures for all tasks",
    "Schedule jobs and coordinate resources effectively"
  ],
  "confidence": 0.7,
  "evidence": [
    {
      "quote": "Relevant quote from transcript about pain points",
      "reason": "Why this supports the objectives",
      "confidence": 0.8
    }
  ],
  "explanations": {
    "whySuggested": "These objectives address the specific pain points mentioned including [reference specific issues from transcript]",
    "recruitmentChallenges": "Key challenges include finding someone with capacity to handle [volume], skills in [specific areas], and specialization in [industry]",
    "talentStructure": "This can be handled by one skilled VA with [requirements] or split into [suggested split if needed]. Sourcing difficulty: [1-5 scale]"
  }
}

Note: Always ensure the fourth objective is centered around Systems and Process documentation. Extract specific numbers, timeframes, and volumes from the transcript wherever mentioned.`;
      }

      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': process.env.ANTHROPIC_API_KEY!,
          'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify({
          model: 'claude-3-5-sonnet-20241022',
          max_tokens: 2500,
          temperature: 0.2,
          messages: [{
            role: 'user',
            content: prompt
          }]
        })
      });

      if (!response.ok) {
        throw new Error(`Anthropic API error: ${response.status}`);
      }

      const data = await response.json();
      const content = data.content[0]?.text || '';
      
      // Extract JSON from response
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        return null;
      }

      const parsed = JSON.parse(jsonMatch[0]);
      
      // Extract evidence from parsed response
      const evidence = parsed.evidence || [];
      
      // Store the full prompt used (without the transcript text for privacy)
      const promptWithoutTranscript = prompt.replace(transcriptText, '[TRANSCRIPT CONTENT]');
      
      return {
        coreObjectives: parsed.coreObjectives,
        keyTasks: parsed.keyTasks,
        confidence: parsed.confidence || 0.7,
        source: 'transcript' as const,
        sourceDetails: { method: 'claude_analysis', usingDatabasePrompt },
        metadata: {
          analysisPrompt: promptWithoutTranscript,
          sourceQuotes: evidence.map((item: any) => ({
            quote: item.quote || '',
            reason: item.reason || '',
            confidence: item.confidence || 0.7,
            speaker: item.speaker,
            timestamp: item.timestamp
          })),
          aiModel: 'claude-3-5-sonnet-20241022',
          aiProvider: 'Anthropic',
          logicSummary: 'AI analyzed the meeting transcript to extract core role objectives and key tasks based on discussed responsibilities, goals, and areas needing support.',
          analysisTimestamp: new Date().toISOString()
        }
      };

    } catch (error) {
      
      return null;
    }
  }
}