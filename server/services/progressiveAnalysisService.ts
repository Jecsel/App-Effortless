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
  // Step 4: Core Role Objectives with Recruitment Intelligence
  coreRoleObjectives: Array<{
    keyPriority: string;
    title?: string; // Role title for this outcome
    // A. Role Justification
    justification?: {
      transcriptEvidence: string[];
      businessImpact: string;
      currentGap: string;
      roiPotential: string;
    };
    // B. Recruitment Challenges
    recruitmentChallenges?: {
      marketAvailability: string;
      skillRequirements: string[];
      experienceLevel: string;
      compensationRange: string;
      competitionFactors: string;
      trainingTimeline: string;
    };
    // C. Role Structure Analysis
    roleStructure?: {
      workloadAssessment: string;
      skillDiversity: string;
      growthTrajectory: string;
      budgetConsideration: string;
      recommendation: 'SINGLE ROLE' | 'SPLIT INTO 2-3 ROLES' | 'PHASED APPROACH';
      splitDetails?: string;
    };
    // D. Core Responsibilities (existing)
    coreResponsibilities: string[];
    // E. Success Metrics (existing)
    successMetrics: string[];
    // F. Full objective text (for new format)
    fullObjective?: any;
  }>;
  // Additional Recruitment Strategy Summary
  recruitmentStrategy?: {
    hiringPriority: Array<{role: number; reason: string}>;
    overallChallenges: {
      biggestChallenge: string;
      marketConditions: string;
      totalBudget: string;
      timelineExpectation: string;
    };
    structureRecommendations: {
      immediateNeeds: string[];
      combinableRoles: string[];
      futureSplitPoints: Record<string, string>;
    };
  };
  // New comprehensive recruitment intelligence fields
  recruitmentIntelligence?: {
    reasoningQuotes: string[];
    recruitmentChallenges: Array<{
      challenge: string;
      description: string;
    }>;
    splitRecommendation: string;
    candidateProfile: {
      mustHaves: string[];
      niceToHaves: string[];
    };
  };
  // Metadata about the analysis
  analysisPrompt?: string;
  aiModel?: string;
  aiProvider?: string;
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
  coreOutcomes: Array<{
    outcomeName: string;
    successExplanation: string;
    tasks: Array<{
      title: string;
      description: string;
      estimatedHours: number;
      impactRating: number;
      effortRating: number;
      priority: 'high' | 'medium' | 'low';
    }>;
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
   * Parse comprehensive recruitment analysis format
   */
  private parseRecruitmentAnalysisFormat(content: string): Phase2Analysis | null {
    console.log('[APP.EVA] Attempting to parse comprehensive recruitment analysis format');
    
    try {
      // Initialize the result structure with recruitmentIntelligence defined
      const recruitmentIntelligence = {
        reasoningQuotes: [] as string[],
        recruitmentChallenges: [] as Array<{ challenge: string; description: string }>,
        splitRecommendation: '',
        candidateProfile: {
          mustHaves: [] as string[],
          niceToHaves: [] as string[]
        }
      };
      
      const result: Phase2Analysis = {
        coreRoleObjectives: [],
        recruitmentIntelligence
      };

      // Extract "Why These Core Role Outcomes Were Suggested" section with quotes
      const whyMatch = content.match(/Why These Core Role Outcomes Were Suggested[\s\S]*?(?=(?:Recruitment Challenges|$))/i);
      if (whyMatch) {
        const quotesSection = whyMatch[0];
        // Extract quotes - look for lines starting with quotes or bullets
        const quotes = quotesSection.match(/[""].*?[""]|(?:^|\n)\s*[-•]\s*".*?"/gm) || [];
        recruitmentIntelligence.reasoningQuotes = quotes.map(q => 
          q.replace(/^[\s-•"]+|["]+$/g, '').trim()
        ).filter(q => q.length > 10);
        console.log(`[APP.EVA] Extracted ${recruitmentIntelligence.reasoningQuotes.length} reasoning quotes`);
      }

      // Extract "Recruitment Challenges" section
      const challengesMatch = content.match(/Recruitment Challenges[\s\S]*?(?=(?:Should This Be Split|$))/i);
      if (challengesMatch) {
        const challengesSection = challengesMatch[0];
        // Extract challenge items
        const challenges = challengesSection.match(/(?:^|\n)\s*[-•]?\s*([A-Z][^:]+):\s*([^\n]+(?:\n(?!\s*[-•])[^\n]+)*)/gm) || [];
        recruitmentIntelligence.recruitmentChallenges = challenges.map(c => {
          const parts = c.trim().match(/([^:]+):\s*([\s\S]+)/);
          if (parts) {
            return {
              challenge: parts[1].replace(/^[-•]\s*/, '').trim(),
              description: parts[2].trim()
            };
          }
          return { challenge: c.trim(), description: '' };
        }).filter(c => c.challenge.length > 0);
        console.log(`[APP.EVA] Extracted ${recruitmentIntelligence.recruitmentChallenges.length} recruitment challenges`);
      }

      // Extract "Should This Be Split or One Talent?" section
      const splitMatch = content.match(/Should This Be Split[\s\S]*?(?=(?:Core Role Outcomes|Outcome 1:|$))/i);
      if (splitMatch) {
        recruitmentIntelligence.splitRecommendation = splitMatch[0]
          .replace(/Should This Be Split.*?\?/i, '')
          .trim();
        console.log(`[APP.EVA] Extracted split recommendation: ${recruitmentIntelligence.splitRecommendation.substring(0, 50)}...`);
      }

      // Extract "Ideal Candidate Profile" if present
      const candidateMatch = content.match(/Ideal Candidate Profile[\s\S]*?(?=(?:Prompt|$))/i);
      if (candidateMatch) {
        const candidateSection = candidateMatch[0];
        
        // Extract Must-Haves
        const mustHavesMatch = candidateSection.match(/Must-Haves?:[\s\S]*?(?=(?:Nice-to-Haves?|$))/i);
        if (mustHavesMatch) {
          const mustHaves = mustHavesMatch[0].match(/(?:^|\n)\s*[-•]\s*([^\n]+)/gm) || [];
          recruitmentIntelligence.candidateProfile.mustHaves = mustHaves.map(h => 
            h.replace(/^[\s-•]+/, '').trim()
          ).filter(h => h.length > 0);
        }
        
        // Extract Nice-to-Haves
        const niceToHavesMatch = candidateSection.match(/Nice-to-Haves?:[\s\S]*/i);
        if (niceToHavesMatch) {
          const niceToHaves = niceToHavesMatch[0].match(/(?:^|\n)\s*[-•]\s*([^\n]+)/gm) || [];
          recruitmentIntelligence.candidateProfile.niceToHaves = niceToHaves.map(h => 
            h.replace(/^[\s-•]+/, '').trim()
          ).filter(h => h.length > 0);
        }
      }

      // Extract Core Role Outcomes/Objectives
      // Pattern to match "Outcome 1:" or "Outcome 1: Title"
      const outcomePattern = /Outcome\s*(\d+)(?:\s*:\s*([^\n]+))?[\s\S]*?(?=Outcome\s*\d+|Ideal Candidate|$)/gi;
      let outcomeMatch;
      
      while ((outcomeMatch = outcomePattern.exec(content)) !== null) {
        const outcomeNumber = outcomeMatch[1];
        const outcomeTitle = outcomeMatch[2] ? outcomeMatch[2].trim() : `Outcome ${outcomeNumber}`;
        const outcomeContent = outcomeMatch[0];
        
        // Extract success metrics
        const metricsPattern = /Success (?:Metric|metrics)\s*\d+[:.]?\s*([^\n]+)/gi;
        const metrics = [];
        let metricMatch;
        
        while ((metricMatch = metricsPattern.exec(outcomeContent)) !== null) {
          const metric = metricMatch[1].trim();
          if (metric && !metric.toLowerCase().includes('success metric')) {
            metrics.push(metric);
          }
        }

        // Try to extract core responsibilities from the outcome description or title
        const responsibilities: string[] = [];
        
        // Look for bullet points or numbered lists within the outcome
        const bulletPoints = outcomeContent.match(/(?:^|\n)\s*[-•]\s*([^\n]+)/gm) || [];
        bulletPoints.forEach(point => {
          const cleaned = point.replace(/^[\s-•]+/, '').trim();
          if (cleaned && !cleaned.toLowerCase().includes('success metric')) {
            responsibilities.push(cleaned);
          }
        });

        // If no responsibilities found, create them from the title and metrics
        if (responsibilities.length === 0 && outcomeTitle) {
          // Generate responsibilities based on the outcome title
          const baseResponsibility = outcomeTitle.replace(/[:\.]$/, '');
          responsibilities.push(baseResponsibility);
          
          // Add derived responsibilities from metrics
          metrics.slice(0, 3).forEach(metric => {
            const responsibility = metric
              .replace(/^\d+%/, 'Achieve')
              .replace(/^100%/, 'Ensure all')
              .replace(/^Zero/, 'Eliminate')
              .replace(/within \d+ hours?/i, 'promptly')
              .replace(/by \w+day \d+[ap]m/i, 'on schedule');
            if (!responsibilities.includes(responsibility)) {
              responsibilities.push(responsibility);
            }
          });
        }

        // Map to a priority category
        let keyPriority = outcomeTitle;
        if (outcomeTitle.toLowerCase().includes('communication') || outcomeTitle.toLowerCase().includes('client')) {
          keyPriority = 'Communication & Client Management';
        } else if (outcomeTitle.toLowerCase().includes('financial') || outcomeTitle.toLowerCase().includes('bookkeep')) {
          keyPriority = 'Financial Operations & Bookkeeping';
        } else if (outcomeTitle.toLowerCase().includes('operation') || outcomeTitle.toLowerCase().includes('compliance')) {
          keyPriority = 'Operations & Compliance Management';
        } else if (outcomeTitle.toLowerCase().includes('system') || outcomeTitle.toLowerCase().includes('process')) {
          keyPriority = 'Systems & Process Documentation';
        }

        result.coreRoleObjectives.push({
          keyPriority,
          title: outcomeTitle,
          coreResponsibilities: responsibilities.slice(0, 5),
          successMetrics: metrics.slice(0, 4),
          fullObjective: {
            originalText: outcomeContent,
            outcomeNumber: parseInt(outcomeNumber)
          }
        });
        
        console.log(`[APP.EVA] Parsed Outcome ${outcomeNumber}: ${outcomeTitle} with ${metrics.length} metrics`);
      }

      // If we successfully parsed some objectives, return the result
      if (result.coreRoleObjectives.length > 0) {
        console.log(`[APP.EVA] Successfully parsed ${result.coreRoleObjectives.length} objectives from comprehensive format`);
        return result;
      }

      console.log('[APP.EVA] No outcomes found in comprehensive format');
      return null;
    } catch (error) {
      console.error('[APP.EVA] Error parsing recruitment analysis format:', error);
      return null;
    }
  }

  /**
   * Phase 2: Generate core role objectives based on confirmed Phase 1 data
   * Generates Step 4 of the shared analysis workflow
   */
  async analyzePhase2(phase1Data: Phase1Analysis, transcriptText: string): Promise<Phase2Analysis> {
    // Import the services we need
    const { configService } = await import('./configService');
    const { promptService } = await import('./promptService');
    
    let prompt = '';
    
    // Check if we should use database prompts
    const useHardcoded = await configService.useHardcodedPrompts();
    
    if (!useHardcoded) {
      // Try to get prompt from database
      console.log('Attempting to use database prompt for core role objectives in progressive analysis');
      
      const variables = {
        transcript: transcriptText,
        transcriptText: transcriptText, // Support both variable names
        formData: JSON.stringify(phase1Data), // Add form data for comprehensive prompts
        industry: phase1Data.businessIntelligence.industryType?.join(', ') || 'Not specified',
        businessDescription: phase1Data.businessIntelligence.businessDescription || 'Not specified',
        values: phase1Data.businessIntelligence.coreCompanyValues?.join(', ') || 'Not specified',
        clientTypes: phase1Data.businessIntelligence.primaryClientTypes?.join(', ') || 'Not specified',
        challenges: phase1Data.goalsAndChallenges.currentChallenges?.map(c => 
          `- ${c.challenge} (${c.impact} impact, ${c.category})`
        ).join('\n') || 'No challenges specified',
        goals: phase1Data.goalsAndChallenges.twelveMonthGoals?.map(g => 
          `- ${g.goal} (${g.priority} priority)`
        ).join('\n') || 'No goals specified'
      };
      
      const dbPrompt = await promptService.getPromptWithVariables('core_role_objectives', variables);
      
      if (dbPrompt) {
        console.log('Using database prompt for core role objectives');
        prompt = dbPrompt;
      } else {
        console.log('Database prompt not found, using fallback prompt');
      }
    }
    
    // If no database prompt, use hardcoded
    if (!prompt) {
      prompt = `You are an expert business strategist creating role objectives for a virtual assistant.
Based on the confirmed business information and challenges, generate the core role outcome priorities.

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

Generate EXACTLY 4 Key Priorities/Outcomes with the following MANDATORY categories:

1. Communication: Timely responses to inquiries, keeping clients informed, qualifying leads, providing quotes.
2. Bookkeeping: Matching invoices to jobs, generating invoices, ensuring timely payments.
3. Operations/Compliance: Organizing documents, scheduling jobs, maintaining compliance records.
4. Systems/Processes: Documenting and updating SOPs for all tasks.

Each priority should have:
- EXACTLY 5 specific, actionable responsibilities that align with the category
- EXACTLY 5 measurable success metrics that demonstrate clear outcomes

Success metrics should follow these examples:
- Clients not asking for job status updates and no delays in responses
- Accurate job costing and reporting
- Passing random audits on job requirement checklists
- All core processes documented with step-by-step guides`;
    }
    
    prompt += `

Return ONLY valid JSON in this structure:
{
  "coreRoleObjectives": [
    {
      "keyPriority": "Communication",
      "coreResponsibilities": [
        "Respond to all customer inquiries within 4 hours during business days",
        "Follow up on quotes within 48 hours of initial request",
        "Keep clients informed with weekly project status updates",
        "Qualify leads through structured discovery calls",
        "Provide accurate and professional quotes using company templates"
      ],
      "successMetrics": [
        "Clients not asking for job status updates and no delays in responses",
        "95% of inquiries answered within 4-hour SLA",
        "50% increase in quote-to-job conversion rate",
        "Zero communication-related complaints from clients",
        "100% of leads properly qualified within 24 hours"
      ]
    },
    {
      "keyPriority": "Bookkeeping",
      "coreResponsibilities": [
        "Match all invoices to completed jobs within 48 hours",
        "Generate accurate invoices using project specifications",
        "Follow up on overdue payments with structured collection process",
        "Reconcile accounts and maintain financial records",
        "Process expense claims and maintain receipt documentation"
      ],
      "successMetrics": [
        "Accurate job costing and reporting with 99% accuracy",
        "Invoice processing time reduced by 60%",
        "Average payment collection time under 30 days",
        "Zero discrepancies in monthly financial reconciliation",
        "100% of expenses properly categorized and documented"
      ]
    },
    {
      "keyPriority": "Operations/Compliance",
      "coreResponsibilities": [
        "Organize and maintain all project documents in digital filing system",
        "Schedule jobs and coordinate with team members and clients",
        "Maintain compliance records and ensure certifications are current",
        "Conduct quality control checks on completed work",
        "Monitor and report on operational metrics and KPIs"
      ],
      "successMetrics": [
        "Passing random audits on job requirement checklists",
        "Zero scheduling conflicts or missed appointments",
        "100% compliance with industry regulations and standards",
        "All project documents filed within 24 hours of completion",
        "Operational efficiency improved by 40% through better coordination"
      ]
    },
    {
      "keyPriority": "Systems/Processes", 
      "coreResponsibilities": [
        "Document all business processes and create digital SOPs library",
        "Update process documentation monthly based on workflow changes",
        "Create checklists and templates for recurring tasks",
        "Review and improve workflows quarterly with team input",
        "Train team members on documented processes and systems"
      ],
      "successMetrics": [
        "All core processes documented with step-by-step guides",
        "New staff operational within 2 weeks using documentation",
        "30% reduction in process-related errors through standardization",
        "Quarterly process improvement recommendations implemented",
        "100% team adoption of standardized processes and procedures"
      ]
    }
  ]
}`;

    try {
      // Determine if we should ask for JSON or text format based on prompt content
      const isComprehensiveFormat = prompt.includes('Why These Core Role Outcomes Were Suggested') || 
                                    prompt.includes('Recruitment Challenges') ||
                                    prompt.includes('Should This Be Split');
      
      const response = await aiProvider.getCompletion({
        prompt,
        maxTokens: isComprehensiveFormat ? 4000 : 2500,
        temperature: 0.3,
        responseFormat: isComprehensiveFormat ? 'text' : 'json'
      });

      const content = response.content;
      let result: Phase2Analysis | null = null;
      
      // First, try parsing as comprehensive recruitment analysis format
      if (isComprehensiveFormat) {
        console.log('[APP.EVA] Response appears to be comprehensive recruitment format, attempting parse...');
        result = this.parseRecruitmentAnalysisFormat(content);
        
        if (result) {
          // Add metadata
          result.analysisPrompt = prompt;
          result.aiModel = 'claude-3-5-sonnet-20241022';
          result.aiProvider = 'Anthropic';
          console.log('[APP.EVA] Successfully parsed comprehensive recruitment analysis format');
        }
      }
      
      // If comprehensive format parsing failed or wasn't attempted, try JSON parsing
      if (!result) {
        const cleanedContent = this.cleanJsonResponse(content);
        
        try {
          const parsed = JSON.parse(cleanedContent);
          result = {
            ...parsed,
            analysisPrompt: prompt,
            aiModel: 'claude-3-5-sonnet-20241022',
            aiProvider: 'Anthropic'
          };
        } catch (parseError) {
          console.error('Failed to parse Phase 2 JSON response:', parseError);
          console.error('Raw response:', content.substring(0, 500));
          
          // Try to recover by extracting JSON from the response
          const jsonMatch = cleanedContent.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            try {
              const parsed = JSON.parse(jsonMatch[0]);
              result = {
                ...parsed,
                analysisPrompt: prompt,
                aiModel: 'claude-3-5-sonnet-20241022',
                aiProvider: 'Anthropic'
              };
              console.log('Successfully recovered JSON from malformed response');
            } catch (recoveryError) {
              console.error('Recovery failed, will try comprehensive format as last resort');
              // Last resort: try comprehensive format parsing even if we weren't expecting it
              result = this.parseRecruitmentAnalysisFormat(content);
              if (result) {
                result.analysisPrompt = prompt;
                result.aiModel = 'claude-3-5-sonnet-20241022';
                result.aiProvider = 'Anthropic';
                console.log('[APP.EVA] Unexpectedly got comprehensive format, but parsed successfully');
              } else {
                // Return fallback objectives structure with metadata
                console.error('All parsing attempts failed, returning fallback objectives');
                return {
                  ...this.getFallbackObjectives(phase1Data),
                  analysisPrompt: prompt,
                  aiModel: 'claude-3-5-sonnet-20241022',
                  aiProvider: 'Anthropic'
                };
              }
            }
          } else {
            console.error('No JSON found in response, returning fallback objectives');
            return {
              ...this.getFallbackObjectives(phase1Data),
              analysisPrompt: prompt,
              aiModel: 'claude-3-5-sonnet-20241022',
              aiProvider: 'Anthropic'
            };
          }
        }
      }
      
      // Check if we have a result
      if (!result) {
        console.error('No result obtained from any parsing method, returning fallback');
        return this.getFallbackObjectives(phase1Data);
      }
      
      // Validate the response has the required structure
      if (!result.coreRoleObjectives || !Array.isArray(result.coreRoleObjectives)) {
        console.error('Invalid objectives structure, returning fallback');
        return this.getFallbackObjectives(phase1Data);
      }
      
      // For comprehensive format, we may not have exactly 4 categories - that's OK
      if (result.recruitmentIntelligence && result.coreRoleObjectives.length > 0) {
        console.log(`[APP.EVA] Comprehensive format with ${result.coreRoleObjectives.length} objectives, skipping category validation`);
        return result;
      }
      
      // For standard format, ensure we have exactly 4 objectives with correct categories
      const requiredCategories = [
        ['Communication', 'Communication & Client Management'],
        ['Bookkeeping', 'Financial Operations & Bookkeeping'],
        ['Operations/Compliance', 'Operations & Compliance Management'],
        ['Systems/Processes', 'Systems & Process Documentation']
      ];
      
      const hasAllCategories = requiredCategories.every(categoryPair => 
        result!.coreRoleObjectives.some(obj => 
          categoryPair.includes(obj.keyPriority)
        )
      );
      
      if (!hasAllCategories || result.coreRoleObjectives.length !== 4) {
        console.error('Missing required objective categories, fixing...');
        result = this.ensureRequiredObjectives(result, phase1Data);
      }
      
      return result;
    } catch (error) {
      console.error('Phase 2 analysis failed:', error);
      console.error('Returning fallback objectives due to error');
      return this.getFallbackObjectives(phase1Data);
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
    const prompt = `You are analyzing a business consultation transcript to extract specific, actionable tasks that can be delegated to a virtual assistant.

PERSONAL CONTEXT:
Name: ${phase1Data.personalProfile?.fullName || 'Not specified'}
Tech Comfort: ${phase1Data.personalProfile?.techComfortLevel || 'Not specified'}
Personality: ${phase1Data.personalProfile?.personalityTraits?.join(', ') || 'Not specified'}

BUSINESS CONTEXT:
Industry: ${phase1Data.businessIntelligence?.industryType?.join(', ') || 'Not specified'}
Business Description: ${phase1Data.businessIntelligence?.businessDescription || 'Not specified'}
Current Tools: ${phase1Data.businessIntelligence?.currentSoftwareTools?.join(', ') || 'Not specified'}
Client Types: ${phase1Data.businessIntelligence?.primaryClientTypes?.join(', ') || 'Not specified'}
Company Values: ${phase1Data.businessIntelligence?.coreCompanyValues?.join(', ') || 'Not specified'}

CHALLENGES CONTEXT:
${phase1Data.goalsAndChallenges?.currentChallenges?.slice(0, 3).map(c => 
  `- ${c.challenge} (${c.impact} impact)`
).join('\n') || 'No challenges specified'}

OBJECTIVES CONTEXT:
${phase2Data.coreRoleObjectives?.map(obj => 
  `${obj.keyPriority}: ${obj.coreResponsibilities?.slice(0, 3).join('; ')}`
).join('\n') || 'No objectives specified'}

TRANSCRIPT TO ANALYZE:
${transcriptText.substring(0, 8000)}

Extract EXACTLY 16 specific tasks mentioned or implied in the conversation. Ensure you provide diverse tasks across these categories:
- Administrative tasks (scheduling, data entry, invoicing, documentation)
- Communication tasks (follow-ups, client updates, email management)
- Research tasks (market research, competitor analysis, vendor research)
- Content tasks (social media, documentation, report writing)
- Process tasks (workflow setup, system management, data processing)
- Operations tasks (quality control, reporting, monitoring)
- Customer service tasks (support, onboarding, feedback management)
- Financial tasks (expense tracking, payment processing, reconciliation)
- Marketing tasks (campaign management, lead generation, analytics)
- Technical tasks (system maintenance, backup management, integrations)

CRITICAL: You must provide exactly 16 tasks. If the transcript doesn't mention enough tasks explicitly, infer logical tasks based on the business context and industry requirements.

For each task, provide COMPREHENSIVE details:

1. title: Clear, action-oriented title using 'Verb + Noun + Tool' format (e.g., "Upload Payroll into Xero")

2. description: A DETAILED 1-2 line description that includes:
   - The primary purpose and business impact of this task
   - Specific responsibilities and activities involved
   - Key deliverables or outcomes expected
   - Tools, systems, or processes that will be used
   - How this task connects to other business operations
   - Any specific requirements, deadlines, or quality standards
   
   Example: "Manage and process all incoming customer quotes through the Simpro system, ensuring accurate data entry and timely follow-up. This involves reviewing quote requests, inputting detailed specifications, calculating pricing based on current rates, and tracking quote status through to approval or rejection. The role requires coordinating with the sales team for clarifications, maintaining the quote pipeline dashboard, and generating weekly reports on quote conversion rates. Success metrics include maintaining 24-hour turnaround times and achieving 98% data accuracy."

3. impactRating: 1-10 scale (how important is this task for business success)
4. effortRating: 1-10 scale (how difficult is this to train someone to do)
5. estimatedHours: Weekly hours needed for this task
6. priority: high|medium|low (based on impact vs effort analysis)

Return JSON with this structure containing EXACTLY 16 tasks:
{
  "keyTasks": [
    {
      "title": "Process Quotes in Simpro",
      "description": "Manage and process all incoming customer quotes through the Simpro system, ensuring accurate data entry and timely follow-up. This involves reviewing quote requests, inputting detailed specifications, calculating pricing based on current rates, and tracking quote status through to approval or rejection. The role requires coordinating with the sales team for clarifications, maintaining the quote pipeline dashboard, and generating weekly reports on quote conversion rates. Success metrics include maintaining 24-hour turnaround times and achieving 98% data accuracy.",
      "impactRating": 8,
      "effortRating": 3,
      "estimatedHours": 5,
      "priority": "high"
    },
    {
      "title": "Manage Email Communications",
      "description": "Handle all customer email communications including inquiries, follow-ups, and support requests through the company's email system or CRM. This involves triaging incoming messages by priority, drafting professional responses using company templates, and ensuring all communications maintain brand voice and tone. The task requires tracking response times, maintaining an organized inbox system, and escalating complex issues to appropriate team members. Performance metrics include maintaining under 2-hour response times during business hours and achieving 95% customer satisfaction ratings.",
      "impactRating": 7,
      "effortRating": 4,
      "estimatedHours": 6,
      "priority": "high"
    }
    // ... continue for exactly 16 total tasks
  ]
}

CRITICAL REQUIREMENTS:
1. Generate EXACTLY 16 tasks - no more, no less
2. Each task description MUST be at least 1-2 lines long with specific details about responsibilities, processes, and expected outcomes
3. Ensure diversity across task categories (administrative, communication, research, content, process, operations, customer service, financial, marketing, technical)
4. Base tasks on transcript content but supplement with industry-standard requirements to reach exactly 16 tasks
5. Do not provide single-line descriptions
6. Weekly hours across all tasks should total approximately 40-48 hours`;

    try {
      const response = await aiProvider.getCompletion({
        prompt,
        maxTokens: 4000,
        temperature: 0.2,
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
   * Generate fallback objectives when AI parsing fails
   */
  private getFallbackObjectives(phase1Data: Phase1Analysis): Phase2Analysis {
    const industry = phase1Data.businessIntelligence?.industryType?.[0] || 'Business';
    
    return {
      coreRoleObjectives: [
        {
          keyPriority: 'Communication',
          title: 'Communication & Client Management',
          justification: {
            transcriptEvidence: ['Client communication challenges identified'],
            businessImpact: 'Improved client satisfaction and retention',
            currentGap: 'No dedicated communication management',
            roiPotential: '30% increase in client retention'
          },
          recruitmentChallenges: {
            marketAvailability: 'Common',
            skillRequirements: ['Customer service', 'Email management', 'CRM systems'],
            experienceLevel: '2-3 years customer service',
            compensationRange: '$35,000-$45,000',
            competitionFactors: 'High demand in service industry',
            trainingTimeline: '2-4 weeks'
          },
          roleStructure: {
            workloadAssessment: '20-25 hours/week',
            skillDiversity: 'Common skill combination',
            growthTrajectory: 'Stable workload expected',
            budgetConsideration: 'Cost-effective single role',
            recommendation: 'SINGLE ROLE',
            splitDetails: undefined
          },
          coreResponsibilities: [
            'Respond to all customer inquiries within 4 hours',
            'Follow up on quotes and proposals',
            'Keep clients informed with regular updates',
            'Manage email inbox and prioritize messages',
            'Schedule and coordinate meetings'
          ],
          successMetrics: [
            'All inquiries answered within SLA',
            'Improved customer satisfaction scores',
            'Zero missed communications',
            'Reduced response time by 50%',
            'Organized communication system implemented'
          ]
        },
        {
          keyPriority: 'Bookkeeping',
          title: 'Financial Operations Specialist',
          justification: {
            transcriptEvidence: ['Invoice processing delays mentioned'],
            businessImpact: 'Improved cash flow and financial accuracy',
            currentGap: 'Manual financial processes causing delays',
            roiPotential: '25% improvement in cash flow'
          },
          recruitmentChallenges: {
            marketAvailability: 'Moderate',
            skillRequirements: ['QuickBooks/Xero', 'Basic accounting', 'Attention to detail'],
            experienceLevel: '3-5 years bookkeeping experience',
            compensationRange: '$40,000-$55,000',
            competitionFactors: 'Requires accounting knowledge',
            trainingTimeline: '3-6 weeks'
          },
          roleStructure: {
            workloadAssessment: '15-20 hours/week',
            skillDiversity: 'Specialized accounting skills',
            growthTrajectory: 'May need support as business grows',
            budgetConsideration: 'Worth investment for accuracy',
            recommendation: 'SINGLE ROLE',
            splitDetails: undefined
          },
          coreResponsibilities: [
            'Match invoices to completed work',
            'Generate and send invoices promptly',
            'Follow up on overdue payments',
            'Maintain accurate financial records',
            'Process and categorize expenses'
          ],
          successMetrics: [
            'Accurate job costing and reporting',
            'Reduced invoice processing time',
            'Improved cash flow management',
            'Zero financial discrepancies',
            'Timely payment collection'
          ]
        },
        {
          keyPriority: 'Operations/Compliance',
          title: 'Operations Coordinator',
          justification: {
            transcriptEvidence: ['Operational inefficiencies identified'],
            businessImpact: 'Streamlined operations and compliance',
            currentGap: 'No systematic operations management',
            roiPotential: '40% efficiency improvement'
          },
          recruitmentChallenges: {
            marketAvailability: 'Moderate',
            skillRequirements: ['Project management', 'Compliance knowledge', 'Documentation'],
            experienceLevel: '3-4 years operations experience',
            compensationRange: '$45,000-$60,000',
            competitionFactors: 'Industry-specific knowledge needed',
            trainingTimeline: '4-8 weeks'
          },
          roleStructure: {
            workloadAssessment: '25-30 hours/week',
            skillDiversity: 'Diverse operational skills needed',
            growthTrajectory: 'Will expand with business growth',
            budgetConsideration: 'Consider splitting in future',
            recommendation: 'SINGLE ROLE',
            splitDetails: undefined
          },
          coreResponsibilities: [
            'Organize and maintain project documentation',
            'Schedule and coordinate work activities',
            'Ensure compliance with regulations',
            'Monitor quality control standards',
            'Track operational metrics'
          ],
          successMetrics: [
            'All documentation properly filed',
            'Zero scheduling conflicts',
            '100% compliance maintained',
            'Improved operational efficiency',
            'Regular reporting established'
          ]
        },
        {
          keyPriority: 'Systems/Processes',
          title: 'Process Improvement Specialist',
          justification: {
            transcriptEvidence: ['Lack of documented processes mentioned'],
            businessImpact: 'Scalable and efficient operations',
            currentGap: 'No standardized processes',
            roiPotential: '35% reduction in errors'
          },
          recruitmentChallenges: {
            marketAvailability: 'Rare',
            skillRequirements: ['Process documentation', 'Training skills', 'Systems thinking'],
            experienceLevel: '4-6 years process improvement',
            compensationRange: '$50,000-$65,000',
            competitionFactors: 'Requires analytical skills',
            trainingTimeline: '6-12 weeks'
          },
          roleStructure: {
            workloadAssessment: '10-15 hours/week initially',
            skillDiversity: 'Specialized improvement skills',
            growthTrajectory: 'Front-loaded then maintenance',
            budgetConsideration: 'Could combine with operations',
            recommendation: 'PHASED APPROACH',
            splitDetails: 'Start combined with operations, split after 6 months'
          },
          coreResponsibilities: [
            'Document all business processes',
            'Create standard operating procedures',
            'Develop templates and checklists',
            'Improve workflows regularly',
            'Train team on new processes'
          ],
          successMetrics: [
            'All processes documented',
            'SOPs created and maintained',
            'Reduced process errors',
            'Team adoption of standards',
            'Continuous improvement culture'
          ]
        }
      ],
      recruitmentStrategy: {
        hiringPriority: [
          {role: 1, reason: 'Communication is immediate need for client satisfaction'},
          {role: 3, reason: 'Operations critical for business efficiency'},
          {role: 2, reason: 'Bookkeeping important but can be phased'},
          {role: 4, reason: 'Process improvement can be combined initially'}
        ],
        overallChallenges: {
          biggestChallenge: 'Finding candidates with industry-specific knowledge',
          marketConditions: 'Competitive market for skilled VAs',
          totalBudget: '$170,000-$225,000 annually for all roles',
          timelineExpectation: '3-6 months to fill all positions'
        },
        structureRecommendations: {
          immediateNeeds: ['Communication role must be separate', 'Operations needs dedicated person'],
          combinableRoles: ['Operations and Process roles could start combined'],
          futureSplitPoints: {'6months': 'Split Operations and Process', '12months': 'Add assistant roles'}
        }
      }
    };
  }

  /**
   * Ensure all required objective categories are present
   */
  private ensureRequiredObjectives(result: Phase2Analysis, phase1Data: Phase1Analysis): Phase2Analysis {
    const requiredCategories = ['Communication', 'Bookkeeping', 'Operations/Compliance', 'Systems/Processes'];
    const existingCategories = result.coreRoleObjectives.map(obj => obj.keyPriority);
    const fallback = this.getFallbackObjectives(phase1Data);
    
    // Add missing categories
    requiredCategories.forEach(category => {
      if (!existingCategories.includes(category)) {
        const fallbackObjective = fallback.coreRoleObjectives.find(obj => obj.keyPriority === category);
        if (fallbackObjective) {
          result.coreRoleObjectives.push(fallbackObjective);
        }
      }
    });
    
    // Ensure we have exactly 4 objectives
    result.coreRoleObjectives = result.coreRoleObjectives.slice(0, 4);
    
    return result;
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
    
    // Remove any non-JSON content before the first {
    const firstBrace = jsonText.indexOf('{');
    if (firstBrace > 0) {
      jsonText = jsonText.substring(firstBrace);
    }
    
    // Remove any non-JSON content after the last }
    const lastBrace = jsonText.lastIndexOf('}');
    if (lastBrace > -1 && lastBrace < jsonText.length - 1) {
      jsonText = jsonText.substring(0, lastBrace + 1);
    }
    
    return jsonText;
  }

  /**
   * Augment tasks to ensure minimum 4 per category
   */
  private augmentTasksForCategory(
    category: any, 
    objectives: string[],
    minTasks: number = 4
  ): any {
    // If we already have enough tasks, return as is
    if (category.tasks && category.tasks.length >= minTasks) {
      return category;
    }

    const existingTasks = category.tasks || [];
    const tasksNeeded = minTasks - existingTasks.length;
    
    console.log(`Augmenting ${category.outcomeName}: has ${existingTasks.length} tasks, need ${tasksNeeded} more`);

    // Define generic task templates per category
    const genericTemplates: Record<string, any[]> = {
      'Communication': [
        {
          title: "Document key decisions and outcomes in shared knowledge base weekly",
          description: "Capture important discussions and decisions for team reference. Creates institutional knowledge and reduces repeat questions.",
          estimatedHours: 1.5,
          impactRating: 7,
          effortRating: 3,
          priority: "medium"
        },
        {
          title: "Maintain internal communication channels and response standards daily",
          description: "Monitor team chat and ensure timely responses to inquiries. Keeps information flowing and prevents bottlenecks.",
          estimatedHours: 1,
          impactRating: 6,
          effortRating: 2,
          priority: "medium"
        },
        {
          title: "Create monthly stakeholder newsletters with key updates",
          description: "Summarize achievements, challenges, and upcoming initiatives. Maintains stakeholder engagement and transparency.",
          estimatedHours: 2,
          impactRating: 7,
          effortRating: 4,
          priority: "low"
        }
      ],
      'Bookkeeping': [
        {
          title: "Review and approve expense reports weekly",
          description: "Verify receipts and business purposes for all expenses. Ensures compliance with policies and accurate records.",
          estimatedHours: 1.5,
          impactRating: 7,
          effortRating: 3,
          priority: "medium"
        },
        {
          title: "Maintain cash flow projections and update monthly",
          description: "Track expected income and expenses for planning purposes. Prevents cash shortages and supports decision making.",
          estimatedHours: 2,
          impactRating: 8,
          effortRating: 4,
          priority: "medium"
        },
        {
          title: "Prepare financial reports for management review quarterly",
          description: "Compile P&L, balance sheet, and key metrics. Provides visibility into financial health and performance.",
          estimatedHours: 3,
          impactRating: 8,
          effortRating: 5,
          priority: "medium"
        }
      ],
      'Operations/Compliance': [
        {
          title: "Track and document operational metrics weekly",
          description: "Measure KPIs and identify trends or issues. Enables data-driven improvements and accountability.",
          estimatedHours: 1.5,
          impactRating: 7,
          effortRating: 3,
          priority: "medium"
        },
        {
          title: "Maintain compliance documentation and audit trails ongoing",
          description: "Keep records current and accessible for reviews. Reduces risk of non-compliance and penalties.",
          estimatedHours: 1,
          impactRating: 8,
          effortRating: 3,
          priority: "high"
        },
        {
          title: "Coordinate with external auditors or regulators as needed",
          description: "Prepare materials and respond to inquiries promptly. Maintains good standing and relationships.",
          estimatedHours: 2,
          impactRating: 7,
          effortRating: 4,
          priority: "medium"
        }
      ],
      'Systems/Processes': [
        {
          title: "Monitor system performance and uptime daily",
          description: "Check dashboards and alerts for issues. Ensures reliability and quick problem resolution.",
          estimatedHours: 0.5,
          impactRating: 8,
          effortRating: 2,
          priority: "high"
        },
        {
          title: "Test and validate process improvements before implementation",
          description: "Run pilots and gather feedback on changes. Reduces risk of disruption and ensures effectiveness.",
          estimatedHours: 2,
          impactRating: 7,
          effortRating: 4,
          priority: "medium"
        },
        {
          title: "Train team members on new tools and processes as needed",
          description: "Create materials and conduct sessions for adoption. Maximizes value from technology investments.",
          estimatedHours: 2,
          impactRating: 7,
          effortRating: 4,
          priority: "medium"
        }
      ]
    };

    // Get the appropriate templates for this category
    const categoryKey = Object.keys(genericTemplates).find(key => 
      category.outcomeName.toLowerCase().includes(key.toLowerCase().split('/')[0])
    ) || 'Communication';

    const templates = genericTemplates[categoryKey];
    const augmentedTasks = [...existingTasks];

    // Add generic tasks until we reach minimum
    for (let i = 0; i < tasksNeeded && i < templates.length; i++) {
      augmentedTasks.push(templates[i]);
    }

    return {
      ...category,
      tasks: augmentedTasks
    };
  }

  /**
   * Generate Key Tasks based solely on Core Role Objectives
   * This is a simplified version that doesn't require Steps 1-3 data
   */
  async generateTasksFromObjectives(
    objectivesData: { coreRoleObjectives: any[] },
    transcriptText: string
  ): Promise<Phase3Analysis> {
    // Handle both old complex format and new simple format
    const objectives = objectivesData.coreRoleObjectives.map((obj, i) => {
      // If it's a simple string
      if (typeof obj === 'string') {
        return `${i + 1}. ${obj}`;
      }
      // If it's the new simple object format with just text
      if (obj.text && typeof obj.text === 'string') {
        return `${i + 1}. ${obj.text}`;
      }
      // Fallback for old complex format
      return `${i + 1}. ${obj.text || obj.keyPriority || JSON.stringify(obj)}`;
    });

    // Default prompt (fallback)
    let prompt = `⚠️ CRITICAL TASK GENERATION REQUIREMENTS ⚠️

You are analyzing Core Role Objectives to generate EXACTLY 4-7 tasks per category.
MINIMUM 4 TASKS PER CATEGORY IS MANDATORY - NO EXCEPTIONS!

CORE ROLE OBJECTIVES:
${objectives.join('\n')}

TRANSCRIPT CONTEXT:
${transcriptText.substring(0, 3000)}...

THE 4 MANDATORY CATEGORIES:
1. COMMUNICATION - Client correspondence, team updates, reporting
2. BOOKKEEPING - Financial tracking, invoicing, payments, records  
3. OPERATIONS/COMPLIANCE - Process management, regulatory, quality control
4. SYSTEMS/PROCESSES - Workflow automation, documentation, tool management

REQUIRED FORMAT - NO TASK NUMBERING:
Each task must start with an action verb. DO NOT use "Task 1:", "Task 2:", etc.

{
  "coreOutcomes": [
    {
      "outcomeName": "Communication",
      "successExplanation": "[Success criteria for communication tasks]",
      "tasks": [
        {
          "title": "Send weekly status reports to stakeholders via email",
          "description": "Compile project progress, milestones, and blockers into comprehensive updates. Ensures alignment and transparency across all stakeholders.",
          "estimatedHours": 2,
          "impactRating": 8,
          "effortRating": 3,
          "priority": "high"
        },
        {
          "title": "Respond to client inquiries within 4 business hours",
          "description": "Monitor and address incoming questions through email and messaging platforms. Maintains client satisfaction and trust.",
          "estimatedHours": 2,
          "impactRating": 9,
          "effortRating": 3,
          "priority": "high"
        },
        {
          "title": "Schedule and facilitate team meetings weekly",
          "description": "Coordinate calendars, prepare agendas, and document action items. Keeps team aligned and productive.",
          "estimatedHours": 1.5,
          "impactRating": 7,
          "effortRating": 2,
          "priority": "medium"
        },
        {
          "title": "Update project documentation in shared drive bi-weekly",
          "description": "Maintain current project status, deliverables, and timelines in central location. Ensures everyone has access to latest information.",
          "estimatedHours": 1,
          "impactRating": 6,
          "effortRating": 2,
          "priority": "medium"
        }
        // ADD 0-3 MORE TASKS SPECIFIC TO THE ROLE (MUST HAVE 4-7 TOTAL)
      ]
    },
    {
      "outcomeName": "Bookkeeping",
      "successExplanation": "[Success criteria for bookkeeping tasks]",
      "tasks": [
        {
          "title": "Process and categorize expenses in accounting software weekly",
          "description": "Review receipts, code transactions, and maintain accurate records. Ensures financial data integrity for reporting.",
          "estimatedHours": 3,
          "impactRating": 9,
          "effortRating": 4,
          "priority": "high"
        },
        {
          "title": "Generate and send invoices on scheduled billing dates",
          "description": "Create detailed invoices with proper line items and payment terms. Maintains consistent cash flow.",
          "estimatedHours": 2,
          "impactRating": 10,
          "effortRating": 3,
          "priority": "high"
        },
        {
          "title": "Reconcile bank statements monthly",
          "description": "Match transactions between bank records and accounting system. Identifies discrepancies early for resolution.",
          "estimatedHours": 2.5,
          "impactRating": 8,
          "effortRating": 4,
          "priority": "high"
        },
        {
          "title": "Track and follow up on outstanding payments bi-weekly",
          "description": "Review aging reports and contact clients about overdue invoices. Improves collection rate and cash position.",
          "estimatedHours": 1.5,
          "impactRating": 8,
          "effortRating": 3,
          "priority": "medium"
        }
        // ADD 0-3 MORE TASKS SPECIFIC TO THE ROLE (MUST HAVE 4-7 TOTAL)
      ]
    },
    {
      "outcomeName": "Operations/Compliance",
      "successExplanation": "[Success criteria for operations tasks]",
      "tasks": [
        {
          "title": "Review and update operational procedures quarterly",
          "description": "Document current processes and identify improvement opportunities. Maintains efficiency and consistency.",
          "estimatedHours": 3,
          "impactRating": 7,
          "effortRating": 5,
          "priority": "medium"
        },
        {
          "title": "Monitor compliance requirements and deadlines monthly",
          "description": "Track regulatory changes and ensure all filings are completed on time. Avoids penalties and maintains good standing.",
          "estimatedHours": 2,
          "impactRating": 9,
          "effortRating": 3,
          "priority": "high"
        },
        {
          "title": "Conduct quality checks on deliverables before submission",
          "description": "Review work products against standards and requirements. Ensures consistent quality and client satisfaction.",
          "estimatedHours": 2,
          "impactRating": 8,
          "effortRating": 3,
          "priority": "high"
        },
        {
          "title": "Maintain vendor relationships and contracts annually",
          "description": "Review service agreements, negotiate terms, and manage renewals. Optimizes costs and service quality.",
          "estimatedHours": 2,
          "impactRating": 6,
          "effortRating": 4,
          "priority": "low"
        }
        // ADD 0-3 MORE TASKS SPECIFIC TO THE ROLE (MUST HAVE 4-7 TOTAL)
      ]
    },
    {
      "outcomeName": "Systems/Processes",
      "successExplanation": "[Success criteria for systems tasks]",
      "tasks": [
        {
          "title": "Automate repetitive workflows using available tools monthly",
          "description": "Identify manual tasks and implement automation solutions. Reduces time spent on routine activities.",
          "estimatedHours": 3,
          "impactRating": 8,
          "effortRating": 6,
          "priority": "medium"
        },
        {
          "title": "Backup critical data and systems weekly",
          "description": "Execute and verify backup procedures for business continuity. Protects against data loss.",
          "estimatedHours": 1,
          "impactRating": 9,
          "effortRating": 2,
          "priority": "high"
        },
        {
          "title": "Update and maintain system documentation as changes occur",
          "description": "Document configurations, processes, and troubleshooting guides. Enables efficient problem resolution.",
          "estimatedHours": 1.5,
          "impactRating": 6,
          "effortRating": 3,
          "priority": "medium"
        },
        {
          "title": "Review and optimize tool usage quarterly",
          "description": "Evaluate current tools for effectiveness and identify gaps or redundancies. Maximizes ROI on technology investments.",
          "estimatedHours": 2,
          "impactRating": 7,
          "effortRating": 4,
          "priority": "low"
        }
        // ADD 0-3 MORE TASKS SPECIFIC TO THE ROLE (MUST HAVE 4-7 TOTAL)
      ]
    }
  ],
  "keyTasks": []
}

EACH TASK MUST HAVE THIS EXACT STRUCTURE:
{
  "title": "[Action Verb] [what] in [tool] [frequency]",
  "description": "[2-3 sentences explaining what this involves and business impact]",
  "estimatedHours": [number],
  "impactRating": [1-10],
  "effortRating": [1-10],
  "priority": "[high/medium/low]"
}

EXAMPLE OF A COMPLETE CATEGORY (DO NOT COPY - CREATE YOUR OWN):
{
  "outcomeName": "Communication",
  "successExplanation": "Streamlined communication processes ensuring timely responses and strong relationships",
  "tasks": [
    {
      "title": "Send weekly project status reports in Monday.com",
      "description": "Compile and distribute status updates with milestones and blockers. Keeps all stakeholders aligned on progress.",
      "estimatedHours": 2,
      "impactRating": 8,
      "effortRating": 3,
      "priority": "high"
    },
    {
      "title": "Manage client email inquiries in Gmail daily",
      "description": "Monitor and respond to emails within 4 hours. Maintains professional response times and satisfaction.",
      "estimatedHours": 1.5,
      "impactRating": 7,
      "effortRating": 3,
      "priority": "high"
    },
    {
      "title": "Schedule team meetings in Calendly weekly",
      "description": "Coordinate schedules and send invites with agendas. Ensures regular team alignment and productivity.",
      "estimatedHours": 1,
      "impactRating": 6,
      "effortRating": 2,
      "priority": "medium"
    },
    {
      "title": "Update CRM contact records in HubSpot bi-weekly",
      "description": "Review and update contact information and interaction notes. Maintains accurate data for relationship management.",
      "estimatedHours": 2,
      "impactRating": 7,
      "effortRating": 4,
      "priority": "medium"
    }
  ]
}

PRE-SUBMISSION CHECKLIST - VERIFY ALL:
✓ Communication has 4-7 COMPLETE tasks (not examples or placeholders)
✓ Bookkeeping has 4-7 COMPLETE tasks 
✓ Operations/Compliance has 4-7 COMPLETE tasks
✓ Systems/Processes has 4-7 COMPLETE tasks
✓ NO task titles start with "Task 1:", "Task 2:", etc.
✓ NO comments or placeholders in the JSON
✓ Total of 16-28 tasks across all categories

⚠️ GENERATE ALL TASKS IN FULL - NO SHORTCUTS OR PLACEHOLDERS!`;

    // Check if we should use database prompts
    const { configService } = await import('./configService');
    const { promptService } = await import('./promptService');
    const useHardcoded = await configService.useHardcodedPrompts();
    
    if (!useHardcoded) {
      // Try to get prompt from database
      console.log('Attempting to use database prompt for key tasks generation');
      
      const variables = {
        objectives: objectives.join('\n'),
        transcriptContext: transcriptText.substring(0, 3000) + '...'
      };
      
      const dbPrompt = await promptService.getPromptWithVariables('key_tasks_generation', variables);
      
      if (dbPrompt) {
        console.log('Using database prompt for key tasks generation');
        prompt = dbPrompt;
      } else {
        console.log('Database prompt not found for key_tasks_generation, using fallback prompt');
      }
    } else {
      console.log('Using hardcoded prompt for key tasks generation (useHardcoded=true)');
    }

    // Retry logic for ensuring minimum tasks
    const maxRetries = 3;
    let lastError: any = null;
    
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        console.log(`Generating key tasks (attempt ${attempt}/${maxRetries})...`);
        
        // Lower temperature progressively for each retry
        const temperature = attempt === 1 ? 0.3 : (attempt === 2 ? 0.1 : 0.0);
        
        const aiResponse = await aiProvider.getCompletion({
          prompt,
          maxTokens: 6000,  // Increased to handle 16-28 tasks with full descriptions
          temperature  // Progressively lower for more deterministic behavior
        });
        const content = aiResponse.content;
        
        console.log('AI Response length:', content.length);
        
        // Immediate validation: Check if response has enough task objects
        const taskMatches = content.match(/"title"\s*:\s*"[^"]+"/g) || [];
        console.log(`Found ${taskMatches.length} task titles in raw response`);
        
        if (taskMatches.length < 16) {
          console.log(`Rejecting response - only ${taskMatches.length} tasks found (need minimum 16)`);
          throw new Error(`AI generated only ${taskMatches.length} tasks, minimum 16 required`);
        }
        
        // Clean and parse JSON
        const jsonText = this.cleanJsonResponse(content);
        const result = JSON.parse(jsonText) as Phase3Analysis;
        
        // Ensure we have the expected structure
        if (!result.keyTasks) {
          result.keyTasks = [];
        }
        if (!result.coreOutcomes) {
          result.coreOutcomes = [];
        }
        
        // Validate and augment tasks to ensure minimum 4 per category
        const requiredCategories = ['Communication', 'Bookkeeping', 'Operations/Compliance', 'Systems/Processes'];
        let needsAugmentation = false;
        let validationMessage = '';
        
        // First, ensure all required categories exist and check if augmentation is needed
        for (const categoryName of requiredCategories) {
          let category = result.coreOutcomes.find(c => 
            c.outcomeName === categoryName || 
            c.outcomeName.toLowerCase().includes(categoryName.toLowerCase().split('/')[0])
          );
          
          if (!category) {
            console.warn(`Missing category: ${categoryName}, will add with generic tasks`);
            // Add missing category
            category = {
              outcomeName: categoryName,
              successExplanation: `Excellence in ${categoryName} drives operational success and efficiency.`,
              tasks: []
            };
            result.coreOutcomes.push(category);
            needsAugmentation = true;
          }
          
          if (!category.tasks || category.tasks.length < 4) {
            const taskCount = category.tasks ? category.tasks.length : 0;
            console.warn(`Category ${categoryName} has only ${taskCount} tasks, will augment to 4`);
            needsAugmentation = true;
          } else {
            console.log(`Category ${categoryName} has ${category.tasks.length} tasks ✓`);
          }
        }
        
        // If any category needs augmentation, apply it
        if (needsAugmentation) {
          console.log('Augmenting categories to ensure minimum 4 tasks each...');
          
          // Augment each category that needs it
          result.coreOutcomes = result.coreOutcomes.map(category => {
            return this.augmentTasksForCategory(category, objectives, 4);
          });
          
          // Verify augmentation worked
          let allValid = true;
          for (const categoryName of requiredCategories) {
            const category = result.coreOutcomes.find(c => 
              c.outcomeName === categoryName || 
              c.outcomeName.toLowerCase().includes(categoryName.toLowerCase().split('/')[0])
            );
            
            if (!category || !category.tasks || category.tasks.length < 4) {
              allValid = false;
              const taskCount = category?.tasks?.length || 0;
              validationMessage += `${categoryName} still has only ${taskCount} tasks after augmentation. `;
            }
          }
          
          if (allValid) {
            console.log('✓ Successfully augmented all categories to have minimum 4 tasks');
            return result;
          } else {
            console.error(`Augmentation failed: ${validationMessage}`);
            // Continue with retry logic
          }
        } else if (attempt === 1) {
          // First attempt succeeded without augmentation
          console.log('✓ All categories have minimum 4 tasks without augmentation');
          return result;
        }
        
        // If we're here, validation failed even after augmentation
        if (validationMessage) {
          console.error(`Validation failed (attempt ${attempt}): ${validationMessage}`);
          lastError = new Error(validationMessage);
          
          // If this was the last attempt, log the raw response for debugging
          if (attempt === maxRetries) {
            console.error('Final attempt failed. Raw AI response:', content.substring(0, 2000) + '...');
          }
          
          // Retry with a stronger prompt on next iteration
          if (attempt < maxRetries) {
            prompt = `❌ PREVIOUS RESPONSE REJECTED: ${validationMessage}

YOU MUST FIX THIS IMMEDIATELY!

` + prompt + `

⚠️ THIS IS ATTEMPT ${attempt + 1} - YOU MUST GENERATE EXACTLY 4-7 TASKS PER CATEGORY!
INCOMPLETE CATEGORIES WILL BE REJECTED AGAIN!`;
            continue;
          }
        }
        
        // Success - all categories have at least 4 tasks
        console.log('Successfully generated key tasks with all categories having 4+ tasks');
        return result;
      } catch (error) {
        console.error(`Error in attempt ${attempt}:`, error);
        lastError = error;
        // Continue to next retry
      }
    }
    
    // All attempts failed, try generating each category individually
    console.error('Bulk generation failed, attempting individual category generation. Last error:', lastError);
    
    try {
      return await this.generateTasksByCategory(objectives, transcriptText);
    } catch (fallbackError) {
      console.error('Individual category generation also failed:', fallbackError);
      console.log('Using hardcoded fallback tasks');
      return this.getFallbackTasks(objectivesData);
    }
  }

  /**
   * Generate tasks for each category individually when bulk generation fails
   */
  private async generateTasksByCategory(
    objectives: string[],
    transcriptText: string
  ): Promise<Phase3Analysis> {
    console.log('Generating tasks by individual category...');
    
    const categories = [
      { name: 'Communication', description: 'Client correspondence, team updates, reporting' },
      { name: 'Bookkeeping', description: 'Financial tracking, invoicing, payments, records' },
      { name: 'Operations/Compliance', description: 'Process management, regulatory, quality control' },
      { name: 'Systems/Processes', description: 'Workflow automation, documentation, tool management' }
    ];
    
    const coreOutcomes: any[] = [];
    const allTasks: any[] = [];
    
    for (const category of categories) {
      console.log(`Generating tasks for category: ${category.name}`);
      
      const categoryPrompt = `Generate EXACTLY 4-7 tasks for the ${category.name} category.

CONTEXT:
Core Objectives: ${objectives.join('\n')}
Category Focus: ${category.description}
Transcript: ${transcriptText.substring(0, 1500)}...

CRITICAL REQUIREMENTS:
- Generate MINIMUM 4 tasks, MAXIMUM 7 tasks
- Each task MUST follow format: "[Action Verb] + [What] + [Tool/System] + [Frequency]"
- Tasks must be specific and actionable

Return ONLY valid JSON in this exact structure:
{
  "outcomeName": "${category.name}",
  "successExplanation": "[Brief explanation of what success looks like for this category]",
  "tasks": [
    {
      "title": "[Action] [what] in [tool] [frequency]",
      "description": "[2-3 sentences about the task and its impact]",
      "estimatedHours": [number],
      "impactRating": [1-10],
      "effortRating": [1-10],
      "priority": "[high/medium/low]"
    },
    {
      "title": "[Action] [what] in [tool] [frequency]",
      "description": "[2-3 sentences]",
      "estimatedHours": [number],
      "impactRating": [1-10],
      "effortRating": [1-10],
      "priority": "[high/medium/low]"
    },
    {
      "title": "[Action] [what] in [tool] [frequency]",
      "description": "[2-3 sentences]",
      "estimatedHours": [number],
      "impactRating": [1-10],
      "effortRating": [1-10],
      "priority": "[high/medium/low]"
    },
    {
      "title": "[Action] [what] in [tool] [frequency]",
      "description": "[2-3 sentences]",
      "estimatedHours": [number],
      "impactRating": [1-10],
      "effortRating": [1-10],
      "priority": "[high/medium/low]"
    }
  ]
}

YOU MUST GENERATE AT LEAST 4 COMPLETE TASKS!`;
      
      try {
        const aiResponse = await aiProvider.getCompletion({
          prompt: categoryPrompt,
          maxTokens: 2000,
          temperature: 0.1  // Very low for consistency
        });
        
        const jsonText = this.cleanJsonResponse(aiResponse.content);
        const categoryResult = JSON.parse(jsonText);
        
        // Validate minimum tasks
        if (!categoryResult.tasks || categoryResult.tasks.length < 4) {
          throw new Error(`Category ${category.name} has only ${categoryResult.tasks?.length || 0} tasks`);
        }
        
        console.log(`Successfully generated ${categoryResult.tasks.length} tasks for ${category.name}`);
        
        coreOutcomes.push(categoryResult);
        allTasks.push(...categoryResult.tasks);
        
      } catch (error) {
        console.error(`Failed to generate tasks for ${category.name}:`, error);
        // Use fallback for this category
        const fallback = this.getFallbackTasks({ coreRoleObjectives: objectives });
        const fallbackCategory = fallback.coreOutcomes.find(c => c.outcomeName === category.name);
        if (fallbackCategory) {
          coreOutcomes.push(fallbackCategory);
          allTasks.push(...fallbackCategory.tasks);
        }
      }
    }
    
    return {
      keyTasks: allTasks,
      coreOutcomes,
      talentWorkHours: "20-30 hours per week initially, adjustable based on workload",
      talentWorkTimezone: "Flexible, with core overlap hours for collaboration"
    };
  }

  /**
   * Generate fallback tasks when AI fails
   */
  private getFallbackTasks(objectivesData: { coreRoleObjectives: any[] }): Phase3Analysis {
    // Create category-specific fallback tasks based on objectives
    const communicationTasks = [
      {
        title: "Send weekly project status updates to clients",
        description: "Compile and send comprehensive weekly updates on project progress, milestones achieved, and upcoming deliverables. This ensures transparent communication and builds client confidence.",
        impactRating: 8,
        effortRating: 4,
        estimatedHours: 2,
        priority: 'high' as const
      },
      {
        title: "Manage and respond to email inquiries daily",
        description: "Monitor inbox, categorize emails by priority, and provide timely responses to client and team inquiries. Maintains professional communication standards.",
        impactRating: 7,
        effortRating: 3,
        estimatedHours: 1.5,
        priority: 'high' as const
      },
      {
        title: "Schedule and coordinate team meetings weekly",
        description: "Organize team meetings, send calendar invites, prepare agendas, and distribute meeting notes. Ensures team alignment and productivity.",
        impactRating: 6,
        effortRating: 3,
        estimatedHours: 1,
        priority: 'medium' as const
      },
      {
        title: "Create and maintain client communication templates",
        description: "Develop standardized templates for common client communications to ensure consistency and save time. Update templates based on feedback and needs.",
        impactRating: 5,
        effortRating: 5,
        estimatedHours: 2,
        priority: 'medium' as const
      }
    ];

    const bookkeepingTasks = [
      {
        title: "Process and categorize invoices in accounting software weekly",
        description: "Enter invoices into accounting system, categorize expenses correctly, and ensure accurate financial records. Critical for cash flow management and tax preparation.",
        impactRating: 9,
        effortRating: 4,
        estimatedHours: 3,
        priority: 'high' as const
      },
      {
        title: "Generate monthly financial reports",
        description: "Create comprehensive monthly reports including profit/loss statements, expense summaries, and budget variance analysis. Provides insights for business decisions.",
        impactRating: 8,
        effortRating: 5,
        estimatedHours: 3,
        priority: 'high' as const
      },
      {
        title: "Track and follow up on outstanding payments bi-weekly",
        description: "Monitor accounts receivable, send payment reminders, and update payment status. Improves cash flow and reduces aged receivables.",
        impactRating: 8,
        effortRating: 3,
        estimatedHours: 2,
        priority: 'high' as const
      },
      {
        title: "Reconcile bank statements monthly",
        description: "Match bank transactions with accounting records, identify discrepancies, and ensure accurate financial data. Essential for financial integrity.",
        impactRating: 7,
        effortRating: 4,
        estimatedHours: 2.5,
        priority: 'high' as const
      }
    ];

    const operationsTasks = [
      {
        title: "Monitor and update project timelines weekly",
        description: "Track project progress against timelines, identify potential delays, and update project management tools. Ensures projects stay on schedule.",
        impactRating: 8,
        effortRating: 4,
        estimatedHours: 2,
        priority: 'high' as const
      },
      {
        title: "Maintain compliance documentation and deadlines",
        description: "Track regulatory requirements, update compliance documents, and ensure all deadlines are met. Prevents penalties and maintains business legitimacy.",
        impactRating: 9,
        effortRating: 5,
        estimatedHours: 3,
        priority: 'high' as const
      },
      {
        title: "Coordinate supplier and vendor communications",
        description: "Manage vendor relationships, track orders, resolve issues, and maintain vendor database. Ensures smooth supply chain operations.",
        impactRating: 7,
        effortRating: 3,
        estimatedHours: 2,
        priority: 'medium' as const
      },
      {
        title: "Create and update standard operating procedures",
        description: "Document business processes, create step-by-step guides, and maintain procedure library. Ensures consistency and enables delegation.",
        impactRating: 6,
        effortRating: 6,
        estimatedHours: 4,
        priority: 'medium' as const
      }
    ];

    const systemsTasks = [
      {
        title: "Automate repetitive workflows using available tools",
        description: "Identify automation opportunities, implement workflow automation, and test automated processes. Saves time and reduces errors.",
        impactRating: 9,
        effortRating: 7,
        estimatedHours: 5,
        priority: 'high' as const
      },
      {
        title: "Maintain and organize digital file systems",
        description: "Organize cloud storage, implement naming conventions, and ensure easy file retrieval. Improves team efficiency and reduces lost information.",
        impactRating: 6,
        effortRating: 4,
        estimatedHours: 2,
        priority: 'medium' as const
      },
      {
        title: "Update and maintain CRM database weekly",
        description: "Enter new contacts, update existing records, and ensure data accuracy in CRM system. Enables effective customer relationship management.",
        impactRating: 7,
        effortRating: 3,
        estimatedHours: 2,
        priority: 'high' as const
      },
      {
        title: "Generate system performance reports monthly",
        description: "Analyze tool usage, identify bottlenecks, and recommend system improvements. Optimizes technology investment and productivity.",
        impactRating: 5,
        effortRating: 5,
        estimatedHours: 2,
        priority: 'low' as const
      }
    ];

    // Combine all tasks for keyTasks array
    const allTasks = [
      ...communicationTasks,
      ...bookkeepingTasks,
      ...operationsTasks,
      ...systemsTasks
    ];

    return {
      keyTasks: allTasks,
      coreOutcomes: [
        {
          outcomeName: "Communication",
          successExplanation: "Streamlined communication processes that enhance client satisfaction, improve team collaboration, and ensure timely information flow across all stakeholders",
          tasks: communicationTasks
        },
        {
          outcomeName: "Bookkeeping",
          successExplanation: "Accurate and timely financial management that provides clear visibility into business performance, improves cash flow, and ensures compliance with financial regulations",
          tasks: bookkeepingTasks
        },
        {
          outcomeName: "Operations/Compliance",
          successExplanation: "Efficient operational processes that maintain regulatory compliance, optimize resource allocation, and support sustainable business growth",
          tasks: operationsTasks
        },
        {
          outcomeName: "Systems/Processes",
          successExplanation: "Automated and documented systems that reduce manual work, minimize errors, and create scalable processes for business expansion",
          tasks: systemsTasks
        }
      ],
      talentWorkHours: "20-30 hours per week initially, adjustable based on workload",
      talentWorkTimezone: "Flexible, with core overlap hours for collaboration"
    };
  }
}

export default new ProgressiveAnalysisService();

export const progressiveAnalysisService = new ProgressiveAnalysisService();