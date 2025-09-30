// AI-powered operational insights analysis service for Step 3 auto-population
import { eq } from 'drizzle-orm';
import { db } from '../db';
import { transcripts, meetingClientLinks, ghlContacts } from '../../shared/schema';
import { TeamStructureAnalysisService } from './teamStructureAnalysisService';
import { promptService } from './promptService';

interface FieldMetadata {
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
  analysisTimestamp?: string;
  aiModel?: string;
  aiProvider?: string;
  analysisPrompt?: string;
}

interface OperationalInsightsAnalysis {
  // All Step 3 fields
  currentChallenges?: string[];
  currentTools?: string[];
  processImprovements?: string[];
  efficiencyMetrics?: string[];
  workflowOptimization?: string[];
  technologyGaps?: string[];
  resourceConstraints?: string[];
  performanceBottlenecks?: string[];
  communicationGaps?: string[];
  vendorManagement?: any;
  customerTouchpoints?: string[];
  qualityControl?: any;
  dataManagement?: any;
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
  metadata?: {
    currentChallengesAnalysis?: FieldMetadata;
    goals12MonthsAnalysis?: FieldMetadata;
    timeAllocationAnalysis?: FieldMetadata;
    teamStructureAnalysis?: FieldMetadata;
    busyImpactAnalysis?: FieldMetadata;
    [key: string]: any;
  };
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

      // Add team structure and busy impact data if available
      if (teamStructureAnalysis) {
        combinedAnalysis.teamStructure = {
          totalEmployees: teamStructureAnalysis.teamStructure.totalEmployees,
          others: teamStructureAnalysis.teamStructure.otherTeamDetails,
          confidence: teamStructureAnalysis.teamStructure.confidence,
          sourceQuotes: teamStructureAnalysis.teamStructure.evidence || []
        };
        
        combinedAnalysis.busyImpact = {
          quoteResponseTimes: teamStructureAnalysis.busyImpact.quoteResponseTime,
          jobUpdateFrequency: teamStructureAnalysis.busyImpact.jobUpdateFrequency,
          customerCommunication: teamStructureAnalysis.busyImpact.customerCommunicationQuality,
          confidence: teamStructureAnalysis.busyImpact.confidence,
          sourceQuotes: teamStructureAnalysis.busyImpact.evidence || []
        };

        // Add metadata for AI indicators
        combinedAnalysis.metadata = {
          teamStructureAnalysis: {
            confidence: teamStructureAnalysis.teamStructure.confidence,
            sourceQuotes: teamStructureAnalysis.teamStructure.evidence || [],
            summary: `Team structure analysis`,
            logicSummary: `Extracted team structure information from transcript`
          },
          busyImpactAnalysis: {
            confidence: teamStructureAnalysis.busyImpact.confidence,
            sourceQuotes: teamStructureAnalysis.busyImpact.evidence || [],
            summary: `Busy impact analysis`,
            logicSummary: `Extracted business impact information from transcript`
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
   * Analyze transcript using Claude API for operational insights
   */
  private static async analyzeTranscriptForOperationalInsights(transcript: any): Promise<OperationalInsightsAnalysis | null> {
    try {
      const transcriptText = transcript.rawText || transcript.content || '';
      if (!transcriptText || transcriptText.length < 200) {
        return null;
      }

      // Try to fetch all Step 3 prompts from database
      const [
        currentChallengesPrompt,
        goals12MonthsPrompt,
        timeAllocationPrompt,
        teamStructurePrompt,
        busyImpactPrompt,
        currentToolsPrompt,
        processImprovementsPrompt,
        efficiencyMetricsPrompt,
        workflowOptimizationPrompt,
        technologyGapsPrompt,
        resourceConstraintsPrompt,
        performanceBottlenecksPrompt,
        communicationGapsPrompt,
        vendorManagementPrompt,
        customerTouchpointsPrompt,
        qualityControlPrompt,
        dataManagementPrompt
      ] = await Promise.all([
        promptService.getPromptWithVariables('current_challenges', {
          transcriptText: transcriptText
        }),
        promptService.getPromptWithVariables('goals_12_months', {
          transcriptText: transcriptText
        }),
        promptService.getPromptWithVariables('time_allocation', {
          transcriptText: transcriptText
        }),
        promptService.getPromptWithVariables('team_structure', {
          transcriptText: transcriptText
        }),
        promptService.getPromptWithVariables('busy_impact', {
          transcriptText: transcriptText
        }),
        promptService.getPromptWithVariables('current_tools', {
          transcriptText: transcriptText
        }),
        promptService.getPromptWithVariables('process_improvements', {
          transcriptText: transcriptText
        }),
        promptService.getPromptWithVariables('efficiency_metrics', {
          transcriptText: transcriptText
        }),
        promptService.getPromptWithVariables('workflow_optimization', {
          transcriptText: transcriptText
        }),
        promptService.getPromptWithVariables('technology_gaps', {
          transcriptText: transcriptText
        }),
        promptService.getPromptWithVariables('resource_constraints', {
          transcriptText: transcriptText
        }),
        promptService.getPromptWithVariables('performance_bottlenecks', {
          transcriptText: transcriptText
        }),
        promptService.getPromptWithVariables('communication_gaps', {
          transcriptText: transcriptText
        }),
        promptService.getPromptWithVariables('vendor_management', {
          transcriptText: transcriptText
        }),
        promptService.getPromptWithVariables('customer_touchpoints', {
          transcriptText: transcriptText
        }),
        promptService.getPromptWithVariables('quality_control', {
          transcriptText: transcriptText
        }),
        promptService.getPromptWithVariables('data_management', {
          transcriptText: transcriptText
        })
      ]);

      // Track which prompts are from database vs fallback
      const promptSources = {
        current_challenges: currentChallengesPrompt ? 'database' : 'fallback',
        goals_12_months: goals12MonthsPrompt ? 'database' : 'fallback',
        time_allocation: timeAllocationPrompt ? 'database' : 'fallback',
        team_structure: teamStructurePrompt ? 'database' : 'fallback',
        busy_impact: busyImpactPrompt ? 'database' : 'fallback',
        current_tools: currentToolsPrompt ? 'database' : 'fallback',
        process_improvements: processImprovementsPrompt ? 'database' : 'fallback',
        efficiency_metrics: efficiencyMetricsPrompt ? 'database' : 'fallback',
        workflow_optimization: workflowOptimizationPrompt ? 'database' : 'fallback',
        technology_gaps: technologyGapsPrompt ? 'database' : 'fallback',
        resource_constraints: resourceConstraintsPrompt ? 'database' : 'fallback',
        performance_bottlenecks: performanceBottlenecksPrompt ? 'database' : 'fallback',
        communication_gaps: communicationGapsPrompt ? 'database' : 'fallback',
        vendor_management: vendorManagementPrompt ? 'database' : 'fallback',
        customer_touchpoints: customerTouchpointsPrompt ? 'database' : 'fallback',
        quality_control: qualityControlPrompt ? 'database' : 'fallback',
        data_management: dataManagementPrompt ? 'database' : 'fallback'
      };
      
      // Log which prompts are being used
      console.log('[OperationalInsightsAnalysisService] Prompt sources:', promptSources);
      
      // Build the final prompt - combine database prompts or use fallback
      let finalPrompt: string;
      
      // Check if we have any database prompts
      const hasDatabasePrompts = Object.values(promptSources).some(source => source === 'database');
      
      if (hasDatabasePrompts) {
        console.log('[OperationalInsightsAnalysisService] Using database prompts for operational insights analysis');
        // Combine available database prompts
        const promptParts = [];
        
        // Add instruction header
        promptParts.push(`Analyze this business conversation transcript and extract comprehensive operational insights.

TRANSCRIPT:
${transcriptText}

Extract the following information:`);
        
        // Add each available database prompt
        if (currentChallengesPrompt) {
          promptParts.push('\n## Current Challenges Analysis\n' + currentChallengesPrompt);
        }
        
        if (goals12MonthsPrompt) {
          promptParts.push('\n## Goals 12 Months Analysis\n' + goals12MonthsPrompt);
        }
        
        if (timeAllocationPrompt) {
          promptParts.push('\n## Time Allocation Analysis\n' + timeAllocationPrompt);
        }
        
        if (teamStructurePrompt) {
          promptParts.push('\n## Team Structure Analysis\n' + teamStructurePrompt);
        }
        
        if (busyImpactPrompt) {
          promptParts.push('\n## Busy Impact Analysis\n' + busyImpactPrompt);
        }
        
        if (currentToolsPrompt) {
          promptParts.push('\n## Current Tools Analysis\n' + currentToolsPrompt);
        }
        
        if (processImprovementsPrompt) {
          promptParts.push('\n## Process Improvements Analysis\n' + processImprovementsPrompt);
        }
        
        if (efficiencyMetricsPrompt) {
          promptParts.push('\n## Efficiency Metrics Analysis\n' + efficiencyMetricsPrompt);
        }
        
        if (workflowOptimizationPrompt) {
          promptParts.push('\n## Workflow Optimization Analysis\n' + workflowOptimizationPrompt);
        }
        
        if (technologyGapsPrompt) {
          promptParts.push('\n## Technology Gaps Analysis\n' + technologyGapsPrompt);
        }
        
        if (resourceConstraintsPrompt) {
          promptParts.push('\n## Resource Constraints Analysis\n' + resourceConstraintsPrompt);
        }
        
        if (performanceBottlenecksPrompt) {
          promptParts.push('\n## Performance Bottlenecks Analysis\n' + performanceBottlenecksPrompt);
        }
        
        if (communicationGapsPrompt) {
          promptParts.push('\n## Communication Gaps Analysis\n' + communicationGapsPrompt);
        }
        
        if (vendorManagementPrompt) {
          promptParts.push('\n## Vendor Management Analysis\n' + vendorManagementPrompt);
        }
        
        if (customerTouchpointsPrompt) {
          promptParts.push('\n## Customer Touchpoints Analysis\n' + customerTouchpointsPrompt);
        }
        
        if (qualityControlPrompt) {
          promptParts.push('\n## Quality Control Analysis\n' + qualityControlPrompt);
        }
        
        if (dataManagementPrompt) {
          promptParts.push('\n## Data Management Analysis\n' + dataManagementPrompt);
        }
        
        // Add fallback fields for any missing prompts
        const fallbackFields = [];
        
        if (!currentChallengesPrompt) {
          fallbackFields.push('"currentChallenges": ["Challenge 1", "Challenge 2"]');
        }
        
        if (!goals12MonthsPrompt) {
          fallbackFields.push('"goals12Months": {"transcriptGoals": [], "industryBenchmarkGoals": [], "suggestedGoals": []}');
        }
        
        if (!timeAllocationPrompt) {
          fallbackFields.push('"timeAllocation": {"adminWork": 25, "clientWork": 40, "businessDevelopment": 20, "other": 15}');
        }
        
        if (!teamStructurePrompt) {
          fallbackFields.push('"teamStructure": {"totalEmployees": 0, "roles": [], "others": null}');
        }
        
        if (!busyImpactPrompt) {
          fallbackFields.push('"busyImpact": {"quoteResponseTimes": {}, "jobUpdateFrequency": {}, "customerCommunication": {}}');
        }
        
        if (!currentToolsPrompt) {
          fallbackFields.push('"currentTools": ["Tool 1", "Tool 2"]');
        }
        
        if (!processImprovementsPrompt) {
          fallbackFields.push('"processImprovements": ["Improvement 1", "Improvement 2"]');
        }
        
        if (!efficiencyMetricsPrompt) {
          fallbackFields.push('"efficiencyMetrics": ["Metric 1", "Metric 2"]');
        }
        
        if (!workflowOptimizationPrompt) {
          fallbackFields.push('"workflowOptimization": ["Optimization 1", "Optimization 2"]');
        }
        
        if (!technologyGapsPrompt) {
          fallbackFields.push('"technologyGaps": ["Gap 1", "Gap 2"]');
        }
        
        if (!resourceConstraintsPrompt) {
          fallbackFields.push('"resourceConstraints": ["Constraint 1", "Constraint 2"]');
        }
        
        if (!performanceBottlenecksPrompt) {
          fallbackFields.push('"performanceBottlenecks": ["Bottleneck 1", "Bottleneck 2"]');
        }
        
        if (!communicationGapsPrompt) {
          fallbackFields.push('"communicationGaps": ["Gap 1", "Gap 2"]');
        }
        
        if (!vendorManagementPrompt) {
          fallbackFields.push('"vendorManagement": {"suppliers": [], "challenges": [], "processes": []}');
        }
        
        if (!customerTouchpointsPrompt) {
          fallbackFields.push('"customerTouchpoints": ["Touchpoint 1", "Touchpoint 2"]');
        }
        
        if (!qualityControlPrompt) {
          fallbackFields.push('"qualityControl": {"processes": [], "standards": [], "challenges": []}');
        }
        
        if (!dataManagementPrompt) {
          fallbackFields.push('"dataManagement": {"storage": [], "challenges": [], "needs": []}');
        }
        
        // Final JSON structure instruction
        promptParts.push(`

RETURN THIS EXACT STRUCTURE as JSON:
{
  ${fallbackFields.length > 0 ? fallbackFields.join(',\n  ') + ',' : ''}
  "confidence": 0.7
}

Include metadata for each field with confidence scores and source quotes where applicable.`);
        
        finalPrompt = promptParts.join('\n');
      } else {
        // Fallback to hardcoded prompt if no database prompts available
        console.log('[OperationalInsightsAnalysisService] No database prompts available, using complete fallback prompt');
        finalPrompt = `Analyze this business conversation transcript and extract comprehensive operational insights WITH EVIDENCE QUOTES for all Step 3 fields:

TRANSCRIPT:
${transcriptText}

Extract and return a JSON object with values AND metadata including evidence quotes. For EACH major field, include both the extracted values AND metadata with sourceQuotes showing WHERE in the transcript you found the evidence.

RETURN THIS EXACT STRUCTURE:
{
  "currentChallenges": ["Challenge 1", "Challenge 2"],
  "currentChallengesMetadata": {
    "confidence": 0.7,
    "sourceQuotes": [
      {
        "quote": "exact quote from transcript showing this challenge",
        "speaker": "Speaker name",
        "reason": "why this quote indicates this challenge",
        "confidence": 0.8
      }
    ],
    "summary": "Brief summary of identified challenges",
    "logicSummary": "Explanation of how challenges were identified"
  },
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
  "goals12MonthsMetadata": {
    "confidence": 0.7,
    "sourceQuotes": [
      {
        "quote": "exact quote about goals or future plans",
        "speaker": "Speaker name",
        "reason": "why this indicates a 12-month goal",
        "confidence": 0.8
      }
    ],
    "summary": "Summary of identified goals",
    "logicSummary": "How goals were extracted and categorized"
  },
  "timeAllocation": {
    "adminWork": 25,
    "clientWork": 40,
    "businessDevelopment": 20,
    "other": 15
  },
  "timeAllocationMetadata": {
    "confidence": 0.6,
    "sourceQuotes": [
      {
        "quote": "quote about how time is spent",
        "speaker": "Speaker name",
        "reason": "how this indicates time allocation",
        "confidence": 0.7
      }
    ],
    "summary": "How time is distributed across activities",
    "logicSummary": "Method used to estimate time percentages"
  },
  "teamStructure": {
    "totalEmployees": 5,
    "roles": ["Role 1", "Role 2"],
    "others": "Additional team details",
    "organizationChart": "Team structure description",
    "remoteWorkArrangement": "onsite|hybrid|remote"
  },
  "teamStructureMetadata": {
    "confidence": 0.7,
    "sourceQuotes": [
      {
        "quote": "quote mentioning team members or structure",
        "speaker": "Speaker name",
        "reason": "how this reveals team structure",
        "confidence": 0.8
      }
    ],
    "summary": "Team composition and organization",
    "logicSummary": "How team structure was determined"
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
  "busyImpactMetadata": {
    "confidence": 0.7,
    "sourceQuotes": [
      {
        "quote": "quote about being busy or impact on business",
        "speaker": "Speaker name",
        "reason": "how being busy affects operations",
        "confidence": 0.8
      }
    ],
    "summary": "How being busy impacts business operations",
    "logicSummary": "Analysis of busy impact on various metrics"
  },
  "confidence": 0.7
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
- Always populate all fields, even with intelligent defaults if needed`;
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
          max_tokens: 4000,
          temperature: 0.2,
          messages: [{
            role: 'user',
            content: finalPrompt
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
      
      // Extract metadata for each field
      const metadata: any = {};
      
      // Process currentChallenges metadata
      if (parsed.currentChallengesMetadata) {
        metadata.currentChallengesAnalysis = {
          ...parsed.currentChallengesMetadata,
          analysisTimestamp: new Date().toISOString(),
          aiModel: 'claude-3-5-sonnet-20241022',
          aiProvider: 'anthropic'
        };
      }
      
      // Process goals12Months metadata
      if (parsed.goals12MonthsMetadata) {
        metadata.goals12MonthsAnalysis = {
          ...parsed.goals12MonthsMetadata,
          analysisTimestamp: new Date().toISOString(),
          aiModel: 'claude-3-5-sonnet-20241022',
          aiProvider: 'anthropic'
        };
      }
      
      // Process timeAllocation metadata
      if (parsed.timeAllocationMetadata) {
        metadata.timeAllocationAnalysis = {
          ...parsed.timeAllocationMetadata,
          analysisTimestamp: new Date().toISOString(),
          aiModel: 'claude-3-5-sonnet-20241022',
          aiProvider: 'anthropic'
        };
      }
      
      // Process teamStructure metadata
      if (parsed.teamStructureMetadata) {
        metadata.teamStructureAnalysis = {
          ...parsed.teamStructureMetadata,
          analysisTimestamp: new Date().toISOString(),
          aiModel: 'claude-3-5-sonnet-20241022',
          aiProvider: 'anthropic'
        };
      }
      
      // Process busyImpact metadata
      if (parsed.busyImpactMetadata) {
        metadata.busyImpactAnalysis = {
          ...parsed.busyImpactMetadata,
          analysisTimestamp: new Date().toISOString(),
          aiModel: 'claude-3-5-sonnet-20241022',
          aiProvider: 'anthropic'
        };
      }
      
      // Log what fields were actually extracted
      console.log('[OperationalInsightsAnalysisService] AI returned fields with metadata:', {
        hasCurrentChallenges: !!parsed.currentChallenges,
        hasCurrentChallengesMetadata: !!parsed.currentChallengesMetadata,
        hasGoals12Months: !!parsed.goals12Months,
        hasGoals12MonthsMetadata: !!parsed.goals12MonthsMetadata,
        hasTimeAllocation: !!parsed.timeAllocation,
        hasTimeAllocationMetadata: !!parsed.timeAllocationMetadata,
        hasTeamStructure: !!parsed.teamStructure,
        hasTeamStructureMetadata: !!parsed.teamStructureMetadata,
        hasBusyImpact: !!parsed.busyImpact,
        hasBusyImpactMetadata: !!parsed.busyImpactMetadata,
        hasProcessImprovements: !!parsed.processImprovements,
        hasEfficiencyMetrics: !!parsed.efficiencyMetrics,
        hasWorkflowOptimization: !!parsed.workflowOptimization,
        hasTechnologyGaps: !!parsed.technologyGaps,
        hasResourceConstraints: !!parsed.resourceConstraints,
        hasPerformanceBottlenecks: !!parsed.performanceBottlenecks,
        hasCommunicationGaps: !!parsed.communicationGaps,
        hasVendorManagement: !!parsed.vendorManagement,
        hasCustomerTouchpoints: !!parsed.customerTouchpoints,
        hasQualityControl: !!parsed.qualityControl,
        hasDataManagement: !!parsed.dataManagement
      });
      
      // Helper function to convert to number with fallback
      const toNumber = (value: any, fallback: number): number => {
        const num = Number(value);
        return isNaN(num) ? fallback : num;
      };

      // Ensure all fields are present with proper default values and type conversion
      const result: OperationalInsightsAnalysis = {
        currentChallenges: parsed.currentChallenges || [],
        currentTools: parsed.currentTools || [],
        processImprovements: parsed.processImprovements || [],
        efficiencyMetrics: parsed.efficiencyMetrics || [],
        workflowOptimization: parsed.workflowOptimization || [],
        technologyGaps: parsed.technologyGaps || [],
        resourceConstraints: parsed.resourceConstraints || [],
        performanceBottlenecks: parsed.performanceBottlenecks || [],
        communicationGaps: parsed.communicationGaps || [],
        vendorManagement: parsed.vendorManagement || {},
        customerTouchpoints: parsed.customerTouchpoints || [],
        qualityControl: parsed.qualityControl || {},
        dataManagement: parsed.dataManagement || {},
        goals12Months: parsed.goals12Months || {
          transcriptGoals: [],
          industryBenchmarkGoals: [],
          suggestedGoals: []
        },
        timeAllocation: parsed.timeAllocation ? {
          adminWork: toNumber(parsed.timeAllocation.adminWork, 25),
          clientWork: toNumber(parsed.timeAllocation.clientWork, 40),
          businessDevelopment: toNumber(parsed.timeAllocation.businessDevelopment, 20),
          other: toNumber(parsed.timeAllocation.other, 15)
        } : {
          adminWork: 25,
          clientWork: 40,
          businessDevelopment: 20,
          other: 15
        },
        teamStructure: parsed.teamStructure ? {
          totalEmployees: toNumber(parsed.teamStructure.totalEmployees, 1),
          roles: parsed.teamStructure.roles || [],
          remoteWorkPercentage: toNumber(parsed.teamStructure.remoteWorkPercentage, 0)
        } : {
          totalEmployees: 1,
          roles: [],
          remoteWorkPercentage: 0
        },
        busyImpact: parsed.busyImpact ? {
          quoteResponseTimes: toNumber(parsed.busyImpact.quoteResponseTimes, 48),
          jobUpdateFrequency: parsed.busyImpact.jobUpdateFrequency || 'weekly',
          customerCommunication: parsed.busyImpact.customerCommunication || []
        } : {
          quoteResponseTimes: 48,
          jobUpdateFrequency: 'weekly',
          customerCommunication: []
        },
        confidence: parsed.confidence || 0.5,
        source: 'transcript' as const,
        sourceDetails: { method: 'claude_analysis' },
        metadata: metadata // Include the extracted metadata
      };
      
      return result;

    } catch (error) {
      
      return null;
    }
  }
}