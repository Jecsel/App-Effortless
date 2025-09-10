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
  missingInformation: string[];
}

export interface Phase2Analysis {
  coreRoleObjectives: {
    objectives: Array<{
      objective: string;
      measurableMetric: string;
      timeline: string;
      dependencies: string[];
      priority: 'high' | 'medium' | 'low';
    }>;
    confidenceScore: number;
    keyQuotes: string[];
  };
}

export interface Phase3Analysis {
  keyTasks: {
    tasks: Array<{
      title: string;
      description: string;
      impactRating: number; // 1-10
      effortRating: number; // 1-10
      estimatedHours: number;
      priority: 'high' | 'medium' | 'low';
      delegationRecommendation: string;
    }>;
    confidenceScore: number;
    totalWeeklyHours: number;
  };
}

class ProgressiveAnalysisService {
  /**
   * Phase 1: Analyze transcript for personal, business, and challenge information
   */
  async analyzePhase1(transcriptText: string, meetingTitle: string): Promise<Phase1Analysis> {
    const prompt = `You are an expert business analyst specializing in virtual assistant strategy sessions. 
Analyze this meeting transcript to extract foundational information in three categories.

Meeting: ${meetingTitle}

ANALYSIS INSTRUCTIONS:
1. Extract information that is explicitly mentioned or can be reasonably inferred
2. Use confidence scoring: 90-100% for explicit, 70-89% for implied, 50-69% for reasonable assumptions
3. Include direct quotes to support findings
4. Focus on understanding the person, their business, and their challenges

Transcript:
${transcriptText}

Extract the following structured information:

PERSONAL PROFILE (Step 1):
- Full name of the main client/prospect
- Passions and interests mentioned
- Personality traits (communication style, decision-making)
- Technology comfort level (beginner/intermediate/advanced/expert)
- Free time activities and hobbies
- Current reading or learning interests

BUSINESS INTELLIGENCE (Step 2):
- Industry type and business category
- Business description/overview
- Primary client types and target market
- Core company values and culture
- How long the business has been running
- Current software tools and systems
- Website URL if mentioned
- Social media presence

GOALS AND CHALLENGES (Step 3):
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
  "overallConfidence": 80,
  "missingInformation": ["Specific revenue figures", "Team size details"]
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
   */
  async analyzePhase2(phase1Data: Phase1Analysis, transcriptText: string): Promise<Phase2Analysis> {
    const prompt = `You are an expert business strategist creating SMART objectives for a virtual assistant role.
Based on the confirmed business information and challenges, generate specific role objectives.

CONFIRMED BUSINESS CONTEXT:
${JSON.stringify(phase1Data, null, 2)}

ORIGINAL TRANSCRIPT FOR REFERENCE:
${transcriptText}

OBJECTIVE GENERATION RULES:
1. Each objective must be SMART (Specific, Measurable, Achievable, Relevant, Time-bound)
2. Objectives must directly address the identified challenges
3. Include clear metrics and timelines
4. Consider dependencies and prerequisites
5. Prioritize based on business impact

Generate 4-6 core role objectives that:
- Address the top challenges identified
- Align with the 12-month goals
- Match the business's technical capabilities
- Respect the company values and culture

Return ONLY valid JSON in this structure:
{
  "coreRoleObjectives": {
    "objectives": [
      {
        "objective": "Streamline customer communication and response process",
        "measurableMetric": "Respond to all inquiries within 4 hours, achieve 95% customer satisfaction",
        "timeline": "Within 30 days",
        "dependencies": ["CRM access", "Email templates", "Training on products/services"],
        "priority": "high"
      }
    ],
    "confidenceScore": 90,
    "keyQuotes": ["Quotes from transcript supporting these objectives"]
  }
}`;

    try {
      const response = await aiProvider.getCompletion({
        prompt,
        maxTokens: 2000,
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
   */
  async analyzePhase3(
    phase1Data: Phase1Analysis,
    phase2Data: Phase2Analysis,
    transcriptText: string
  ): Promise<Phase3Analysis> {
    const prompt = `You are an expert task analyst creating actionable tasks for a virtual assistant.
Based on the confirmed objectives, generate specific tasks with delegation readiness scores.

CONFIRMED CONTEXT:
Business Information:
${JSON.stringify(phase1Data.businessIntelligence, null, 2)}

Challenges:
${JSON.stringify(phase1Data.goalsAndChallenges.currentChallenges, null, 2)}

CONFIRMED OBJECTIVES:
${JSON.stringify(phase2Data.coreRoleObjectives.objectives, null, 2)}

TASK GENERATION RULES:
1. Each task must support one or more objectives
2. Rate impact (1-10): How much does this move the business forward?
3. Rate effort (1-10): How difficult/time-consuming is this task?
4. Estimate weekly hours required
5. High impact + low effort = excellent delegation candidate
6. Consider the business's current tools and processes

Generate 8-12 specific, actionable tasks that:
- Directly support the objectives
- Can be delegated to a VA
- Have clear outcomes
- Are appropriately sized (not too broad or narrow)

Return ONLY valid JSON in this structure:
{
  "keyTasks": {
    "tasks": [
      {
        "title": "Manage customer inquiry inbox",
        "description": "Monitor and respond to all customer emails within 4-hour SLA",
        "impactRating": 9,
        "effortRating": 4,
        "estimatedHours": 10,
        "priority": "high",
        "delegationRecommendation": "Excellent to delegate - high impact, moderate effort"
      }
    ],
    "confidenceScore": 85,
    "totalWeeklyHours": 35
  }
}`;

    try {
      const response = await aiProvider.getCompletion({
        prompt,
        maxTokens: 2500,
        temperature: 0.3,
        responseFormat: 'json'
      });

      const content = this.cleanJsonResponse(response.content);
      return JSON.parse(content) as Phase3Analysis;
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