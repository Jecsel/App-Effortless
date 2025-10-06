/**
 * Service for generating and managing general analysis data from meeting transcripts
 * Combines all 5 steps with full metadata in a structured format
 * Uses configured AI prompts from database for field-level analysis
 */

import crypto from 'crypto';
import { storage } from '../storage';
import { 
  AnalysisPrompt,
  AnalysisSubmission,
  InsertAnalysisSubmission
} from '../../shared/schema';

// Extended type for internal processing
interface ProcessingAnalysisSubmission extends InsertAnalysisSubmission {
  analysisMetadata: {
    aiModel: string;
    aiProvider: string;
    analysisVersion: string;
    timestamp: string;
    processingTime: number;
    errors: string[];
    stepsCompleted: string[];
  };
  status: string;
}
import { aiProvider } from './unifiedAIProvider';
import { promptService } from './promptService';
import { SharedAnalysisLogger } from '../utils/logger';
import { automationDebugLogger } from './automationDebugLogger';
import { speakerIdentificationService, TranscriptEntry } from './speakerIdentificationService';

interface FieldAnalysisResult {
  value: any;
  confidence: number;
  sourceQuotes: Array<{
    quote: string;
    reason: string;
    confidence: number;
  }>;
  summary: string;
  aiModel: string;
  aiProvider: string;
  timestamp: string;
}

interface StepAnalysisResult {
  step: number;
  stepName: string;
  fields: Record<string, FieldAnalysisResult>;
  errors: string[];
  completedAt: string;
}

export class GeneralAnalysisService {

  /**
   * Helper function to extract text values from objects in arrays
   */
  private static extractTextFromValue(value: any, depth: number = 0): string {
    // Prevent infinite recursion
    if (depth > 5) {
      return JSON.stringify(value);
    }
    
    if (value === null || value === undefined) {
      return '';
    }
    
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      return String(value);
    }
    
    if (typeof value === 'object') {
      // Try different common property names for text values
      // If any of these properties exist, recursively extract from them
      if (value.name) return this.extractTextFromValue(value.name, depth + 1);
      if (value.passion) return this.extractTextFromValue(value.passion, depth + 1);
      if (value.value) return this.extractTextFromValue(value.value, depth + 1);
      if (value.label) return this.extractTextFromValue(value.label, depth + 1);
      if (value.text) return this.extractTextFromValue(value.text, depth + 1);
      if (value.title) return this.extractTextFromValue(value.title, depth + 1);
      if (value.data) return this.extractTextFromValue(value.data, depth + 1);
      
      // If it's an array, format it
      if (Array.isArray(value)) {
        return value.map(item => this.extractTextFromValue(item, depth + 1)).join(', ');
      }
      
      // Try to get the first string value from object values
      const values = Object.values(value);
      for (const val of values) {
        if (typeof val === 'string') {
          return String(val);
        }
      }
      
      // Try recursively on the first non-null value
      for (const val of values) {
        if (val !== null && val !== undefined) {
          const extracted = this.extractTextFromValue(val, depth + 1);
          if (extracted && extracted !== '{}' && extracted !== '[]') {
            return extracted;
          }
        }
      }
      
      // Last resort: stringify the object
      return JSON.stringify(value);
    }
    
    return String(value);
  }

  /**
   * Helper function to format arrays for display
   */
  private static formatArrayForDisplay(arr: any[]): string {
    return arr.map(item => this.extractTextFromValue(item)).join(', ');
  }

  /**
   * Generate secure share token for the analysis
   */
  private static generateSecureToken(): string {
    const randomBytes = crypto.randomBytes(32);
    return `tf_${randomBytes.toString('hex')}`;
  }

  /**
   * Generate complete general analysis from meeting transcript
   */
  static async generateGeneralAnalysis(
    meetingId: number,
    existingAnalysis?: AnalysisSubmission | undefined
  ): Promise<AnalysisSubmission> {
    const startTime = Date.now();
    
    SharedAnalysisLogger.info('Starting general analysis generation', { 
      meetingId
    });

    try {
      // Step 1: Fetch transcript from database
      const transcript = await storage.getTranscriptByMeetingId(meetingId);
      if (!transcript || !transcript.rawText) {
        throw new Error(`No transcript found for meeting ${meetingId}`);
      }

      // Step 2: Fetch meeting details
      const meeting = await storage.getMeetingById(meetingId);
      if (!meeting) {
        throw new Error(`Meeting ${meetingId} not found`);
      }

      // Step 2.5: Identify speakers in transcript (agent vs client)
      let clientOnlyTranscriptText = transcript.rawText; // Default to full transcript
      let speakerIdentification = null;
      
      try {
        if (transcript.content && Array.isArray(transcript.content)) {
          
          // Convert transcript content to format expected by speaker identification service
          const transcriptEntries: TranscriptEntry[] = transcript.content.map(entry => ({
            speaker: entry.speaker || 'Unknown',
            text: entry.text || '',
            timestamp: entry.timestamp,
            duration: entry.duration
          }));
          
          // Identify speakers
          speakerIdentification = await speakerIdentificationService.identifySpeakers(transcriptEntries);
          
          
          // Extract only client utterances for analysis
          const clientUtterances = speakerIdentificationService.extractClientUtterances(
            transcriptEntries, 
            speakerIdentification
          );
          
          // Create a new transcript text with only client responses
          clientOnlyTranscriptText = clientUtterances
            .map(entry => `${entry.text}`)
            .join('\n\n');
          
          
          SharedAnalysisLogger.info('Speaker identification complete', {
            meetingId,
            originalEntries: transcript.content.length,
            clientEntries: clientUtterances.length,
            speakerMappings: speakerIdentification.speakerMappings
          });
        } else {
          SharedAnalysisLogger.warn('No structured transcript content, skipping speaker identification', { meetingId });
        }
      } catch (error) {
        console.error('❌ Speaker identification failed, using full transcript:', error);
        SharedAnalysisLogger.error('Speaker identification failed', error);
        // Continue with full transcript if speaker identification fails
      }

      // Step 3: Load field definitions from database
      const fieldPrompts = await storage.getAnalysisPrompts();
      
      const activePrompts = fieldPrompts.filter(p => p.isActive);
      
      SharedAnalysisLogger.info('Loaded analysis prompts', {
        totalPrompts: fieldPrompts.length,
        activePrompts: activePrompts.length
      });

      // Initialize the submission object
      const analysisSubmission: ProcessingAnalysisSubmission = {
        meetingId,
        shareToken: this.generateSecureToken(),
        generalAnalysis: '',
        personalDetails: {},
        businessDetails: {},
        operationDetails: {},
        coreRoleObjectives: undefined,
        keyTasks: undefined,
        analysisMetadata: {
          aiModel: 'claude-3-5-sonnet-20241022',
          aiProvider: 'anthropic',
          analysisVersion: '3.0',
          timestamp: new Date().toISOString(),
          processingTime: 0,
          errors: [],
          stepsCompleted: []
        },
        status: 'processing'
      };

      // Step 3.5: Fetch GHL contact data for known fields
      let ghlContactData: any = null;
      let clientName: string = '';  // Store the client's name to use in prompts
      
      try {
        // First check if meeting already has a linked GHL contact
        if (meeting.ghlContactId) {
          
          // Fetch the GHL contact directly using the linked ID
          const ghlContact = await storage.getGhlContactById(meeting.ghlContactId);
          
          if (ghlContact) {
            ghlContactData = ghlContact;
            
            // Extract the client name with proper capitalization
            if (ghlContactData.firstName || ghlContactData.lastName) {
              const firstName = ghlContactData.firstName ? 
                ghlContactData.firstName.charAt(0).toUpperCase() + ghlContactData.firstName.slice(1).toLowerCase() : '';
              const lastName = ghlContactData.lastName ? 
                ghlContactData.lastName.charAt(0).toUpperCase() + ghlContactData.lastName.slice(1).toLowerCase() : '';
              clientName = `${firstName} ${lastName}`.trim();
              
              // If we have a full name, we might also use just the first name for more natural references
              if (firstName) {
              }
            }
          } else {
          }
        }
        
        // If no direct link, try to find by participant emails (fallback)
        if (!ghlContactData) {
          const participantEmails = (meeting.participants as Array<{name: string, email?: string}>)
            ?.filter(p => p.email)
            ?.map(p => p.email) || [];
          
          if (participantEmails.length > 0) {
            
            // Try each email until we find a match
            for (const email of participantEmails) {
              if (email) {
                const ghlContact = await storage.getGhlContactByEmail(email);
                
                if (ghlContact) {
                  ghlContactData = ghlContact;
                  
                  // Extract the client name with proper capitalization
                  if (ghlContactData.firstName || ghlContactData.lastName) {
                    const firstName = ghlContactData.firstName ? 
                      ghlContactData.firstName.charAt(0).toUpperCase() + ghlContactData.firstName.slice(1).toLowerCase() : '';
                    const lastName = ghlContactData.lastName ? 
                      ghlContactData.lastName.charAt(0).toUpperCase() + ghlContactData.lastName.slice(1).toLowerCase() : '';
                    clientName = `${firstName} ${lastName}`.trim();
                  }
                  break; // Found a match, stop searching
                }
              }
            }
            
            if (!ghlContactData) {
            }
          }
        }
        
        // If still no name, try to extract from participants list as fallback
        if (!clientName && meeting.participants) {
          const participants = meeting.participants as Array<{name: string, email?: string}>;
          // Look for a participant name that isn't a typical agent/company name
          const clientParticipant = participants.find(p => 
            p.name && 
            !p.name.toLowerCase().includes('tradie') && 
            !p.name.toLowerCase().includes('builder') &&
            !p.name.toLowerCase().includes('va') &&
            !p.name.toLowerCase().includes('virtual assistant')
          );
          
          if (clientParticipant && clientParticipant.name) {
            // Format the name properly
            const nameParts = clientParticipant.name.split(' ');
            clientName = nameParts.map(part => 
              part.charAt(0).toUpperCase() + part.slice(1).toLowerCase()
            ).join(' ');
          }
        }
        
        // If still no name, use "the client" as fallback
        if (!clientName) {
          clientName = 'the client';
        }
      } catch (error) {
        console.error('❌ Error fetching GHL contact:', error);
        SharedAnalysisLogger.error('Failed to fetch GHL contact data', error);
        clientName = 'the client'; // Fallback on error
      }

      // Step 4: Process each analysis step
      const steps = [
        { step: 1, name: 'Personal Profile', category: 'step1', resultKey: 'personalDetails' },
        { step: 2, name: 'Business Profile', category: 'step2', resultKey: 'businessDetails' },
        { step: 3, name: 'Operational Insights', category: 'step3', resultKey: 'operationDetails' },
        { step: 4, name: 'Core Role Objectives', category: 'objectives', resultKey: 'coreRoleObjectives' },
        { step: 5, name: 'Key Tasks', category: 'tasks', resultKey: 'keyTasks' }
      ];

      for (const stepConfig of steps) {
        try {
          SharedAnalysisLogger.info(`Processing Step ${stepConfig.step}: ${stepConfig.name}`, { meetingId });
          
          const stepPrompts = activePrompts.filter(p => p.category === stepConfig.category);
          
          const stepResults: Record<string, FieldAnalysisResult> = {};

          for (const prompt of stepPrompts) {
            try {
              
              // Check if this field should come from GHL
              let fieldResult: FieldAnalysisResult | null = null;
              
              if (ghlContactData && stepConfig.step === 1) {
                // For Step 1 (Personal Profile), check if we can use GHL data
                // Use case-insensitive comparison and handle spaces in field names
                const fieldNameLower = prompt.fieldName?.toLowerCase().replace(/\s+/g, '');
                
                if (fieldNameLower === 'fullname' && (ghlContactData.firstName || ghlContactData.lastName)) {
                  const fullName = `${ghlContactData.firstName || ''} ${ghlContactData.lastName || ''}`.trim();
                  fieldResult = {
                    value: fullName,
                    confidence: 100,
                    sourceQuotes: [],
                    summary: 'Retrieved from GoHighLevel CRM',
                    aiModel: 'none',
                    aiProvider: 'ghl_crm',
                    timestamp: new Date().toISOString()
                  };
                } else if (fieldNameLower === 'email' && ghlContactData.email) {
                  fieldResult = {
                    value: ghlContactData.email,
                    confidence: 100,
                    sourceQuotes: [],
                    summary: 'Retrieved from GoHighLevel CRM',
                    aiModel: 'none',
                    aiProvider: 'ghl_crm',
                    timestamp: new Date().toISOString()
                  };
                } else if (fieldNameLower === 'mobile' && ghlContactData.phone) {
                  fieldResult = {
                    value: ghlContactData.phone,
                    confidence: 100,
                    sourceQuotes: [],
                    summary: 'Retrieved from GoHighLevel CRM',
                    aiModel: 'none',
                    aiProvider: 'ghl_crm',
                    timestamp: new Date().toISOString()
                  };
                }
              }
              
              // If not from GHL, use AI analysis
              if (!fieldResult) {
                fieldResult = await this.analyzeField(
                  prompt,
                  clientOnlyTranscriptText,  // Use filtered client-only transcript
                  meeting.participants as Array<{name: string, email?: string}>,
                  analysisSubmission,
                  clientName  // Pass the client name for natural language generation
                );
              }
              
              if (fieldResult && prompt.fieldName) {
                stepResults[prompt.fieldName] = fieldResult;
              } else {
              }
            } catch (error) {
              console.error(`❌ Error analyzing field ${prompt.fieldName}:`, error);
              SharedAnalysisLogger.error(`Failed to analyze field ${prompt.fieldName}`, error);
              analysisSubmission.analysisMetadata.errors.push(
                `Step ${stepConfig.step} - ${prompt.fieldName}: ${error instanceof Error ? error.message : 'Unknown error'}`
              );
            }
          }

          // Store results in appropriate field
          
          const convertedData = this.convertToSubmissionFormat(stepResults);
          
          (analysisSubmission as any)[stepConfig.resultKey] = convertedData;
          analysisSubmission.analysisMetadata.stepsCompleted.push(stepConfig.name);
          
          SharedAnalysisLogger.info(`Completed Step ${stepConfig.step}`, {
            meetingId,
            fieldsAnalyzed: Object.keys(stepResults).length
          });

        } catch (error) {
          console.error(`❌ Step ${stepConfig.step} failed:`, error);
          SharedAnalysisLogger.error(`Step ${stepConfig.step} failed`, error);
          analysisSubmission.analysisMetadata.errors.push(
            `Step ${stepConfig.step}: ${error instanceof Error ? error.message : 'Unknown error'}`
          );
        }
      }

      // Step 5: Generate general analysis summary
      analysisSubmission.generalAnalysis = await this.generateSummary(
        clientOnlyTranscriptText,  // Use filtered client-only transcript
        analysisSubmission
      );

      // Update metadata
      const processingTime = Date.now() - startTime;
      analysisSubmission.analysisMetadata.processingTime = processingTime;
      analysisSubmission.status = 'completed';

      // Step 6: Save to database (remove processing-only fields)
      
      // Log sample field with metadata to verify structure is preserved
      if (analysisSubmission.personalDetails && Object.keys(analysisSubmission.personalDetails).length > 0) {
        const firstFieldKey = Object.keys(analysisSubmission.personalDetails)[0];
        const firstField = analysisSubmission.personalDetails[firstFieldKey];
        if (firstField && typeof firstField === 'object' && 'metadata' in firstField) {
        }
      }
      
      const { analysisMetadata, status, ...dbSubmission } = analysisSubmission;
      
      let savedAnalysis: AnalysisSubmission;
      
      if (existingAnalysis) {
        // Update existing analysis
        
        // Keep the same share token when updating
        dbSubmission.shareToken = existingAnalysis.shareToken;
        
        const updated = await storage.updateAnalysisSubmission(existingAnalysis.id, dbSubmission);
        if (!updated) {
          throw new Error(`Failed to update analysis submission ${existingAnalysis.id}`);
        }
        savedAnalysis = updated;
      } else {
        // Create new analysis
        savedAnalysis = await storage.createAnalysisSubmission(dbSubmission);
      }
      

      SharedAnalysisLogger.info('General analysis generation completed', { 
        meetingId,
        shareToken: analysisSubmission.shareToken,
        totalTime: processingTime,
        stepsCompleted: analysisSubmission.analysisMetadata.stepsCompleted.length
      });


      return savedAnalysis;

    } catch (error) {
      console.error('❌ FATAL ERROR in generateGeneralAnalysis:', error);
      SharedAnalysisLogger.error('General analysis generation failed', error);
      throw error;
    }
  }

  /**
   * Analyze a single field using AI
   */
  private static async analyzeField(
    prompt: AnalysisPrompt,
    transcript: string,
    participants: Array<{name: string, email?: string}>,
    currentSubmission: any,
    clientName: string = 'the client'
  ): Promise<FieldAnalysisResult | null> {
    
    try {
      // Extract first name for more natural references
      const firstName = clientName !== 'the client' ? clientName.split(' ')[0] : 'the person';
      
      // Prepare the AI prompt with variables including client name
      const promptInstance = promptService;
      let aiPrompt = await promptInstance.getPromptWithVariables(prompt.promptKey, {
        transcript,
        transcriptText: transcript,
        participants: JSON.stringify(participants),
        previousData: JSON.stringify(currentSubmission),
        clientName: clientName,
        firstName: firstName
      });

      if (!aiPrompt) {
        aiPrompt = prompt.promptTemplate
          .replace(/\{\{transcript\}\}/g, transcript)
          .replace(/\{\{clientName\}\}/g, clientName)
          .replace(/\{\{firstName\}\}/g, firstName);
      }
      

      // Add JSON output format instruction with client name guidance
      const fullPrompt = `${aiPrompt}

IMPORTANT: When generating the analysis, use the client's name "${clientName}" naturally in your response instead of generic terms like "the speaker", "the person", "the participant", or "the subject". Use their first name "${firstName}" when appropriate for a more conversational tone. 

For example:
- GOOD: "${firstName} is passionate about sustainable construction practices..."
- BAD: "The speaker is passionate about sustainable construction practices..."
- GOOD: "Based on the conversation, ${clientName} demonstrates strong leadership qualities..."
- BAD: "The participant demonstrates strong leadership qualities..."

Return your analysis as a JSON object with this structure:
{
  "value": <extracted value based on field type - use the client's name naturally in the text>,
  "confidence": <confidence score 0-100>,
  "sourceQuotes": [
    {
      "quote": "relevant quote from transcript",
      "reason": "why this supports the analysis",
      "confidence": <confidence 0-100>
    }
  ],
  "summary": "brief summary of the analysis logic"
}`;

      // Call AI provider
      const aiResponse = await aiProvider.getCompletion({
        prompt: fullPrompt,
        maxTokens: 2000,
        temperature: 0.3,
        responseFormat: 'json',
        systemPrompt: `You are an expert business analyst extracting structured data from meeting transcripts. Always use the client's actual name "${clientName}" instead of generic terms like "the speaker", "the person", or "the participant". When appropriate, use their first name "${firstName}" for a more natural, conversational tone. Always return valid JSON.`
      });


      // Parse AI response
      let parsedResult;
      try {
        parsedResult = JSON.parse(aiResponse.content);
      } catch (parseError) {
        console.error('❌ Failed to parse AI response directly:', parseError);
        SharedAnalysisLogger.warn(`Failed to parse AI response for field ${prompt.fieldName}`);
        // Try to extract JSON from the response
        const jsonMatch = aiResponse.content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          parsedResult = JSON.parse(jsonMatch[0]);
        } else {
          console.error('❌ No valid JSON found in AI response');
          return null;
        }
      }

      // Process based on field type
      const fieldConfig = prompt.fieldConfig;
      let processedValue = parsedResult.value;
      

      if (fieldConfig?.type) {
        switch (fieldConfig.type) {
          case 'text':
          case 'textarea':
          case 'email':
          case 'tel':
          case 'url':
            // Convert complex objects to simple strings
            if (typeof processedValue === 'object' && processedValue !== null) {
              // If it's an array, use the helper to properly format
              if (Array.isArray(processedValue)) {
                processedValue = this.formatArrayForDisplay(processedValue);
              } else {
                // If it's an object, try to extract meaningful text
                // Check for common patterns like {passions: [...]} or complex nested objects
                if (processedValue.passions && Array.isArray(processedValue.passions)) {
                  processedValue = this.formatArrayForDisplay(processedValue.passions);
                } else if (processedValue.value) {
                  processedValue = String(processedValue.value);
                } else {
                  // For complex objects, create a readable text representation
                  const textParts = [];
                  for (const [key, val] of Object.entries(processedValue)) {
                    if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
                      textParts.push(String(val));
                    } else if (Array.isArray(val)) {
                      textParts.push(this.formatArrayForDisplay(val));
                    }
                  }
                  processedValue = textParts.join('. ');
                }
              }
            }
            // Keep null as null, don't convert to string "null"
            if (processedValue === null) {
            } else {
              // Ensure non-null values are strings
              processedValue = String(processedValue);
              
              // If the text field is empty or just whitespace, set to null
              // The explanation will be in the summary field, not the value
              if (!processedValue || !processedValue.trim()) {
                processedValue = null;
              }
            }
            
            break;
          case 'select':
            // If the value is an object with a 'value' property, extract just the value
            if (processedValue && typeof processedValue === 'object' && 'value' in processedValue) {
              processedValue = processedValue.value;
            }
            // Ensure value is one of the allowed options
            if (fieldConfig.options && !fieldConfig.options.includes(processedValue)) {
              processedValue = fieldConfig.options[0] || processedValue;
            }
            break;
          case 'multiSelect':
          case 'list':
            // Ensure value is an array
            if (!Array.isArray(processedValue)) {
              processedValue = [processedValue].filter(Boolean);
            }
            break;
          case 'allocation':
          case 'impactScores':
            // Ensure value is an object with numeric values
            if (typeof processedValue === 'object' && processedValue !== null) {
              Object.keys(processedValue).forEach(key => {
                processedValue[key] = Number(processedValue[key]) || 0;
              });
            }
            break;
          default:
            // For any unspecified type, if it's a complex object, convert to string
            if (processedValue !== null && typeof processedValue === 'object' && 
                fieldConfig.type !== 'object' && fieldConfig.type !== 'json') {
              if (Array.isArray(processedValue)) {
                processedValue = this.formatArrayForDisplay(processedValue);
              } else {
                processedValue = JSON.stringify(processedValue);
              }
            }
            // Keep null values as null
            break;
        }
      } else {
        // No field config type specified - default to string for simple fields
        // Keep null as null
        if (processedValue === null) {
        } else if (typeof processedValue === 'object') {
          if (Array.isArray(processedValue)) {
            processedValue = this.formatArrayForDisplay(processedValue);
          } else if (processedValue.passions && Array.isArray(processedValue.passions)) {
            processedValue = this.formatArrayForDisplay(processedValue.passions);
          } else if (processedValue.value) {
            processedValue = processedValue.value === null ? null : String(processedValue.value);
          } else {
            // Extract meaningful text from object
            const textParts = [];
            for (const [key, val] of Object.entries(processedValue)) {
              if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
                textParts.push(String(val));
              } else if (Array.isArray(val)) {
                textParts.push(this.formatArrayForDisplay(val));
              }
            }
            processedValue = textParts.join('. ') || JSON.stringify(processedValue);
          }
        }
      }

      const result = {
        value: processedValue,
        confidence: parsedResult.confidence || 75,
        sourceQuotes: parsedResult.sourceQuotes || [],
        summary: parsedResult.summary || 'AI analysis completed',
        aiModel: aiResponse.model,
        aiProvider: aiResponse.provider,
        timestamp: new Date().toISOString()
      };
      

      return result;

    } catch (error) {
      console.error(`❌ Error in analyzeField for ${prompt.fieldName}:`, error);
      SharedAnalysisLogger.error(`Failed to analyze field ${prompt.fieldName}`, error);
      return null;
    }
  }

  /**
   * Convert field analysis results to submission format
   */
  private static convertToSubmissionFormat(stepResults: Record<string, FieldAnalysisResult>): any {
    
    if (Object.keys(stepResults).length === 0) {
      console.warn('⚠️ WARNING: stepResults is empty! No fields to convert.');
    }
    
    const formatted: any = {};
    
    for (const [fieldName, result] of Object.entries(stepResults)) {
      
      // Determine the data source based on aiProvider
      const dataSource = result.aiProvider === 'ghl_crm' ? 'ghl_crm' : 'ai_analysis';
      
      // Store in the complete structured format as per prompt configuration
      // IMPORTANT: Preserve the full metadata structure including sourceQuotes
      formatted[fieldName] = {
        value: result.value,
        dataSource: dataSource,
        confidence: result.confidence || 0,
        summary: result.summary || (dataSource === 'ghl_crm' ? 'Retrieved from GoHighLevel CRM' : 'AI analysis completed'),
        metadata: {
          analysisPrompt: dataSource === 'ghl_crm' ? 'Data from GoHighLevel CRM' : 'The prompt used if AI-generated',
          sourceQuotes: result.sourceQuotes || [],  // Preserve sourceQuotes array
          aiModel: result.aiModel || 'unknown',
          aiProvider: result.aiProvider || 'unknown',
          analysisTimestamp: result.timestamp || new Date().toISOString(),
          ghLData: dataSource === 'ghl_crm' ? { source: 'contact_record' } : null,
          lastModified: {
            timestamp: result.timestamp || new Date().toISOString(),
            modifiedBy: 'system',
            changeReason: dataSource === 'ghl_crm' ? 'GHL import' : 'AI analysis'
          }
        }
      };
      
    }
    
    
    // Log sample field to verify sourceQuotes are preserved
    if (Object.keys(formatted).length > 0) {
      const sampleKey = Object.keys(formatted)[0];
      if (formatted[sampleKey].metadata?.sourceQuotes?.length > 0) {
      }
    }
    
    
    return formatted;
  }

  /**
   * Generate overall summary of the analysis
   */
  private static async generateSummary(
    transcript: string,
    submission: ProcessingAnalysisSubmission
  ): Promise<string> {
    
    try {
      const summaryPrompt = `Based on the following meeting transcript and analysis results, provide a comprehensive executive summary of the meeting and key findings.

TRANSCRIPT (excerpt):
${transcript.substring(0, 3000)}...

ANALYSIS RESULTS:
Personal Profile: ${JSON.stringify(submission.personalDetails, null, 2)}
Business Details: ${JSON.stringify(submission.businessDetails, null, 2)}
Operational Insights: ${JSON.stringify(submission.operationDetails, null, 2)}
Role Objectives: ${JSON.stringify(submission.coreRoleObjectives, null, 2)}
Key Tasks: ${JSON.stringify(submission.keyTasks, null, 2)}

Please provide:
1. A brief overview of the meeting participants and context
2. Key business insights discovered
3. Main challenges and opportunities identified
4. Recommended next steps or action items

Keep the summary concise but comprehensive (200-300 words).`;

      const response = await aiProvider.getCompletion({
        prompt: summaryPrompt,
        maxTokens: 1000,
        temperature: 0.5,
        systemPrompt: 'You are an executive business analyst providing strategic summaries of business meetings.'
      });


      return response.content;
    } catch (error) {
      console.error('❌ Failed to generate summary:', error);
      SharedAnalysisLogger.error('Failed to generate summary', error);
      return 'Analysis completed successfully. Please review the detailed results in each section.';
    }
  }

  /**
   * Export instance for singleton pattern
   */
  static exportInstance() {
    return promptService;
  }
}