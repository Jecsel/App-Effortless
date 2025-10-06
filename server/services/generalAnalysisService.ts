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
          console.log('🎭 === SPEAKER IDENTIFICATION ===');
          console.log(`   Analyzing ${transcript.content.length} transcript entries`);
          
          // Convert transcript content to format expected by speaker identification service
          const transcriptEntries: TranscriptEntry[] = transcript.content.map(entry => ({
            speaker: entry.speaker || 'Unknown',
            text: entry.text || '',
            timestamp: entry.timestamp,
            duration: entry.duration
          }));
          
          // Identify speakers
          speakerIdentification = await speakerIdentificationService.identifySpeakers(transcriptEntries);
          
          console.log('🎭 Speaker identification results:');
          console.log(`   Mappings: ${JSON.stringify(speakerIdentification.speakerMappings)}`);
          console.log(`   Confidence: ${JSON.stringify(speakerIdentification.confidence)}`);
          console.log(`   Reasoning: ${speakerIdentification.analysisDetails.reasoning}`);
          
          // Extract only client utterances for analysis
          const clientUtterances = speakerIdentificationService.extractClientUtterances(
            transcriptEntries, 
            speakerIdentification
          );
          
          // Create a new transcript text with only client responses
          clientOnlyTranscriptText = clientUtterances
            .map(entry => `${entry.text}`)
            .join('\n\n');
          
          console.log(`✅ Filtered transcript to client-only responses`);
          console.log(`   Original entries: ${transcript.content.length}`);
          console.log(`   Client entries: ${clientUtterances.length}`);
          console.log(`   Text reduction: ${Math.round((1 - clientOnlyTranscriptText.length / transcript.rawText.length) * 100)}%`);
          
          SharedAnalysisLogger.info('Speaker identification complete', {
            meetingId,
            originalEntries: transcript.content.length,
            clientEntries: clientUtterances.length,
            speakerMappings: speakerIdentification.speakerMappings
          });
        } else {
          console.log('⚠️ Transcript does not have structured content, using full text');
          SharedAnalysisLogger.warn('No structured transcript content, skipping speaker identification', { meetingId });
        }
      } catch (error) {
        console.error('❌ Speaker identification failed, using full transcript:', error);
        SharedAnalysisLogger.error('Speaker identification failed', error);
        // Continue with full transcript if speaker identification fails
      }

      // Step 3: Load field definitions from database
      console.log('🔍 Loading prompts from database...');
      const fieldPrompts = await storage.getAnalysisPrompts();
      console.log(`📊 Total prompts loaded from database: ${fieldPrompts.length}`);
      
      const activePrompts = fieldPrompts.filter(p => p.isActive);
      console.log(`✅ Active prompts filtered: ${activePrompts.length}`);
      console.log('📋 Prompt categories:', activePrompts.map(p => `${p.category}:${p.fieldName}`).join(', '));
      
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
          console.log('🔍 Meeting has ghlContactId:', meeting.ghlContactId);
          
          // Fetch the GHL contact directly using the linked ID
          const ghlContact = await storage.getGhlContactById(meeting.ghlContactId);
          
          if (ghlContact) {
            ghlContactData = ghlContact;
            console.log('✅ Found linked GHL contact:', {
              id: ghlContactData.id,
              email: ghlContactData.email,
              firstName: ghlContactData.firstName,
              lastName: ghlContactData.lastName,
              phone: ghlContactData.phone
            });
            
            // Extract the client name with proper capitalization
            if (ghlContactData.firstName || ghlContactData.lastName) {
              const firstName = ghlContactData.firstName ? 
                ghlContactData.firstName.charAt(0).toUpperCase() + ghlContactData.firstName.slice(1).toLowerCase() : '';
              const lastName = ghlContactData.lastName ? 
                ghlContactData.lastName.charAt(0).toUpperCase() + ghlContactData.lastName.slice(1).toLowerCase() : '';
              clientName = `${firstName} ${lastName}`.trim();
              
              // If we have a full name, we might also use just the first name for more natural references
              if (firstName) {
                console.log('✅ Client name extracted from GHL:', clientName);
                console.log('   First name for natural references:', firstName);
              }
            }
          } else {
            console.log('⚠️ GHL contact ID exists but contact not found:', meeting.ghlContactId);
          }
        }
        
        // If no direct link, try to find by participant emails (fallback)
        if (!ghlContactData) {
          const participantEmails = (meeting.participants as Array<{name: string, email?: string}>)
            ?.filter(p => p.email)
            ?.map(p => p.email) || [];
          
          if (participantEmails.length > 0) {
            console.log('🔍 Looking for GHL contacts with emails:', participantEmails);
            
            // Try each email until we find a match
            for (const email of participantEmails) {
              if (email) {
                const ghlContact = await storage.getGhlContactByEmail(email);
                
                if (ghlContact) {
                  ghlContactData = ghlContact;
                  console.log('✅ Found GHL contact by email:', {
                    id: ghlContactData.id,
                    email: ghlContactData.email,
                    firstName: ghlContactData.firstName,
                    lastName: ghlContactData.lastName,
                    phone: ghlContactData.phone
                  });
                  
                  // Extract the client name with proper capitalization
                  if (ghlContactData.firstName || ghlContactData.lastName) {
                    const firstName = ghlContactData.firstName ? 
                      ghlContactData.firstName.charAt(0).toUpperCase() + ghlContactData.firstName.slice(1).toLowerCase() : '';
                    const lastName = ghlContactData.lastName ? 
                      ghlContactData.lastName.charAt(0).toUpperCase() + ghlContactData.lastName.slice(1).toLowerCase() : '';
                    clientName = `${firstName} ${lastName}`.trim();
                    console.log('✅ Client name extracted from GHL (via email):', clientName);
                  }
                  break; // Found a match, stop searching
                }
              }
            }
            
            if (!ghlContactData) {
              console.log('ℹ️ No GHL contact found for participants');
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
            console.log('✅ Client name extracted from participants:', clientName);
          }
        }
        
        // If still no name, use "the client" as fallback
        if (!clientName) {
          clientName = 'the client';
          console.log('ℹ️ No client name found, using fallback: "the client"');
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
          console.log(`\n🚀 =====  STARTING STEP ${stepConfig.step}: ${stepConfig.name} =====`);
          SharedAnalysisLogger.info(`Processing Step ${stepConfig.step}: ${stepConfig.name}`, { meetingId });
          
          const stepPrompts = activePrompts.filter(p => p.category === stepConfig.category);
          console.log(`📝 Number of prompts for ${stepConfig.name}: ${stepPrompts.length}`);
          console.log(`📝 Fields to analyze: ${stepPrompts.map(p => p.fieldName).join(', ')}`);
          
          const stepResults: Record<string, FieldAnalysisResult> = {};

          for (const prompt of stepPrompts) {
            try {
              console.log(`\n🔎 Analyzing field: ${prompt.fieldName} (${prompt.category})`);
              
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
                  console.log('   ✅ Using GHL data for fullName:', fullName);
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
                  console.log('   ✅ Using GHL data for email:', ghlContactData.email);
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
                  console.log('   ✅ Using GHL data for mobile:', ghlContactData.phone);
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
                console.log(`✅ Field ${prompt.fieldName} analyzed successfully`);
                console.log(`   Value type: ${typeof fieldResult.value}`);
                console.log(`   Value: ${JSON.stringify(fieldResult.value).substring(0, 200)}...`);
                stepResults[prompt.fieldName] = fieldResult;
              } else {
                console.log(`⚠️ Field ${prompt.fieldName} returned null or empty result`);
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
          console.log(`\n📦 Converting step results for ${stepConfig.name}...`);
          console.log(`   Step results count: ${Object.keys(stepResults).length}`);
          
          const convertedData = this.convertToSubmissionFormat(stepResults);
          console.log(`   Converted data keys: ${Object.keys(convertedData).join(', ')}`);
          console.log(`   Sample converted data: ${JSON.stringify(convertedData).substring(0, 500)}...`);
          
          (analysisSubmission as any)[stepConfig.resultKey] = convertedData;
          analysisSubmission.analysisMetadata.stepsCompleted.push(stepConfig.name);
          
          console.log(`✅ Step ${stepConfig.step} completed. Data stored in: ${stepConfig.resultKey}`);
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
      console.log('\n📝 Generating general analysis summary...');
      analysisSubmission.generalAnalysis = await this.generateSummary(
        clientOnlyTranscriptText,  // Use filtered client-only transcript
        analysisSubmission
      );
      console.log(`✅ General analysis summary generated, length: ${analysisSubmission.generalAnalysis.length} chars`);

      // Update metadata
      const processingTime = Date.now() - startTime;
      analysisSubmission.analysisMetadata.processingTime = processingTime;
      analysisSubmission.status = 'completed';

      // Step 6: Save to database (remove processing-only fields)
      console.log('\n💾 === PREPARING TO SAVE TO DATABASE ===');
      console.log('📊 Final submission data before saving:');
      console.log(`   Meeting ID: ${analysisSubmission.meetingId}`);
      console.log(`   Share Token: ${analysisSubmission.shareToken}`);
      console.log(`   Personal Details keys: ${Object.keys(analysisSubmission.personalDetails).join(', ')}`);
      console.log(`   Business Details keys: ${Object.keys(analysisSubmission.businessDetails).join(', ')}`);
      console.log(`   Operation Details keys: ${Object.keys(analysisSubmission.operationDetails).join(', ')}`);
      console.log(`   Core Role Objectives: ${JSON.stringify(analysisSubmission.coreRoleObjectives).substring(0, 200)}...`);
      console.log(`   Key Tasks: ${JSON.stringify(analysisSubmission.keyTasks).substring(0, 200)}...`);
      console.log(`   General Analysis length: ${analysisSubmission.generalAnalysis.length} chars`);
      console.log(`   Status: ${analysisSubmission.status}`);
      console.log(`   Steps completed: ${analysisSubmission.analysisMetadata.stepsCompleted.join(', ')}`);
      console.log(`   Errors: ${analysisSubmission.analysisMetadata.errors.length > 0 ? analysisSubmission.analysisMetadata.errors.join(', ') : 'None'}`);
      
      // Log sample field with metadata to verify structure is preserved
      if (analysisSubmission.personalDetails && Object.keys(analysisSubmission.personalDetails).length > 0) {
        const firstFieldKey = Object.keys(analysisSubmission.personalDetails)[0];
        const firstField = analysisSubmission.personalDetails[firstFieldKey];
        console.log('\n📊 Sample field structure being saved:');
        console.log(`   Field: personalDetails.${firstFieldKey}`);
        console.log(`   Structure: ${JSON.stringify(firstField, null, 2).substring(0, 500)}...`);
        if (firstField && typeof firstField === 'object' && 'metadata' in firstField) {
          console.log(`   Has metadata: ✅`);
          console.log(`   Has sourceQuotes: ${firstField.metadata?.sourceQuotes ? '✅' : '❌'}`);
          console.log(`   SourceQuotes count: ${firstField.metadata?.sourceQuotes?.length || 0}`);
        }
      }
      
      const { analysisMetadata, status, ...dbSubmission } = analysisSubmission;
      
      let savedAnalysis: AnalysisSubmission;
      
      if (existingAnalysis) {
        // Update existing analysis
        console.log('\n🔄 Updating existing analysis in database...');
        console.log(`   Existing analysis ID: ${existingAnalysis.id}`);
        
        // Keep the same share token when updating
        dbSubmission.shareToken = existingAnalysis.shareToken;
        
        const updated = await storage.updateAnalysisSubmission(existingAnalysis.id, dbSubmission);
        if (!updated) {
          throw new Error(`Failed to update analysis submission ${existingAnalysis.id}`);
        }
        savedAnalysis = updated;
        console.log('✅ Successfully updated existing analysis!');
      } else {
        // Create new analysis
        console.log('\n🔄 Creating new analysis in database...');
        savedAnalysis = await storage.createAnalysisSubmission(dbSubmission);
        console.log('✅ Successfully created new analysis!');
      }
      
      console.log(`   Saved analysis ID: ${savedAnalysis.id}`);

      SharedAnalysisLogger.info('General analysis generation completed', { 
        meetingId,
        shareToken: analysisSubmission.shareToken,
        totalTime: processingTime,
        stepsCompleted: analysisSubmission.analysisMetadata.stepsCompleted.length
      });

      console.log('\n🎉 === GENERAL ANALYSIS GENERATION COMPLETE ===');
      console.log(`   Total processing time: ${processingTime}ms`);
      console.log(`   Share token: ${analysisSubmission.shareToken}`);
      console.log('===========================================\n');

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
    console.log(`\n🤖 === ANALYZING FIELD: ${prompt.fieldName} ===`);
    console.log(`   Prompt key: ${prompt.promptKey}`);
    console.log(`   Field type: ${prompt.fieldConfig?.type || 'unknown'}`);
    console.log(`   Transcript length: ${transcript.length} characters`);
    console.log(`   Participants: ${JSON.stringify(participants)}`);
    console.log(`   Client name: ${clientName}`);
    
    try {
      // Extract first name for more natural references
      const firstName = clientName !== 'the client' ? clientName.split(' ')[0] : 'the person';
      
      // Prepare the AI prompt with variables including client name
      console.log('📝 Preparing AI prompt with variables...');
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
        console.log('⚠️ No prompt from promptService, using template directly');
        aiPrompt = prompt.promptTemplate
          .replace(/\{\{transcript\}\}/g, transcript)
          .replace(/\{\{clientName\}\}/g, clientName)
          .replace(/\{\{firstName\}\}/g, firstName);
      }
      
      console.log(`📄 AI Prompt length: ${aiPrompt.length} characters`);
      console.log(`📄 AI Prompt preview: ${aiPrompt.substring(0, 300)}...`);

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
      console.log('🚀 Calling AI provider...');
      const aiResponse = await aiProvider.getCompletion({
        prompt: fullPrompt,
        maxTokens: 2000,
        temperature: 0.3,
        responseFormat: 'json',
        systemPrompt: `You are an expert business analyst extracting structured data from meeting transcripts. Always use the client's actual name "${clientName}" instead of generic terms like "the speaker", "the person", or "the participant". When appropriate, use their first name "${firstName}" for a more natural, conversational tone. Always return valid JSON.`
      });

      console.log('✅ AI Response received');
      console.log(`   Model: ${aiResponse.model}`);
      console.log(`   Provider: ${aiResponse.provider}`);
      console.log(`   Response length: ${aiResponse.content.length} characters`);
      console.log(`   Raw AI Response: ${aiResponse.content.substring(0, 500)}...`);

      // Parse AI response
      let parsedResult;
      console.log('🔄 Attempting to parse AI response...');
      try {
        parsedResult = JSON.parse(aiResponse.content);
        console.log('✅ Successfully parsed AI response');
        console.log(`   Parsed result keys: ${Object.keys(parsedResult).join(', ')}`);
        console.log(`   Parsed value type: ${typeof parsedResult.value}`);
        console.log(`   Parsed value: ${JSON.stringify(parsedResult.value).substring(0, 200)}...`);
      } catch (parseError) {
        console.error('❌ Failed to parse AI response directly:', parseError);
        SharedAnalysisLogger.warn(`Failed to parse AI response for field ${prompt.fieldName}`);
        // Try to extract JSON from the response
        console.log('🔄 Attempting to extract JSON from response...');
        const jsonMatch = aiResponse.content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          console.log(`   Found JSON match, attempting to parse...`);
          parsedResult = JSON.parse(jsonMatch[0]);
          console.log('✅ Successfully extracted and parsed JSON from response');
        } else {
          console.error('❌ No valid JSON found in AI response');
          return null;
        }
      }

      // Process based on field type
      const fieldConfig = prompt.fieldConfig;
      let processedValue = parsedResult.value;
      
      console.log('🔧 Processing value based on field type...');
      console.log(`   Field config type: ${fieldConfig?.type || 'none'}`);
      console.log(`   Original value type: ${typeof processedValue}`);
      console.log(`   Original value: ${JSON.stringify(processedValue).substring(0, 200)}...`);

      if (fieldConfig?.type) {
        switch (fieldConfig.type) {
          case 'text':
          case 'textarea':
          case 'email':
          case 'tel':
          case 'url':
            console.log('   Processing as text/textarea field...');
            // Convert complex objects to simple strings
            if (typeof processedValue === 'object' && processedValue !== null) {
              console.log('   Converting object to string...');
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
              console.log('   Field value is null, keeping as null');
            } else {
              // Ensure non-null values are strings
              processedValue = String(processedValue);
              
              // If the text field is empty or just whitespace, set to null
              // The explanation will be in the summary field, not the value
              if (!processedValue || !processedValue.trim()) {
                console.log('   ⚠️ Text field is empty, setting to null');
                processedValue = null;
              }
            }
            
            console.log(`   Final text value: ${processedValue === null ? 'null' : processedValue.substring(0, 200)}...`);
            break;
          case 'select':
            console.log('   Processing as select field...');
            // If the value is an object with a 'value' property, extract just the value
            if (processedValue && typeof processedValue === 'object' && 'value' in processedValue) {
              console.log('   Extracting value from select option object...');
              processedValue = processedValue.value;
            }
            // Ensure value is one of the allowed options
            if (fieldConfig.options && !fieldConfig.options.includes(processedValue)) {
              console.log(`   ⚠️ Value not in options, using default: ${fieldConfig.options[0]}`);
              processedValue = fieldConfig.options[0] || processedValue;
            }
            break;
          case 'multiSelect':
          case 'list':
            console.log('   Processing as multiSelect/list field...');
            // Ensure value is an array
            if (!Array.isArray(processedValue)) {
              console.log('   Converting to array...');
              processedValue = [processedValue].filter(Boolean);
            }
            break;
          case 'allocation':
          case 'impactScores':
            console.log('   Processing as allocation/impactScores field...');
            // Ensure value is an object with numeric values
            if (typeof processedValue === 'object' && processedValue !== null) {
              Object.keys(processedValue).forEach(key => {
                processedValue[key] = Number(processedValue[key]) || 0;
              });
              console.log(`   Converted to numeric values: ${JSON.stringify(processedValue)}`);
            }
            break;
          default:
            // For any unspecified type, if it's a complex object, convert to string
            console.log(`   Processing as default type (${fieldConfig.type})...`);
            if (processedValue !== null && typeof processedValue === 'object' && 
                fieldConfig.type !== 'object' && fieldConfig.type !== 'json') {
              console.log('   Converting non-text object to string...');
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
        console.log('   No field type specified, ensuring string output...');
        // Keep null as null
        if (processedValue === null) {
          console.log('   Field value is null, keeping as null');
        } else if (typeof processedValue === 'object') {
          console.log('   Converting object to string (no field config)...');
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
      
      console.log('✅ Field analysis complete');
      console.log(`   Final value type: ${typeof result.value}`);
      console.log(`   Final value: ${JSON.stringify(result.value).substring(0, 300)}...`);
      console.log(`   Confidence: ${result.confidence}`);
      console.log(`   === END FIELD ANALYSIS: ${prompt.fieldName} ===\n`);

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
    console.log('\n📊 === CONVERTING TO SUBMISSION FORMAT ===');
    console.log(`   Input stepResults keys: ${Object.keys(stepResults).join(', ')}`);
    console.log(`   Number of fields: ${Object.keys(stepResults).length}`);
    
    if (Object.keys(stepResults).length === 0) {
      console.warn('⚠️ WARNING: stepResults is empty! No fields to convert.');
    }
    
    const formatted: any = {};
    
    for (const [fieldName, result] of Object.entries(stepResults)) {
      console.log(`   Converting field: ${fieldName}`);
      console.log(`     Value type: ${typeof result.value}`);
      console.log(`     Value: ${JSON.stringify(result.value).substring(0, 100)}...`);
      console.log(`     SourceQuotes count: ${result.sourceQuotes?.length || 0}`);
      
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
      
      console.log(`   Formatted field ${fieldName} with structured data`);
      console.log(`   Data source: ${dataSource}`);
      console.log(`   Preserved sourceQuotes: ${formatted[fieldName].metadata.sourceQuotes.length} quotes`);
    }
    
    console.log(`   Output formatted keys: ${Object.keys(formatted).join(', ')}`);
    console.log(`   Total fields: ${Object.keys(formatted).length}`);
    
    // Log sample field to verify sourceQuotes are preserved
    if (Object.keys(formatted).length > 0) {
      const sampleKey = Object.keys(formatted)[0];
      console.log(`\n   📊 Sample formatted field (${sampleKey}):`);
      console.log(`     Has metadata: ${formatted[sampleKey].metadata ? '✅' : '❌'}`);
      console.log(`     Has sourceQuotes: ${formatted[sampleKey].metadata?.sourceQuotes ? '✅' : '❌'}`);
      console.log(`     SourceQuotes count: ${formatted[sampleKey].metadata?.sourceQuotes?.length || 0}`);
      if (formatted[sampleKey].metadata?.sourceQuotes?.length > 0) {
        console.log(`     First quote: ${JSON.stringify(formatted[sampleKey].metadata.sourceQuotes[0]).substring(0, 200)}...`);
      }
    }
    
    console.log('   === END CONVERSION ===\n');
    
    return formatted;
  }

  /**
   * Generate overall summary of the analysis
   */
  private static async generateSummary(
    transcript: string,
    submission: ProcessingAnalysisSubmission
  ): Promise<string> {
    console.log('\n📊 === GENERATING SUMMARY ===');
    console.log(`   Transcript length: ${transcript.length} characters`);
    console.log(`   Personal Details: ${Object.keys(submission.personalDetails).length} fields`);
    console.log(`   Business Details: ${Object.keys(submission.businessDetails).length} fields`);
    console.log(`   Operation Details: ${Object.keys(submission.operationDetails).length} fields`);
    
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

      console.log('🚀 Calling AI for summary generation...');
      const response = await aiProvider.getCompletion({
        prompt: summaryPrompt,
        maxTokens: 1000,
        temperature: 0.5,
        systemPrompt: 'You are an executive business analyst providing strategic summaries of business meetings.'
      });

      console.log('✅ Summary AI response received');
      console.log(`   Summary length: ${response.content.length} characters`);
      console.log(`   Summary preview: ${response.content.substring(0, 200)}...`);
      console.log('   === END SUMMARY GENERATION ===\n');

      return response.content;
    } catch (error) {
      console.error('❌ Failed to generate summary:', error);
      SharedAnalysisLogger.error('Failed to generate summary', error);
      console.log('⚠️ Returning default summary message');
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