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
Based on the confirmed objectives, generate 8-12 specific tasks with delegation readiness scores.

BUSINESS CONTEXT:
Industry: ${phase1Data.businessIntelligence.industryType?.join(', ') || 'Not specified'}
Current Tools: ${phase1Data.businessIntelligence.currentSoftwareTools?.join(', ') || 'Not specified'}

KEY CHALLENGES:
${phase1Data.goalsAndChallenges.currentChallenges?.slice(0, 3).map(c => 
  `- ${c.challenge} (${c.impact} impact)`
).join('\n') || 'No challenges specified'}

CONFIRMED ROLE OBJECTIVES:
${phase2Data.coreRoleObjectives.map(obj => 
  `${obj.keyPriority}:
  Responsibilities: ${obj.coreResponsibilities.slice(0, 2).join('; ')}
  Success Metrics: ${obj.successMetrics.slice(0, 2).join('; ')}`
).join('\n\n')}

TASK GENERATION RULES:
1. Each task must support one or more objectives
2. Rate impact (1-10): How much does this move the business forward?
3. Rate effort (1-10): How difficult/time-consuming is this task?
4. Estimate weekly hours required
5. High impact + low effort = excellent delegation candidate (high delegation score)
6. Consider the business's current tools and processes

Generate 8-12 specific, actionable tasks that:
- Directly support the objectives
- Can be delegated to a VA
- Have clear outcomes
- Are appropriately sized (not too broad or narrow)

Return ONLY valid JSON in this structure:
{
  "keyTasks": [
    {
      "title": "Manage customer inquiry inbox",
      "description": "Monitor and respond to all customer emails within 4-hour SLA",
      "impactRating": 9,
      "effortRating": 4,
      "estimatedHours": 10,
      "priority": "high",
      "delegationScore": 5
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
   * Generate Key Tasks directly from confirmed Core Role Objectives
   * Used by the progressive workflow when objectives are approved
   */
  async analyzeKeyTasks(coreObjectives: any[], transcriptText: string): Promise<any> {
    // Transform objectives to the format expected by analyzePhase3
    const phase2Data: Phase2Analysis = {
      coreRoleObjectives: coreObjectives.map(obj => {
        const fullObj = obj.fullObjective || obj;
        return {
          keyPriority: fullObj.keyPriority || obj.text?.split(':')[0] || 'General',
          coreResponsibilities: fullObj.coreResponsibilities || [],
          successMetrics: fullObj.successMetrics || []
        };
      })
    };

    // Create minimal phase1Data for context
    const phase1Data: Phase1Analysis = {
      personalProfile: {
        fullName: '',
        passions: [],
        personalityTraits: [],
        techComfortLevel: 'intermediate',
        freeTimeActivities: [],
        currentReading: [],
        confidenceScore: 75
      },
      businessIntelligence: {
        website: '',
        industryType: [],
        businessDescription: '',
        primaryClientTypes: [],
        coreCompanyValues: [],
        currentSoftwareTools: [],
        socialMediaPresence: {},
        confidenceScore: 75
      },
      goalsAndChallenges: {
        currentChallenges: [],
        twelveMonthGoals: [],
        timeAllocation: {},
        teamStructure: {},
        busySeasonImpact: {},
        confidenceScore: 75
      }
    };

    // Use the existing analyzePhase3 method
    try {
      const result = await this.analyzePhase3(phase1Data, phase2Data, transcriptText);
      return result;
    } catch (error) {
      console.error('Failed to generate key tasks:', error);
      // Return default structure if analysis fails
      return {
        keyTasks: [
          {
            taskName: 'Set up communication response system',
            description: 'Create templates and processes for handling client communications',
            priority: 'high',
            estimatedHours: 4,
            impact: 'high',
            effort: 'medium',
            delegationScore: 9,
            dependencies: []
          }
        ]
      };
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