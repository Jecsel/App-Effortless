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
    meetingId: number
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
              const fieldResult = await this.analyzeField(
                prompt,
                transcript.rawText,
                meeting.participants as Array<{name: string, email?: string}>,
                analysisSubmission
              );
              
              if (fieldResult && prompt.fieldName) {
                stepResults[prompt.fieldName] = fieldResult;
              }
            } catch (error) {
              SharedAnalysisLogger.error(`Failed to analyze field ${prompt.fieldName}`, error);
              analysisSubmission.analysisMetadata.errors.push(
                `Step ${stepConfig.step} - ${prompt.fieldName}: ${error instanceof Error ? error.message : 'Unknown error'}`
              );
            }
          }

          // Store results in appropriate field
          (analysisSubmission as any)[stepConfig.resultKey] = this.convertToSubmissionFormat(stepResults);
          analysisSubmission.analysisMetadata.stepsCompleted.push(stepConfig.name);
          
          SharedAnalysisLogger.info(`Completed Step ${stepConfig.step}`, {
            meetingId,
            fieldsAnalyzed: Object.keys(stepResults).length
          });

        } catch (error) {
          SharedAnalysisLogger.error(`Step ${stepConfig.step} failed`, error);
          analysisSubmission.analysisMetadata.errors.push(
            `Step ${stepConfig.step}: ${error instanceof Error ? error.message : 'Unknown error'}`
          );
        }
      }

      // Step 5: Generate general analysis summary
      analysisSubmission.generalAnalysis = await this.generateSummary(
        transcript.rawText,
        analysisSubmission
      );

      // Update metadata
      const processingTime = Date.now() - startTime;
      analysisSubmission.analysisMetadata.processingTime = processingTime;
      analysisSubmission.status = 'completed';

      // Step 6: Save to database (remove processing-only fields)
      const { analysisMetadata, status, ...dbSubmission } = analysisSubmission;
      const savedAnalysis = await storage.createAnalysisSubmission(dbSubmission);

      SharedAnalysisLogger.info('General analysis generation completed', { 
        meetingId,
        shareToken: analysisSubmission.shareToken,
        totalTime: processingTime,
        stepsCompleted: analysisSubmission.analysisMetadata.stepsCompleted.length
      });

      return savedAnalysis;

    } catch (error) {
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
    currentSubmission: any
  ): Promise<FieldAnalysisResult | null> {
    try {
      // Prepare the AI prompt with variables
      const promptInstance = promptService;
      let aiPrompt = await promptInstance.getPromptWithVariables(prompt.promptKey, {
        transcript,
        transcriptText: transcript,
        participants: JSON.stringify(participants),
        previousData: JSON.stringify(currentSubmission)
      });

      if (!aiPrompt) {
        aiPrompt = prompt.promptTemplate.replace(/\{\{transcript\}\}/g, transcript);
      }

      // Add JSON output format instruction
      const fullPrompt = `${aiPrompt}

Return your analysis as a JSON object with this structure:
{
  "value": <extracted value based on field type>,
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
        systemPrompt: 'You are an expert business analyst extracting structured data from meeting transcripts. Always return valid JSON.'
      });

      // Parse AI response
      let parsedResult;
      try {
        parsedResult = JSON.parse(aiResponse.content);
      } catch (parseError) {
        SharedAnalysisLogger.warn(`Failed to parse AI response for field ${prompt.fieldName}`);
        // Try to extract JSON from the response
        const jsonMatch = aiResponse.content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          parsedResult = JSON.parse(jsonMatch[0]);
        } else {
          return null;
        }
      }

      // Process based on field type
      const fieldConfig = prompt.fieldConfig;
      let processedValue = parsedResult.value;

      if (fieldConfig?.type) {
        switch (fieldConfig.type) {
          case 'select':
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
        }
      }

      return {
        value: processedValue,
        confidence: parsedResult.confidence || 75,
        sourceQuotes: parsedResult.sourceQuotes || [],
        summary: parsedResult.summary || 'AI analysis completed',
        aiModel: aiResponse.model,
        aiProvider: aiResponse.provider,
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      SharedAnalysisLogger.error(`Failed to analyze field ${prompt.fieldName}`, error);
      return null;
    }
  }

  /**
   * Convert field analysis results to submission format
   */
  private static convertToSubmissionFormat(stepResults: Record<string, FieldAnalysisResult>): any {
    const formatted: any = {};
    
    for (const [fieldName, result] of Object.entries(stepResults)) {
      // Store just the value for the submission, metadata is stored separately
      formatted[fieldName] = result.value;
      
      // Store metadata under a special key if needed
      formatted[`${fieldName}_metadata`] = {
        confidence: result.confidence,
        sourceQuotes: result.sourceQuotes,
        summary: result.summary,
        aiModel: result.aiModel,
        aiProvider: result.aiProvider,
        timestamp: result.timestamp
      };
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