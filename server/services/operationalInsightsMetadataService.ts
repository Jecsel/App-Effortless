import { SharedAnalysisLogger } from '../utils/logger';
import { aiProvider } from './unifiedAIProvider';

interface SourceQuote {
  quote: string;
  speaker: string;
  timestamp: string;
  reason: string;
  confidence: number;
}

interface FieldMetadata {
  analysisPrompt: string;
  sourceQuotes: SourceQuote[];
  aiModel: string;
  aiProvider: string;
  logicSummary: string;
  analysisTimestamp: string;
  confidence: number;
  summary: string;
}

export class OperationalInsightsMetadataService {
  /**
   * Generate detailed metadata for all Step 3 fields with sourceQuotes
   */
  static async generateDetailedStep3Metadata(
    transcript: string,
    step3Fields: any
  ): Promise<Record<string, FieldMetadata>> {
    const metadata: Record<string, FieldMetadata> = {};
    
    // Define prompts for each Step 3 field
    const fieldPrompts: Record<string, string> = {
      currentChallenges: 'Extract specific current challenges, problems, pain points, or issues the business is facing. Look for mentions of difficulties, struggles, bottlenecks, or areas needing improvement.',
      goals12Months: 'Extract specific goals, objectives, targets, or aspirations for the next 12 months. Look for mentions of future plans, growth targets, improvements they want to make, or things they want to achieve.',
      timeAllocation: 'Extract information about how time is allocated between admin work, client work, business development, and other activities. Look for percentage breakdowns or mentions of time spent on different activities.',
      teamStructure: 'Extract information about team size, number of employees, roles, departments, or organizational structure. Look for mentions of staff numbers, team members, or organizational hierarchy.',
      busyImpact: 'Extract information about how being busy impacts quote response times, job update frequency, customer communication, and other business operations. Look for mentions of delays, response times, or service quality issues related to workload.'
    };
    
    // Generate metadata for each field
    for (const [fieldKey, prompt] of Object.entries(fieldPrompts)) {
      try {
        let fieldValue = step3Fields[fieldKey];
        
        // Handle nested objects for timeAllocation, teamStructure, and busyImpact
        if (fieldKey === 'timeAllocation' && typeof fieldValue === 'object') {
          fieldValue = `Admin Work: ${fieldValue.adminWork}%, Client Work: ${fieldValue.clientWork}%, Business Development: ${fieldValue.businessDevelopment}%, Other: ${fieldValue.other}%`;
        } else if (fieldKey === 'teamStructure' && typeof fieldValue === 'object') {
          fieldValue = `Total Employees: ${fieldValue.totalEmployees || 'Not specified'}${fieldValue.roles ? ', Roles: ' + fieldValue.roles : ''}${fieldValue.others ? ', Other: ' + fieldValue.others : ''}`;
        } else if (fieldKey === 'busyImpact' && typeof fieldValue === 'object') {
          const parts = [];
          if (fieldValue.quoteResponseTimes) parts.push(`Quote Response Times: ${fieldValue.quoteResponseTimes}`);
          if (fieldValue.jobUpdateFrequency) parts.push(`Job Update Frequency: ${fieldValue.jobUpdateFrequency}`);
          if (fieldValue.customerCommunication) parts.push(`Customer Communication: ${fieldValue.customerCommunication}`);
          fieldValue = parts.join(', ') || 'Not specified';
        }
        
        // Skip if field has no value
        if (!fieldValue || (Array.isArray(fieldValue) && fieldValue.length === 0)) {
          continue;
        }
        
        SharedAnalysisLogger.info(`Generating metadata for Step 3 field: ${fieldKey}`, {
          hasValue: !!fieldValue,
          valueType: typeof fieldValue
        });
        
        // Generate AI analysis for sourceQuotes
        const aiPrompt = `Analyze the following transcript and find specific quotes that provide evidence for "${fieldKey}".

Field: ${fieldKey}
Current Value: ${Array.isArray(fieldValue) ? fieldValue.join(', ') : fieldValue}
Analysis Task: ${prompt}

Transcript:
${transcript}

Return a JSON object with:
{
  "sourceQuotes": [
    {
      "quote": "exact quote from transcript",
      "speaker": "speaker name",
      "timestamp": "[Line number or timestamp]",
      "reason": "why this quote is relevant",
      "confidence": 0.0 to 1.0
    }
  ],
  "logicSummary": "explanation of the analysis logic and findings",
  "confidence": 0.0 to 1.0,
  "summary": "brief summary of findings"
}

Important:
- Find 1-3 most relevant quotes that directly support the ${fieldKey}
- If no relevant quotes found, return empty sourceQuotes array
- Be precise with quote extraction
- Include speaker attribution`;

        try {
          const response = await aiProvider.getCompletion({
            prompt: aiPrompt,
            maxTokens: 3000,
            temperature: 0.3,
            systemPrompt: 'You are an AI assistant analyzing business transcripts to extract evidence for operational insights. Return only valid JSON.',
            responseFormat: 'json'
          });
          
          const parsedResponse = this.parseAiResponse(response);
          
          // Map field key to metadata key with "Analysis" suffix
          const metadataKey = this.getMetadataKey(fieldKey);
          
          metadata[metadataKey] = {
            analysisPrompt: prompt,
            sourceQuotes: parsedResponse.sourceQuotes || [],
            aiModel: 'claude-3-5-sonnet-20241022',
            aiProvider: 'claude',
            logicSummary: parsedResponse.logicSummary || `Analysis completed for ${fieldKey}`,
            analysisTimestamp: new Date().toISOString(),
            confidence: parsedResponse.confidence || 0.7,
            summary: parsedResponse.summary || `${fieldKey} extracted from transcript`
          };
          
          SharedAnalysisLogger.info(`Successfully generated metadata for ${fieldKey}`, {
            sourceQuotesCount: metadata[metadataKey].sourceQuotes.length,
            confidence: metadata[metadataKey].confidence
          });
          
        } catch (aiError) {
          SharedAnalysisLogger.error(`Failed to generate AI metadata for ${fieldKey}`, aiError);
          
          // Fallback metadata
          const metadataKey = this.getMetadataKey(fieldKey);
          metadata[metadataKey] = {
            analysisPrompt: prompt,
            sourceQuotes: [],
            aiModel: 'claude-3-5-sonnet-20241022',
            aiProvider: 'claude',
            logicSummary: `Unable to extract sourceQuotes for ${fieldKey}`,
            analysisTimestamp: new Date().toISOString(),
            confidence: 0.5,
            summary: `${fieldKey} identified but evidence extraction failed`
          };
        }
        
      } catch (error) {
        SharedAnalysisLogger.error(`Error processing Step 3 field ${fieldKey}`, error);
      }
    }
    
    return metadata;
  }
  
  /**
   * Get metadata key for a field (adds "Analysis" suffix)
   */
  private static getMetadataKey(fieldKey: string): string {
    const keyMap: Record<string, string> = {
      currentChallenges: 'currentChallengesAnalysis',
      goals12Months: 'goals12MonthsAnalysis',
      timeAllocation: 'timeAllocationAnalysis',
      teamStructure: 'teamStructureAnalysis',
      busyImpact: 'busyImpactAnalysis'
    };
    
    return keyMap[fieldKey] || `${fieldKey}Analysis`;
  }
  
  /**
   * Parse AI response safely
   */
  private static parseAiResponse(response: string): any {
    try {
      // Try to extract JSON from the response
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
      return {};
    } catch (error) {
      SharedAnalysisLogger.warn('Failed to parse AI response for Step 3 metadata', { error });
      return {};
    }
  }
}