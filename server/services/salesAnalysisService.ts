import { db } from '../db.js';
import { meetings, transcripts, salesAnalyses, sharedAnalysisWorkflowSubmissions } from '../../shared/schema.js';
import { eq, and, isNull } from 'drizzle-orm';
import { SalesAnalysisResult } from '../../shared/types.js';
import { aiProvider } from './unifiedAIProvider.js';

/*
<important_code_snippet_instructions>
The unified AI provider will automatically handle model selection.
It will try Claude first and fallback to OpenAI if needed.
</important_code_snippet_instructions>
*/

class SalesAnalysisService {
  constructor() {
    // No longer need to check for ANTHROPIC_API_KEY specifically
    // The unified AI provider will handle availability checks
  }

  // Overloaded method for direct text analysis
  async analyzeTradieVAMeeting(input: string): Promise<SalesAnalysisResult>;
  async analyzeTradieVAMeeting(input: number): Promise<SalesAnalysisResult | null>;
  async analyzeTradieVAMeeting(input: string | number): Promise<SalesAnalysisResult | null> {
    if (typeof input === 'string') {
      // Direct text analysis
      return await this.performAIAnalysis(input, 'TradieVA Strategy Session');
    } else {
      // Meeting ID analysis
      return await this.analyzeTradieVAMeetingById(input);
    }
  }

  // Method for analyzing with feedback incorporation
  async analyzeTradieVAMeetingWithFeedback(
    transcriptText: string,
    meetingTitle: string,
    feedbackContext: Array<{ section: string; feedback: string; type: string }>,
    improvementAreas: string[]
  ): Promise<SalesAnalysisResult> {
    const feedbackInstructions = feedbackContext.length > 0 
      ? `\n\nIMPORTANT: Previous analysis feedback to incorporate:
${feedbackContext.map(f => `- ${f.section}: ${f.feedback} (${f.type})`).join('\n')}

Please address these feedback points in your new analysis.`
      : '';

    const improvementInstructions = improvementAreas.length > 0
      ? `\n\nSpecific areas to focus on for improvement:
${improvementAreas.map(area => `- ${area}`).join('\n')}`
      : '';

    const enhancedPrompt = `You are an expert business analyst specializing in TradieVA (Virtual Assistant) strategy sessions. Your task is to analyze this meeting transcript and extract key business intelligence insights, incorporating previous feedback.${feedbackInstructions}${improvementInstructions}

Meeting: ${meetingTitle}

Transcript:
${transcriptText}

Focus on:
- Current business pain points and operational challenges
- What the company values and their culture
- Specific deliverables and performance expectations for the VA
- Detailed job requirements and qualifications
- Ideal candidate characteristics and skills

Please address any feedback provided and improve upon previous analysis. Only include information that is explicitly mentioned or can be reasonably inferred from the conversation. Use direct quotes from the transcript to support your analysis.

Please return your analysis in the following JSON structure:

{
  "currentChallenges": {
    "challenges": ["challenge1", "challenge2", ...],
    "confidenceScore": 75,
    "keyQuotes": ["Quote about challenges"]
  },
  "companyValues": {
    "values": ["value1", "value2", ...],
    "confidenceScore": 80,
    "keyQuotes": ["Quote about company values"]
  },
  "roleSpecifications": {
    "coreOutcomes": ["outcome1", "outcome2", ...],
    "kpis": ["kpi1", "kpi2", ...],
    "reportingStructure": "description of reporting",
    "communicationCadence": "frequency and style",
    "growthPath": "career progression path",
    "confidenceScore": 75,
    "keyQuotes": ["Quote about role expectations"]
  },
  "jobDescription": {
    "positionTitle": "Specific title for the VA role",
    "companyContext": "Brief description of the company",
    "primaryResponsibilities": ["Responsibility 1", "Responsibility 2"],
    "requiredQualifications": ["Must-have qualification 1"],
    "preferredQualifications": ["Nice-to-have qualification 1"],
    "performanceExpectations": ["Expectation 1", "Expectation 2"],
    "confidenceScore": 90,
    "keyQuotes": ["Quote about job requirements"]
  },
  "talentProfile": {
    "technicalSkills": [
      {"skill": "Skill name", "proficiencyLevel": "Basic/Intermediate/Advanced"},
      {"skill": "Another skill", "proficiencyLevel": "Intermediate"}
    ],
    "industryExperience": ["Experience requirement 1"],
    "personalityTraits": ["Trait 1", "Trait 2"],
    "workStylePreferences": ["Preference 1", "Preference 2"],
    "learningAgilityRequirements": ["Learning requirement 1"],
    "confidenceScore": 80,
    "keyQuotes": ["Quote about desired candidate profile"]
  },
  "overallConfidence": 82,
  "missingInformation": ["Information category that wasn't discussed"]
}`;

    try {
      const response = await aiProvider.getCompletion({
        prompt: enhancedPrompt,
        maxTokens: 6000,
        temperature: 0.3,
        responseFormat: 'json'
      });

      const content = response.content;

      // Parse the JSON response with error handling
      let jsonText = content;
      
      // Clean response
      if (jsonText.includes('```json')) {
        jsonText = jsonText.replace(/```json\s*/g, '').replace(/```\s*$/g, '');
      } else if (jsonText.includes('```')) {
        jsonText = jsonText.replace(/```\s*/g, '').replace(/```\s*$/g, '');
      }
      
      jsonText = jsonText.trim();
      
      let analysisResult: SalesAnalysisResult;
      try {
        analysisResult = JSON.parse(jsonText) as SalesAnalysisResult;
      } catch (parseError) {
        // Fix common JSON issues
        const fixedJson = jsonText.replace(/,(\s*[}\]])/g, '$1');
        analysisResult = JSON.parse(fixedJson) as SalesAnalysisResult;
      }

      
      return analysisResult;

    } catch (error) {
      
      throw error;
    }
  }

  private async analyzeTradieVAMeetingById(meetingId: number): Promise<SalesAnalysisResult | null> {
    try {
      // Get meeting and transcript data
      const meeting = await db
        .select({
          id: meetings.id,
          title: meetings.title,
          startTime: meetings.startTime,
          transcript: transcripts.content,
          rawText: transcripts.rawText
        })
        .from(meetings)
        .leftJoin(transcripts, eq(meetings.id, transcripts.meetingId))
        .where(eq(meetings.id, meetingId))
        .limit(1);

      if (!meeting[0] || !meeting[0].transcript) {
        
        return null;
      }

      const meetingData = meeting[0];
      
      // Check if this is a TradieVA or BuildersVA meeting (Strategy Session, Kick-off, Follow-up, etc.)
      const titleLower = meetingData.title.toLowerCase();
      const isTradieVAMeeting = titleLower.includes('tradieva') || 
                               titleLower.includes('tradiev') ||
                               titleLower.includes('tradie va') ||
                               titleLower.includes('buildersva') ||
                               titleLower.includes('contractorva') ||
                               titleLower.includes('strategy session') ||
                               titleLower.includes('kick-off') ||
                               titleLower.includes('follow-up');
      
      if (!isTradieVAMeeting) {
        
        return null;
      }

      // Convert transcript array to readable text
      const transcriptText = this.formatTranscriptForAnalysis(meetingData.transcript as any[]);
      
      // Perform AI analysis
      const analysisResult = await this.performAIAnalysis(transcriptText, meetingData.title);
      
      // Save analysis to database
      await this.saveAnalysisToDatabase(meetingId, analysisResult);
      
      return analysisResult;
      
    } catch (error) {
      
      throw error;
    }
  }

  private formatTranscriptForAnalysis(transcriptEntries: any[]): string {
    if (!Array.isArray(transcriptEntries)) {
      return '';
    }

    return transcriptEntries
      .map(entry => `[${entry.timestamp}] ${entry.speaker}: ${entry.text}`)
      .join('\n');
  }

  private async performAIAnalysis(transcriptText: string, meetingTitle: string): Promise<SalesAnalysisResult> {
    const analysisPrompt = `You are an expert business analyst specializing in TradieVA (Virtual Assistant for Trades/Construction) strategy sessions. You're analyzing a sales consultation where a construction/trades business owner discusses their operational challenges and VA hiring needs.

CONSTRUCTION INDUSTRY CONTEXT:
TradieVA specializes in providing virtual assistants to trades businesses (electrical, plumbing, HVAC, general contracting, etc.). These businesses face unique challenges:
- Project management and scheduling coordination
- Customer communication and follow-up
- Estimating and quoting processes
- Subcontractor management
- Administrative overload preventing growth
- Need for industry-specific knowledge

MEETING CONTEXT:
Meeting Title: ${meetingTitle}
This is a strategy session where the business owner discusses:
- Current operational bottlenecks and pain points
- Areas where a VA could provide immediate impact
- Business culture and working style preferences
- Specific role requirements and expectations
- Performance metrics and success indicators

ANALYSIS INSTRUCTIONS:
1. Be Liberal with Reasonable Inferences: Construction business owners often imply needs without stating them directly
2. Use Industry Knowledge: Apply trades business context to interpret comments
3. Confidence Scoring Guidelines:
   - 90-100%: Explicitly stated with specific details
   - 70-89%: Clearly implied or reasonably inferred from context
   - 50-69%: Some indication present, industry-standard assumption
   - 30-49%: Weak indicators, educated guess based on business type
   - 0-29%: No relevant information found

4. Quote Selection: Prioritize quotes that reveal business pain points, communication style, work preferences, VA role requirements, and performance expectations.

Transcript:
${transcriptText}

CRITICAL: Your response must be ONLY valid JSON without any additional text, code blocks, or formatting. No markdown, no explanations - just the raw JSON object.

EXTRACT THE FOLLOWING STRUCTURED ANALYSIS:

{
  "currentChallenges": {
    "challenges": ["Specific operational challenges, scaling issues, admin bottlenecks"],
    "confidenceScore": 75,
    "keyQuotes": ["Direct quotes about business pain points"]
  },
  "companyValues": {
    "values": ["Company culture indicators, work style preferences, business philosophy"],
    "confidenceScore": 70,
    "keyQuotes": ["Quotes revealing company values and culture"]
  },
  "roleSpecifications": {
    "coreOutcomes": ["What the VA must achieve", "Primary deliverables", "Success indicators"],
    "kpis": ["Measurable performance metrics", "Success benchmarks with numbers"],
    "reportingStructure": "How VA reports to owner/team",
    "communicationCadence": "Frequency and style of check-ins",
    "growthPath": "How role evolves as business scales",
    "confidenceScore": 75,
    "keyQuotes": ["Quotes about VA role expectations and deliverables"]
  },
  "jobDescription": {
    "positionTitle": "Administrative Assistant / Operations Coordinator / Project Coordinator",
    "companyContext": "Description of the construction/trades business",
    "primaryResponsibilities": ["Customer communication", "Scheduling", "Admin tasks", "Project coordination"],
    "requiredQualifications": ["Must-have skills and experience"],
    "preferredQualifications": ["Nice-to-have qualifications"],
    "performanceExpectations": ["Clear performance standards"],
    "confidenceScore": 85,
    "keyQuotes": ["Quotes about specific job requirements"]
  },
  "talentProfile": {
    "technicalSkills": [
      {"skill": "CRM software", "proficiencyLevel": "Intermediate"},
      {"skill": "Scheduling systems", "proficiencyLevel": "Advanced"},
      {"skill": "Customer service", "proficiencyLevel": "Advanced"}
    ],
    "industryExperience": ["Construction industry knowledge", "Trades business experience"],
    "personalityTraits": ["Professional", "Detail-oriented", "Proactive"],
    "workStylePreferences": ["Independent worker", "Tech-savvy", "Customer-focused"],
    "learningAgilityRequirements": ["Ability to learn business processes", "Adaptability"],
    "confidenceScore": 80,
    "keyQuotes": ["Quotes about ideal candidate characteristics"]
  },
  "coreRoleObjectives": {
    "objectives": [
      {
        "objective": "Improve customer communication response times and follow-up consistency",
        "measurableMetric": "Respond to all customer inquiries within 4 hours, 90% customer satisfaction",
        "timeline": "Within 30 days of onboarding",
        "dependencies": ["Access to CRM system", "Customer communication training", "Business process documentation"]
      }
    ],
    "confidenceScore": 85,
    "keyQuotes": ["Quotes supporting specific VA objectives"]
  },
  "overallConfidence": 78,
  "missingInformation": ["Specific information categories not discussed"]
}

ANALYSIS FOCUS AREAS:
- Operational Bottlenecks: What's preventing business growth?
- Admin Overload: Which tasks consume too much owner time?
- Customer Experience: How can VA improve client satisfaction?
- Process Gaps: What systems/processes need VA support?
- Growth Enablers: How can VA help scale the business?
- Communication Style: Owner's preferred working style with VA
- Industry Requirements: Construction-specific needs and challenges

Extract insights liberally but ground them in actual conversation content. Use your construction industry knowledge to interpret implications and fill reasonable gaps.

FORMATTING REQUIREMENTS:
- Return ONLY the JSON object - no markdown, no code blocks, no additional text
- Ensure all arrays have proper comma separation between elements
- Ensure all strings are properly quoted
- Ensure all object properties are separated by commas
- End all arrays and objects properly with ] and }
- Double-check your JSON syntax before responding`;

    try {
      
      
      // Use unified AI provider (will try Claude first, fallback to OpenAI if needed)
      const response = await aiProvider.getCompletion({
        prompt: analysisPrompt,
        maxTokens: 6000,
        temperature: 0.3,
        responseFormat: 'json'
      });

      
      const content = response.content;
      
      
      

      // Clean the response text to extract JSON
      let jsonText = content;
      
      // Remove code block markers if present
      if (jsonText.includes('```json')) {
        jsonText = jsonText.replace(/```json\s*/g, '').replace(/```\s*$/g, '');
      } else if (jsonText.includes('```')) {
        jsonText = jsonText.replace(/```\s*/g, '').replace(/```\s*$/g, '');
      }
      
      // Trim whitespace
      jsonText = jsonText.trim();
      
      
      
      
      // Try to fix common JSON issues before parsing
      let fixedText = jsonText;
      
      // Fix trailing commas in arrays and objects
      fixedText = fixedText.replace(/,(\s*[}\]])/g, '$1');
      
      // Fix missing commas between array elements (common AI mistake)
      fixedText = fixedText.replace(/"\s*\n\s*"/g, '",\n      "');
      fixedText = fixedText.replace(/"\s*\n\s*\]/g, '"\n    ]');
      
      // Fix missing commas between object properties
      fixedText = fixedText.replace(/"\s*\n\s*"/g, '",\n    "');
      
      // Fix unclosed strings (add missing quotes)
      const lines = fixedText.split('\n');
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (line.includes('"') && !line.endsWith('",') && !line.endsWith('"') && !line.endsWith('"]') && !line.endsWith('}')) {
          if (line.split('"').length % 2 === 0) { // odd number of quotes means unclosed string
            lines[i] = line + '"';
          }
        }
      }
      fixedText = lines.join('\n');
      
      // Fix incomplete JSON at the end
      if (!fixedText.trim().endsWith('}')) {
        
        
        // Try to find the last complete field
        const lastCompleteIndex = Math.max(
          fixedText.lastIndexOf('"]'),
          fixedText.lastIndexOf('"}'),
          fixedText.lastIndexOf('}]')
        );
        
        if (lastCompleteIndex > 0) {
          // Truncate at the last complete field and add necessary closing
          fixedText = fixedText.substring(0, lastCompleteIndex + 2);
          
          // Count open/close braces to determine missing closing braces
          const openBraces = (fixedText.match(/\{/g) || []).length;
          const closeBraces = (fixedText.match(/\}/g) || []).length;
          const missingBraces = openBraces - closeBraces;
          
          if (missingBraces > 0) {
            fixedText += '\n' + '}'.repeat(missingBraces);
          }
        }
      }
      
      
      
      
      // Parse the JSON response with comprehensive error recovery
      let analysisResult: SalesAnalysisResult;
      try {
        analysisResult = JSON.parse(fixedText) as SalesAnalysisResult;
      } catch (parseError) {
        
        
        
        // Try multiple recovery strategies
        analysisResult = this.attemptJSONRecovery(fixedText, parseError);
      }
      
      
      
      // Validate the structure
      this.validateAnalysisResult(analysisResult);
      
      return analysisResult;
      
    } catch (error) {
      
      console.error('Error details:', {
        message: error instanceof Error ? error.message : 'Unknown message',
        name: error instanceof Error ? error.name : 'Unknown error type',
        stack: error instanceof Error ? error.stack : 'No stack trace available'
      });
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      throw new Error(`AI analysis failed: ${errorMessage}`);
    }
  }

  private attemptJSONRecovery(jsonText: string, originalError: any): SalesAnalysisResult {
    
    
    // Strategy 1: Find error position and try to fix array syntax
    if (originalError instanceof Error && originalError.message.includes('position')) {
      const positionMatch = originalError.message.match(/position (\d+)/);
      if (positionMatch) {
        const errorPos = parseInt(positionMatch[1]);
        
        
        // Look at the context around the error
        const context = jsonText.substring(Math.max(0, errorPos - 50), errorPos + 50);
        
        
        // Try to fix common array syntax issues
        let fixedJson = jsonText;
        
        // Fix missing commas between array elements
        fixedJson = fixedJson.replace(/"\s+"/g, '", "');
        fixedJson = fixedJson.replace(/"\s+\]/g, '"]');
        fixedJson = fixedJson.replace(/}\s+"/g, '}, "');
        fixedJson = fixedJson.replace(/}\s+{/g, '}, {');
        
        try {
          return JSON.parse(fixedJson) as SalesAnalysisResult;
        } catch (secondError) {
          
        }
      }
    }
    
    // Strategy 2: Progressive truncation to find valid JSON
    for (let i = jsonText.length - 1; i > jsonText.length / 2; i--) {
      if (jsonText[i] === '}') {
        const truncated = jsonText.substring(0, i + 1);
        try {
          const result = JSON.parse(truncated) as SalesAnalysisResult;
          
          return result;
        } catch (error) {
          // Continue trying shorter versions
        }
      }
    }
    
    // Strategy 3: Try to rebuild minimal valid structure
    
    const fallbackResult: SalesAnalysisResult = {
      currentChallenges: {
        challenges: ["Unable to parse full analysis - JSON malformed"],
        confidenceScore: 0,
        keyQuotes: []
      },
      companyValues: {
        values: ["Analysis incomplete due to parsing error"],
        confidenceScore: 0,
        keyQuotes: []
      },
      roleSpecifications: {
        coreOutcomes: ["Please re-run analysis"],
        kpis: [],
        reportingStructure: "Not determined",
        communicationCadence: "Not determined",
        growthPath: "Not determined",
        confidenceScore: 0,
        keyQuotes: []
      },
      jobDescription: {
        positionTitle: "Virtual Assistant",
        companyContext: "Analysis failed to parse",
        primaryResponsibilities: ["Re-run analysis required"],
        requiredQualifications: [],
        preferredQualifications: [],
        performanceExpectations: [],
        confidenceScore: 0,
        keyQuotes: []
      },
      talentProfile: {
        technicalSkills: [],
        industryExperience: [],
        personalityTraits: [],
        workStylePreferences: [],
        learningAgilityRequirements: [],
        confidenceScore: 0,
        keyQuotes: []
      },
      coreRoleObjectives: {
        objectives: [],
        confidenceScore: 0,
        keyQuotes: []
      },
      overallConfidence: 0,
      missingInformation: ["Complete analysis failed due to JSON parsing error"]
    };
    
    throw new Error(`JSON recovery failed. Original error: ${originalError instanceof Error ? originalError.message : 'Unknown error'}`);
  }

  private validateAnalysisResult(result: any): void {
    const requiredFields = [
      'currentChallenges', 'companyValues', 'roleSpecifications', 
      'jobDescription', 'talentProfile', 'coreRoleObjectives', 'overallConfidence', 'missingInformation'
    ];
    
    for (const field of requiredFields) {
      if (!(field in result)) {
        throw new Error(`Missing required field: ${field}`);
      }
    }
    
    // Validate confidence scores are numbers between 0 and 100
    const confidenceFields = ['currentChallenges', 'companyValues', 'roleSpecifications', 'jobDescription', 'talentProfile', 'coreRoleObjectives'];
    for (const field of confidenceFields) {
      if (result[field] && typeof result[field].confidenceScore === 'number') {
        if (result[field].confidenceScore < 0 || result[field].confidenceScore > 100) {
          console.warn(`Invalid confidence score for ${field}: ${result[field].confidenceScore}`);
        }
      }
    }
  }

  private async saveAnalysisToDatabase(meetingId: number, analysis: SalesAnalysisResult): Promise<void> {
    try {
      // Check if analysis already exists for this meeting
      const existing = await db
        .select()
        .from(salesAnalyses)
        .where(eq(salesAnalyses.meetingId, meetingId))
        .limit(1);

      const analysisData = {
        meetingId,
        currentChallenges: analysis.currentChallenges,
        companyValues: analysis.companyValues,
        roleSpecifications: analysis.roleSpecifications,
        jobDescription: analysis.jobDescription,
        talentProfile: analysis.talentProfile,
        coreRoleObjectives: analysis.coreRoleObjectives,
        overallConfidence: analysis.overallConfidence,
        missingInformation: analysis.missingInformation,
        analyzedAt: new Date()
      };

      if (existing.length > 0) {
        // Update existing analysis
        await db
          .update(salesAnalyses)
          .set(analysisData)
          .where(eq(salesAnalyses.meetingId, meetingId));
        
      } else {
        // Insert new analysis
        await db
          .insert(salesAnalyses)
          .values(analysisData);
        
      }

    } catch (error) {
      
      throw error;
    }
  }

  async getAnalysisForMeeting(meetingId: number): Promise<SalesAnalysisResult | null> {
    try {
      const result = await db
        .select()
        .from(salesAnalyses)
        .where(eq(salesAnalyses.meetingId, meetingId))
        .limit(1);

      if (result.length === 0) {
        
        return null;
      }

      // Fetch Step 3 data from sharedAnalysisWorkflowSubmissions
      const workflowData = await db
        .select({
          timeAllocationData: sharedAnalysisWorkflowSubmissions.timeAllocationData,
          teamStructureData: sharedAnalysisWorkflowSubmissions.teamStructureData,
          busyImpactData: sharedAnalysisWorkflowSubmissions.busyImpactData,
          goals12Months: sharedAnalysisWorkflowSubmissions.goals12Months
        })
        .from(sharedAnalysisWorkflowSubmissions)
        .where(eq(sharedAnalysisWorkflowSubmissions.meetingId, meetingId))
        .limit(1);

      // Merge the Step 3 data with the sales analysis data
      const analysisWithStep3 = {
        ...result[0],
        // Add Step 3 operational insights data if available
        ...(workflowData.length > 0 && {
          timeAllocation: workflowData[0].timeAllocationData,
          teamStructure: workflowData[0].teamStructureData,
          busyImpact: workflowData[0].busyImpactData,
          goals12Months: workflowData[0].goals12Months
        })
      } as SalesAnalysisResult;

      return analysisWithStep3;
      
    } catch (error) {
      
      throw error;
    }
  }

  async clearAnalysisForMeeting(meetingId: number): Promise<{ success: boolean; message: string }> {
    try {
      // Delete the sales analysis for this meeting
      const result = await db
        .delete(salesAnalyses)
        .where(eq(salesAnalyses.meetingId, meetingId));

      // In PostgreSQL with Drizzle, delete doesn't return changes count
      // So we check if any rows were deleted by trying to find the record first
      console.log(`✅ Delete operation completed for meeting ${meetingId}`);
      return { 
        success: true, 
        message: 'Analysis cleared successfully' 
      };
    } catch (error) {
      console.error(`❌ Failed to clear analysis for meeting ${meetingId}:`, error);
      throw error;
    }
  }

  async analyzeAllTradieVAMeetings(): Promise<{ analyzed: number; failed: number }> {
    try {
      // Get all TradieVA meetings without analysis
      const meetingsToAnalyze = await db
        .select({ id: meetings.id, title: meetings.title })
        .from(meetings)
        .leftJoin(salesAnalyses, eq(meetings.id, salesAnalyses.meetingId))
        .where(and(
          isNull(salesAnalyses.id),
          // Add condition to only analyze TradieVA meetings
        ))
        .limit(50); // Limit to avoid overwhelming the API

      let analyzed = 0;
      let failed = 0;

      for (const meeting of meetingsToAnalyze) {
        try {
          await this.analyzeTradieVAMeetingById(meeting.id);
          analyzed++;
          
        } catch (error) {
          failed++;
          
        }
      }

      return { analyzed, failed };
      
    } catch (error) {
      
      throw error;
    }
  }
}

export const salesAnalysisService = new SalesAnalysisService();