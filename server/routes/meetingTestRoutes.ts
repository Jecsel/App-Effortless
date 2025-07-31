// Meeting testing and debugging routes
import express from 'express';
import { db } from '../db';
import { meetings, transcripts, analysisShareLinks, meetingClientLinks, sharedAnalysisWorkflowSubmissions } from '../../shared/schema';
import { eq, desc, and, sql } from 'drizzle-orm';
import { MeetingDebugger, debuggedMeetingOperation, debugMeeting, debugMeetingError } from '../utils/meetingDebugger';
import { SharedAnalysisLogger } from '../utils/logger';

const router = express.Router();

// Test specific meeting functionality
router.get('/test-meeting/:meetingId', async (req, res) => {
  const meetingId = parseInt(req.params.meetingId);
  
  if (isNaN(meetingId)) {
    return res.status(400).json({ error: 'Invalid meeting ID' });
  }

  try {
    const result = await debuggedMeetingOperation(
      meetingId,
      'comprehensive_meeting_test',
      async () => {
        // Step 1: Fetch meeting details
        debugMeeting(meetingId, 'fetch_meeting', 'database');
        const meeting = await db.select().from(meetings)
          .where(eq(meetings.id, meetingId))
          .limit(1);

        if (meeting.length === 0) {
          throw new Error(`Meeting ${meetingId} not found`);
        }

        const meetingData = meeting[0];
        debugMeeting(meetingId, 'meeting_found', 'validation', {
          title: meetingData.title,
          duration: meetingData.duration,
          participantCount: meetingData.participants?.length || 0
        });

        // Step 2: Check transcript availability
        debugMeeting(meetingId, 'fetch_transcript', 'database');
        const transcript = await db.select().from(transcripts)
          .where(eq(transcripts.meetingId, meetingId))
          .limit(1);

        const hasTranscript = transcript.length > 0;
        debugMeeting(meetingId, 'transcript_check', 'validation', {
          hasTranscript,
          transcriptLength: hasTranscript ? transcript[0].content?.length || 0 : 0
        });

        // Step 3: Check analysis links
        debugMeeting(meetingId, 'fetch_analysis_links', 'database');
        const analysisLinks = await db.select().from(analysisShareLinks)
          .where(eq(analysisShareLinks.meetingId, meetingId));

        debugMeeting(meetingId, 'analysis_links_check', 'validation', {
          linkCount: analysisLinks.length,
          statuses: analysisLinks.map(link => link.analysisStatus)
        });

        // Step 4: Check client links
        debugMeeting(meetingId, 'fetch_client_links', 'database');
        const clientLinks = await db.select().from(meetingClientLinks)
          .where(eq(meetingClientLinks.meetingId, meetingId));

        debugMeeting(meetingId, 'client_links_check', 'validation', {
          clientLinkCount: clientLinks.length
        });

        // Step 5: Test API endpoints
        const apiTests = {
          meetingDetails: `/api/meetings/${meetingId}`,
          transcript: `/api/meetings/${meetingId}/transcript`,
          analysis: `/api/sales-analysis/meetings/${meetingId}/sales-analysis`,
          shareAnalysis: `/api/share-analysis/meetings/${meetingId}`
        };

        return {
          meetingId,
          meeting: meetingData,
          transcript: hasTranscript ? {
            available: true,
            length: transcript[0].content?.length || 0,
            contentType: Array.isArray(transcript[0].content) ? 'structured' : 'text'
          } : { available: false },
          analysisLinks: {
            count: analysisLinks.length,
            statuses: analysisLinks.map(link => ({
              shareToken: link.shareToken,
              status: link.analysisStatus,
              startedAt: link.analysisStartedAt,
              completedAt: link.analysisCompletedAt
            }))
          },
          clientLinks: {
            count: clientLinks.length
          },
          apiEndpoints: apiTests,
          debugSummary: MeetingDebugger.getDebugSummary(meetingId)
        };
      }
    );

    res.json({
      success: true,
      meetingTest: result
    });

  } catch (error) {
    const errorId = debugMeetingError(meetingId, 'meeting_test', error as Error, 'high');
    
    res.status(500).json({
      success: false,
      error: 'Meeting test failed',
      errorId,
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

// Get debug summary for a meeting
router.get('/debug/:meetingId', async (req, res) => {
  const meetingId = parseInt(req.params.meetingId);
  
  if (isNaN(meetingId)) {
    return res.status(400).json({ error: 'Invalid meeting ID' });
  }

  try {
    const summary = MeetingDebugger.getDebugSummary(meetingId);
    
    res.json({
      success: true,
      meetingId,
      debugSummary: summary
    });
  } catch (error) {
    SharedAnalysisLogger.error('Failed to get debug summary', error, { meetingId });
    res.status(500).json({
      success: false,
      error: 'Failed to get debug summary'
    });
  }
});

// Get detailed analysis information including prompts and outputs
router.get('/analysis-details/:meetingId', async (req, res) => {
  const meetingId = parseInt(req.params.meetingId);
  
  if (isNaN(meetingId)) {
    return res.status(400).json({ error: 'Invalid meeting ID' });
  }

  try {
    const result = await debuggedMeetingOperation(
      meetingId,
      'get_analysis_details',
      async () => {
        // Get meeting and transcript
        const meeting = await db.select().from(meetings)
          .where(eq(meetings.id, meetingId))
          .limit(1);

        if (meeting.length === 0) {
          throw new Error(`Meeting ${meetingId} not found`);
        }

        const transcript = await db.select().from(transcripts)
          .where(eq(transcripts.meetingId, meetingId))
          .limit(1);

        // Get analysis share links with cached data
        const analysisLinks = await db.select().from(analysisShareLinks)
          .where(eq(analysisShareLinks.meetingId, meetingId));

        // Define analysis fields with their prompts and descriptions
        const analysisFields = [
          {
            field: 'passions',
            name: 'Passions & Interests',
            description: 'Identifies personal interests, hobbies, and things the person is passionate about',
            prompt: `Analyze this meeting transcript to identify the participant's passions and interests. Look for mentions of:
- Hobbies and recreational activities
- Professional interests and career aspirations
- Personal values and what drives them
- Things they get excited about or enjoy discussing
- Side projects or personal pursuits

Return your analysis in this exact JSON format:
{
  "passions": "detailed description of their passions and interests",
  "confidence": 0.85,
  "sourceQuotes": [
    {
      "quote": "exact quote from transcript",
      "speaker": "speaker name",
      "reason": "why this indicates their passion",
      "confidence": 0.9
    }
  ],
  "summary": "brief summary of key findings"
}`,
            service: 'PassionAnalysisService'
          },
          {
            field: 'personality',
            name: 'Personality & Communication Style',
            description: 'Analyzes communication patterns, personality traits, and interpersonal style',
            prompt: `Analyze this meeting transcript to understand the participant's personality and communication style. Focus on:
- Communication style (direct vs diplomatic, formal vs casual)
- Decision-making approach (analytical, intuitive, collaborative)
- Social interaction patterns (extroverted vs introverted tendencies)
- Problem-solving style and thought processes
- Leadership and teamwork characteristics

Return your analysis in this exact JSON format:
{
  "personality": "detailed personality and communication style analysis",
  "confidence": 0.85,
  "sourceQuotes": [
    {
      "quote": "exact quote from transcript",
      "speaker": "speaker name",
      "reason": "what this reveals about their personality",
      "confidence": 0.9
    }
  ],
  "summary": "brief summary of personality traits"
}`,
            service: 'PersonalityAnalysisService'
          },
          {
            field: 'techComfort',
            name: 'Technology Comfort Level',
            description: 'Assesses comfort level and experience with technology and digital tools',
            prompt: `Analyze this meeting transcript to assess the participant's technology comfort level. Look for:
- Mentions of software, apps, or digital tools they use
- Comfort level with technology adoption
- Technical problem-solving approaches
- Digital workflow preferences
- Learning attitudes toward new technology

Classify as: beginner, intermediate, advanced, or expert

Return your analysis in this exact JSON format:
{
  "techComfort": "detailed analysis of their technology comfort and usage",
  "confidence": 0.85,
  "sourceQuotes": [
    {
      "quote": "exact quote from transcript",
      "speaker": "speaker name",
      "reason": "what this indicates about their tech comfort",
      "confidence": 0.9
    }
  ],
  "summary": "brief summary of tech comfort level"
}`,
            service: 'TechComfortAnalysisService'
          },
          {
            field: 'freeTime',
            name: 'Free Time Activities',
            description: 'Identifies how the person spends their leisure time and personal activities',
            prompt: `Analyze this meeting transcript to understand how the participant spends their free time. Look for:
- Recreational activities and hobbies
- Weekend and evening activities
- Family time and personal interests
- Sports, entertainment, or creative pursuits
- Vacation preferences and travel interests

Return your analysis in this exact JSON format:
{
  "freeTime": "detailed description of their free time activities",
  "confidence": 0.85,
  "sourceQuotes": [
    {
      "quote": "exact quote from transcript",
      "speaker": "speaker name",
      "reason": "what this reveals about their free time",
      "confidence": 0.9
    }
  ],
  "summary": "brief summary of free time activities"
}`,
            service: 'FreeTimeAnalysisService'
          },
          {
            field: 'currentReading',
            name: 'Current Reading & Learning',
            description: 'Identifies books, articles, or learning materials the person is currently engaged with',
            prompt: `Analyze this meeting transcript to identify what the participant is currently reading or learning. Look for:
- Books they've mentioned reading or want to read
- Articles, blogs, or publications they follow
- Online courses or educational content
- Industry resources and professional development
- Learning goals and knowledge acquisition

Return your analysis in this exact JSON format:
{
  "currentReading": "detailed description of their reading and learning activities",
  "confidence": 0.85,
  "sourceQuotes": [
    {
      "quote": "exact quote from transcript",
      "speaker": "speaker name",
      "reason": "what this indicates about their reading habits",
      "confidence": 0.9
    }
  ],
  "summary": "brief summary of current reading and learning"
}`,
            service: 'CurrentReadingAnalysisService'
          }
        ];

        // Add Business Overview fields
        const businessOverviewFields = [
          {
            field: 'website',
            name: 'Website URL',
            description: 'Primary business website or online presence',
            prompt: `Analyze this meeting transcript to identify the business website URL. Look for:
- Direct mentions of website domains or URLs
- References to "our website", "the site", "our domain"
- Company names that could indicate website URLs
- Online business presence discussions
- E-commerce platforms or web services mentioned

Return your analysis in this exact JSON format:
{
  "website": "complete website URL or detailed description if URL not mentioned",
  "confidence": 0.85,
  "sourceQuotes": [
    {
      "quote": "exact quote from transcript",
      "speaker": "speaker name",
      "reason": "why this indicates their website",
      "confidence": 0.9
    }
  ],
  "summary": "brief summary of online presence findings"
}`,
            service: 'BusinessOverviewOrchestrator'
          },
          {
            field: 'industryType',
            name: 'Industry Type',
            description: 'Business industry category and sector classification',
            prompt: `Analyze this meeting transcript to determine the business industry and sector. Look for:
- Type of services or products offered
- Industry-specific terminology and jargon
- Target market indicators
- Business model descriptions
- Professional certifications or regulations mentioned
- Competitive landscape references

Classify into specific industry categories like: Construction, Plumbing, Electrical, Marketing Agency, Healthcare, Technology, etc.

Return your analysis in this exact JSON format:
{
  "industryType": "specific industry classification with subcategory if applicable",
  "confidence": 0.85,
  "sourceQuotes": [
    {
      "quote": "exact quote from transcript",
      "speaker": "speaker name",
      "reason": "what this reveals about their industry",
      "confidence": 0.9
    }
  ],
  "summary": "brief summary of industry identification"
}`,
            service: 'BusinessOverviewOrchestrator'
          },
          {
            field: 'businessDescription',
            name: 'Business Description',
            description: 'Comprehensive overview of business operations and services',
            prompt: `Analyze this meeting transcript to create a comprehensive business description. Look for:
- Core services and products offered
- Business model and revenue streams
- Unique value propositions
- Target market and customer base
- Geographic coverage and service areas
- Business size and scale indicators
- Competitive advantages mentioned
- Mission and vision statements

Return your analysis in this exact JSON format:
{
  "businessDescription": "comprehensive description of what the business does, how it operates, and what makes it unique",
  "confidence": 0.85,
  "sourceQuotes": [
    {
      "quote": "exact quote from transcript",
      "speaker": "speaker name",
      "reason": "how this contributes to business understanding",
      "confidence": 0.9
    }
  ],
  "summary": "brief summary of business overview"
}`,
            service: 'BusinessOverviewOrchestrator'
          },
          {
            field: 'businessRunningLength',
            name: 'Business Running Length',
            description: 'How long the business has been operating',
            prompt: `Analyze this meeting transcript to determine how long the business has been operating. Look for:
- Direct mentions of years in business
- Founding dates or startup timeline
- "We've been doing this for X years"
- Historical references and milestones
- Experience level indicators
- Business maturity indicators
- Growth timeline discussions

Return your analysis in this exact JSON format:
{
  "businessRunningLength": "specific timeframe (e.g., '5 years', '18 months', 'since 2018') or general description",
  "confidence": 0.85,
  "sourceQuotes": [
    {
      "quote": "exact quote from transcript",
      "speaker": "speaker name",
      "reason": "what this indicates about business timeline",
      "confidence": 0.9
    }
  ],
  "summary": "brief summary of business operational history"
}`,
            service: 'BusinessOverviewOrchestrator'
          },
          {
            field: 'primaryClientTypes',
            name: 'Primary Client Types',
            description: 'Target customer segments and client demographics',
            prompt: `Analyze this meeting transcript to identify the primary client types and target market. Look for:
- Specific customer segments mentioned
- Industry verticals they serve
- Business vs consumer focus (B2B vs B2C)
- Geographic markets and demographics
- Client size preferences (small business, enterprise, etc.)
- Customer pain points they address
- Typical project types or service requests
- Client relationship descriptions

Return your analysis in this exact JSON format:
{
  "primaryClientTypes": "detailed description of target customers and market segments",
  "confidence": 0.85,
  "sourceQuotes": [
    {
      "quote": "exact quote from transcript",
      "speaker": "speaker name",
      "reason": "what this reveals about their target market",
      "confidence": 0.9
    }
  ],
  "summary": "brief summary of client base and target market"
}`,
            service: 'BusinessOverviewOrchestrator'
          },
          {
            field: 'coreCompanyValues',
            name: 'Core Company Values',
            description: 'Fundamental business values and principles',
            prompt: `Analyze this meeting transcript to identify core company values and principles. Look for:
- Explicitly stated values and principles
- Quality standards and commitments
- Customer service philosophy
- Work ethic and professional standards
- Social responsibility mentions
- Team culture and workplace values
- Business ethics and integrity
- Innovation and improvement mindset
- Community involvement or giving back

Return your analysis in this exact JSON format:
{
  "coreCompanyValues": "detailed description of company values, culture, and guiding principles",
  "confidence": 0.85,
  "sourceQuotes": [
    {
      "quote": "exact quote from transcript",
      "speaker": "speaker name",
      "reason": "how this demonstrates their values",
      "confidence": 0.9
    }
  ],
  "summary": "brief summary of core values and principles"
}`,
            service: 'BusinessOverviewOrchestrator'
          },
          {
            field: 'currentSoftwareTools',
            name: 'Current Software Tools',
            description: 'Software systems and tools currently used by the business',
            prompt: `Analyze this meeting transcript to identify current software tools and technology stack. Look for:
- CRM systems and customer management tools
- Project management software
- Communication and collaboration platforms
- Financial and accounting software
- Industry-specific tools and equipment
- Marketing and automation platforms
- Website and e-commerce platforms
- Mobile apps and digital tools
- Pain points with current tools
- Integration challenges mentioned

Return your analysis in this exact JSON format:
{
  "currentSoftwareTools": "comprehensive list and description of software tools, platforms, and technology currently used",
  "confidence": 0.85,
  "sourceQuotes": [
    {
      "quote": "exact quote from transcript",
      "speaker": "speaker name",
      "reason": "what this indicates about their tech stack",
      "confidence": 0.9
    }
  ],
  "summary": "brief summary of technology tools and systems"
}`,
            service: 'BusinessOverviewOrchestrator'
          },
          {
            field: 'socialPages',
            name: 'Social Media Pages',
            description: 'Social media presence and platform usage',
            prompt: `Analyze this meeting transcript to identify social media presence and digital marketing activities. Look for:
- Specific social media platforms mentioned (Facebook, Instagram, LinkedIn, etc.)
- Social media handles or page names
- Digital marketing strategies discussed
- Online advertising and promotion
- Content creation and posting activities
- Social media challenges or successes
- Online reputation management
- Digital presence goals and objectives
- Influencer or community engagement

Return your analysis in this exact JSON format:
{
  "socialPages": "detailed description of social media presence, platforms used, and digital marketing activities",
  "confidence": 0.85,
  "sourceQuotes": [
    {
      "quote": "exact quote from transcript",
      "speaker": "speaker name",
      "reason": "what this reveals about their social media presence",
      "confidence": 0.9
    }
  ],
  "summary": "brief summary of social media and digital presence"
}`,
            service: 'BusinessOverviewOrchestrator'
          }
        ];

        // Combine personal profile and business overview fields
        const allAnalysisFields = [...analysisFields, ...businessOverviewFields];

        // Get cached analysis data from analysisShareLinks
        const cachedData = analysisLinks.length > 0 && analysisLinks[0].cachedAnalysisData 
          ? analysisLinks[0].cachedAnalysisData 
          : null;

        // Also check sharedAnalysisWorkflowSubmissions for analysis data
        let sharedWorkflowData = null;
        if (analysisLinks.length > 0) {
          const workflowSubmissions = await db.select().from(sharedAnalysisWorkflowSubmissions)
            .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, analysisLinks[0].shareToken));
          
          if (workflowSubmissions.length > 0) {
            const submission = workflowSubmissions[0];
            // Format data to match expected analysis structure
            sharedWorkflowData = {
              // Personal Profile fields
              passions: submission.passions ? {
                value: submission.passions,
                confidence: 0.85,
                sourceQuotes: [],
                summary: submission.passions.substring(0, 100) + '...'
              } : null,
              personality: submission.personality ? {
                value: submission.personality,
                confidence: 0.85,
                sourceQuotes: [],
                summary: submission.personality.substring(0, 100) + '...'
              } : null,
              techComfort: submission.techComfortLevel ? {
                value: submission.techComfortLevel,
                confidence: 0.85,
                sourceQuotes: [],
                summary: submission.techComfortLevel
              } : null,
              freeTime: submission.freeTimeActivities ? {
                value: submission.freeTimeActivities,
                confidence: 0.85,
                sourceQuotes: [],
                summary: submission.freeTimeActivities.substring(0, 100) + '...'
              } : null,
              currentReading: submission.currentReading ? {
                value: submission.currentReading,
                confidence: 0.85,
                sourceQuotes: [],
                summary: submission.currentReading.substring(0, 100) + '...'
              } : null,
              // Business Overview fields
              website: submission.website ? {
                value: submission.website,
                confidence: submission.aiConfidenceScores?.website || 0.75,
                sourceQuotes: [],
                summary: `Website: ${submission.website}`
              } : null,
              industryType: submission.industryType ? {
                value: submission.industryType,
                confidence: submission.aiConfidenceScores?.industryType || 0.75,
                sourceQuotes: [],
                summary: `Industry: ${submission.industryType}`
              } : null,
              businessDescription: submission.businessDescription ? {
                value: submission.businessDescription,
                confidence: submission.aiConfidenceScores?.businessDescription || 0.75,
                sourceQuotes: [],
                summary: submission.businessDescription.substring(0, 100) + '...'
              } : null,
              businessRunningLength: submission.businessRunningLength ? {
                value: submission.businessRunningLength,
                confidence: submission.aiConfidenceScores?.businessRunningLength || 0.75,
                sourceQuotes: [],
                summary: `Running: ${submission.businessRunningLength}`
              } : null,
              primaryClientTypes: submission.primaryClientTypes ? {
                value: Array.isArray(submission.primaryClientTypes) ? submission.primaryClientTypes.join(', ') : submission.primaryClientTypes,
                confidence: submission.aiConfidenceScores?.primaryClientTypes || 0.75,
                sourceQuotes: [],
                summary: `Clients: ${Array.isArray(submission.primaryClientTypes) ? submission.primaryClientTypes.slice(0, 3).join(', ') : submission.primaryClientTypes}`
              } : null,
              coreCompanyValues: submission.coreCompanyValues ? {
                value: Array.isArray(submission.coreCompanyValues) ? submission.coreCompanyValues.join(', ') : submission.coreCompanyValues,
                confidence: submission.aiConfidenceScores?.coreCompanyValues || 0.75,
                sourceQuotes: [],
                summary: `Values: ${Array.isArray(submission.coreCompanyValues) ? submission.coreCompanyValues.slice(0, 3).join(', ') : submission.coreCompanyValues}`
              } : null,
              currentSoftwareTools: submission.currentSoftwareTools ? {
                value: Array.isArray(submission.currentSoftwareTools) ? submission.currentSoftwareTools.join(', ') : submission.currentSoftwareTools,
                confidence: submission.aiConfidenceScores?.currentSoftwareTools || 0.75,
                sourceQuotes: [],
                summary: `Tools: ${Array.isArray(submission.currentSoftwareTools) ? submission.currentSoftwareTools.slice(0, 3).join(', ') : submission.currentSoftwareTools}`
              } : null,
              socialPages: submission.socialPages ? {
                value: Array.isArray(submission.socialPages) ? submission.socialPages.join(', ') : submission.socialPages,
                confidence: submission.aiConfidenceScores?.socialPages || 0.75,
                sourceQuotes: [],
                summary: `Social: ${Array.isArray(submission.socialPages) ? submission.socialPages.slice(0, 2).join(', ') : submission.socialPages}`
              } : null
            };
          }
        }

        // Use shared workflow data if available, otherwise fall back to cached data
        const analysisData = sharedWorkflowData || cachedData;

        // Build response with analysis details (both personal profile and business overview)
        const analysisDetails = allAnalysisFields.map(field => {
          const fieldData = analysisData && (analysisData as any)[field.field];
          const hasOutput = Boolean(fieldData);
          
          return {
            ...field,
            hasOutput,
            output: hasOutput ? fieldData : null,
            status: hasOutput ? 'completed' : 'pending'
          };
        });

        // Separate personal profile and business overview fields for organized display
        const personalProfileDetails = analysisDetails.slice(0, 5); // First 5 are personal profile
        const businessOverviewDetails = analysisDetails.slice(5); // Rest are business overview

        return {
          meetingId,
          meetingTitle: meeting[0].title,
          hasTranscript: transcript.length > 0,
          transcriptLength: transcript.length > 0 ? transcript[0].content?.length || 0 : 0,
          analysisStatus: analysisLinks.length > 0 ? analysisLinks[0].analysisStatus : 'no_analysis',
          analysisFields: analysisDetails,
          personalProfileFields: personalProfileDetails,
          businessOverviewFields: businessOverviewDetails,
          totalFields: allAnalysisFields.length,
          completedFields: analysisDetails.filter(f => f.status === 'completed').length
        };
      }
    );

    res.json({
      success: true,
      analysisDetails: result
    });

  } catch (error) {
    const errorId = debugMeetingError(meetingId, 'get_analysis_details', error as Error, 'high');
    
    res.status(500).json({
      success: false,
      error: 'Failed to get analysis details',
      errorId,
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

// Clear debug data for a meeting
router.post('/debug/:meetingId/clear', async (req, res) => {
  const meetingId = parseInt(req.params.meetingId);
  
  if (isNaN(meetingId)) {
    return res.status(400).json({ error: 'Invalid meeting ID' });
  }

  try {
    MeetingDebugger.clearMeetingDebugData(meetingId);
    
    res.json({
      success: true,
      message: `Debug data cleared for meeting ${meetingId}`
    });
  } catch (error) {
    SharedAnalysisLogger.error('Failed to clear debug data', error, { meetingId });
    res.status(500).json({
      success: false,
      error: 'Failed to clear debug data'
    });
  }
});

// Test multiple meetings
router.post('/test-batch', async (req, res) => {
  const { meetingIds, userId } = req.body;
  
  if (!Array.isArray(meetingIds) || meetingIds.length === 0) {
    return res.status(400).json({ error: 'Invalid meeting IDs array' });
  }

  const results = [];
  const errors = [];

  for (const meetingId of meetingIds) {
    try {
      const testResult = await debuggedMeetingOperation(
        meetingId,
        'batch_meeting_test',
        async () => {
          const meeting = await db.select().from(meetings)
            .where(eq(meetings.id, meetingId))
            .limit(1);

          if (meeting.length === 0) {
            throw new Error(`Meeting ${meetingId} not found`);
          }

          const transcript = await db.select().from(transcripts)
            .where(eq(transcripts.meetingId, meetingId))
            .limit(1);

          return {
            meetingId,
            title: meeting[0].title,
            hasTranscript: transcript.length > 0,
            status: meeting[0].status
          };
        }
      );

      results.push(testResult);
    } catch (error) {
      const errorId = debugMeetingError(meetingId, 'batch_test', error as Error);
      errors.push({
        meetingId,
        error: error instanceof Error ? error.message : String(error),
        errorId
      });
    }
  }

  res.json({
    success: true,
    results,
    errors,
    summary: {
      tested: meetingIds.length,
      successful: results.length,
      failed: errors.length
    }
  });
});

// Get meeting system health
router.get('/health', async (req, res) => {
  try {
    debugMeeting(0, 'system_health_check', 'monitoring');
    
    // Check database connectivity
    const dbTest = await db.select({ count: sql`count(*)` }).from(meetings);
    
    // Check recent meeting activity
    const recentMeetings = await db.select().from(meetings)
      .orderBy(desc(meetings.startTime))
      .limit(10);
    
    // Check analysis status distribution
    const analysisStats = await db
      .select({
        status: analysisShareLinks.analysisStatus,
        count: sql`count(*)`
      })
      .from(analysisShareLinks)
      .groupBy(analysisShareLinks.analysisStatus);

    const health = {
      database: {
        connected: true,
        totalMeetings: parseInt(dbTest[0].count as string)
      },
      recentActivity: {
        recentMeetingsCount: recentMeetings.length,
        lastMeetingTime: recentMeetings[0]?.startTime || null
      },
      analysisSystem: {
        statusDistribution: analysisStats.reduce((acc, stat) => {
          if (stat.status && stat.count) {
            acc[stat.status] = parseInt(stat.count as string);
          }
          return acc;
        }, {} as Record<string, number>)
      },
      timestamp: new Date().toISOString()
    };

    res.json({
      success: true,
      health
    });

  } catch (error) {
    SharedAnalysisLogger.error('Health check failed', error);
    res.status(500).json({
      success: false,
      error: 'Health check failed',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});

export default router;