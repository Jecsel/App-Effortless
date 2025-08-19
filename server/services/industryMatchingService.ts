// AI-powered industry matching service using Claude Sonnet
import Anthropic from '@anthropic-ai/sdk';
import { INDUSTRY_TYPES, INDUSTRY_KEYWORDS } from '../../shared/constants/industryTypes.js';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

interface IndustryMatch {
  match: string;
  confidence: number;
  reasoning: string;
}

export class IndustryMatchingService {
  
  /**
   * Match user input to predefined industry types using AI analysis
   */
  static async matchIndustry(userInput: string, additionalContext?: string): Promise<IndustryMatch> {
    const prompt = this.buildMatchingPrompt(userInput, additionalContext);
    
    try {
      console.log('🤖 Sending industry matching request to Claude...');
      
      const message = await anthropic.messages.create({
        model: "claude-3-5-sonnet-20241022",
        max_tokens: 500,
        temperature: 0.1, // Low temperature for consistent matching
        messages: [{
          role: "user",
          content: prompt
        }]
      });

      const response = message.content[0];
      if (response.type !== 'text') {
        throw new Error('Unexpected response type from Claude');
      }

      // Parse the response
      const result = this.parseAIResponse(response.text);
      console.log('✅ AI industry matching result:', result);
      
      return result;

    } catch (error) {
      console.error('Error in AI industry matching:', error);
      
      // Fallback to keyword-based matching
      return this.fallbackKeywordMatching(userInput);
    }
  }

  /**
   * Build the AI prompt for industry matching
   */
  private static buildMatchingPrompt(userInput: string, additionalContext?: string): string {
    const industryList = INDUSTRY_TYPES.filter(type => type !== 'Other').join(', ');
    
    return `You are an expert business analyst helping match user descriptions to predefined industry categories.

**Available Industry Categories:**
${industryList}

**User Description:** "${userInput}"

${additionalContext ? `**Additional Context:** ${additionalContext.slice(0, 300)}...` : ''}

**Task:** Analyze the description and find the best matching industry category from the list above.

**Instructions:**
1. Look for key business activities, services, or trade mentions
2. Consider synonyms and related terms (e.g., "electrician work" → "Electrical")
3. Match to the EXACT category name from the list
4. Only suggest matches with confidence >60%
5. If no good match exists (confidence <60%), respond with "no_match"

**Response Format (JSON only):**
{
  "match": "exact_category_name_or_no_match",
  "confidence": 0.85,
  "reasoning": "Brief explanation of why this category fits best"
}

**Examples:**
- "We install solar panels" → {"match": "Solar", "confidence": 0.95, "reasoning": "Clear solar panel installation services"}
- "Home building services" → {"match": "Building - Residential", "confidence": 0.90, "reasoning": "Residential construction and building services"}
- "Dog grooming business" → {"match": "no_match", "confidence": 0.20, "reasoning": "Pet grooming doesn't match any predefined categories"}

Respond with JSON only:`;
  }

  /**
   * Parse AI response and validate the result
   */
  private static parseAIResponse(response: string): IndustryMatch {
    try {
      // Clean the response to extract JSON
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No JSON found in response');
      }

      const parsed = JSON.parse(jsonMatch[0]);
      
      // Validate the response structure
      if (!parsed.match || typeof parsed.confidence !== 'number' || !parsed.reasoning) {
        throw new Error('Invalid response structure');
      }

      // Check if it's a valid industry type
      if (parsed.match !== 'no_match' && !INDUSTRY_TYPES.includes(parsed.match)) {
        console.warn(`AI suggested invalid industry: ${parsed.match}`);
        return {
          match: 'Other',
          confidence: 0.3,
          reasoning: 'AI suggested an industry not in our predefined list'
        };
      }

      // Handle no match case
      if (parsed.match === 'no_match') {
        return {
          match: 'Other',
          confidence: parsed.confidence,
          reasoning: parsed.reasoning
        };
      }

      return {
        match: parsed.match,
        confidence: Math.min(Math.max(parsed.confidence, 0), 1), // Clamp between 0-1
        reasoning: parsed.reasoning
      };

    } catch (error) {
      console.error('Error parsing AI response:', error);
      throw new Error('Failed to parse AI response');
    }
  }

  /**
   * Fallback keyword-based matching when AI fails
   */
  private static fallbackKeywordMatching(userInput: string): IndustryMatch {
    const input = userInput.toLowerCase();
    
    // Check for keyword matches
    for (const [industry, keywords] of Object.entries(INDUSTRY_KEYWORDS)) {
      for (const keyword of keywords) {
        if (input.includes(keyword.toLowerCase())) {
          return {
            match: industry,
            confidence: 0.7,
            reasoning: `Keyword match: "${keyword}" detected in description`
          };
        }
      }
    }

    // No matches found
    return {
      match: 'Other',
      confidence: 0.1,
      reasoning: 'No keyword matches found for predefined industries'
    };
  }
}