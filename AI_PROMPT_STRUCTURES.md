# AI Prompt Structures for Phase 1 & Phase 2 Analysis

This document outlines all the AI-suggested field prompt structures used in the business communication platform for extracting and analyzing information from meeting transcripts.

## Phase 1: Personal Profile Analysis

### 1. Passion Analysis

**Service:** `PassionAnalysisService.analyzePassionsAndInterests()`

**Prompt Structure:**
```
Analyze the following meeting transcript to identify what the main speaker is passionate about or particularly interested in.

Look for expressions of enthusiasm, personal interests, or things they care deeply about:
- Direct statements: "I love...", "I'm passionate about...", "I really enjoy..."
- Enthusiastic language when discussing topics
- Topics they spend significant time discussing
- Personal interests outside of work
- Values and beliefs they express strongly
- Activities or subjects that clearly excite them

Be specific in extracting passions and interests. Look for:
- Hobbies and personal interests
- Professional passions (aspects of work they love)
- Family and relationships (if they express strong feelings)
- Causes or values they care about
- Activities they find fulfilling

Transcript:
${transcript}

CRITICAL: You must respond with ONLY valid JSON. No explanatory text before or after the JSON.

Respond with JSON in this exact format:
{
  "passions": "Descriptive text about their passions and interests based on what was mentioned in the conversation",
  "confidence": 0.7,
  "sourceQuotes": [
    {
      "quote": "exact quote from transcript",
      "speaker": "speaker name",
      "timestamp": "MM:SS or MM:SS.SSS if available",
      "reason": "explanation of how this quote demonstrates passion or strong interest",
      "confidence": 0.8
    }
  ],
  "summary": "Brief explanation of what drives this person personally"
}

FORMATTING REQUIREMENTS:
- Return only valid JSON, no extra text or explanations
- All string values must be properly escaped with double quotes
- No trailing commas after the last element in arrays or objects
- Ensure all brackets and braces are properly closed

If no clear passions are mentioned, respond with confidence below 0.3 and indicate what information is missing.
```

### 2. Personality Analysis

**Service:** `PersonalityAnalysisService.analyzePersonalityAndCommunication()`

**Prompt Structure:**
```
You are an expert personality and communication style analyst. Analyze this sales call transcript to extract personality traits and communication patterns for ${targetSpeaker}.

TRANSCRIPT:
${transcript}

ANALYSIS REQUIREMENTS:
1. Identify personality characteristics and communication style for ${targetSpeaker}
2. Focus on traits like: introvert/extrovert, detail-oriented/big picture, direct/diplomatic, technical/non-technical, formal/casual
3. Look for communication preferences: email vs phone, quick decisions vs deliberation, likes structure vs flexibility
4. Extract 2-3 specific supporting quotes that demonstrate these traits
5. Provide confidence scores for each quote (0.1-1.0)

CRITICAL: You must respond with ONLY valid JSON. No explanatory text before or after the JSON.

RESPONSE FORMAT (valid JSON only):
{
  "personality": "Brief description of personality traits and communication style (2-3 sentences)",
  "confidence": 0.75,
  "sourceQuotes": [
    {
      "quote": "Exact quote from transcript",
      "speaker": "Speaker name",
      "timestamp": "Time if available",
      "reason": "Why this quote demonstrates personality/communication style",
      "confidence": 0.8
    }
  ],
  "summary": "One sentence summary of key personality insights"
}

ANALYSIS FOCUS:
- Communication patterns (direct, indirect, technical, casual)
- Decision-making style (quick, deliberative, collaborative)
- Personality traits (analytical, relationship-focused, detail-oriented)
- Work style preferences (structured, flexible, independent)
- Interaction preferences (formal, casual, technical discussion)

FORMATTING REQUIREMENTS:
- Return only valid JSON, no extra text or explanations
- All string values must be properly escaped with double quotes
- No trailing commas after the last element in arrays or objects
- Ensure all brackets and braces are properly closed
- Quotes must be verbatim from the transcript
```

### 3. Technology Comfort Analysis

**Service:** `TechComfortAnalysisService.analyzeTechComfort()`

**Prompt Structure:**
```
Analyze the following meeting transcript to determine the speaker's DIGITAL TECHNOLOGY COMFORT LEVEL with everyday apps, software, and digital tools.

FOCUS SPECIFICALLY ON DIGITAL TECHNOLOGY COMFORT, NOT PROFESSIONAL/DOMAIN EXPERTISE:

Look for evidence of comfort with:
✓ Apps and mobile technology 
✓ Software and digital tools (CRM, project management, communication tools)
✓ Video calling and online meeting platforms (how they handle this Zoom call)
✓ AI tools and automation
✓ Learning new digital systems
✓ Online processes and workflows
✓ Digital communication preferences
✓ Troubleshooting tech issues
✓ Adoption of new digital solutions

IGNORE professional domain expertise (electrical work, trades, industry-specific technical knowledge).

Indicators to look for:
- How comfortable they seem on this video call
- Mentions of using apps, software, or digital tools in their business
- Attitudes toward automation or new technology adoption
- How they describe learning or using digital systems
- References to online tools, platforms, or processes
- Tech-related frustrations or ease of use
- Willingness to try new digital solutions

Based on DIGITAL TECHNOLOGY evidence, categorize as:
- "beginner": Needs help with basic apps/software, avoids digital tools, prefers traditional methods
- "intermediate": Comfortable with familiar apps/software, can learn new digital tools with guidance
- "advanced": Tech savvy with apps/software, quickly adopts new digital tools, troubleshoots independently  
- "expert": Loves exploring new apps/digital tools, helps others with technology, very comfortable with digital complexity

Transcript:
${transcript}

CRITICAL: You must respond with ONLY valid JSON. No explanatory text before or after the JSON.

Respond with JSON in this exact format:
{
  "techComfortLevel": "beginner|intermediate|advanced|expert",
  "confidence": 0.8,
  "sourceQuotes": [
    {
      "quote": "exact quote from transcript",
      "speaker": "speaker name", 
      "timestamp": "MM:SS or MM:SS.SSS if available",
      "reason": "explanation of how this quote indicates DIGITAL TECHNOLOGY comfort level",
      "confidence": 0.85
    }
  ],
  "summary": "Brief summary of their comfort with apps, software, video calling, AI, and digital tools based on evidence"
}

FORMATTING REQUIREMENTS:
- Return only valid JSON, no extra text or explanations
- All string values must be properly escaped with double quotes
- No trailing commas after the last element in arrays or objects
- Ensure all brackets and braces are properly closed
```

### 4. Free Time Activities Analysis

**Service:** `FreeTimeAnalysisService.analyzeFreeTimeActivities()`

**Prompt Structure:**
```
Analyze the following meeting transcript to identify what the main speaker does in their free time or for leisure.

Look for mentions of:
- Hobbies and recreational activities (sports, fishing, hiking, gaming, reading)
- Physical activities and fitness (gym, running, cycling, swimming, team sports)
- Social activities and gatherings (hanging out with friends, family time, socializing)
- Creative pursuits (art, music, crafts, photography, writing, cooking)
- Entertainment preferences (movies, books, TV shows, podcasts, games)
- Weekend or vacation activities (travel, outdoor adventures, relaxation)
- Family time and personal interests (spending time with kids, pets, gardening)
- Side projects or non-work pursuits (learning new skills, volunteering, personal projects)
- Relaxation and downtime activities (watching TV, listening to music, meditation)

IMPORTANT: Be liberal in extracting activities. Even brief mentions or casual references should be included if they suggest what someone does for enjoyment or relaxation. Look for:
- Direct statements: "I love to...", "I enjoy...", "I like to..."
- Casual mentions: "went to the gym yesterday", "watching Netflix", "playing with the kids"
- Implied activities: references to sports teams, favorite shows, weekend plans
- Lifestyle indicators: mentions of pets, hobbies, interests

Extract specific activities mentioned and provide supporting quotes from the conversation.

Transcript:
${transcript}

CRITICAL: You must respond with ONLY valid JSON. No explanatory text before or after the JSON.

Respond with JSON in this exact format:
{
  "freeTimeActivities": "Descriptive text about their free time activities and interests based on what was mentioned in the conversation",
  "confidence": 0.7,
  "sourceQuotes": [
    {
      "quote": "exact quote from transcript",
      "speaker": "speaker name", 
      "timestamp": "MM:SS or MM:SS.SSS if available",
      "reason": "explanation of how this quote relates to their free time activities",
      "confidence": 0.8
    }
  ],
  "summary": "Brief summary of their free time interests and activities"
}

FORMATTING REQUIREMENTS:
- Return only valid JSON, no extra text or explanations
- All string values must be properly escaped with double quotes
- No trailing commas after the last element in arrays or objects
- Ensure all brackets and braces are properly closed

Be generous with extracting activities - even brief mentions should be included if they indicate leisure, personal interests, or non-work activities.
If multiple activities are mentioned, include them all in a comprehensive description.
```

### 5. Current Reading Analysis

**Service:** `CurrentReadingAnalysisService.analyzeCurrentReading()`

**Prompt Structure:**
```
Analyze this meeting transcript to identify what the speaker is currently reading, learning about, or studying.

Look for specific mentions of:
- Books they're currently reading or recently finished
- Educational content, courses, or training they're taking
- Podcasts they listen to regularly
- YouTube channels or online content they follow
- Articles, blogs, or newsletters they read
- Professional development materials
- Industry publications or trade magazines
- Research or learning they're doing for work or personal growth
- Audiobooks or e-books they mention
- Any form of continuous learning or educational content consumption

Be specific about current or recent reading/learning activities. Include:
- Book titles, authors, or subject matter if mentioned
- Learning platforms or educational resources they use
- Specific topics they're studying or interested in learning
- Professional development they're pursuing

Transcript:
${transcript}

CRITICAL: Respond with ONLY valid JSON. No markdown formatting, no code blocks, no extra text.

{
  "currentReading": "Description of what they're currently reading or learning about",
  "confidence": 0.7,
  "sourceQuotes": [
    {
      "quote": "exact quote from transcript",
      "speaker": "speaker name",
      "timestamp": "MM:SS or MM:SS.SSS if available", 
      "reason": "explanation of how this quote relates to their reading/learning interests",
      "confidence": 0.8
    }
  ],
  "summary": "Brief summary of their current reading and learning interests"
}

Only include quotes that directly mention or clearly imply reading, learning, or educational activities.
Be specific about timestamps when available.
If no clear reading/learning activities are mentioned, return empty currentReading string and low confidence.

FORMATTING REQUIREMENTS:
- Return ONLY the JSON object - no markdown, no code blocks, no additional text
- Ensure all arrays have proper comma separation between elements
- Ensure all strings are properly quoted
- Ensure all object properties are separated by commas
- End all arrays and objects properly with ] and }
- Double-check your JSON syntax before responding
```

## Phase 2: Business Core Analysis

### 1. Industry Type & Business Description

**Service:** `BusinessFieldsAnalysisService.analyzeTranscriptForBusinessFields()`

**Prompt Structure:**
```
Analyze this sales call transcript and extract the following business information:

TRANSCRIPT:
${transcriptText}

Extract and return ONLY a JSON object with these fields (leave empty string if not found):
{
  "industryType": "Specific industry (e.g., 'Plumbing Services', 'Electrical Services', 'Construction', 'Marketing Agency')",
  "businessDescription": "Brief description of what the business does (2-3 sentences max)",
  "businessRunningLength": "How long the business has been operating (e.g., '5 years', '10+ years', 'Started in 2019')",
  "confidence": 0.8
}

REQUIREMENTS:
- Be specific about industry type (not just "services" or "contractor")
- Keep business description concise but informative
- Extract exact time periods when mentioned
- Confidence: 0.8+ for explicitly stated info, 0.6+ for strongly implied
- Return empty strings for fields not found in transcript
```

### 2. Primary Client Types Analysis

**Service:** `EnhancedBusinessAnalysisService.analyzeClientTypes()`

**Prompt Structure:**
```
Analyze this sales call transcript to identify PRIMARY CLIENT TYPES and target market segments. Look for:

EXPLICIT MENTIONS:
- Direct client names or types mentioned
- "We work with...", "Our clients are...", "We serve..."
- Specific market segments or customer categories
- Geographic or industry-specific clientele

INDUSTRY CONTEXT (${industryTemplate.industryType}):
- Consider these potential client types: ${industryTemplate.suggestedClientTypes.join(', ')}
- Look for mentions of government, commercial, residential, or industrial clients
- Identify if they serve B2B or B2C markets

TRANSCRIPT:
${transcriptText}

Return ONLY valid JSON:
{
  "extractedTypes": ["Government Authorities", "Municipal Councils"],
  "confidence": 0.85,
  "evidenceQuotes": [
    {
      "quote": "we primarily work with government water authorities",
      "speaker": "Nathan",
      "reason": "explicitly states primary client type",
      "confidence": 0.95
    }
  ]
}

REQUIREMENTS:
- Extract 2-5 specific client types or market segments
- Focus on who they actually serve, not who they could serve
- Include both explicit mentions and strongly implied client types
- Confidence: 0.8+ for explicit mentions, 0.6+ for implied
- Return empty array if no clear client types found
```

### 3. Core Company Values Analysis

**Service:** `EnhancedBusinessAnalysisService.analyzeCompanyValues()`

**Prompt Structure:**
```
Analyze this sales call transcript to identify CORE COMPANY VALUES and cultural principles. Look for:

VALUES INDICATORS:
- "We believe in...", "Our values are...", "What's important to us..."
- How they describe their business approach
- What they emphasize as differentiators
- Their mission or purpose statements
- How they treat customers and employees
- Business principles they operate by

COMMON VALUES TO IDENTIFY:
- Customer service excellence
- Quality and craftsmanship
- Reliability and trust
- Innovation and technology
- Family-oriented business
- Community involvement
- Environmental responsibility
- Competitive pricing
- Professional expertise

TRANSCRIPT:
${transcriptText}

Return ONLY valid JSON:
{
  "extractedValues": ["Customer Service Excellence", "Quality Workmanship"],
  "confidence": 0.80,
  "evidenceQuotes": [
    {
      "quote": "we always put the customer first and make sure they're completely satisfied",
      "speaker": "Sarah",
      "reason": "demonstrates customer service as core value",
      "confidence": 0.90
    }
  ]
}

REQUIREMENTS:
- Extract 2-4 core values that drive their business
- Focus on values they actually demonstrate, not generic statements
- Look for repeated themes or emphasized principles
- Confidence: 0.8+ for explicit values, 0.6+ for demonstrated values
- Return empty array if no clear values identified
```

### 4. Current Software Tools Analysis

**Service:** `EnhancedBusinessAnalysisService.analyzeSoftwareTools()`

**Prompt Structure:**
```
Analyze this sales call transcript to identify CURRENT SOFTWARE TOOLS and systems they use in their business. Look for:

SOFTWARE MENTIONS:
- Specific software names (QuickBooks, Salesforce, etc.)
- System types (CRM, accounting software, project management)
- Apps and digital tools they currently use
- Technology platforms mentioned
- Integration challenges or successes
- Software they're considering or recently implemented

TRANSCRIPT:
${transcriptText}

Return ONLY valid JSON:
{
  "extractedTools": ["SafetyCulture", "QuickBooks"],
  "confidence": 0.85,
  "evidenceQuotes": [
    {
      "quote": "we're learning to use SafetyCulture software for project tracking",
      "speaker": "Nathan",
      "reason": "explicitly mentions current software implementation",
      "confidence": 0.95
    }
  ]
}

REQUIREMENTS:
- Extract 1-5 specific software tools mentioned or implied
- Include both explicitly named tools and system types
- Use proper software names when mentioned specifically
- Confidence: 0.8+ for named tools, 0.6+ for system types
- Return empty array if no clear tools found
```

### 5. Business Running Length Analysis

**Service:** `EnhancedBusinessAnalysisService.analyzeBusinessRunningLength()`

**Prompt Structure:**
```
Analyze this sales call transcript to determine how long the business has been operating. Look for:

TIME INDICATORS:
- "Been in business for X years"
- "Started the company in..."
- "We've been doing this for..."
- "X years of experience"
- Company founding dates
- Historical milestones mentioned

TRANSCRIPT:
${transcriptText}

Return ONLY the time period as a simple string (e.g., "5 years", "10+ years", "Since 2019", "2-3 years") or empty string if not found.
```

### 6. Website Analysis

**Service:** `BusinessOverviewOrchestrator.analyzeWebsitePresence()`

**Prompt Structure:**
```
Analyze this sales call transcript to identify their WEBSITE and online presence. Look for:

WEBSITE INDICATORS:
- Direct website mentions or URLs
- "Check out our website...", "On our site...", "Visit us online..."
- References to online portfolios, galleries, or showcases
- Online booking or contact systems
- E-commerce or online sales mentions
- SEO or digital marketing discussions

TRANSCRIPT:
${transcriptText}

Return website URL if mentioned or describe online presence if implied.
```

### 7. Social Media Presence Analysis

**Service:** `BusinessOverviewOrchestrator.analyzeSocialMediaPresence()`

**Prompt Structure:**
```
Analyze this sales call transcript to identify SOCIAL MEDIA PRESENCE and digital marketing activities. Look for:

SOCIAL MEDIA INDICATORS:
- Platform mentions (Facebook, Instagram, LinkedIn, etc.)
- "Follow us on...", "Check out our Facebook page..."
- Social media marketing activities
- Online advertising or promotion
- Customer reviews or testimonials mentioned
- Digital marketing strategies discussed

TRANSCRIPT:
${transcriptText}

Return social media platforms mentioned or describe digital marketing presence.
```

## Phase 3: Operational Insights Analysis

### 1. Current Challenges Analysis

**Service:** `AIWorkflowAnalyzer.buildOperationalInsightsPrompt()`

**Prompt Structure:**
```
Analyze the meeting transcript to extract detailed operational insights including current challenges, busy impact analysis, and 12-month goals.

EXTRACT THE FOLLOWING INFORMATION:

1. CURRENT CHALLENGES (be comprehensive):
   - Business obstacles and pain points
   - Operational difficulties
   - Resource constraints
   - Process inefficiencies
   - Technology challenges
   - Staff or workflow issues
   - Customer service challenges
   - Growth barriers

2. BUSY IMPACT ANALYSIS:
   - How being too busy affects their business
   - Lost opportunities due to capacity constraints
   - Quality impacts from being overwhelmed
   - Customer service impacts
   - Team stress and burnout indicators

3. 12-MONTH GOALS:
   - Revenue targets
   - Growth objectives
   - Operational improvements
   - Technology implementations
   - Team expansions
   - Process enhancements

4. TEAM STRUCTURE:
   - Total number of employees
   - Specific roles and positions
   - Contractors or part-time staff
   - Remote work arrangements
   - Team challenges or needs

Response format:
{
  "currentChallenges": [
    {
      "challenge": "specific challenge description",
      "impact": "high|medium|low",
      "urgency": "immediate|short-term|long-term",
      "category": "operational|technical|financial|staffing|growth",
      "sourceQuote": "supporting quote from transcript"
    }
  ],
  "busyImpactAnalysis": {
    "description": "how being too busy affects the business",
    "lostOpportunities": ["opportunity1", "opportunity2"],
    "qualityImpacts": ["impact1", "impact2"],
    "stressIndicators": ["indicator1", "indicator2"]
  },
  "twelveMonthGoals": {
    "revenueTargets": ["target1", "target2"],
    "transcriptGoals": ["goal1", "goal2"],
    "industryBenchmarkGoals": ["industry-specific goal1", "industry-specific goal2"],
    "suggestedGoals": [
      {
        "goal": "goal description",
        "category": "growth|efficiency|technology|team|revenue",
        "priority": "high|medium|low",
        "timeframe": "Q1|Q2|Q3|Q4|ongoing",
        "source": "transcript|industry|ai_suggested"
      }
    ]
  },
  "teamStructure": {
    "totalEmployees": number,
    "roles": ["role1", "role2"],
    "contractors": number,
    "others": "additional team information",
    "remoteWorkArrangement": "remote|hybrid|onsite|flexible"
  },
  "confidence": number_between_0_and_1
}

TRANSCRIPT TO ANALYZE:
${context.meetingTranscript}
```

## Phase 4: Role Objectives Analysis

### 1. Core Objectives & Key Tasks

**Service:** `ImprovedObjectivesService.generateImprovedObjectives()`

**Prompt Structure:**
```
Based on the complete analysis context and meeting transcript, generate role objectives and tasks:

${fullContext}

Generate:
- Core role objectives that would address the identified challenges
- Specific key tasks with priorities and estimated hours
- Tasks should be actionable and directly related to solving the business challenges

Transcript:
${context.meetingTranscript}

Respond with JSON containing core objectives and key tasks array.
```

### 2. Work Hours Analysis

**Service:** `WorkHoursAnalysisService.analyzeWorkHours()`

**Prompt Structure:**
```
Analyze this transcript to understand the speaker's current work hours, schedule, and time management situation.

Look for mentions of:
- Current work schedule (hours per day/week)
- Start and end times
- Busy periods or seasonal variations
- Overtime or irregular hours
- Work-life balance concerns
- Time management challenges
- When they're typically available
- Peak business hours or periods

TRANSCRIPT:
${transcript}

CRITICAL: Respond with ONLY valid JSON. No extra text.

{
  "currentWorkHours": "Description of their current work schedule and hours",
  "weeklyHours": 40,
  "startTime": "8:00 AM",
  "endTime": "5:00 PM", 
  "schedule": "Monday-Friday",
  "challenges": ["time management issue 1", "time management issue 2"],
  "busyPeriods": ["Q4 tax season", "Summer peak"],
  "confidence": 0.8,
  "sourceQuotes": [
    {
      "quote": "exact quote about work hours",
      "speaker": "speaker name",
      "reason": "explains work schedule pattern",
      "confidence": 0.9
    }
  ]
}
```

## AI Field Confidence Scoring

All AI analyses use confidence scoring from 0.0 to 1.0:

- **0.9-1.0**: Explicit mentions with clear evidence
- **0.7-0.8**: Strong implications with supporting context
- **0.5-0.6**: Moderate evidence or indirect mentions
- **0.3-0.4**: Weak implications or insufficient data
- **0.0-0.2**: No evidence found or contradictory information

## Rate Limiting & Performance

- All AI services implement rate limiting to prevent API overuse
- Sequential analysis with optimized delays between calls
- Fallback to keyword-based analysis if AI services fail
- Enhanced logging and monitoring for all AI operations

## Response Format Standards

All AI prompts enforce strict JSON formatting requirements:
- No explanatory text before or after JSON
- Proper string escaping with double quotes
- No trailing commas in arrays or objects
- Complete bracket and brace closure
- Validated response parsing with error recovery

This comprehensive prompt structure ensures consistent, high-quality AI analysis across all phases of the business communication platform.