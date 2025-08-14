import OpenAI from "openai";
import type { JobInvite } from "@shared/schema";

// the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

interface WorkflowData {
  step1?: {
    fullName?: string;
    email?: string;
    mobile?: string;
    birthday?: string;
    passions?: string;
    personality?: string;
    techComfortLevel?: string;
    freeTimeActivities?: string;
    currentReading?: string;
  };
  step2?: {
    website?: string;
    socialPages?: string[];
    industryType?: string;
    businessDescription?: string;
    primaryClientTypes?: string[];
    coreCompanyValues?: string[];
    businessRunningLength?: string;
    currentSoftwareTools?: string[];
  };
  step3?: {
    currentChallenges?: string[];
    busyImpactData?: any;
    timeAllocationData?: any;
    teamStructureData?: any;
    goals12Months?: string[];
  };
  step4?: {
    coreObjectives?: string[];
  };
  step5?: {
    keyTasks?: Array<{
      title: string;
      description: string;
      impactRating: number;
      effortRating: number;
      estimatedHours?: number;
    }>;
    talentWorkHours?: string;
    talentWorkTimezone?: string;
  };
}

export interface JobInviteAnalysisResult {
  companySummary: string;
  companyDescription: string;
  companySize: string;
  companyChallenges: string[];
  jobTitle: string;
  candidateFacingDescription: string;
  responsibilities: string[];
  requirements: string[];
  roleScope: string;
  workingHours: string;
  timezone: string;
  additionalExpectations: string[];
  aiConfidenceScore: number;
}

export async function generateJobInviteWithAI(
  workflowData: WorkflowData,
  meetingId: number
): Promise<JobInviteAnalysisResult> {
  try {
    console.log('🤖 Starting job invite AI generation');
    console.log('📊 Input workflow data:', {
      step1Keys: Object.keys(workflowData.step1 || {}),
      step2Keys: Object.keys(workflowData.step2 || {}),
      step3Keys: Object.keys(workflowData.step3 || {}),
      step4Keys: Object.keys(workflowData.step4 || {}),
      step5Keys: Object.keys(workflowData.step5 || {}),
      meetingId
    });
    
    const prompt = createJobInvitePrompt(workflowData);
    console.log('📝 Generated prompt length:', prompt.length);
    
    console.log('🔗 Making OpenAI API call...');
    const response = await openai.chat.completions.create({
      model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
      messages: [
        {
          role: "system",
          content: `You are an expert HR consultant and job description writer. Create a comprehensive job invite based on meeting analysis data. 

Your response must be valid JSON with the following structure:
{
  "companySummary": "string (2-3 sentences about the company)",
  "companyDescription": "string (what the company does)",
  "companySize": "string (assessment of company size based on data)",
  "companyChallenges": ["array of key challenges the company faces"],
  "jobTitle": "string (appropriate job title for the role)",
  "candidateFacingDescription": "string (4-5 sentences speaking directly to candidates)",
  "responsibilities": ["array of core responsibilities"],
  "requirements": ["array of requirements and qualifications"],
  "roleScope": "string (overall scope and importance of the role)",
  "workingHours": "string (working hours and schedule)",
  "timezone": "string (timezone information)",
  "additionalExpectations": ["array of additional expectations"],
  "aiConfidenceScore": number (0-1 confidence in the analysis)
}

Guidelines:
- Keep candidate-facing description conversational and direct
- Don't mention the client by name in job descriptions
- Align responsibilities with core objectives from Step 4
- Base requirements on key tasks from Step 5
- Use data from all workflow steps for comprehensive analysis
- Be specific and actionable in all sections`
        },
        {
          role: "user",
          content: prompt
        }
      ],
      response_format: { type: "json_object" },
      temperature: 0.7,
    });

    console.log('📨 OpenAI response received');
    const responseContent = response.choices[0].message.content || '{}';
    console.log('📄 Raw response content:', responseContent.substring(0, 500) + '...');
    
    const result = JSON.parse(responseContent);
    console.log('✅ Parsed JSON result:', {
      hasCompanySummary: !!result.companySummary,
      hasJobTitle: !!result.jobTitle,
      responsibilitiesCount: Array.isArray(result.responsibilities) ? result.responsibilities.length : 0,
      requirementsCount: Array.isArray(result.requirements) ? result.requirements.length : 0
    });
    
    // Validate the response structure
    const analysisResult: JobInviteAnalysisResult = {
      companySummary: result.companySummary || 'Analysis not available',
      companyDescription: result.companyDescription || 'Company description not available',
      companySize: result.companySize || 'Size not determined',
      companyChallenges: Array.isArray(result.companyChallenges) ? result.companyChallenges : [],
      jobTitle: result.jobTitle || 'Virtual Assistant',
      candidateFacingDescription: result.candidateFacingDescription || 'Exciting opportunity to join our team',
      responsibilities: Array.isArray(result.responsibilities) ? result.responsibilities : [],
      requirements: Array.isArray(result.requirements) ? result.requirements : [],
      roleScope: result.roleScope || 'Supporting business operations',
      workingHours: result.workingHours || workflowData.step5?.talentWorkHours || 'To be determined',
      timezone: result.timezone || workflowData.step5?.talentWorkTimezone || 'To be determined',
      additionalExpectations: Array.isArray(result.additionalExpectations) ? result.additionalExpectations : [],
      aiConfidenceScore: typeof result.aiConfidenceScore === 'number' ? result.aiConfidenceScore : 0.7,
    };

    console.log('🎯 Final analysis result prepared:', {
      jobTitle: analysisResult.jobTitle,
      companySummary: analysisResult.companySummary.substring(0, 100) + '...',
      confidenceScore: analysisResult.aiConfidenceScore
    });
    
    return analysisResult;
  } catch (error) {
    console.error('❌ Failed to generate job invite with AI:', error);
    console.error('❌ Error details:', {
      message: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : 'No stack trace',
      name: error instanceof Error ? error.name : 'Unknown error type'
    });
    throw new Error('Failed to analyze workflow data for job invite generation: ' + (error instanceof Error ? error.message : 'Unknown error'));
  }
}

function createJobInvitePrompt(workflowData: WorkflowData): string {
  return `
Based on this comprehensive meeting analysis data, create a detailed job invite:

PERSONAL PROFILE (Step 1):
${JSON.stringify(workflowData.step1 || {}, null, 2)}

BUSINESS CORE (Step 2):
${JSON.stringify(workflowData.step2 || {}, null, 2)}

OPERATIONAL INSIGHTS (Step 3):
${JSON.stringify(workflowData.step3 || {}, null, 2)}

CORE OBJECTIVES (Step 4):
${JSON.stringify(workflowData.step4 || {}, null, 2)}

KEY TASKS (Step 5):
${JSON.stringify(workflowData.step5 || {}, null, 2)}

Create a job invite with:

COMPANY OVERVIEW:
1. Give a summary of the company looking to find a talent/virtual assistant (2-3 sentences)
2. What does the company do? (based on business description and industry)
3. How big is the company? (assess based on team structure, revenue indicators, etc.)
4. What are the challenges of the company? (from current challenges and operational insights)

JOB DESCRIPTION:
1. List down the candidate-facing job description (4-5 sentences) and the responsibilities, requirements, and the scope of the role
2. If there are multiple job descriptions, make sure to capture all of them
3. The candidate-facing job description should describe a bit about the role, why it's exciting, and why it's important, and should be written in the tone of talking directly to the candidate
4. You should speak generally about the client's business in the candidate-facing job description, and not mention them by name
5. Make sure the job description is aligned with the client approved core role objectives and tasks from the analysis
6. Add the working hours (including timezone) and other expectations from the talent/virtual assistant

Focus on creating an engaging, comprehensive job invite that would attract the right candidate while accurately reflecting the company's needs and culture.
`;
}