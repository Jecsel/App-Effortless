import OpenAI from "openai";

// the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export interface BusinessOverviewData {
  website: string;
  socialMediaPages: string;
  businessRunningLength: string;
  businessBrief: string;
  companyValues: string;
  clientTypes: string;
  busyImpactExperience: string;
}

export async function generateBusinessOverview(
  transcript: string,
  contactData: {
    fullName: string;
    email: string;
    mobile: string;
    companyWebsite: string;
    industry: string;
    // About You fields
    birthday: string;
    passions: string;
    personality: string;
    techSavviness: string;
    freeTimeActivities: string;
    currentBook: string;
    // Your Role fields
    businessChallenges: string;
    timeSpending: string;
    teamDetails: string;
    teamNames: string;
    timeManagement: string;
    overwhelmStress: string;
  }
): Promise<BusinessOverviewData> {
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini", // Using the fastest and cheapest model
      messages: [
        {
          role: "system",
          content: `You are an AI assistant that extracts business overview information from meeting transcripts and user data. 
          
          Based on the provided transcript and user information, generate business overview data in JSON format.
          
          Extract or intelligently infer the following fields:
          - website: Use provided website or extract from conversation
          - socialMediaPages: Any social media mentions (Facebook, Instagram, LinkedIn pages)
          - businessRunningLength: How long the business has been operating
          - businessBrief: What they do, who they serve, where they operate, value proposition
          - companyValues: Core values, decision drivers, principles mentioned
          - clientTypes: Customer demographics, work split percentages
          - busyImpactExperience: What suffers first when busy from client perspective
          
          If information isn't explicitly mentioned, make reasonable inferences based on:
          - Industry context
          - Business challenges mentioned
          - Team structure described
          - Client interactions discussed
          
          Keep responses professional, concise, and based on actual conversation content.
          Return valid JSON only.`
        },
        {
          role: "user",
          content: `Contact Information:
          Name: ${contactData.fullName}
          Email: ${contactData.email}
          Website: ${contactData.companyWebsite}
          Industry: ${contactData.industry}
          
          Personal Profile:
          Passions: ${contactData.passions}
          Personality: ${contactData.personality}
          Tech Savviness: ${contactData.techSavviness}
          
          Role Information:
          Business Challenges: ${contactData.businessChallenges}
          Time Spending: ${contactData.timeSpending}
          Team Details: ${contactData.teamDetails}
          Team Names/Roles: ${contactData.teamNames}
          Overwhelm/Stress: ${contactData.overwhelmStress}
          
          Meeting Transcript:
          ${transcript}
          
          Generate business overview data in JSON format with the fields: website, socialMediaPages, businessRunningLength, businessBrief, companyValues, clientTypes, busyImpactExperience`
        }
      ],
      response_format: { type: "json_object" },
      temperature: 0.3,
      max_tokens: 1500
    });

    const result = JSON.parse(response.choices[0].message.content || '{}');
    
    return {
      website: result.website || contactData.companyWebsite || '',
      socialMediaPages: result.socialMediaPages || '',
      businessRunningLength: result.businessRunningLength || '',
      businessBrief: result.businessBrief || '',
      companyValues: result.companyValues || '',
      clientTypes: result.clientTypes || '',
      busyImpactExperience: result.busyImpactExperience || ''
    };
  } catch (error) {
    console.error('Error generating business overview:', error);
    // Return empty data structure on error
    return {
      website: contactData.companyWebsite || '',
      socialMediaPages: '',
      businessRunningLength: '',
      businessBrief: '',
      companyValues: '',
      clientTypes: '',
      busyImpactExperience: ''
    };
  }
}