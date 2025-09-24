// AI-powered operational insights analysis service for Step 3 auto-population
import { eq } from 'drizzle-orm';
import { db } from '../db';
import { transcripts, meetingClientLinks, ghlContacts } from '../../shared/schema';
import { TeamStructureAnalysisService } from './teamStructureAnalysisService';

interface OperationalInsightsAnalysis {
  // All 14 Step 3 fields
  currentChallenges?: string[];
  currentTools?: string[];
  processImprovements?: string[];
  efficiencyMetrics?: string[];
  workflowOptimization?: string[];
  technologyGaps?: string[];
  resourceConstraints?: string[];
  performanceBottlenecks?: string[];
  goals12Months?: any;
  timeAllocation?: any;
  teamStructure?: any;
  busyImpact?: any;
  
  // Legacy field for backward compatibility
  currentSoftwareTools?: string[];
  
  // Metadata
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
        
        const teamAnalysisService = new TeamStructureAnalysisService(meetingId, transcriptData.rawText);
        teamStructureAnalysis = await teamAnalysisService.analyzeTeamStructureAndImpact();
        
      } catch (error) {
        
      }
      
      // Combine all analysis results
      const combinedAnalysis = {
        ...(analysis || {}),
        confidence: analysis?.confidence || 0,
        source: 'transcript' as const
      };

      // Initialize metadata object with Claude analysis metadata (if available)
      combinedAnalysis.metadata = analysis?.metadata || {};

      // Add team structure and busy impact data if available
      if (teamStructureAnalysis) {
        combinedAnalysis.teamStructure = {
          totalEmployees: teamStructureAnalysis.teamStructure.totalEmployees,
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

        // Merge with existing metadata (from Claude analysis) - preserve all fields
        // Only override teamStructureAnalysis and busyImpactAnalysis from TeamStructureAnalysisService
        combinedAnalysis.metadata = {
          ...combinedAnalysis.metadata, // This preserves currentChallengesAnalysis, goals12MonthsAnalysis, timeAllocationAnalysis from Claude
          // Override only these two fields from TeamStructureAnalysisService
          teamStructureAnalysis: {
            confidence: teamStructureAnalysis.teamStructure.confidence,
            evidence: teamStructureAnalysis.teamStructure.evidence,
            summary: 'Team structure and size analyzed',
            analysisPrompt: 'Extract information about team size, roles, organization structure, and remote work arrangements from the meeting transcript.',
            sourceQuotes: teamStructureAnalysis.teamStructure.evidence || [],
            aiModel: 'claude-3-5-sonnet-20241022',
            aiProvider: 'claude',
            logicSummary: 'Extracted team structure by analyzing transcript for relevant patterns and explicit mentions',
            analysisTimestamp: new Date().toISOString(),
            details: {
              analysisPrompt: 'Extract information about team size, roles, organization structure, and remote work arrangements from the meeting transcript.',
              sourceQuotes: teamStructureAnalysis.teamStructure.evidence || [],
              aiModel: 'claude-3-5-sonnet-20241022',
              aiProvider: 'claude',
              logicSummary: 'Extracted team structure by analyzing transcript for relevant patterns and explicit mentions',
              analysisTimestamp: new Date().toISOString()
            }
          },
          busyImpactAnalysis: {
            confidence: teamStructureAnalysis.busyImpact.confidence,
            evidence: teamStructureAnalysis.busyImpact.evidence,
            summary: 'Business impact of workload analyzed',
            analysisPrompt: 'Extract how being busy affects the business operations, including quote response times, job update frequency, and customer communication quality.',
            sourceQuotes: teamStructureAnalysis.busyImpact.evidence || [],
            aiModel: 'claude-3-5-sonnet-20241022',
            aiProvider: 'claude',
            logicSummary: 'Extracted busy impact by analyzing transcript for relevant patterns and explicit mentions',
            analysisTimestamp: new Date().toISOString(),
            details: {
              analysisPrompt: 'Extract how being busy affects the business operations, including quote response times, job update frequency, and customer communication quality.',
              sourceQuotes: teamStructureAnalysis.busyImpact.evidence || [],
              aiModel: 'claude-3-5-sonnet-20241022',
              aiProvider: 'claude',
              logicSummary: 'Extracted busy impact by analyzing transcript for relevant patterns and explicit mentions',
              analysisTimestamp: new Date().toISOString()
            }
          }
        };
      }
      
      return combinedAnalysis;
      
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
   * Analyze transcript using Claude API for operational insights with detailed metadata
   */
  private static async analyzeTranscriptForOperationalInsights(transcript: any): Promise<OperationalInsightsAnalysis | null> {
    try {
      const transcriptText = transcript.rawText || transcript.content || '';
      if (!transcriptText || transcriptText.length < 200) {
        return null;
      }

      // Comprehensive analysis prompts for ALL 14 Step 3 fields with specific, meaningful descriptions
      const analysisPrompts = {
        currentChallenges: "Identify business pain points, operational struggles, and recurring problems. Look for mentions of 'difficult', 'struggling with', 'issue is', 'problem with', missed opportunities, customer complaints, time wasters, and stress points that impact daily operations.",
        currentTools: "Catalog all software systems, applications, and digital tools currently in use. Listen for software names, 'we use', 'our system', specific brands like QuickBooks, Xero, CRM systems, project management tools, and communication apps used for business operations.",
        processImprovements: "Discover areas where business processes could be enhanced or streamlined. Look for mentions of 'need to improve', 'should be better', 'want to streamline', manual processes that could be automated, and inefficient workflows causing delays.",
        efficiencyMetrics: "Extract key performance indicators (KPIs) and measurements the business tracks or should track. Listen for response times, completion rates, customer satisfaction scores, revenue per job, productivity metrics, and what they worry about measuring.",
        workflowOptimization: "Identify workflow bottlenecks and opportunities for process optimization. Look for 'takes too long', 'too many steps', 'back and forth', communication flow issues, approval delays, job scheduling problems, and quoting process inefficiencies.",
        technologyGaps: "Uncover missing technological capabilities preventing business efficiency. Listen for 'don't have', 'wish we had', 'manually doing', 'can't track', missing automation, lack of system integration, no mobile access, and tools competitors have.",
        resourceConstraints: "Identify resource limitations affecting business growth and operations. Look for 'not enough', 'limited by', 'can't afford', 'don't have time', staff shortages, budget limits, skill gaps, and capacity constraints preventing expansion.",
        performanceBottlenecks: "Pinpoint specific areas slowing down business operations and customer service. Listen for 'waiting for', 'delayed by', 'stuck on', approval delays, communication lags, capacity issues, and where work piles up or customers complain.",
        goals12Months: "Extract 12-month business objectives, growth targets, and strategic plans. Capture explicit goals mentioned, industry-standard benchmarks for their business type, and intelligent recommendations based on identified challenges and opportunities.",
        timeAllocation: "Analyze how business owners and staff distribute their work time. Calculate percentages for admin work, client-facing activities, business development, operational tasks, and identify time spent on low-value versus high-value activities.",
        teamStructure: "Map out organizational structure, team composition, and workforce details. Extract total employee count, specific roles (foreman, admin, apprentice), reporting structures, remote work arrangements, and how teams collaborate.",
        busyImpact: "Assess how high workload affects service delivery and customer relationships. Examine quote response delays, job update frequency gaps, communication breakdowns, missed opportunities due to capacity, and customer satisfaction impacts.",
        currentSoftwareTools: "Legacy field for backward compatibility - same as currentTools. Captures all digital tools, software platforms, and systems currently deployed in the business for any operational purpose.",
        generalOperationalInsights: "Catch-all for operational insights not captured in other fields. Includes seasonal patterns, customer preferences, competitive pressures, market conditions, and unique business characteristics affecting operations."
      };

      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': process.env.ANTHROPIC_API_KEY!,
          'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify({
          model: 'claude-3-5-sonnet-20241022',
          max_tokens: 4000,
          temperature: 0.2,
          messages: [{
            role: 'user',
            content: `Analyze this business conversation transcript and extract comprehensive operational insights with detailed source evidence for all Step 3 fields:

TRANSCRIPT:
${transcriptText}

Extract and return ONLY a JSON object with ALL these fields AND detailed source evidence:
{
  "currentChallenges": ["Challenge 1", "Challenge 2"],
  "currentTools": ["Tool/System 1", "Tool/System 2"],
  "processImprovements": ["Improvement 1", "Improvement 2"],
  "efficiencyMetrics": ["Metric 1", "Metric 2"],
  "workflowOptimization": ["Area 1", "Area 2"],
  "technologyGaps": ["Gap 1", "Gap 2"],
  "resourceConstraints": ["Constraint 1", "Constraint 2"],
  "performanceBottlenecks": ["Bottleneck 1", "Bottleneck 2"],
  "goals12Months": {
    "transcriptGoals": ["Explicit goal 1", "Explicit goal 2"],
    "industryBenchmarkGoals": ["Industry goal 1", "Industry goal 2"],
    "suggestedGoals": [
      {
        "goal": "Goal description",
        "category": "growth|efficiency|technology|team|revenue|operational|sales|marketing",
        "priority": "high|medium|low",
        "timeframe": "Q1|Q2|Q3|Q4|ongoing",
        "source": "transcript|industry|ai|inferred"
      }
    ]
  },
  "timeAllocation": {
    "adminWork": 25,
    "clientWork": 40,
    "businessDevelopment": 20,
    "other": 15
  },
  "teamStructure": {
    "totalEmployees": 5,
    "roles": ["Role 1", "Role 2"],
    "others": "Additional team details",
    "organizationChart": "Team structure description",
    "remoteWorkArrangement": "onsite|hybrid|remote"
  },
  "busyImpact": {
    "quoteResponseTimes": {
      "current": "Current response time",
      "desired": "Desired response time",
      "impactLevel": "low|medium|high"
    },
    "jobUpdateFrequency": {
      "current": "Current frequency",
      "desired": "Desired frequency",
      "communicationMethod": "Method used"
    },
    "customerCommunication": {
      "current": "Current state",
      "challenges": ["Challenge 1", "Challenge 2"],
      "preferredMethods": ["Method 1", "Method 2"]
    }
  },
  "confidence": 0.7,
  "sourceEvidence": {
    "currentChallenges": [
      {
        "quote": "Exact quote from transcript",
        "speaker": "Speaker name or 'Unknown'",
        "timestamp": "MM:SS or approximate time",
        "reasoning": "Why this quote supports the challenge",
        "confidence": 0.85
      }
    ],
    "goals12Months": [
      {
        "quote": "Exact quote about goals",
        "speaker": "Speaker name",
        "timestamp": "MM:SS",
        "reasoning": "How this relates to 12-month goals",
        "confidence": 0.90
      }
    ],
    "timeAllocation": [
      {
        "quote": "Quote about time spent on activities",
        "speaker": "Speaker name", 
        "timestamp": "MM:SS",
        "reasoning": "How this indicates time allocation",
        "confidence": 0.80
      }
    ],
    "teamStructure": [
      {
        "quote": "Quote about team size or roles",
        "speaker": "Speaker name",
        "timestamp": "MM:SS", 
        "reasoning": "What this reveals about team structure",
        "confidence": 0.85
      }
    ],
    "busyImpact": [
      {
        "quote": "Quote about how being busy affects operations",
        "speaker": "Speaker name",
        "timestamp": "MM:SS",
        "reasoning": "How this shows busy impact on business",
        "confidence": 0.75
      }
    ]
  }
}

INTELLIGENT EXTRACTION GUIDELINES:

🎯 CURRENT CHALLENGES (Extract pain points and problems):
- Listen for: "struggling with", "issue is", "problem with", "difficult to", "frustrating"
- Identify: missed opportunities, customer complaints, time wasters, stress points
- Infer from: complaints about being too busy, losing clients, missing deadlines

🛠️ CURRENT TOOLS (Systems and software in use):
- Listen for: software names, "we use", "our system", brand names (QuickBooks, Xero, etc.)
- Include: CRM systems, accounting software, project management tools, communication apps
- Infer from: mentions of how they track things, manage projects, communicate

📈 PROCESS IMPROVEMENTS (Areas needing enhancement):
- Listen for: "need to improve", "should be better", "want to streamline"
- Identify: manual processes that could be automated, inefficient workflows
- Infer from: repetitive tasks mentioned, time-consuming activities

📊 EFFICIENCY METRICS (What they measure or should measure):
- Listen for: KPIs mentioned, "we track", performance indicators
- Common metrics: response times, completion rates, customer satisfaction, revenue per job
- Infer from: what they worry about or focus on improving

⚙️ WORKFLOW OPTIMIZATION (Areas to streamline):
- Listen for: "takes too long", "too many steps", "back and forth"
- Identify: communication flows, approval processes, job scheduling, quoting process
- Infer from: descriptions of how work gets done

💻 TECHNOLOGY GAPS (Missing tech capabilities):
- Listen for: "don't have", "wish we had", "manually doing", "can't track"
- Identify: missing automation, lack of integration, no mobile access
- Infer from: manual processes that competitors automate

🚧 RESOURCE CONSTRAINTS (Limitations):
- Listen for: "not enough", "limited by", "can't afford", "don't have time"
- Common: staff shortages, budget limits, time constraints, skill gaps
- Infer from: things they want to do but can't

⚡ PERFORMANCE BOTTLENECKS (What slows them down):
- Listen for: "waiting for", "delayed by", "stuck on", "bottleneck"
- Identify: approval delays, communication lags, capacity issues
- Infer from: where work piles up or customers complain

📅 12-MONTH GOALS:
- Transcript Goals: Explicit mentions of plans, targets, objectives
- Industry Benchmark: Standard goals for their industry type
- Suggested Goals: Smart recommendations based on their challenges

⏰ TIME ALLOCATION (How they spend work time):
- Listen for: percentages, "most of my time", "spend hours on"
- Categories: Admin work, client work, business development, other tasks
- Infer from: daily activities described, must total 100%

👥 TEAM STRUCTURE:
- Total Employees: Count all mentioned staff, including owner
- Roles: Job titles mentioned (foreman, admin, apprentice, etc.)
- Remote Work: Look for "work from home", "on-site", "in the field"
- Organization: How they describe team hierarchy

🔥 BUSY IMPACT (How being busy affects business):
- Quote Response: How quickly they respond to inquiries vs. ideal
- Job Updates: How often they update clients vs. what clients want
- Communication: Current challenges and preferred methods

INFERENCE RULES:
- If not explicitly stated, make intelligent inferences based on context
- For tradies/construction: assume common tools (accounting, email, phone)
- For service businesses: assume customer communication challenges
- Use confidence 0.3-0.5 for inferred data, 0.6-0.8 for explicit mentions
- Always populate all fields, even with intelligent defaults if needed`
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
      
      // Log what fields were actually extracted
      console.log('[OperationalInsightsAnalysisService] AI returned fields:', {
        hasCurrentChallenges: !!parsed.currentChallenges,
        hasCurrentTools: !!parsed.currentTools,
        hasProcessImprovements: !!parsed.processImprovements,
        hasEfficiencyMetrics: !!parsed.efficiencyMetrics,
        hasWorkflowOptimization: !!parsed.workflowOptimization,
        hasTechnologyGaps: !!parsed.technologyGaps,
        hasResourceConstraints: !!parsed.resourceConstraints,
        hasPerformanceBottlenecks: !!parsed.performanceBottlenecks,
        hasGoals12Months: !!parsed.goals12Months,
        hasTimeAllocation: !!parsed.timeAllocation,
        hasTeamStructure: !!parsed.teamStructure,
        hasBusyImpact: !!parsed.busyImpact
      });
      
      // Extract source evidence from parsed response
      const sourceEvidence = parsed.sourceEvidence || {};
      
      // Build field-specific metadata with proper structure expected by AIFieldIndicator
      // Always generate metadata even for fields without data
      const buildFieldMetadata = (fieldName: keyof typeof analysisPrompts, fieldData: any, fieldSourceEvidence: any[]) => {
        const hasData = fieldData && (
          Array.isArray(fieldData) ? fieldData.length > 0 : 
          typeof fieldData === 'object' ? Object.keys(fieldData).length > 0 :
          Boolean(fieldData)
        );
        
        const normalizedEvidence = (fieldSourceEvidence || []).map(evidence => ({
          quote: evidence.quote || evidence.text || '',
          speaker: evidence.speaker || 'Unknown',
          timestamp: evidence.timestamp || '',
          reasoning: evidence.reasoning || evidence.reason || `Supports ${fieldName}`,
          confidence: evidence.confidence || 0.7
        }));

        // Generate appropriate summary based on whether data was found
        const summary = hasData 
          ? `AI successfully extracted ${fieldName.replace(/([A-Z])/g, ' $1').toLowerCase()} from meeting transcript`
          : `No specific ${fieldName.replace(/([A-Z])/g, ' $1').toLowerCase()} were explicitly mentioned in the transcript. This field may require manual input or further discussion with the client.`;

        // Adjust confidence based on data availability
        const confidence = hasData 
          ? (parsed.confidence || 0.7) * 100  // Convert to percentage (0-100)
          : 20; // Low confidence when no data found

        const logicSummary = hasData
          ? `Extracted ${fieldName} by analyzing transcript for relevant patterns and explicit mentions`
          : `Analyzed transcript but found no explicit mentions of ${fieldName}. The conversation may not have covered this topic or it requires inference beyond available context.`;

        return {
          confidence,
          summary,
          analysisPrompt: analysisPrompts[fieldName],
          sourceQuotes: normalizedEvidence,
          aiModel: 'claude-3-5-sonnet-20241022', 
          aiProvider: 'claude',
          logicSummary,
          analysisTimestamp: new Date().toISOString(),
          dataFound: hasData,
          // Include details sub-object for compatibility
          details: {
            analysisPrompt: analysisPrompts[fieldName],
            sourceQuotes: normalizedEvidence,
            aiModel: 'claude-3-5-sonnet-20241022',
            aiProvider: 'claude',
            logicSummary,
            analysisTimestamp: new Date().toISOString(),
            dataFound: hasData
          }
        };
      };
      
      // Ensure all fields are present, even if empty
      const result = {
        currentChallenges: parsed.currentChallenges || [],
        currentTools: parsed.currentTools || [],
        processImprovements: parsed.processImprovements || [],
        efficiencyMetrics: parsed.efficiencyMetrics || [],
        workflowOptimization: parsed.workflowOptimization || [],
        technologyGaps: parsed.technologyGaps || [],
        resourceConstraints: parsed.resourceConstraints || [],
        performanceBottlenecks: parsed.performanceBottlenecks || [],
        goals12Months: parsed.goals12Months || {},
        timeAllocation: parsed.timeAllocation || {},
        teamStructure: parsed.teamStructure || {},
        busyImpact: parsed.busyImpact || {},
        confidence: parsed.confidence || 0.7,
        source: 'transcript' as const,
        sourceDetails: { method: 'claude_analysis' },
        
        // Add detailed metadata for ALL 14 Step 3 fields with proper structure
        // Always generate metadata even for fields without data to explain why
        metadata: {
          // Primary operational challenges
          currentChallengesAnalysis: buildFieldMetadata('currentChallenges', parsed.currentChallenges, sourceEvidence.currentChallenges),
          
          // Technology and tools
          currentToolsAnalysis: buildFieldMetadata('currentTools', parsed.currentTools, sourceEvidence.currentTools),
          currentSoftwareToolsAnalysis: buildFieldMetadata('currentSoftwareTools', parsed.currentSoftwareTools || parsed.currentTools, sourceEvidence.currentSoftwareTools || sourceEvidence.currentTools),
          technologyGapsAnalysis: buildFieldMetadata('technologyGaps', parsed.technologyGaps, sourceEvidence.technologyGaps),
          
          // Process and efficiency
          processImprovementsAnalysis: buildFieldMetadata('processImprovements', parsed.processImprovements, sourceEvidence.processImprovements),
          efficiencyMetricsAnalysis: buildFieldMetadata('efficiencyMetrics', parsed.efficiencyMetrics, sourceEvidence.efficiencyMetrics),
          workflowOptimizationAnalysis: buildFieldMetadata('workflowOptimization', parsed.workflowOptimization, sourceEvidence.workflowOptimization),
          
          // Constraints and bottlenecks
          resourceConstraintsAnalysis: buildFieldMetadata('resourceConstraints', parsed.resourceConstraints, sourceEvidence.resourceConstraints),
          performanceBottlenecksAnalysis: buildFieldMetadata('performanceBottlenecks', parsed.performanceBottlenecks, sourceEvidence.performanceBottlenecks),
          
          // Strategic planning
          goals12MonthsAnalysis: buildFieldMetadata('goals12Months', parsed.goals12Months, sourceEvidence.goals12Months),
          
          // Organization and time management  
          timeAllocationAnalysis: buildFieldMetadata('timeAllocation', parsed.timeAllocation, sourceEvidence.timeAllocation),
          teamStructureAnalysis: buildFieldMetadata('teamStructure', parsed.teamStructure, sourceEvidence.teamStructure),
          
          // Impact assessment
          busyImpactAnalysis: buildFieldMetadata('busyImpact', parsed.busyImpact, sourceEvidence.busyImpact),
          
          // General insights catch-all
          generalOperationalInsightsAnalysis: buildFieldMetadata('generalOperationalInsights', parsed.generalOperationalInsights, sourceEvidence.generalOperationalInsights)
        }
      };
      
      return result;

    } catch (error) {
      
      return null;
    }
  }
}