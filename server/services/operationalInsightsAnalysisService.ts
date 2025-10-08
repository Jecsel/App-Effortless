// AI-powered operational insights analysis service for Step 3 auto-population
import { eq } from 'drizzle-orm';
import { db } from '../db';
import { transcripts, meetingClientLinks, ghlContacts } from '../../shared/schema';
import { TeamStructureAnalysisService } from './teamStructureAnalysisService';
import { CurrentChallengesAnalysisService } from './currentChallengesAnalysisService';
import { Goals12MonthsAnalysisService } from './goals12MonthsAnalysisService';
import { TimeAllocationAnalysisService } from './timeAllocationAnalysisService';
import { promptService } from './promptService';
import { configService } from './configService';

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

      // Run all individual field analyses in parallel for efficiency
      const [currentChallengesResult, goals12MonthsResult, timeAllocationResult, teamStructureResult] = await Promise.all([
        // Current Challenges Analysis
        (async () => {
          try {
            console.log('[OperationalInsightsAnalysisService] Running current challenges analysis');
            const service = new CurrentChallengesAnalysisService(meetingId, transcriptData.rawText);
            return await service.analyzeCurrentChallenges();
          } catch (error) {
            console.error('[OperationalInsightsAnalysisService] Current challenges analysis failed:', error);
            return null;
          }
        })(),
        
        // 12-Month Goals Analysis
        (async () => {
          try {
            console.log('[OperationalInsightsAnalysisService] Running 12-month goals analysis');
            const service = new Goals12MonthsAnalysisService(meetingId, transcriptData.rawText);
            return await service.analyzeGoals12Months();
          } catch (error) {
            console.error('[OperationalInsightsAnalysisService] 12-month goals analysis failed:', error);
            return null;
          }
        })(),
        
        // Time Allocation Analysis
        (async () => {
          try {
            console.log('[OperationalInsightsAnalysisService] Running time allocation analysis');
            const service = new TimeAllocationAnalysisService(meetingId, transcriptData.rawText);
            return await service.analyzeTimeAllocation();
          } catch (error) {
            console.error('[OperationalInsightsAnalysisService] Time allocation analysis failed:', error);
            return null;
          }
        })(),
        
        // Team Structure and Busy Impact Analysis
        (async () => {
          try {
            console.log('[OperationalInsightsAnalysisService] Running team structure analysis');
            const service = new TeamStructureAnalysisService(meetingId, transcriptData.rawText);
            return await service.analyzeTeamStructureAndImpact();
          } catch (error) {
            console.error('[OperationalInsightsAnalysisService] Team structure analysis failed:', error);
            return null;
          }
        })()
      ]);
      
      // Combine all analysis results
      const combinedAnalysis: OperationalInsightsAnalysis = {
        confidence: 0,
        source: 'transcript' as const,
        metadata: {}
      };

      // Add current challenges if available
      if (currentChallengesResult) {
        combinedAnalysis.currentChallenges = currentChallengesResult.challenges;
        combinedAnalysis.confidence = Math.max(combinedAnalysis.confidence, currentChallengesResult.confidence);
        
        combinedAnalysis.metadata.currentChallengesAnalysis = {
          confidence: currentChallengesResult.confidence,
          sourceQuotes: currentChallengesResult.sourceQuotes,
          summary: currentChallengesResult.summary,
          logicSummary: 'Extracted current business challenges from transcript',
          analysisTimestamp: currentChallengesResult.analysisTimestamp,
          aiModel: currentChallengesResult.aiModel,
          aiProvider: currentChallengesResult.aiProvider,
          analysisPrompt: currentChallengesResult.analysisPrompt
        };
      }

      // Add 12-month goals if available
      if (goals12MonthsResult) {
        combinedAnalysis.goals12Months = goals12MonthsResult.goals12Months;
        combinedAnalysis.confidence = Math.max(combinedAnalysis.confidence, goals12MonthsResult.confidence);
        
        combinedAnalysis.metadata.goals12MonthsAnalysis = {
          confidence: goals12MonthsResult.confidence,
          sourceQuotes: goals12MonthsResult.sourceQuotes,
          summary: goals12MonthsResult.summary,
          logicSummary: goals12MonthsResult.logicSummary,
          analysisTimestamp: goals12MonthsResult.analysisTimestamp,
          aiModel: goals12MonthsResult.aiModel,
          aiProvider: goals12MonthsResult.aiProvider,
          analysisPrompt: goals12MonthsResult.analysisPrompt
        };
      }

      // Add time allocation if available
      if (timeAllocationResult) {
        combinedAnalysis.timeAllocation = timeAllocationResult.timeAllocation;
        combinedAnalysis.confidence = Math.max(combinedAnalysis.confidence, timeAllocationResult.confidence);
        
        combinedAnalysis.metadata.timeAllocationAnalysis = {
          confidence: timeAllocationResult.confidence,
          sourceQuotes: timeAllocationResult.sourceQuotes,
          summary: timeAllocationResult.summary,
          logicSummary: timeAllocationResult.logicSummary,
          analysisTimestamp: timeAllocationResult.analysisTimestamp,
          aiModel: timeAllocationResult.aiModel,
          aiProvider: timeAllocationResult.aiProvider,
          analysisPrompt: timeAllocationResult.analysisPrompt
        };
      }

      // Add team structure and busy impact if available
      if (teamStructureResult) {
        combinedAnalysis.teamStructure = {
          totalEmployees: teamStructureResult.teamStructure.totalEmployees,
          roles: teamStructureResult.teamStructure.roles || [],
          others: teamStructureResult.teamStructure.otherTeamDetails,
          confidence: teamStructureResult.teamStructure.confidence,
          sourceQuotes: teamStructureResult.teamStructure.evidence || []
        };
        
        combinedAnalysis.busyImpact = {
          quoteResponseTimes: teamStructureResult.busyImpact.quoteResponseTime,
          jobUpdateFrequency: teamStructureResult.busyImpact.jobUpdateFrequency,
          customerCommunication: teamStructureResult.busyImpact.customerCommunicationQuality,
          confidence: teamStructureResult.busyImpact.confidence,
          sourceQuotes: teamStructureResult.busyImpact.evidence || []
        };

        combinedAnalysis.confidence = Math.max(combinedAnalysis.confidence, teamStructureResult.teamStructure.confidence);

        // Add metadata for AI indicators
        combinedAnalysis.metadata.teamStructureAnalysis = {
          confidence: teamStructureResult.teamStructure.confidence,
          sourceQuotes: teamStructureResult.teamStructure.evidence || [],
          summary: `Team structure analysis`,
          logicSummary: `Extracted team structure information from transcript`
        };
        
        combinedAnalysis.metadata.busyImpactAnalysis = {
          confidence: teamStructureResult.busyImpact.confidence,
          sourceQuotes: teamStructureResult.busyImpact.evidence || [],
          summary: `Busy impact analysis`,
          logicSummary: `Extracted business impact information from transcript`
        };
      }
      
      // Calculate overall confidence as average of all field confidences
      const fieldConfidences = [];
      if (currentChallengesResult) fieldConfidences.push(currentChallengesResult.confidence);
      if (goals12MonthsResult) fieldConfidences.push(goals12MonthsResult.confidence);
      if (timeAllocationResult) fieldConfidences.push(timeAllocationResult.confidence);
      if (teamStructureResult) fieldConfidences.push(teamStructureResult.teamStructure.confidence);
      
      if (fieldConfidences.length > 0) {
        combinedAnalysis.confidence = fieldConfidences.reduce((a, b) => a + b, 0) / fieldConfidences.length;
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

      // Check if we should use hardcoded prompts
      const useHardcoded = await configService.useHardcodedPrompts();
      
      let finalPrompt: string;
      
      if (!useHardcoded) {
        // Try to use database prompt
        console.log('[OperationalInsightsAnalysisService] Attempting to use database prompt for operational insights');
        const dbPrompt = await promptService.getPromptWithVariables('operational_insights', {
          transcriptText
        });
        
        if (dbPrompt) {
          console.log('[OperationalInsightsAnalysisService] Using database prompt for operational insights analysis');
          finalPrompt = dbPrompt;
        } else {
          console.log('[OperationalInsightsAnalysisService] Database prompt not found, falling back to hardcoded prompt');
          finalPrompt = `Analyze this business conversation transcript and extract comprehensive operational insights WITH EVIDENCE QUOTES for all Step 3 fields:`;
        }
      } else {
        console.log('[OperationalInsightsAnalysisService] Using hardcoded prompts for operational insights analysis (toggle enabled)');
        finalPrompt = `Analyze this business conversation transcript and extract comprehensive operational insights WITH EVIDENCE QUOTES for all Step 3 fields:`;
      }
      
      // Append the transcript to the prompt
      if (finalPrompt.includes('${transcriptText}')) {
        // Database prompt already has placeholder
      } else {
        // Hardcoded prompt needs transcript appended
        finalPrompt = `${finalPrompt}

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
    "roles": ["Manager", "Foreman", "Apprentice", "Apprentice", "Carpenter"],
    "others": "Additional team details not captured in roles array",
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
- Roles: IMPORTANT - Extract as an ARRAY of individual role strings. Include each role separately.
  * If they say "4 apprentices", add "Apprentice" 4 times to the array
  * If they say "1 foreman, 1 carpenter", add ["Foreman", "Carpenter"]
  * Common roles: Owner, Manager, Foreman, Apprentice, Carpenter, Tradesperson, Admin, Bookkeeper, VA
  * NEVER put role descriptions in "others" field - parse them into the roles array
- Others: Only use for non-role details (e.g., "uses external accountant", "considering hiring")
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
      console.error('[OperationalInsightsAnalysisService] Error analyzing transcript:', error);
      return null;
    }
  }
}