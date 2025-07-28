import Anthropic from '@anthropic-ai/sdk';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export interface FieldSuggestion {
  field: string;
  label: string;
  value: string;
  confidence: number;
  evidence: string[];
  alternatives?: string[];
}

export interface SmartExtractionResult {
  highConfidenceFields: FieldSuggestion[];    // ≥80% confidence - auto-fill
  mediumConfidenceFields: FieldSuggestion[];  // 60-79% confidence - suggestions
  lowConfidenceFields: FieldSuggestion[];     // 50-59% confidence - hints only
  extractionSummary: {
    totalFields: number;
    autoFilled: number;
    suggested: number;
    manual: number;
  };
}

// Field definitions with extraction prompts
const EXTRACTABLE_FIELDS = {
  businessBrief: {
    label: 'Business Brief/Description',
    prompt: 'Extract a 2-3 sentence description of what this business does, their main services, and target market.',
    examples: ['Residential electrical services specializing in solar installations and home automation', 'Commercial plumbing contractor focusing on new construction and emergency repairs']
  },
  clientTypes: {
    label: 'Primary Client Types',
    prompt: 'Identify the main types of clients this business serves (residential, commercial, industrial, etc.)',
    examples: ['Real estate agents and property managers', 'Homeowners and small businesses', 'General contractors and builders']
  },
  businessChallenges: {
    label: 'Current Business Challenges',
    prompt: 'Extract specific operational challenges, pain points, or problems mentioned in the conversation.',
    examples: ['Difficulty responding to quotes quickly enough', 'Finding qualified subcontractors', 'Managing multiple projects simultaneously']
  },
  companyValues: {
    label: 'Company Values',
    prompt: 'Identify core values, principles, or business philosophy mentioned or implied in the conversation.',
    examples: ['Quality workmanship and customer satisfaction', 'Honest pricing and transparent communication', 'Safety-first approach and professional service']
  },
  timeManagement: {
    label: 'Time Management Issues',
    prompt: 'Extract how the business owner spends their time and any time management challenges.',
    examples: ['Spending too much time on admin work instead of sales', 'Constant interruptions from job sites', 'Struggling to balance field work and office tasks']
  },
  teamDetails: {
    label: 'Team Structure',
    prompt: 'Describe the current team size, roles, and any staffing challenges mentioned.',
    examples: ['Solo operator looking to hire first employee', '5-person team with 2 licensed electricians', 'Growing team but struggling with delegation']
  },
  busyImpactExperience: {
    label: 'Impact of Being Busy',
    prompt: 'Extract how being busy affects their ability to respond to clients, complete projects, or grow the business.',
    examples: ['Takes 3-4 days to respond to quote requests', 'Having to turn away work due to capacity', 'Customer complaints about communication delays']
  },
  overwhelmStress: {
    label: 'Stress and Overwhelm Factors',
    prompt: 'Identify sources of stress, overwhelm, or burnout mentioned in the conversation.',
    examples: ['Working 7 days a week with no breaks', 'Feeling behind on all projects', 'Stress from managing multiple priorities simultaneously']
  }
};

export async function extractSmartFields(
  transcriptContent: string,
  contactData?: any,
  meetingTitle?: string
): Promise<SmartExtractionResult> {
  try {
    const prompt = `
You are an expert business analyst extracting key information from sales call transcripts. Analyze the following meeting transcript and extract specific business information with confidence scores.

TRANSCRIPT CONTENT:
${transcriptContent}

ADDITIONAL CONTEXT:
- Meeting Title: ${meetingTitle || 'Unknown'}
- Contact Data: ${contactData ? JSON.stringify(contactData) : 'None available'}

FIELD EXTRACTION REQUIREMENTS:
Extract information for the following business fields. For each field, provide:
1. The extracted value (if found)
2. Confidence score (0-100)
3. Supporting evidence (quotes from transcript)
4. Alternative interpretations (if applicable)

EXTRACTABLE FIELDS:
${Object.entries(EXTRACTABLE_FIELDS).map(([key, config]) => `
${key}: ${config.label}
- What to extract: ${config.prompt}
- Examples: ${config.examples.join(' | ')}
`).join('\n')}

CONFIDENCE SCORING GUIDE:
- 90-100%: Direct quotes or explicit mentions with clear context
- 80-89%: Strong implications with supporting evidence from multiple parts of conversation
- 70-79%: Clear context clues with some supporting evidence
- 60-69%: Reasonable inference based on conversation content
- 50-59%: Weak inference, limited supporting evidence
- Below 50%: Insufficient evidence for reliable extraction

RESPONSE FORMAT (JSON only):
{
  "extractions": [
    {
      "field": "businessBrief",
      "label": "Business Brief/Description", 
      "value": "Extracted description here",
      "confidence": 85,
      "evidence": ["Supporting quote 1", "Supporting quote 2"],
      "alternatives": ["Alternative interpretation if applicable"]
    }
  ],
  "summary": {
    "totalAttempted": 8,
    "successful": 5,
    "highConfidence": 2,
    "mediumConfidence": 2,
    "lowConfidence": 1
  }
}

IMPORTANT RULES:
1. Only include fields where you found some evidence (confidence ≥ 50%)
2. Keep values concise but descriptive (2-3 sentences max per field)
3. Evidence should be direct quotes from the transcript
4. Alternatives only needed when there are multiple valid interpretations
5. Be conservative with confidence scores - err on the side of lower confidence

Analyze the transcript thoroughly and extract all available information:
`;

    const response = await anthropic.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 3000,
      temperature: 0.2,
      messages: [
        {
          role: 'user',
          content: prompt
        }
      ]
    });

    const responseText = response.content[0]?.type === 'text' ? response.content[0].text : '';
    
    // Parse the JSON response
    let extractionResult: any;
    try {
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      const jsonString = jsonMatch ? jsonMatch[0] : responseText;
      extractionResult = JSON.parse(jsonString);
    } catch (parseError) {
      console.error('Failed to parse field extraction response:', parseError);
      throw new Error('Invalid response format from field extraction');
    }

    // Process and categorize the extractions
    const extractions = extractionResult.extractions || [];
    const highConfidenceFields: FieldSuggestion[] = [];
    const mediumConfidenceFields: FieldSuggestion[] = [];
    const lowConfidenceFields: FieldSuggestion[] = [];

    extractions.forEach((extraction: any) => {
      const suggestion: FieldSuggestion = {
        field: extraction.field,
        label: extraction.label,
        value: extraction.value || '',
        confidence: Math.max(0, Math.min(100, extraction.confidence || 50)),
        evidence: extraction.evidence || [],
        alternatives: extraction.alternatives || []
      };

      if (suggestion.confidence >= 80) {
        highConfidenceFields.push(suggestion);
      } else if (suggestion.confidence >= 60) {
        mediumConfidenceFields.push(suggestion);
      } else if (suggestion.confidence >= 50) {
        lowConfidenceFields.push(suggestion);
      }
    });

    const result: SmartExtractionResult = {
      highConfidenceFields,
      mediumConfidenceFields,
      lowConfidenceFields,
      extractionSummary: {
        totalFields: Object.keys(EXTRACTABLE_FIELDS).length,
        autoFilled: highConfidenceFields.length,
        suggested: mediumConfidenceFields.length,
        manual: Object.keys(EXTRACTABLE_FIELDS).length - (highConfidenceFields.length + mediumConfidenceFields.length + lowConfidenceFields.length)
      }
    };

    return result;

  } catch (error) {
    console.error('Error in smart field extraction:', error);
    
    // Return empty result on error
    return {
      highConfidenceFields: [],
      mediumConfidenceFields: [],
      lowConfidenceFields: [],
      extractionSummary: {
        totalFields: Object.keys(EXTRACTABLE_FIELDS).length,
        autoFilled: 0,
        suggested: 0,
        manual: Object.keys(EXTRACTABLE_FIELDS).length
      }
    };
  }
}

// Helper function to get field suggestions for specific fields only
export async function extractSpecificFields(
  transcriptContent: string,
  fieldNames: string[],
  contactData?: any
): Promise<FieldSuggestion[]> {
  try {
    const relevantFields = Object.entries(EXTRACTABLE_FIELDS)
      .filter(([key]) => fieldNames.includes(key));

    if (relevantFields.length === 0) {
      return [];
    }

    const prompt = `
Extract specific business information from this meeting transcript:

TRANSCRIPT:
${transcriptContent}

CONTEXT:
${contactData ? JSON.stringify(contactData) : 'No additional context'}

EXTRACT ONLY THESE FIELDS:
${relevantFields.map(([key, config]) => `
${key}: ${config.label}
- Extract: ${config.prompt}
`).join('\n')}

Return JSON array format:
[
  {
    "field": "fieldName",
    "label": "Field Label",
    "value": "Extracted value",
    "confidence": 75,
    "evidence": ["quote1", "quote2"]
  }
]

Only include fields with confidence ≥ 50%:
`;

    const response = await anthropic.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 2000,
      temperature: 0.2,
      messages: [
        {
          role: 'user',
          content: prompt
        }
      ]
    });

    const responseText = response.content[0]?.type === 'text' ? response.content[0].text : '';
    const jsonMatch = responseText.match(/\[[\s\S]*\]/);
    const result = JSON.parse(jsonMatch ? jsonMatch[0] : '[]');

    return result.map((item: any) => ({
      field: item.field,
      label: item.label,
      value: item.value || '',
      confidence: Math.max(0, Math.min(100, item.confidence || 50)),
      evidence: item.evidence || [],
      alternatives: item.alternatives || []
    }));

  } catch (error) {
    console.error('Error extracting specific fields:', error);
    return [];
  }
}