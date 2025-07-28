import Anthropic from '@anthropic-ai/sdk';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export interface IndustryDetectionResult {
  suggested: string;
  confidence: number;
  alternatives: string[];
  reasoning: string;
  keywords: string[];
}

// Industry categories matching the frontend
const INDUSTRY_CATEGORIES = [
  'Accounting & Bookkeeping',
  'Air Conditioning & Heating',
  'Cleaning Services',
  'Concreting',
  'Electrical & Solar',
  'Fencing',
  'Flooring',
  'Gardening & Landscaping',
  'Handyman Services',
  'Home Security',
  'Insulation',
  'Painting',
  'Pest Control',
  'Plumbing',
  'Pool Services',
  'Roofing & Guttering',
  'Solar & Renewable Energy',
  'Tiling',
  'Tree Services',
  'Waterproofing',
  'General Contracting',
  'Real Estate',
  'Marketing & Digital Services',
  'Healthcare',
  'Professional Services',
  'Technology',
  'Manufacturing',
  'Retail',
  'Hospitality',
  'Other'
];

export async function detectIndustryFromTranscript(
  transcriptContent: string,
  contactName?: string,
  meetingTitle?: string
): Promise<IndustryDetectionResult> {
  try {
    const prompt = `
You are an expert business analyst specializing in industry classification. Analyze the following meeting transcript and detect the most likely industry category.

TRANSCRIPT CONTENT:
${transcriptContent}

ADDITIONAL CONTEXT:
- Contact Name: ${contactName || 'Unknown'}
- Meeting Title: ${meetingTitle || 'Unknown'}

AVAILABLE INDUSTRIES:
${INDUSTRY_CATEGORIES.map((cat, idx) => `${idx + 1}. ${cat}`).join('\n')}

ANALYSIS REQUIREMENTS:
1. Identify specific industry keywords, tools, processes, or challenges mentioned
2. Consider the business context and operational language used
3. Evaluate confidence level based on the strength of evidence
4. Provide 2-3 alternative industries if applicable
5. Explain your reasoning with specific transcript references

RESPONSE FORMAT (JSON only):
{
  "suggested": "Most likely industry from the list above",
  "confidence": 85,
  "alternatives": ["Second choice", "Third choice"],
  "reasoning": "Brief explanation with specific evidence from transcript",
  "keywords": ["keyword1", "keyword2", "keyword3"]
}

CONFIDENCE SCORING GUIDE:
- 90-100%: Multiple specific industry indicators, tools, or processes mentioned
- 80-89%: Clear industry language and context with some specific indicators
- 70-79%: General business context suggests industry with moderate evidence
- 60-69%: Some industry indicators but could fit multiple categories
- 50-59%: Weak evidence, mostly inferential
- Below 50%: Insufficient evidence for reliable classification

Important: Always select from the provided industry list exactly as written. If uncertain, use "Other" and explain why.
`;

    const response = await anthropic.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 1000,
      temperature: 0.3,
      messages: [
        {
          role: 'user',
          content: prompt
        }
      ]
    });

    const responseText = response.content[0]?.type === 'text' ? response.content[0].text : '';
    
    // Parse the JSON response
    let result: IndustryDetectionResult;
    try {
      // Extract JSON from response (in case there's extra text)
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      const jsonString = jsonMatch ? jsonMatch[0] : responseText;
      result = JSON.parse(jsonString);
    } catch (parseError) {
      console.error('Failed to parse industry detection response:', parseError);
      throw new Error('Invalid response format from industry detection');
    }

    // Validate the result
    if (!result.suggested || !INDUSTRY_CATEGORIES.includes(result.suggested)) {
      result.suggested = 'Other';
      result.reasoning = result.reasoning || 'Unable to determine specific industry from transcript';
    }

    // Ensure confidence is within bounds
    result.confidence = Math.max(0, Math.min(100, result.confidence || 50));

    // Ensure alternatives are valid
    result.alternatives = (result.alternatives || [])
      .filter(alt => INDUSTRY_CATEGORIES.includes(alt))
      .slice(0, 3);

    // Ensure keywords array exists
    result.keywords = result.keywords || [];

    return result;

  } catch (error) {
    console.error('Error in industry detection:', error);
    
    // Return fallback result
    return {
      suggested: 'Other',
      confidence: 30,
      alternatives: [],
      reasoning: 'Unable to analyze transcript for industry detection',
      keywords: []
    };
  }
}

// Helper function for quick industry detection from meeting metadata
export async function quickIndustryDetection(
  businessName?: string,
  meetingTitle?: string,
  participantEmails?: string[]
): Promise<IndustryDetectionResult> {
  const context = `
Business Name: ${businessName || 'Unknown'}
Meeting Title: ${meetingTitle || 'Unknown'}
Participant Emails: ${participantEmails?.join(', ') || 'Unknown'}
`;

  try {
    const prompt = `
Analyze the following business context and suggest the most likely industry category:

${context}

Available industries: ${INDUSTRY_CATEGORIES.join(', ')}

Based on business name patterns, email domains, and meeting context, provide your best guess in JSON format:
{
  "suggested": "Industry name from list",
  "confidence": 65,
  "alternatives": ["Alt1", "Alt2"],
  "reasoning": "Brief explanation",
  "keywords": ["extracted", "keywords"]
}

Use lower confidence (50-70%) since this is based on limited metadata.
`;

    const response = await anthropic.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 500,
      temperature: 0.4,
      messages: [
        {
          role: 'user',
          content: prompt
        }
      ]
    });

    const responseText = response.content[0]?.type === 'text' ? response.content[0].text : '';
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    const result = JSON.parse(jsonMatch ? jsonMatch[0] : responseText);

    // Validate and return
    return {
      suggested: INDUSTRY_CATEGORIES.includes(result.suggested) ? result.suggested : 'Other',
      confidence: Math.max(30, Math.min(70, result.confidence || 50)),
      alternatives: (result.alternatives || []).filter((alt: string) => INDUSTRY_CATEGORIES.includes(alt)),
      reasoning: result.reasoning || 'Based on business name and meeting context',
      keywords: result.keywords || []
    };

  } catch (error) {
    console.error('Quick industry detection failed:', error);
    return {
      suggested: 'Other',
      confidence: 40,
      alternatives: [],
      reasoning: 'Unable to determine from available context',
      keywords: []
    };
  }
}