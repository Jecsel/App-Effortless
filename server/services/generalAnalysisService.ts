/**
 * Service for generating and managing general analysis data from meeting transcripts
 * Combines all 3 steps with full metadata in a structured format
 */

import { 
  GeneralAnalysisStructure,
  createGeneralAnalysisStructure,
  updateAnalysisStep,
  AnalysisStep
} from '../../shared/types/generalAnalysisStructure';
import {
  StandardFieldStructure,
  PersonalProfileFields,
  BusinessDetailsFields,
  OperationalInsightsFields,
  createStandardField,
  AIModel,
  AIProvider
} from '../../shared/types/analysisFieldStructure';
import { AIWorkflowAnalyzer } from './aiWorkflowAnalyzer';
import { 
  AIAnalysisContext,
  PersonalProfile,
  BusinessCore,
  OperationalInsights
} from '../../shared/types/sharedAnalysisWorkflow';
import { SharedAnalysisLogger } from '../utils/logger';
import { automationDebugLogger } from './automationDebugLogger';

export class GeneralAnalysisService {
  /**
   * Generate complete general analysis from meeting transcript
   */
  static async generateGeneralAnalysis(
    meetingId: number,
    transcript: string,
    participants: string[],
    recordingUrl?: string,
    duration?: number
  ): Promise<GeneralAnalysisStructure> {
    const startTime = Date.now();
    
    SharedAnalysisLogger.info('Starting general analysis generation', { 
      meetingId, 
      participantCount: participants.length,
      transcriptLength: transcript.length 
    });

    try {
      // Initialize the analysis structure
      const aiModel: AIModel = 'claude-3-5-sonnet';
      const aiProvider: AIProvider = 'anthropic';
      
      let analysis = createGeneralAnalysisStructure(
        meetingId,
        transcript,
        participants,
        aiModel,
        aiProvider
      );
      
      if (recordingUrl) {
        analysis.recordingUrl = recordingUrl;
      }
      if (duration) {
        analysis.duration = duration;
      }

      // Create AI context
      const context: AIAnalysisContext = {
        meetingId: meetingId.toString(),
        participantEmails: participants,
        meetingTranscript: transcript,
        meetingDuration: duration
      };

      // Step 1: Analyze Personal Profile
      try {
        automationDebugLogger.logAIAnalysis('general_analysis', 'step1_started', { meetingId });
        const step1Result = await AIWorkflowAnalyzer.analyzePersonalProfile(context);
        
        const step1Fields = this.convertToStandardFields(
          step1Result.data as PersonalProfile,
          'personal',
          step1Result.metadata,
          aiModel,
          aiProvider
        );
        
        analysis = updateAnalysisStep(analysis, 1, step1Fields, true);
        SharedAnalysisLogger.info('Step 1 Personal Profile completed', { 
          meetingId,
          confidence: step1Result.overallConfidence,
          fieldsExtracted: Object.keys(step1Fields).length
        });
        
      } catch (error) {
        SharedAnalysisLogger.error('Step 1 Personal Profile failed', error);
        analysis.steps[0].errors = [error instanceof Error ? error.message : 'Unknown error'];
        automationDebugLogger.logError('GeneralAnalysisService', 'step1', error as Error, { meetingId });
      }

      // Step 2: Analyze Business Core
      try {
        automationDebugLogger.logAIAnalysis('general_analysis', 'step2_started', { meetingId });
        const step2Result = await AIWorkflowAnalyzer.analyzeBusinessCore(
          context,
          analysis.steps[0].fields as Partial<PersonalProfile>
        );
        
        const step2Fields = this.convertToStandardFields(
          step2Result.data as BusinessCore,
          'business',
          step2Result.metadata,
          aiModel,
          aiProvider
        );
        
        analysis = updateAnalysisStep(analysis, 2, step2Fields, true);
        SharedAnalysisLogger.info('Step 2 Business Core completed', { 
          meetingId,
          confidence: step2Result.overallConfidence,
          fieldsExtracted: Object.keys(step2Fields).length
        });
        
      } catch (error) {
        SharedAnalysisLogger.error('Step 2 Business Core failed', error);
        analysis.steps[1].errors = [error instanceof Error ? error.message : 'Unknown error'];
        automationDebugLogger.logError('GeneralAnalysisService', 'step2', error as Error, { meetingId });
      }

      // Step 3: Analyze Operational Insights
      try {
        automationDebugLogger.logAIAnalysis('general_analysis', 'step3_started', { meetingId });
        const step3Result = await AIWorkflowAnalyzer.analyzeOperationalInsights(
          context,
          {
            personalProfile: analysis.steps[0].fields as Partial<PersonalProfile>,
            businessCore: analysis.steps[1].fields as Partial<BusinessCore>
          }
        );
        
        const step3Fields = this.convertToStandardFields(
          step3Result.data as OperationalInsights,
          'operational',
          step3Result.metadata,
          aiModel,
          aiProvider
        );
        
        analysis = updateAnalysisStep(analysis, 3, step3Fields, true);
        SharedAnalysisLogger.info('Step 3 Operational Insights completed', { 
          meetingId,
          confidence: step3Result.overallConfidence,
          fieldsExtracted: Object.keys(step3Fields).length
        });
        
      } catch (error) {
        SharedAnalysisLogger.error('Step 3 Operational Insights failed', error);
        analysis.steps[2].errors = [error instanceof Error ? error.message : 'Unknown error'];
        automationDebugLogger.logError('GeneralAnalysisService', 'step3', error as Error, { meetingId });
      }

      // Generate raw analysis output combining all insights
      analysis.rawAnalysisOutput = this.generateRawAnalysisOutput(analysis);

      // Add analysis metadata
      const processingTime = Date.now() - startTime;
      analysis.analysisMetadata = {
        totalProcessingTime: processingTime,
        confidenceScore: this.calculateOverallConfidence(analysis),
        analysisVersion: '2.0',
        errors: this.collectAllErrors(analysis),
        warnings: this.collectWarnings(analysis)
      };

      SharedAnalysisLogger.info('General analysis generation completed', { 
        meetingId,
        totalTime: processingTime,
        stepsCompleted: analysis.steps.filter(s => s.isComplete).length,
        overallConfidence: analysis.analysisMetadata.confidenceScore
      });

      return analysis;

    } catch (error) {
      SharedAnalysisLogger.error('General analysis generation failed', error);
      throw error;
    }
  }

  /**
   * Convert AI analysis results to standard field structure
   */
  private static convertToStandardFields(
    data: any,
    stepType: 'personal' | 'business' | 'operational',
    metadata: any,
    aiModel: AIModel,
    aiProvider: AIProvider
  ): Partial<PersonalProfileFields | BusinessDetailsFields | OperationalInsightsFields> {
    const result: any = {};
    const timestamp = new Date().toISOString();

    // Map fields based on step type
    const fieldMappings = this.getFieldMappings(stepType);

    for (const [sourceField, targetField] of Object.entries(fieldMappings)) {
      if (data[sourceField] !== undefined && data[sourceField] !== null) {
        const fieldMetadata = metadata?.[`${sourceField}Analysis`] || metadata?.[sourceField] || {};
        
        result[targetField] = createStandardField(
          data[sourceField],
          'ai_analysis',
          {
            confidence: fieldMetadata.confidence || 75,
            summary: fieldMetadata.summary || fieldMetadata.logicSummary || `Extracted from transcript analysis`,
            metadata: {
              analysisPrompt: fieldMetadata.analysisPrompt,
              sourceQuotes: fieldMetadata.sourceQuotes || [],
              aiModel,
              aiProvider,
              analysisTimestamp: timestamp
            }
          }
        );
      }
    }

    return result;
  }

  /**
   * Get field mappings for each step type
   */
  private static getFieldMappings(stepType: 'personal' | 'business' | 'operational'): Record<string, string> {
    switch (stepType) {
      case 'personal':
        return {
          fullName: 'fullName',
          email: 'email',
          mobile: 'mobile',
          birthday: 'birthday',
          personality: 'personality',
          passion: 'passions',
          passions: 'passions',
          techComfortLevel: 'techComfortLevel',
          freeTimeActivities: 'freeTimeActivities',
          currentReading: 'currentReading'
        };
      case 'business':
        return {
          website: 'website',
          websiteUrl: 'website',
          socialPages: 'socialPages',
          industryType: 'industryType',
          businessDescription: 'businessDescription',
          primaryClientTypes: 'primaryClientTypes',
          coreCompanyValues: 'coreCompanyValues',
          businessRunningLength: 'businessRunningLength',
          currentSoftwareTools: 'currentSoftwareTools'
        };
      case 'operational':
        return {
          currentChallenges: 'currentChallenges',
          goals12Months: 'goals12Months',
          timeAllocation: 'timeAllocationData',
          timeAllocationData: 'timeAllocationData',
          teamStructure: 'teamStructureData',
          teamStructureData: 'teamStructureData',
          busyImpact: 'busyImpactData',
          busyImpactData: 'busyImpactData',
          currentTools: 'currentTools',
          processImprovements: 'processImprovements',
          efficiencyMetrics: 'efficiencyMetrics',
          workflowOptimization: 'workflowOptimization',
          technologyGaps: 'technologyGaps',
          resourceConstraints: 'resourceConstraints',
          performanceBottlenecks: 'performanceBottlenecks'
        };
      default:
        return {};
    }
  }

  /**
   * Generate raw analysis output combining all insights
   */
  private static generateRawAnalysisOutput(analysis: GeneralAnalysisStructure): string {
    const output: any = {
      meetingId: analysis.meetingId,
      analyzedAt: analysis.analyzedAt,
      participants: analysis.participants,
      aiModel: analysis.aiModel,
      aiProvider: analysis.aiProvider,
      steps: {}
    };

    // Add each step's data
    for (const step of analysis.steps) {
      if (step.isComplete && step.fields) {
        output.steps[`step${step.step}`] = {
          completed: step.isComplete,
          completedAt: step.completedAt,
          fields: step.fields,
          errors: step.errors
        };
      }
    }

    return JSON.stringify(output, null, 2);
  }

  /**
   * Calculate overall confidence score
   */
  private static calculateOverallConfidence(analysis: GeneralAnalysisStructure): number {
    let totalConfidence = 0;
    let fieldCount = 0;

    for (const step of analysis.steps.slice(0, 3)) { // Only consider first 3 steps
      if (step.fields) {
        for (const field of Object.values(step.fields)) {
          if (field && typeof field === 'object' && 'confidence' in field) {
            totalConfidence += (field as StandardFieldStructure).confidence;
            fieldCount++;
          }
        }
      }
    }

    return fieldCount > 0 ? Math.round(totalConfidence / fieldCount) : 0;
  }

  /**
   * Collect all errors from steps
   */
  private static collectAllErrors(analysis: GeneralAnalysisStructure): string[] {
    const errors: string[] = [];
    for (const step of analysis.steps) {
      if (step.errors && step.errors.length > 0) {
        errors.push(...step.errors);
      }
    }
    return errors;
  }

  /**
   * Collect warnings based on confidence thresholds
   */
  private static collectWarnings(analysis: GeneralAnalysisStructure): string[] {
    const warnings: string[] = [];
    const lowConfidenceThreshold = 50;

    for (const step of analysis.steps.slice(0, 3)) {
      if (step.fields) {
        for (const [fieldName, field] of Object.entries(step.fields)) {
          if (field && typeof field === 'object' && 'confidence' in field) {
            const confidence = (field as StandardFieldStructure).confidence;
            if (confidence < lowConfidenceThreshold) {
              warnings.push(`Low confidence (${confidence}%) for field: ${fieldName} in Step ${step.step}`);
            }
          }
        }
      }
    }

    return warnings;
  }

  /**
   * Parse existing general analysis JSON string
   */
  static parseGeneralAnalysis(jsonString: string | null): GeneralAnalysisStructure | null {
    if (!jsonString) return null;

    try {
      const parsed = JSON.parse(jsonString);
      
      // Check if it's already in the new format
      if (parsed.steps && Array.isArray(parsed.steps)) {
        return parsed as GeneralAnalysisStructure;
      }
      
      // Handle legacy format if needed
      return this.convertLegacyFormat(parsed);
    } catch (error) {
      SharedAnalysisLogger.error('Failed to parse general analysis', error);
      return null;
    }
  }

  /**
   * Convert legacy format to new structure
   */
  private static convertLegacyFormat(legacy: any): GeneralAnalysisStructure | null {
    // This would handle converting old formats to the new structure
    // Implementation depends on what the old format looked like
    return null;
  }
}