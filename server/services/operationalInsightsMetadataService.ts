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
    
    // Define prompts for all 14 individual Step 3 fields
    const fieldPrompts: Record<string, string> = {
      // Current challenges and goals
      'currentChallenges': 'Extract specific current challenges, problems, pain points, or issues the business is facing. Look for mentions of difficulties, struggles, bottlenecks, or areas needing improvement.',
      'goals12Months': 'Extract specific goals, objectives, targets, or aspirations for the next 12 months. Look for mentions of future plans, growth targets, improvements they want to make, or things they want to achieve.',
      
      // Time allocation fields
      'timeAllocation.adminWork': 'Extract the percentage or amount of time spent on administrative work, paperwork, documentation, or back-office tasks.',
      'timeAllocation.clientWork': 'Extract the percentage or amount of time spent on direct client work, project delivery, or customer-facing activities.',
      'timeAllocation.businessDevelopment': 'Extract the percentage or amount of time spent on business development, marketing, sales, or growth activities.',
      'timeAllocation.other': 'Extract the percentage or amount of time spent on other activities not categorized as admin, client work, or business development.',
      
      // Team structure - single consolidated field
      'teamStructure': 'Extract comprehensive team structure information including: total number of employees, different roles and positions, specializations, departments, organizational hierarchy, remote/hybrid arrangements, contractors, and any other relevant team structure details.',
      
      // Busy impact fields
      'busyImpact.quoteResponseTimes': 'Extract information about how long it takes to respond to quote requests or provide estimates to customers.',
      'busyImpact.jobUpdateFrequency': 'Extract information about how often job updates or progress reports are provided to clients.',
      'busyImpact.customerCommunication': 'Extract information about customer communication quality, frequency, or challenges.',
      'busyImpact.missedOpportunities': 'Extract information about missed business opportunities, lost deals, or declined work due to being too busy.',
      'busyImpact.overtimeWork': 'Extract information about overtime hours, working late, weekend work, or extended hours due to workload.'
    };
    
    // Generate metadata for each field
    for (const [fieldKey, prompt] of Object.entries(fieldPrompts)) {
      try {
        // Extract the field value based on the field path
        let fieldValue: any;
        
        // Handle nested field paths (e.g., 'timeAllocation.adminWork')
        if (fieldKey.includes('.')) {
          const [parentKey, childKey] = fieldKey.split('.');
          const parentObject = step3Fields[parentKey] || step3Fields[`${parentKey}Data`];
          
          if (parentObject && typeof parentObject === 'object') {
            fieldValue = parentObject[childKey];
            
            // Special handling for busyImpact nested objects
            if (parentKey === 'busyImpact' && typeof fieldValue === 'object') {
              // Extract the relevant part of the busyImpact sub-field
              if (childKey === 'quoteResponseTimes' && fieldValue.current) {
                fieldValue = fieldValue.current;
              } else if (childKey === 'jobUpdateFrequency' && fieldValue.current) {
                fieldValue = fieldValue.current;
              } else if (childKey === 'customerCommunication' && fieldValue.current) {
                fieldValue = fieldValue.current;
              } else if (childKey === 'missedOpportunities' && fieldValue.frequency) {
                fieldValue = `Frequency: ${fieldValue.frequency}${fieldValue.reasons ? ', Reasons: ' + fieldValue.reasons.join(', ') : ''}`;
              } else if (childKey === 'overtimeWork' && fieldValue.hoursPerWeek) {
                fieldValue = `${fieldValue.hoursPerWeek} hours/week, ${fieldValue.frequency || 'frequency not specified'}`;
              }
            }
          } else {
            fieldValue = null;
          }
        } else if (fieldKey === 'teamStructure') {
          // Special handling for teamStructure - combine all sub-fields into one
          const teamStruct = step3Fields.teamStructure || {};
          const teamDetails = [];
          
          if (teamStruct.totalEmployees) {
            teamDetails.push(`Total employees: ${teamStruct.totalEmployees}`);
          }
          if (teamStruct.roles && teamStruct.roles.length > 0) {
            teamDetails.push(`Roles: ${Array.isArray(teamStruct.roles) ? teamStruct.roles.join(', ') : teamStruct.roles}`);
          }
          if (teamStruct.others) {
            teamDetails.push(`Additional details: ${teamStruct.others}`);
          }
          
          fieldValue = teamDetails.length > 0 ? teamDetails.join('; ') : null;
        } else {
          // Direct field access
          fieldValue = step3Fields[fieldKey];
        }
        
        // Convert arrays to string representation
        if (Array.isArray(fieldValue)) {
          fieldValue = fieldValue.join(', ');
        } else if (typeof fieldValue === 'object' && fieldValue !== null) {
          fieldValue = JSON.stringify(fieldValue);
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
          
          const parsedResponse = this.parseAiResponse(response.content);
          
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
   * Get metadata key for a field - returns the field key as-is for individual fields
   */
  private static getMetadataKey(fieldKey: string): string {
    // For Step 3, we want to return individual field keys exactly as they are
    // This ensures all 14 fields are properly mapped in the metadata
    return fieldKey;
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