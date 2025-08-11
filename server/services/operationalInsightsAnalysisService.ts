// AI-powered operational insights analysis service for Step 3 auto-population
import { eq } from 'drizzle-orm';
import { db } from '../db';
import { transcripts, meetingClientLinks, ghlContacts } from '../../shared/schema';
import { TeamStructureAnalysisService } from './teamStructureAnalysisService';

interface OperationalInsightsAnalysis {
  currentChallenges?: string[];
  goals12Months?: string[];
  timeAllocation?: string[];
  currentSoftwareTools?: string[];
  teamStructure?: any;
  busyImpact?: any;
  confidence: number;
  source: 'transcript' | 'ghl' | 'combined';
  sourceDetails?: any;
  metadata?: any;
}

export class OperationalInsightsAnalysisService {
  
  /**
   * Comprehensive analysis of operational insights from transcript
   */
  static async analyzeOperationalInsights(meetingId: number): Promise<OperationalInsightsAnalysis> {
    try {
      // Get transcript data
      const transcriptData = await this.getTranscriptForMeeting(meetingId);
      
      if (!transcriptData || !transcriptData.rawText) {
        return {
          confidence: 0,
          source: 'transcript'
        };
      }

      // Analyze transcript for operational insights
      const analysis = await this.analyzeTranscriptForOperationalInsights(transcriptData);
      
      // Add team structure and busy impact analysis
      let teamStructureAnalysis = null;
      try {
        console.log('🏗️ Starting team structure and busy impact analysis for meeting', meetingId);
        const teamAnalysisService = new TeamStructureAnalysisService(meetingId, transcriptData.rawText);
        teamStructureAnalysis = await teamAnalysisService.analyzeTeamStructureAndImpact();
        console.log('✅ Team analysis completed:', teamStructureAnalysis);
      } catch (error) {
        console.error('❌ Team structure analysis failed:', error);
      }
      
      // Combine all analysis results
      const combinedAnalysis = {
        ...(analysis || {}),
        confidence: analysis?.confidence || 0,
        source: 'transcript' as const
      };

      // Add team structure and busy impact data if available
      if (teamStructureAnalysis) {
        combinedAnalysis.teamStructure = {
          totalEmployees: teamStructureAnalysis.teamStructure.totalEmployees,
          contractors: teamStructureAnalysis.teamStructure.numberOfContractors,
          others: teamStructureAnalysis.teamStructure.otherTeamDetails,
          confidence: teamStructureAnalysis.teamStructure.confidence,
          evidence: teamStructureAnalysis.teamStructure.evidence
        };
        
        combinedAnalysis.busyImpact = {
          quoteResponseTimes: teamStructureAnalysis.busyImpact.quoteResponseTime,
          jobUpdateFrequency: teamStructureAnalysis.busyImpact.jobUpdateFrequency,
          customerCommunication: teamStructureAnalysis.busyImpact.customerCommunicationQuality,
          confidence: teamStructureAnalysis.busyImpact.confidence,
          evidence: teamStructureAnalysis.busyImpact.evidence
        };

        // Add metadata for AI indicators
        combinedAnalysis.metadata = {
          teamStructureAnalysis: {
            confidence: teamStructureAnalysis.teamStructure.confidence,
            evidence: teamStructureAnalysis.teamStructure.evidence
          },
          busyImpactAnalysis: {
            confidence: teamStructureAnalysis.busyImpact.confidence,
            evidence: teamStructureAnalysis.busyImpact.evidence
          }
        };
      }
      
      return combinedAnalysis;
      
    } catch (error) {
      console.error('Error analyzing operational insights:', error);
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
   * Analyze transcript using Claude API for operational insights
   */
  private static async analyzeTranscriptForOperationalInsights(transcript: any): Promise<OperationalInsightsAnalysis | null> {
    try {
      const transcriptText = transcript.rawText || transcript.content || '';
      if (!transcriptText || transcriptText.length < 200) {
        return null;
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
          max_tokens: 3000,
          temperature: 0.2,
          messages: [{
            role: 'user',
            content: `Analyze this business conversation transcript and extract operational insights:

TRANSCRIPT:
${transcriptText}

Extract and return ONLY a JSON object with this enhanced structure:
{
  "currentChallenges": ["Challenge 1", "Challenge 2"],
  "goals12Months": {
    "transcriptGoals": ["Explicit goal 1", "Explicit goal 2"],
    "industryBenchmarkGoals": ["Industry goal 1", "Industry goal 2"],
    "suggestedGoals": [
      {
        "goal": "Goal description",
        "category": "growth|efficiency|technology|team|revenue",
        "priority": "high|medium|low",
        "timeframe": "Q1|Q2|Q3|Q4|ongoing",
        "source": "transcript|industry|inferred"
      }
    ]
  },
  "timeAllocation": ["Activity 1 - 30%", "Activity 2 - 20%"],
  "currentSoftwareTools": ["Tool 1", "Tool 2"],
  "confidence": 0.8
}

EXTRACTION GUIDELINES:

🎯 TRANSCRIPT GOALS (PRIMARY - HIGHEST PRIORITY):
- Look for explicit mentions: "want to", "plan to", "hoping to", "next year", "goal is", "aiming for"
- Extract specific targets: revenue numbers, growth percentages, expansion plans
- Include improvement objectives: efficiency gains, quality improvements, capability building
- Capture timeline-specific goals: quarterly targets, annual objectives

🏭 INDUSTRY BENCHMARK GOALS (SECONDARY):
- Generate 3-5 industry-appropriate goals based on business context
- Focus on common growth opportunities for this type of business
- Include technology adoption, process improvement, market expansion
- Ensure they complement (don't duplicate) transcript goals

📊 OTHER EXTRACTION:
- currentChallenges: Business problems, pain points, frustrations mentioned
- timeAllocation: How time is spent (meetings, admin, client work, etc.)
- currentSoftwareTools: Software, apps, systems currently being used

PRIORITIZATION: Transcript goals = HIGH priority. Industry goals = MEDIUM priority.
Be specific and extract actual mentions from the conversation. Use moderate confidence (0.3-0.8) based on how explicitly these topics were discussed.`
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
      return {
        ...parsed,
        source: 'transcript' as const,
        sourceDetails: { method: 'claude_analysis' }
      };

    } catch (error) {
      console.error('Error analyzing transcript for operational insights:', error);
      return null;
    }
  }
}