import { aiProvider } from './unifiedAIProvider';

export interface Phase1Analysis {
  // Step 1: Personal Profile
  personalProfile: {
    fullName?: string;
    passions?: string[];
    personalityTraits?: string[];
    techComfortLevel?: string;
    freeTimeActivities?: string[];
    currentReading?: string[];
    confidenceScore: number;
    keyQuotes: string[];
  };
  
  // Step 2: Business Intelligence
  businessIntelligence: {
    industryType?: string[];
    businessDescription?: string;
    primaryClientTypes?: string[];
    coreCompanyValues?: string[];
    businessRunningLength?: string;
    currentSoftwareTools?: string[];
    website?: string;
    socialPages?: string[];
    confidenceScore: number;
    keyQuotes: string[];
  };
  
  // Step 3: Goals and Challenges  
  goalsAndChallenges: {
    twelveMonthGoals?: Array<{
      goal: string;
      priority: string;
      source: 'transcript' | 'industry_benchmark';
    }>;
    currentChallenges?: Array<{
      challenge: string;
      impact: 'high' | 'medium' | 'low';
      category: string;
      specificExamples?: string[];
      businessImpact?: string;
      previousAttempts?: string;
    }>;
    confidenceScore: number;
    keyQuotes: string[];
  };
  
  overallConfidence: number;
}

export interface Phase2Analysis {
  // Step 4: Core Role Objectives
  coreRoleObjectives: Array<{
    keyPriority: string;
    coreResponsibilities: string[];
    successMetrics: string[];
  }>;
}

export interface Phase3Analysis {
  // Step 5: Key Tasks
  keyTasks: Array<{
    title: string;
    description: string;
    impactRating: number; // 1-10
    effortRating: number; // 1-10
    estimatedHours: number;
    priority: 'high' | 'medium' | 'low';
    delegationScore?: number;
  }>;
}

class ProgressiveAnalysisService {
  /**
   * Phase 1: Analyze transcript for personal, business, and challenge information
   * Generates Steps 1-3 of the shared analysis workflow
   */
  async analyzePhase1(transcriptText: string, meetingTitle: string): Promise<Phase1Analysis> {
    const prompt = `You are an expert business analyst specializing in virtual assistant strategy sessions. 
Analyze this meeting transcript to extract foundational information for Steps 1-3 of the business analysis.

Meeting: ${meetingTitle}

ANALYSIS INSTRUCTIONS:
1. Extract information that is explicitly mentioned or can be reasonably inferred
2. Use confidence scoring: 90-100% for explicit, 70-89% for implied, 50-69% for reasonable assumptions
3. Include direct quotes to support findings
4. Focus on understanding the person, their business, and their challenges

Transcript:
${transcriptText}

Extract the following structured information:

STEP 1 - PERSONAL PROFILE:
- Full name of the main client/prospect
- Passions and interests mentioned
- Personality traits (communication style, decision-making)
- Technology comfort level (beginner/intermediate/advanced/expert)
- Free time activities and hobbies
- Current reading or learning interests

STEP 2 - BUSINESS INTELLIGENCE:
- Industry type and business category
- Business description/overview
- Primary client types and target market
- Core company values and culture
- How long the business has been running
- Current software tools and systems
- Website URL if mentioned
- Social media presence

STEP 3 - GOALS AND CHALLENGES:
- 12-month goals (prioritize explicit mentions from transcript, supplement with industry standards)
- Current challenges with:
  * Impact level (high/medium/low)
  * Category (operational/technology/customer/growth/financial)
  * Specific examples or anecdotes
  * Business impact on growth/profitability/personal life
  * Previous solution attempts and why they failed

Return ONLY valid JSON in this exact structure:
{
  "personalProfile": {
    "fullName": "Name if mentioned",
    "passions": ["interest1", "interest2"],
    "personalityTraits": ["trait1", "trait2"],
    "techComfortLevel": "intermediate",
    "freeTimeActivities": ["activity1"],
    "currentReading": ["book or topic"],
    "confidenceScore": 75,
    "keyQuotes": ["Supporting quote from transcript"]
  },
  "businessIntelligence": {
    "industryType": ["Construction", "Electrical"],
    "businessDescription": "Brief description",
    "primaryClientTypes": ["Residential", "Commercial"],
    "coreCompanyValues": ["Quality", "Reliability"],
    "businessRunningLength": "5 years",
    "currentSoftwareTools": ["QuickBooks", "Google Workspace"],
    "website": "https://example.com",
    "socialPages": ["Facebook", "LinkedIn"],
    "confidenceScore": 80,
    "keyQuotes": ["Supporting quote"]
  },
  "goalsAndChallenges": {
    "twelveMonthGoals": [
      {
        "goal": "Increase revenue by 30%",
        "priority": "high",
        "source": "transcript"
      }
    ],
    "currentChallenges": [
      {
        "challenge": "Too much time on admin tasks",
        "impact": "high",
        "category": "operational",
        "specificExamples": ["Spending 20 hours/week on invoicing"],
        "businessImpact": "Limiting ability to take on new projects",
        "previousAttempts": "Tried hiring part-time help but training was difficult"
      }
    ],
    "confidenceScore": 85,
    "keyQuotes": ["Supporting quote"]
  },
  "overallConfidence": 80
}`;

    try {
      const response = await aiProvider.getCompletion({
        prompt,
        maxTokens: 4000,
        temperature: 0.3,
        responseFormat: 'json'
      });

      const content = this.cleanJsonResponse(response.content);
      return JSON.parse(content) as Phase1Analysis;
    } catch (error) {
      console.error('Phase 1 analysis failed:', error);
      throw new Error('Failed to complete Phase 1 analysis');
    }
  }

  /**
   * Phase 2: Generate core role objectives based on confirmed Phase 1 data
   * Generates Step 4 of the shared analysis workflow
   */
  async analyzePhase2(phase1Data: Phase1Analysis, transcriptText: string): Promise<Phase2Analysis> {
    const prompt = `You are an expert business strategist creating role objectives for a virtual assistant.
Based on the confirmed business information and challenges, generate 4 specific role objective priorities.

CONFIRMED BUSINESS CONTEXT:
Industry: ${phase1Data.businessIntelligence.industryType?.join(', ') || 'Not specified'}
Business: ${phase1Data.businessIntelligence.businessDescription || 'Not specified'}
Values: ${phase1Data.businessIntelligence.coreCompanyValues?.join(', ') || 'Not specified'}
Client Types: ${phase1Data.businessIntelligence.primaryClientTypes?.join(', ') || 'Not specified'}

TOP CHALLENGES:
${phase1Data.goalsAndChallenges.currentChallenges?.map(c => 
  `- ${c.challenge} (${c.impact} impact, ${c.category})`
).join('\n') || 'No challenges specified'}

12-MONTH GOALS:
${phase1Data.goalsAndChallenges.twelveMonthGoals?.map(g => 
  `- ${g.goal} (${g.priority} priority)`
).join('\n') || 'No goals specified'}

ORIGINAL TRANSCRIPT FOR CONTEXT:
${transcriptText}

Generate EXACTLY 4 priority areas with specific responsibilities and measurable success metrics.
One priority MUST be "Systems/Processes" and the other 3 should directly address the identified challenges and goals.

Each priority should have:
- 3-4 specific, actionable responsibilities
- 3-4 measurable success metrics (with numbers where possible)

Return ONLY valid JSON in this structure:
{
  "coreRoleObjectives": [
    {
      "keyPriority": "Customer/Sales",
      "coreResponsibilities": [
        "Respond to all customer inquiries within 4 hours",
        "Follow up on quotes within 48 hours",
        "Schedule appointments and manage calendar",
        "Maintain CRM with updated customer information"
      ],
      "successMetrics": [
        "90% of inquiries answered within 4-hour SLA",
        "50% increase in quote-to-job conversion rate",
        "Zero missed appointments due to scheduling errors",
        "100% of customer interactions logged in CRM"
      ]
    },
    {
      "keyPriority": "Systems/Processes",
      "coreResponsibilities": [
        "Document SOPs in knowledge base weekly",
        "Update process documentation monthly",
        "Create checklists and templates",
        "Review and improve workflows quarterly"
      ],
      "successMetrics": [
        "All core processes documented with current SOPs",
        "New staff operational within 2 weeks using documentation",
        "30% reduction in process-related errors",
        "Quarterly process improvement recommendations implemented"
      ]
    }
  ]
}`;

    try {
      const response = await aiProvider.getCompletion({
        prompt,
        maxTokens: 2500,
        temperature: 0.3,
        responseFormat: 'json'
      });

      const content = this.cleanJsonResponse(response.content);
      return JSON.parse(content) as Phase2Analysis;
    } catch (error) {
      console.error('Phase 2 analysis failed:', error);
      throw new Error('Failed to generate core objectives');
    }
  }

  /**
   * Phase 3: Generate key tasks based on confirmed objectives
   * Generates Step 5 of the shared analysis workflow
   */
  async analyzePhase3(
    phase1Data: Phase1Analysis,
    phase2Data: Phase2Analysis,
    transcriptText: string
  ): Promise<Phase3Analysis> {
    const prompt = `You are an expert task analyst creating actionable tasks for a virtual assistant.
Based on the confirmed objectives, generate 10-12 specific, actionable tasks with delegation readiness scores.

BUSINESS CONTEXT:
Industry: ${phase1Data.businessIntelligence.industryType?.join(', ') || 'Not specified'}
Current Tools: ${phase1Data.businessIntelligence.currentSoftwareTools?.join(', ') || 'Not specified'}
Client Types: ${phase1Data.businessIntelligence.primaryClientTypes?.join(', ') || 'Not specified'}

KEY CHALLENGES:
${phase1Data.goalsAndChallenges.currentChallenges?.slice(0, 3).map(c => 
  `- ${c.challenge} (${c.impact} impact)`
).join('\n') || 'No challenges specified'}

CONFIRMED ROLE OBJECTIVES:
${phase2Data.coreRoleObjectives.map(obj => 
  `${obj.keyPriority}:
  Responsibilities: ${obj.coreResponsibilities.slice(0, 3).join('; ')}
  Success Metrics: ${obj.successMetrics.slice(0, 3).join('; ')}`
).join('\n\n')}

TASK GENERATION RULES:
1. Create VERY SPECIFIC, actionable tasks that can be immediately delegated
2. Each title should be a clear action phrase (e.g., "Daily Client Email Response Management", "Loop Project Schedule Updates", "Invoice Processing Through Loop")
3. Descriptions should use format: "Implement: [specific action]. Part of [Objective name] objectives."
4. Impact Rating (1-10): How much does this move the business forward? (8-9 for critical client-facing, 7-8 for important operations, 5-7 for support tasks)
5. Effort Rating (1-10): How difficult is this? (2-4 for routine tasks, 5-7 for complex coordination, 8-10 for strategic work)
6. Estimated Hours: WEEKLY hours required (typically 4-10 hours per task)
7. Priority: "high" for client-facing and revenue-impacting, "medium" for operational efficiency, "low" for nice-to-have
8. Include specific tools mentioned in transcript when relevant (Missive, Loop, Xero, etc.)

IMPORTANT: Generate tasks that match these exact patterns:
- "Daily Client Email Response Management" (NOT "Manage emails")
- "Loop Project Schedule Updates" (NOT "Update schedules")
- "Invoice Processing Through Loop" (NOT "Process invoices")
- "SOP Documentation Creation" (NOT "Create documentation")
- "Loop-Xero Integration Management" (NOT "Manage integrations")

Each task MUST be specific enough that a VA could start tomorrow without additional clarification.

Return ONLY valid JSON with exactly this structure:
{
  "keyTasks": [
    {
      "title": "Daily Client Email Response Management",
      "description": "Implement: respond to client inquiries via email/Missive within 2 hours daily. Part of Communication objectives.",
      "impactRating": 8,
      "effortRating": 3,
      "estimatedHours": 8,
      "priority": "high"
    },
    {
      "title": "Loop Project Schedule Updates",
      "description": "Implement: send project status updates through Loop weekly. Part of Communication objectives.",
      "impactRating": 7,
      "effortRating": 3,
      "estimatedHours": 5,
      "priority": "high"
    },
    {
      "title": "Invoice Processing Through Loop",
      "description": "Implement: process and track all invoices in Loop with weekly reconciliation. Part of Financial Management objectives.",
      "impactRating": 9,
      "effortRating": 4,
      "estimatedHours": 6,
      "priority": "high"
    },
    {
      "title": "SOP Documentation Creation",
      "description": "Implement: create and maintain standard operating procedures for all key processes. Part of Operational Excellence objectives.",
      "impactRating": 7,
      "effortRating": 6,
      "estimatedHours": 10,
      "priority": "medium"
    },
    {
      "title": "Loop-Xero Integration Management",
      "description": "Implement: manage data sync between Loop and Xero accounting system. Part of Systems Integration objectives.",
      "impactRating": 8,
      "effortRating": 5,
      "estimatedHours": 4,
      "priority": "high"
    }
  ]
}`;

    try {
      const response = await aiProvider.getCompletion({
        prompt,
        maxTokens: 3000,
        temperature: 0.3,
        responseFormat: 'json'
      });

      const content = this.cleanJsonResponse(response.content);
      const result = JSON.parse(content) as Phase3Analysis;
      
      // Calculate delegation scores if not provided
      result.keyTasks = result.keyTasks.map(task => ({
        ...task,
        delegationScore: task.delegationScore ?? (task.impactRating - task.effortRating)
      }));
      
      return result;
    } catch (error) {
      console.error('Phase 3 analysis failed:', error);
      throw new Error('Failed to generate key tasks');
    }
  }

  /**
   * Clean JSON response from AI
   */
  private cleanJsonResponse(content: string): string {
    let jsonText = content;
    
    // Remove code block markers
    if (jsonText.includes('```json')) {
      jsonText = jsonText.replace(/```json\s*/g, '').replace(/```\s*$/g, '');
    } else if (jsonText.includes('```')) {
      jsonText = jsonText.replace(/```\s*/g, '');
    }
    
    // Trim whitespace
    jsonText = jsonText.trim();
    
    // Fix common JSON issues
    jsonText = jsonText.replace(/,(\s*[}\]])/g, '$1');
    
    return jsonText;
  }
}

export const progressiveAnalysisService = new ProgressiveAnalysisService();