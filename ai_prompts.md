# AI Prompts Documentation - APP.EVA Analysis System

This document provides a comprehensive overview of all AI prompts used in the APP.EVA business analysis workflow system.

## Overview

The system uses AI-powered analysis across 6 main steps of the shared workflow, with each step containing multiple fields that are analyzed using specialized prompts. The system primarily uses **Anthropic Claude Sonnet 4.0** as the primary AI model, with **OpenAI GPT-4o** as a fallback.

---

## Main Workflow Analysis Steps

### Step 1: Personal Profile Analysis

| Step | Field | Service File | AI Prompt Summary | Full Prompt Details |
|------|-------|-------------|-------------------|-------------------|
| 1 | **Personal Profile (Comprehensive)** | `aiWorkflowAnalyzer.ts` | Extract personal profile information about the main client/prospect | `Analyze the following meeting transcript to extract personal profile information about the main client/prospect:\n\nMeeting Duration: ${context.meetingDuration} minutes\nParticipants: ${context.participantEmails.join(', ')}\n\nExtract the following if mentioned or clearly inferable:\n- Passions and interests\n- Personality traits (communication style, decision-making approach)\n- Technology comfort level (beginner/intermediate/advanced/expert)\n- Free time activities and hobbies\n- Current reading or learning interests\n\nTranscript:\n${context.meetingTranscript}\n\nRespond with JSON containing extracted fields and confidence scores.` |
| 1 | **Passions** | `passionAnalysisService.ts` | Analyze personal interests and passions from meeting transcript | `You are analyzing a business consultation meeting transcript to extract information about the person's PERSONAL PASSIONS and interests.\n\nLook for mentions of:\n✓ Personal hobbies and interests\n✓ Things they enjoy doing in their spare time\n✓ Activities that excite or motivate them\n✓ Values and causes they care about\n✓ Personal goals and aspirations\n✓ Things they're passionate about outside of work\n✓ Family interests and activities\n✓ Sports, entertainment, or recreational activities\n✓ Travel interests and experiences\n✓ Learning interests (non-work related)\n\nTranscript:\n${transcript}\n\nRespond with JSON in this exact format:\n{\n  "passions": "Description of their personal passions and interests",\n  "confidence": 0.8,\n  "sourceQuotes": [\n    {\n      "quote": "exact quote from transcript",\n      "speaker": "speaker name",\n      "timestamp": "MM:SS or MM:SS.SSS if available",\n      "reason": "explanation of how this quote relates to their passions",\n      "confidence": 0.85\n    }\n  ],\n  "summary": "Brief summary of their passions and interests"\n}\n\nIf you can't find much about their passions, keep confidence low (under 0.3) and tell me what's missing.` |
| 1 | **Personality** | `personalityAnalysisService.ts` | Analyze personality traits and communication style | `Analyze the following meeting transcript to determine the speaker's personality traits and communication style.\n\nLook for indicators of:\n✓ Communication style (direct vs diplomatic, formal vs casual)\n✓ Decision-making approach (analytical vs intuitive, quick vs deliberate)\n✓ Leadership style (collaborative vs directive, hands-on vs delegative)\n✓ Problem-solving approach (systematic vs creative, detail-oriented vs big-picture)\n✓ Interpersonal style (relationship-focused vs task-focused)\n✓ Stress response and pressure handling\n✓ Openness to change and new ideas\n✓ Level of detail preference in conversations\n✓ Energy and enthusiasm levels\n✓ Trust and relationship building approach\n\nTranscript:\n${transcript}\n\nRespond with JSON in this exact format:\n{\n  "personality": "Comprehensive personality assessment based on communication patterns and behavioral indicators",\n  "confidence": 0.8,\n  "sourceQuotes": [\n    {\n      "quote": "exact quote from transcript",\n      "speaker": "speaker name",\n      "timestamp": "MM:SS or MM:SS.SSS if available",\n      "reason": "explanation of how this quote indicates specific personality traits",\n      "confidence": 0.85\n    }\n  ],\n  "summary": "Brief summary of key personality characteristics and communication style"\n}` |
| 1 | **Technology Comfort** | `techComfortAnalysisService.ts` | Analyze digital technology comfort level with apps and software | `Analyze the following meeting transcript to determine the speaker's DIGITAL TECHNOLOGY COMFORT LEVEL with everyday apps, software, and digital tools.\n\nFOCUS SPECIFICALLY ON DIGITAL TECHNOLOGY COMFORT, NOT PROFESSIONAL/DOMAIN EXPERTISE:\n\nLook for evidence of comfort with:\n✓ Apps and mobile technology\n✓ Software and digital tools (CRM, project management, communication tools)\n✓ Video calling and online meeting platforms (how they handle this Zoom call)\n✓ AI tools and automation\n✓ Learning new digital systems\n✓ Online processes and workflows\n✓ Digital communication preferences\n✓ Troubleshooting tech issues\n✓ Adoption of new digital solutions\n\nIGNORE professional domain expertise (electrical work, trades, industry-specific technical knowledge).\n\nBased on DIGITAL TECHNOLOGY evidence, categorize as:\n- "beginner": Needs help with basic apps/software, avoids digital tools, prefers traditional methods\n- "intermediate": Comfortable with familiar apps/software, can learn new digital tools with guidance\n- "advanced": Tech savvy with apps/software, quickly adopts new digital tools, troubleshoots independently\n- "expert": Loves exploring new apps/digital tools, helps others with technology, very comfortable with digital complexity\n\nTranscript:\n${transcript}\n\nRespond with JSON in this exact format:\n{\n  "techComfortLevel": "beginner|intermediate|advanced|expert",\n  "confidence": 0.8,\n  "sourceQuotes": [...],\n  "summary": "Brief summary of their comfort with apps, software, video calling, AI, and digital tools based on evidence"\n}` |
| 1 | **Free Time Activities** | `freeTimeAnalysisService.ts` | Extract leisure activities and hobbies from conversation | `You are analyzing a business consultation meeting transcript to extract information about the person's FREE TIME ACTIVITIES, hobbies, and leisure interests.\n\nLook for mentions of:\n✓ Weekend activities and routines\n✓ Hobbies and personal interests\n✓ Sports and physical activities\n✓ Entertainment preferences (movies, music, books, TV shows)\n✓ Social activities with friends and family\n✓ Travel and vacation preferences\n✓ Creative pursuits and side projects\n✓ Volunteer work and community involvement\n✓ Learning activities outside of work\n✓ Relaxation and stress-relief activities\n✓ Seasonal activities and traditions\n✓ Personal goals and aspirations outside of business\n\nExtract specific activities mentioned and provide supporting quotes from the conversation.\n\nTranscript:\n${transcript}\n\nRespond with JSON in this exact format:\n{\n  "freeTimeActivities": "Descriptive text about their free time activities and interests based on what was mentioned in the conversation",\n  "confidence": 0.7,\n  "sourceQuotes": [...],\n  "summary": "Brief summary of their free time interests and activities"\n}` |
| 1 | **Current Reading** | `currentReadingAnalysisService.ts` | Identify current reading materials and learning interests | `You are analyzing a business consultation meeting transcript to extract information about what the person is currently reading or learning about.\n\nLook for mentions of:\n✓ Books they're currently reading or recently finished\n✓ Podcasts they listen to regularly\n✓ Online courses or educational content they're consuming\n✓ Industry publications or newsletters they follow\n✓ Audiobooks and educational audio content\n✓ Business or personal development materials\n✓ Research they're doing for business or personal interest\n✓ Learning goals and educational pursuits\n✓ Conferences, workshops, or training they've attended or plan to attend\n✓ Mentors, thought leaders, or experts they follow\n✓ Professional certifications or skills they're developing\n\nTranscript:\n${transcript}\n\nRespond with JSON in this exact format:\n{\n  "currentReading": "Description of what they're currently reading or learning about",\n  "confidence": 0.7,\n  "sourceQuotes": [...],\n  "summary": "Brief summary of their current reading and learning interests"\n}` |

### Step 2: Business Core Analysis

| Step | Field | Service File | AI Prompt Summary | Full Prompt Details |
|------|-------|-------------|-------------------|-------------------|
| 2 | **Business Core (Comprehensive)** | `aiWorkflowAnalyzer.ts` | Extract business core information with personal profile context | `Analyze the following meeting transcript to extract business core information:\n\n${profileContext}\n\nExtract the following business information:\n- Industry type and business category\n- Business description/brief overview\n- Primary client types and target market\n- Core company values and culture\n- How long the business has been running\n- Current software tools and systems mentioned\n- Social media presence indicators\n\nTranscript:\n${context.meetingTranscript}\n\nRespond with JSON containing extracted fields and confidence scores.` |
| 2 | **Industry Type & Business Description** | `businessFieldsAnalysisService.ts` | Extract industry classification and business description | `Extract core business information from this transcript:\n\n${transcript}\n\nRespond with ONLY valid JSON:\n{\n  "industryType": "What industry/field are they in? Be specific like 'Electrical Contracting' not just 'Construction'",\n  "businessDescription": "What do they actually do? Keep it short - 2-3 sentences tops",\n  "businessRunningLength": "How long have they been at this? Like '5 years' or 'Started in 2019'",\n  "confidence": 0.8\n}\n\nLook for when they actually say things like:\n- "been in business for X years"\n- "started the company in"\n- "we've been doing this for"\n- "X years of experience"\n\nDon't guess - only go high confidence (over 0.7) if they actually said it.` |
| 2 | **Client Types** | `enhancedBusinessAnalysisService.ts` | Analyze primary client types and target market | `You are analyzing a business meeting transcript to extract information about CLIENT TYPES and TARGET MARKET.\n\nFOR ${industryTemplate.industryType} BUSINESSES:\n- They might work with: ${industryTemplate.suggestedClientTypes.join(', ')}\n- Could be government, commercial, residential, or industrial\n- Are they B2B (business to business) or B2C (direct to consumers)?\n\nTRANSCRIPT:\n${transcriptText}\n\nReturn ONLY valid JSON:\n{\n  "extractedTypes": ["Government Authorities", "Municipal Councils"],\n  "confidence": 0.85,\n  "evidenceQuotes": [\n    {\n      "quote": "exact quote mentioning clients",\n      "speaker": "speaker name",\n      "reason": "why this indicates this client type",\n      "confidence": 0.9\n    }\n  ]\n}` |
| 2 | **Company Values** | `enhancedBusinessAnalysisService.ts` | Extract core company values and culture indicators | `You are analyzing a business meeting transcript to extract COMPANY VALUES and CULTURE.\n\nFOR ${industryTemplate.industryType} BUSINESSES:\n- Common values might include: ${industryTemplate.suggestedValues.join(', ')}\n- Look for what they prioritize in their work\n- How do they differentiate themselves?\n- What do they emphasize as important?\n\nTRANSCRIPT:\n${transcriptText}\n\nReturn ONLY valid JSON:\n{\n  "extractedValues": ["Quality Workmanship", "Customer Service"],\n  "confidence": 0.8,\n  "evidenceQuotes": [\n    {\n      "quote": "exact quote showing values",\n      "speaker": "speaker name", \n      "reason": "why this demonstrates this value",\n      "confidence": 0.85\n    }\n  ]\n}` |
| 2 | **Software Tools** | `enhancedBusinessAnalysisService.ts` | Identify current software tools and systems mentioned | `You are analyzing a business meeting transcript to extract SOFTWARE TOOLS and SYSTEMS they currently use.\n\nFOR ${industryTemplate.industryType} BUSINESSES:\n- They might use tools like: ${industryTemplate.suggestedTools.join(', ')}\n- Look for CRM systems, project management, accounting, communication tools\n- Any apps or software mentioned for business operations\n\nTRANSCRIPT:\n${transcriptText}\n\nReturn ONLY valid JSON:\n{\n  "extractedTools": ["QuickBooks", "Microsoft Excel"],\n  "confidence": 0.9,\n  "evidenceQuotes": [\n    {\n      "quote": "exact quote mentioning the tool",\n      "speaker": "speaker name",\n      "reason": "context of how they use this tool", \n      "confidence": 0.95\n    }\n  ]\n}` |
| 2 | **Social Media Discovery** | `socialMediaDiscoveryService.ts` | Predict likely social media URLs based on business patterns | `Based on these business keywords, predict the most likely social media URLs for this business:\n\nKEYWORDS: ${keywords.join(', ')}\n\nGenerate likely social media URLs following common naming patterns. Return ONLY a JSON array:\n[\n  {\n    "platform": "Facebook",\n    "url": "https://facebook.com/businessname",\n    "confidence": 0.8,\n    "reasoning": "Common Facebook business page pattern"\n  }\n]` |
| 2 | **Business Overview** | `businessOverviewService.ts` | Generate comprehensive business overview with 18 fields | `Extract comprehensive business information from this meeting transcript.\n\nTranscript:\n${transcript}\n\nGenerate business overview data in this exact JSON format with ALL 18 fields:\n\n{"website":{"value":"","confidence":0,"source":"","evidence":""},"socialMediaPages":{"value":"","confidence":0,"source":"","evidence":""},"businessRunningLength":{"value":"","confidence":0,"source":"","evidence":""},"businessBrief":{"value":"","confidence":0,"source":"","evidence":""},"companyValues":{"value":"","confidence":0,"source":"","evidence":""},"clientTypes":{"value":"","confidence":0,"source":"","evidence":""},"busyImpactExperience":{"value":"","confidence":0,"source":"","evidence":""},"birthday":{"value":"","confidence":0,"source":"","evidence":""},"passions":{"value":"","confidence":0,"source":"","evidence":""},"personality":{"value":"","confidence":0,"source":"","evidence":""},"techSavviness":{"value":"","confidence":0,"source":"","evidence":""},"freeTimeActivities":{"value":"","confidence":0,"source":"","evidence":""},"currentBook":{"value":"","confidence":0,"source":"","evidence":""},"businessChallenges":{"value":"","confidence":0,"source":"","evidence":""},"timeSpending":{"value":"","confidence":0,"source":"","evidence":""},"teamDetails":{"value":"","confidence":0,"source":"","evidence":""},"teamNames":{"value":"","confidence":0,"source":"","evidence":""},"timeManagement":{"value":"","confidence":0,"source":"","evidence":""},"overwhelmStress":{"value":"","confidence":0,"source":"","evidence":""}}` |

### Step 3: Operational Insights Analysis

| Step | Field | Service File | AI Prompt Summary | Full Prompt Details |
|------|-------|-------------|-------------------|-------------------|
| 3 | **Operational Insights (Comprehensive)** | `aiWorkflowAnalyzer.ts` | Analyze operational challenges and insights with context from previous steps | `You are analyzing a business consultation transcript to extract operational insights and challenges.\n\n${personalContext}\n${businessContext}\n${salesAnalysisContext}\n\nTRANSCRIPT TO ANALYZE:\n${context.meetingTranscript}\n\nExtract the following operational information:\n\nCURRENT CHALLENGES (Top 3-5 specific business problems):\n- Extract specific operational, technical, or business challenges mentioned\n- Focus on pain points that are impacting business growth, efficiency, or profitability\n- Include challenges related to time management, processes, systems, or team management\n- Provide impact assessment (high/medium/low) and urgency (immediate/soon/eventual)\n\nGOALS & OBJECTIVES (12-month targets):\n- Transcript-based goals: Extract specific goals, targets, or objectives mentioned in conversation\n- Business growth goals (revenue, clients, market expansion)\n- Operational improvement goals (efficiency, processes, systems)\n- Personal/lifestyle goals mentioned by the business owner\n\nTEAM STRUCTURE:\n- Current team size and roles\n- Hiring plans or team expansion needs\n- Team management challenges or successes\n- Delegation patterns and preferences\n\nWORK-LIFE BALANCE:\n- Current work hours and schedule challenges\n- Overwhelm indicators and stress points\n- Desired work-life balance improvements\n- Time allocation priorities\n\nRespond with comprehensive JSON including confidence scores and supporting evidence.` |

### Step 4: Role Objectives Analysis

| Step | Field | Service File | AI Prompt Summary | Full Prompt Details |
|------|-------|-------------|-------------------|-------------------|
| 4 | **Role Objectives (Comprehensive)** | `aiWorkflowAnalyzer.ts` | Generate SMART role objectives based on comprehensive context | `You are a Virtual Assistant Role Objectives Analyst. Based on the comprehensive business analysis, generate specific SMART objectives for a virtual assistant role.\n\n${personalContext}\n${businessContext}\n${challengesContext}\n${operationalContext}\n\nTRANSCRIPT TO ANALYZE:\n${context.meetingTranscript}\n\nGenerate 5-7 SMART role objectives that directly address:\n1. Current business challenges identified\n2. Operational efficiency improvements\n3. Growth and scaling opportunities\n4. Time management and work-life balance\n5. Technology and process optimization\n\nEach objective must be:\n- Specific: Clearly defined task or outcome\n- Measurable: Include quantifiable metrics (%, time saved, accuracy, etc.)\n- Achievable: Realistic given the context and VA capabilities\n- Relevant: Directly addresses identified challenges or goals\n- Time-bound: Include realistic timeline for completion\n\nResponse format:\n{\n  "coreObjectives": [\n    {\n      "objective": "Specific VA objective statement",\n      "metric": "Quantifiable success measure",\n      "timebound": "Realistic completion timeline",\n      "dependencies": ["Required resources or prerequisites"],\n      "priority": "high|medium|low",\n      "category": "operational|technical|communication|growth|efficiency"\n    }\n  ]\n}` |
| 4 | **Enhanced Role Objectives** | `enhancedRoleObjectivesService.ts` | Generate enhanced SMART objectives with comprehensive context analysis | `# Virtual Assistant Role Objectives Analysis\n\n## Context Information\n**Business Type**: ${businessCore?.industryType || 'General Business'}\n**Business Description**: ${businessCore?.businessDescription || 'Not specified'}\n**Team Structure**: ${operationalInsights?.teamStructure?.totalEmployees || 'Unknown'} employees\n**Current Challenges**: ${operationalInsights?.currentChallenges?.map((c: any) => c.challenge).join(', ') || 'Not specified'}\n**Personal Profile**: ${personalProfile?.techComfortLevel || 'Unknown'} tech comfort level\n\n## Existing Objectives Analysis\n**From Sales Analysis** (${salesObjectives.length} objectives):\n${salesObjectives.map(obj => `- ${obj.objective} (Metric: ${obj.measurableMetric || 'TBD'}, Timeline: ${obj.timeline || 'TBD'})`).join('\\n')}\n\n**From Industry Templates** (${industryObjectives.length} objectives):\n${industryObjectives.map(obj => `- ${obj.objective} (Priority: ${obj.priority}, Category: ${obj.category})`).join('\\n')}\n\n## Meeting Transcript Analysis\nBased on this sales conversation transcript, identify additional specific role objectives:\n\n${transcript.substring(0, 3000)}...\n\n## Analysis Requirements\nGenerate 3-5 additional SMART objectives that:\n\n1. **Fill gaps** not covered by existing sales analysis or industry templates\n2. **Address specific pain points** mentioned in the transcript\n3. **Leverage the VA's skills** based on personal profile and tech comfort\n4. **Consider business context** including team size, challenges, and industry\n5. **Are realistic and achievable** within 90 days\n\n## Response Format\nReturn ONLY a JSON array with this exact structure:\n\n[\n  {\n    "objective": "Specific, actionable objective statement",\n    "measurableMetric": "Quantifiable success metric (e.g., '80% reduction in time', '95% accuracy rate')",\n    "timeline": "Realistic timeframe (e.g., 'Within 60 days', 'By end of Q2')",\n    "dependencies": ["Specific requirement 1", "Specific requirement 2"],\n    "priority": "high|medium|low",\n    "category": "operational|technical|communication|growth|efficiency",\n    "estimatedHours": 25,\n    "successCriteria": ["Measurable success indicator 1", "Measurable success indicator 2"],\n    "riskFactors": ["Potential obstacle 1", "Potential obstacle 2"],\n    "confidence": 0.85,\n    "evidence": [\n      {\n        "quote": "Relevant transcript quote that supports this objective",\n        "speaker": "Speaker name",\n        "context": "Why this quote is relevant"\n      }\n    ]\n  }\n]` |

### Step 5: Key Tasks Analysis

| Step | Field | Service File | AI Prompt Summary | Full Prompt Details |
|------|-------|-------------|-------------------|-------------------|
| 5 | **Key Tasks (Comprehensive)** | `aiWorkflowAnalyzer.ts` | Extract specific actionable tasks with delegation scoring | `You are analyzing a business consultation transcript to extract specific, actionable tasks that can be delegated to a virtual assistant.\n\n${personalContext}\n${businessContext}\n${challengesContext}\n${objectivesContext}\n\nTRANSCRIPT TO ANALYZE:\n${context.meetingTranscript}\n\nExtract EXACTLY 16 specific tasks mentioned or implied in the conversation. Ensure you provide diverse tasks across these categories:\n- Administrative tasks (scheduling, data entry, invoicing, documentation)\n- Communication tasks (follow-ups, client updates, email management)\n- Research tasks (market research, competitor analysis, vendor research)\n- Content tasks (social media, documentation, report writing)\n- Process tasks (workflow setup, system management, data processing)\n- Operations tasks (quality control, reporting, monitoring)\n- Customer service tasks (support, onboarding, feedback management)\n- Financial tasks (expense tracking, payment processing, reconciliation)\n- Marketing tasks (campaign management, lead generation, analytics)\n- Technical tasks (system maintenance, backup management, integrations)\n\nFor each task, provide:\n1. title: Short, actionable task description (6-8 words max)\n2. description: A DETAILED 3-4 sentence description that includes:\n   - The primary purpose and business impact of this task\n   - Specific responsibilities and activities involved\n   - Key deliverables or outcomes expected\n   - Tools, systems, or processes that will be used\n   - How this task connects to other business operations\n   - Any specific requirements, deadlines, or quality standards\n3. impactRating: 1-10 scale (business impact/importance)\n4. effortRating: 1-10 scale (complexity/time required)\n5. estimatedHours: Weekly hours needed for this task\n6. priority: high|medium|low (based on impact vs effort analysis)\n\nIMPACT RATING GUIDELINES:\n- 9-10: Critical business operations, directly affects revenue/growth\n- 7-8: Important operational tasks, significant efficiency gains\n- 5-6: Useful tasks, moderate business benefit\n- 3-4: Nice-to-have tasks, minor improvements\n- 1-2: Low priority tasks, minimal business impact\n\nEFFORT RATING GUIDELINES:\n- 9-10: Complex tasks requiring extensive training or expertise\n- 7-8: Moderate complexity, some learning curve required\n- 5-6: Standard complexity, basic training needed\n- 3-4: Simple tasks, minimal training required\n- 1-2: Very simple, routine tasks\n\nResponse JSON format:\n{\n  "keyTasks": [\n    {\n      "title": "manage client communication via CRM daily",\n      "description": "Handle all incoming client inquiries...",\n      "impactRating": 8,\n      "effortRating": 4,\n      "estimatedHours": 15,\n      "priority": "high"\n    }\n  ],\n  "workHours": "Full-time (40 hours/week)",\n  "workTimezone": "Business hours in client timezone"\n}` |

---

## Supporting AI Analysis Services

### Smart Field Extraction

| Service | Purpose | AI Prompt Summary | Full Prompt Details |
|---------|---------|-------------------|-------------------|
| **Smart Field Extractor** | `smartFieldExtractor.ts` | Dynamic field extraction based on available field definitions | `You are an expert business analyst specializing in extracting specific information from meeting transcripts.\n\nYour task is to analyze the following meeting transcript and extract information for these specific fields:\n\n${fieldDescriptions}\n\nFor each field, provide:\n1. The extracted value (if found)\n2. Confidence score (0-100)\n3. Supporting evidence (direct quotes from transcript)\n4. Alternative interpretations (if applicable)\n\nIMPORTANT GUIDELINES:\n1. Only extract information that is explicitly mentioned or strongly implied\n2. Provide direct quotes as evidence for your extractions\n3. Confidence scores should reflect the certainty of the extraction\n4. Alternatives only needed when there are multiple valid interpretations\n5. Be conservative with confidence scores - err on the side of lower confidence\n\nAnalyze the transcript thoroughly and extract all available information:` |

### Industry Matching & Business Analysis

| Service | Purpose | AI Prompt Summary | Full Prompt Details |
|---------|---------|-------------------|-------------------|
| **Industry Matching** | `industryMatchingService.ts` | Match business to appropriate industry category | `Analyze the following business transcript and determine the most appropriate industry classification:\n\nTranscript:\n${transcript}\n\nClassify this business into one of these industry categories:\n- Professional Services\n- Construction & Trades\n- Technology & Software\n- Retail & E-commerce\n- Healthcare & Medical\n- Finance & Insurance\n- Real Estate\n- Manufacturing\n- Education & Training\n- Food & Hospitality\n- Creative & Design\n- Transportation & Logistics\n- Other\n\nProvide reasoning for your classification and confidence score.` |
| **Team Structure Analysis** | `teamStructureAnalysisService.ts` | Extract team composition and organizational structure | `Analyze the following meeting transcript to extract detailed information about the business team structure and organization.\n\nLook for mentions of:\n✓ Current team size and employee count\n✓ Specific roles and positions within the team\n✓ Team member names and responsibilities\n✓ Organizational hierarchy and reporting structure\n✓ Department divisions or functional areas\n✓ Remote vs in-office work arrangements\n✓ Team expansion plans or hiring needs\n✓ Team performance and collaboration dynamics\n✓ Management style and delegation patterns\n✓ Training and development initiatives\n\nTranscript:\n${transcript}` |
| **Work Hours Analysis** | `workHoursAnalysisService.ts` | Analyze work schedule patterns and time management | `Analyze the following meeting transcript to extract information about work hours, schedule patterns, and time management preferences.\n\nLook for mentions of:\n✓ Current work hours and daily schedule\n✓ Preferred working times and peak productivity hours\n✓ Overtime patterns and workload distribution\n✓ Work-life balance challenges and goals\n✓ Availability for meetings and client interactions\n✓ Timezone considerations for remote work\n✓ Seasonal schedule variations\n✓ Emergency availability and after-hours work\n\nTranscript:\n${transcript}` |

---

## AI Model Configuration

### Primary AI Provider: **Anthropic Claude**
- **Model**: `claude-sonnet-4-20250514` (Claude Sonnet 4.0)
- **Fallback Model**: `claude-3-5-sonnet-20241022` (Claude 3.5 Sonnet)
- **Temperature**: 0.2-0.3 (low variance for consistent analysis)
- **Max Tokens**: 3000-4000 (depending on complexity)

### Fallback AI Provider: **OpenAI**
- **Model**: `gpt-4o` (GPT-4 Optimized)
- **Used When**: Claude is unavailable (rate limits, API errors, credits exhausted)
- **Temperature**: 0.3 (consistent with Claude settings)
- **Max Tokens**: 3000-4000

### Unified AI Provider Logic
The system uses `unifiedAIProvider.ts` which:
1. **Attempts Claude first** (preferred for analysis quality)
2. **Automatically falls back to OpenAI** if Claude fails
3. **Provides consistent prompt translation** between models
4. **Tracks provider availability** and error states
5. **Implements cooldown periods** after provider failures

---

## Response Format Standards

All AI prompts follow these JSON response format requirements:

### Standard Field Response Format
```json
{
  "fieldName": "Extracted value",
  "confidence": 0.85,
  "sourceQuotes": [
    {
      "quote": "exact quote from transcript",
      "speaker": "speaker name",
      "timestamp": "MM:SS if available",
      "reason": "explanation of relevance",
      "confidence": 0.90
    }
  ],
  "summary": "Brief summary of findings"
}
```

### Objectives Response Format
```json
[
  {
    "objective": "Specific SMART objective statement",
    "metric": "Quantifiable success measure",
    "timebound": "Realistic completion timeline",
    "dependencies": ["Required resources"],
    "priority": "high|medium|low",
    "category": "operational|technical|communication|growth|efficiency",
    "confidence": 0.85,
    "evidence": [
      {
        "quote": "Supporting transcript quote",
        "speaker": "Speaker name",
        "context": "Why this supports the objective"
      }
    ]
  }
]
```

### Tasks Response Format
```json
{
  "keyTasks": [
    {
      "title": "Short actionable task description",
      "description": "Detailed 3-4 sentence description with business impact",
      "impactRating": 8,
      "effortRating": 4,
      "estimatedHours": 15,
      "priority": "high"
    }
  ],
  "workHours": "Expected work schedule",
  "workTimezone": "Preferred timezone"
}
```

---

## Prompt Quality Guidelines

All AI prompts in the system follow these quality standards:

### 1. **Context-Aware Prompting**
- Include relevant context from previous analysis steps
- Reference personal profile, business context, and operational insights
- Build on previously extracted information for more accurate results

### 2. **Specific Field Instructions**
- Clear definition of what to extract for each field
- Industry-specific guidance where applicable
- Examples of expected response formats

### 3. **Evidence-Based Analysis**
- Require direct quotes from transcripts as evidence
- Confidence scoring based on evidence quality
- Alternative interpretations when applicable

### 4. **JSON Response Formatting**
- Strict JSON format requirements
- Validation and error recovery for malformed responses
- Consistent field naming and structure across all prompts

### 5. **Business Context Integration**
- Industry-specific prompt adjustments
- Consideration of business size and complexity
- Integration with existing business tools and processes

---

## System Integration

### Workflow Orchestration
The AI prompts are orchestrated through several key services:

1. **`unifiedAnalysisOrchestrator.ts`** - Coordinates multi-step analysis
2. **`aiWorkflowAnalyzer.ts`** - Main analysis workflow controller  
3. **`businessOverviewOrchestrator.ts`** - Business intelligence coordination
4. **`intelligenceOrchestrator.ts`** - Advanced analysis coordination

### Performance Optimization
- **Caching**: Analysis results cached to avoid redundant AI calls
- **Rate Limiting**: Intelligent rate limiting to prevent API overages
- **Batch Processing**: Multiple fields analyzed in optimized sequences
- **Error Recovery**: Robust error handling with fallback strategies

---

*Last Updated: August 29, 2025*  
*System Version: APP.EVA v2.1*  
*Total AI Prompts Documented: 25+ prompts across 6 analysis steps*