// Service to migrate existing shared analysis workflow submissions to include AI metadata
import { db } from '../db';
import { sharedAnalysisWorkflowSubmissions, analysisShareLinks } from '../../shared/schema';
import { eq } from 'drizzle-orm';
import { SharedAnalysisLogger } from '../utils/logger';

interface FieldMetadata {
  analysisPrompt: string;
  sourceQuotes: Array<{
    quote: string;
    timestamp?: string;
    reason: string;
  }>;
  aiModel: string;
  aiProvider: string;
  analysisTimestamp: string;
  logicSummary: string;
  confidence: number;
}

interface StepMetadata {
  [fieldName: string]: FieldMetadata;
}

interface MigrationStats {
  totalRecords: number;
  updatedRecords: number;
  skippedRecords: number;
  errors: string[];
  processedTokens: string[];
}

export class AIMetadataMigrationService {
  private static readonly DEFAULT_AI_MODEL = 'gpt-4o';
  private static readonly DEFAULT_AI_PROVIDER = 'OpenAI';
  private static readonly DEFAULT_CONFIDENCE = 0.85;

  // Field mapping for each step
  private static readonly STEP_FIELDS = {
    step1: [
      'passions',
      'personality',
      'techComfortLevel',  // Maps to tech_comfort_level in DB
      'freeTimeActivities', // Maps to free_time_activities in DB
      'currentReading'      // Maps to current_reading in DB
    ],
    step2: [
      'website',            // Maps to website
      'socialPages',        // Maps to social_pages
      'industryType',       // Maps to industry_type
      'businessDescription', // Maps to business_description
      'businessRunningLength', // Maps to business_running_length
      'primaryClientTypes',  // Maps to primary_client_types
      'coreCompanyValues',   // Maps to core_company_values
      'currentSoftwareTools'  // Maps to current_software_tools
    ],
    step3: [
      'currentChallenges',   // Maps to current_challenges
      'goals12Months',       // Maps to goals_12_months
      'timeAllocation',      // Maps to time_allocation
      'teamStructure',       // Maps to team_structure
      'busyImpact'           // Maps to busy_impact
    ],
    step4: [
      'coreObjectives'       // Maps to core_objectives
    ],
    step5: [
      'keyTasks',            // Maps to key_tasks
      'coreOutcomes'         // Maps to core_outcomes
    ]
  };

  // Field name to Analysis suffix mapping
  private static readonly FIELD_TO_ANALYSIS_MAP: { [key: string]: string } = {
    // Step 1
    'passions': 'passionAnalysis',
    'personality': 'personalityAnalysis',
    'techComfortLevel': 'techComfortAnalysis',
    'freeTimeActivities': 'freeTimeAnalysis',
    'currentReading': 'currentReadingAnalysis',
    // Step 2
    'website': 'websiteAnalysis',
    'socialPages': 'socialPagesAnalysis',
    'industryType': 'industryTypeAnalysis',
    'businessDescription': 'businessDescriptionAnalysis',
    'businessRunningLength': 'businessRunningLengthAnalysis',
    'primaryClientTypes': 'primaryClientTypesAnalysis',
    'coreCompanyValues': 'coreCompanyValuesAnalysis',
    'currentSoftwareTools': 'currentSoftwareToolsAnalysis',
    // Step 3
    'currentChallenges': 'currentChallengesAnalysis',
    'goals12Months': 'goals12MonthsAnalysis',
    'timeAllocation': 'timeAllocationAnalysis',
    'teamStructure': 'teamStructureAnalysis',
    'busyImpact': 'busyImpactAnalysis',
    // Step 5
    'keyTasks': 'keyTasksAnalysis',
    'coreOutcomes': 'coreOutcomesAnalysis'
    // Note: Step 4 coreObjectives does not use Analysis suffix - special handling
  };

  // DB column name mapping (camelCase to snake_case)
  private static readonly DB_FIELD_MAP: { [key: string]: string } = {
    'techComfortLevel': 'tech_comfort_level',
    'freeTimeActivities': 'free_time_activities',
    'currentReading': 'current_reading',
    'website': 'website',
    'socialPages': 'social_pages',
    'industryType': 'industry_type',
    'businessDescription': 'business_description',
    'primaryClientTypes': 'primary_client_types',
    'coreCompanyValues': 'core_company_values',
    'businessRunningLength': 'business_running_length',
    'currentSoftwareTools': 'current_software_tools',
    'currentChallenges': 'current_challenges',
    'goals12Months': 'goals_12_months',
    'timeAllocation': 'time_allocation',
    'teamStructure': 'team_structure',
    'busyImpact': 'busy_impact',
    'coreObjectives': 'core_objectives',
    'keyTasks': 'key_tasks',
    'coreOutcomes': 'core_outcomes'
  };

  /**
   * Generate default metadata for a field
   */
  private static generateFieldMetadata(
    fieldName: string,
    value: any,
    updatedAt?: Date | null
  ): FieldMetadata {
    const timestamp = updatedAt ? updatedAt.toISOString() : new Date().toISOString();
    
    // Generate appropriate prompt based on field name
    const analysisPrompt = this.getAnalysisPromptForField(fieldName);
    
    // Generate logic summary based on field type
    const logicSummary = this.getLogicSummaryForField(fieldName, value);
    
    // Calculate confidence based on data completeness
    const confidence = this.calculateConfidenceScore(value);
    
    return {
      analysisPrompt,
      sourceQuotes: [], // Empty array for migration
      aiModel: this.DEFAULT_AI_MODEL,
      aiProvider: this.DEFAULT_AI_PROVIDER,
      analysisTimestamp: timestamp,
      logicSummary,
      confidence
    };
  }

  /**
   * Generate flat metadata structure for backward compatibility
   */
  private static generateFlatMetadata(
    fieldName: string,
    value: any,
    updatedAt?: Date | null
  ): any {
    const timestamp = updatedAt ? updatedAt.toISOString() : new Date().toISOString();
    const confidence = this.calculateConfidenceScore(value);
    const analysisPrompt = this.getAnalysisPromptForField(fieldName);
    const logicSummary = this.getLogicSummaryForField(fieldName, value);
    
    // Extract summary from value if it exists
    let summary = '';
    if (typeof value === 'string') {
      summary = value.substring(0, 200) + (value.length > 200 ? '...' : '');
    } else if (Array.isArray(value)) {
      summary = `Found ${value.length} items`;
    } else if (typeof value === 'object' && value !== null) {
      summary = 'Structured data analyzed';
    }
    
    return {
      confidence,
      dataSource: 'ai_analysis',
      summary,
      details: {
        analysisPrompt,
        sourceQuotes: [],
        aiModel: 'gpt-4o',
        aiProvider: 'OpenAI',
        logicSummary,
        analysisTimestamp: timestamp
      }
    };
  }

  /**
   * Get analysis prompt for a specific field
   */
  private static getAnalysisPromptForField(fieldName: string): string {
    const prompts: { [key: string]: string } = {
      passions: 'Identify and extract personal passions and interests from the conversation',
      personality: 'Analyze personality traits and characteristics based on discussion patterns',
      techComfortLevel: 'Assess technical proficiency level from context and experience shared',
      freeTimeActivities: 'Extract hobbies and activities mentioned during free time discussions',
      currentReading: 'Identify books, articles, or materials currently being read',
      website: 'Extract website URLs and online presence information',
      socialPages: 'Identify social media pages and profiles mentioned',
      industryType: 'Determine the industry or industries the business operates in',
      businessDescription: 'Extract a comprehensive description of the business and its offerings',
      primaryClientTypes: 'Identify the main types of clients or customers served',
      coreCompanyValues: 'Extract core values and principles that guide the company',
      businessRunningLength: 'Determine how long the business has been operational',
      currentSoftwareTools: 'Identify software tools and technologies currently in use',
      currentChallenges: 'Extract current business challenges and pain points',
      goals12Months: 'Identify goals and objectives for the next 12 months',
      timeAllocation: 'Analyze how time is allocated across different activities',
      teamStructure: 'Extract information about team size and structure',
      busyImpact: 'Assess the impact of being busy on various business aspects',
      coreObjectives: 'Identify core business objectives and strategic goals',
      keyTasks: 'Extract key tasks and activities critical to business success',
      coreOutcomes: 'Identify desired outcomes and results from key activities'
    };
    
    return prompts[fieldName] || `Extract ${fieldName} information from the conversation`;
  }

  /**
   * Get logic summary for a specific field
   */
  private static getLogicSummaryForField(fieldName: string, value: any): string {
    const valueType = Array.isArray(value) ? 'list' : typeof value === 'object' ? 'structured data' : 'text';
    
    const summaries: { [key: string]: string } = {
      passions: `Analyzed conversation to identify personal passions. Found ${valueType} containing relevant interests.`,
      personality: `Evaluated communication patterns and responses to determine personality traits. Extracted ${valueType}.`,
      techComfortLevel: `Assessed technical discussions and experience mentions to determine comfort level with technology.`,
      freeTimeActivities: `Identified activities and hobbies mentioned in casual conversation segments.`,
      currentReading: `Extracted mentions of books, articles, or reading materials from discussion.`,
      website: `Identified website URLs and online presence from business discussions.`,
      socialPages: `Extracted social media profiles and pages mentioned in conversation.`,
      industryType: `Analyzed business context and keywords to determine industry classification.`,
      businessDescription: `Synthesized various business mentions to create comprehensive description.`,
      primaryClientTypes: `Identified client segments from customer discussions and examples.`,
      coreCompanyValues: `Extracted explicitly stated and implied company values from conversation.`,
      businessRunningLength: `Determined business duration from historical references and timeline mentions.`,
      currentSoftwareTools: `Compiled list of mentioned software tools and technology stack.`,
      currentChallenges: `Identified pain points and challenges from problem-focused discussion segments.`,
      goals12Months: `Extracted forward-looking statements and objectives for the coming year.`,
      timeAllocation: `Analyzed time management discussions to determine allocation patterns.`,
      teamStructure: `Extracted team size and organizational structure from workforce discussions.`,
      busyImpact: `Assessed impact metrics from discussions about workload and capacity.`,
      coreObjectives: `Identified strategic objectives from goal-setting and planning discussions.`,
      keyTasks: `Extracted critical business tasks from operational and priority discussions.`,
      coreOutcomes: `Identified desired outcomes and results from key business activities.`
    };
    
    return summaries[fieldName] || `Analyzed transcript to extract ${fieldName} through contextual analysis.`;
  }

  /**
   * Calculate confidence score based on value completeness
   */
  private static calculateConfidenceScore(value: any): number {
    if (!value) return 0.7;
    
    // For arrays, higher confidence for more items
    if (Array.isArray(value)) {
      const itemCount = value.length;
      if (itemCount === 0) return 0.7;
      if (itemCount === 1) return 0.75;
      if (itemCount <= 3) return 0.8;
      if (itemCount <= 5) return 0.85;
      return 0.9;
    }
    
    // For objects, check completeness
    if (typeof value === 'object' && value !== null) {
      const keys = Object.keys(value);
      const nonNullValues = keys.filter(k => value[k] !== null && value[k] !== undefined);
      const completeness = nonNullValues.length / Math.max(keys.length, 1);
      return 0.7 + (completeness * 0.25); // 0.7 to 0.95 based on completeness
    }
    
    // For strings, check length
    if (typeof value === 'string') {
      const length = value.trim().length;
      if (length === 0) return 0.7;
      if (length < 20) return 0.75;
      if (length < 50) return 0.8;
      if (length < 100) return 0.85;
      return 0.9;
    }
    
    // Default confidence
    return this.DEFAULT_CONFIDENCE;
  }

  /**
   * Check if a record already has proper fieldMetadata structure
   */
  private static hasFieldMetadata(aiConfidenceScores: any): boolean {
    if (!aiConfidenceScores) return false;
    if (!aiConfidenceScores.fieldMetadata) return false;
    
    // Check if at least one step has metadata
    const steps = ['step1', 'step2', 'step3', 'step4', 'step5'];
    return steps.some(step => 
      aiConfidenceScores.fieldMetadata[step] && 
      Object.keys(aiConfidenceScores.fieldMetadata[step]).length > 0
    );
  }

  /**
   * Normalize existing fieldMetadata to match expected field names
   */
  private static normalizeFieldMetadata(existingMetadata: any): any {
    if (!existingMetadata?.fieldMetadata) return existingMetadata;
    
    const normalized = { ...existingMetadata };
    const fieldMetadata: { [step: string]: StepMetadata } = {};
    
    // Map of old field names (with Analysis suffix) to new field names
    const fieldNormalizationMap: { [key: string]: string } = {
      'passionAnalysis': 'passions',
      'personalityAnalysis': 'personality',
      'techComfortAnalysis': 'techComfortLevel',
      'freeTimeAnalysis': 'freeTimeActivities',
      'currentReadingAnalysis': 'currentReading',
      'industryTypeAnalysis': 'industryType',
      'businessDescriptionAnalysis': 'businessDescription',
      'businessRunningLengthAnalysis': 'businessRunningLength',
      'primaryClientTypesAnalysis': 'primaryClientTypes',
      'coreCompanyValuesAnalysis': 'coreCompanyValues',
      'currentSoftwareToolsAnalysis': 'currentSoftwareTools',
      'websiteAnalysis': 'website'
    };
    
    // Process each step
    for (const [stepKey, stepData] of Object.entries(existingMetadata.fieldMetadata)) {
      if (typeof stepData !== 'object' || !stepData) continue;
      
      const normalizedStep: StepMetadata = {};
      
      for (const [oldFieldName, metadata] of Object.entries(stepData as any)) {
        // Check if this field needs to be renamed
        const newFieldName = fieldNormalizationMap[oldFieldName] || oldFieldName;
        normalizedStep[newFieldName] = metadata as FieldMetadata;
      }
      
      fieldMetadata[stepKey] = normalizedStep;
    }
    
    normalized.fieldMetadata = fieldMetadata;
    return normalized;
  }

  /**
   * Migrate a single submission record
   */
  private static async migrateSubmission(submission: any): Promise<boolean> {
    try {
      // Check if already has fieldMetadata structure
      const existingScores = submission.aiConfidenceScores || {};
      
      // Normalize existing metadata if present
      const normalizedScores = this.normalizeFieldMetadata(existingScores);
      
      // Build new metadata structure for missing fields
      const fieldMetadata: { [step: string]: StepMetadata } = 
        normalizedScores.fieldMetadata || {};
      
      // Build flat structure with Analysis suffix for backward compatibility
      const flatMetadata: { [key: string]: any } = {};
      
      let fieldsAdded = 0;
      
      // Process each step
      for (const [stepKey, fields] of Object.entries(this.STEP_FIELDS)) {
        if (!fieldMetadata[stepKey]) {
          fieldMetadata[stepKey] = {};
        }
        
        const stepMetadata = fieldMetadata[stepKey];
        
        for (const fieldName of fields) {
          // Skip if metadata already exists for this field
          if (stepMetadata[fieldName]) continue;
          
          // Get the DB column name
          const dbFieldName = this.DB_FIELD_MAP[fieldName] || fieldName;
          const value = submission[dbFieldName];
          
          // Only generate metadata if field has a value
          if (value !== null && value !== undefined && value !== '') {
            // Skip arrays that are empty
            if (Array.isArray(value) && value.length === 0) continue;
            
            // Skip objects that are empty
            if (typeof value === 'object' && !Array.isArray(value)) {
              const keys = Object.keys(value);
              if (keys.length === 0) continue;
            }
            
            // Generate metadata for fieldMetadata structure
            stepMetadata[fieldName] = this.generateFieldMetadata(
              fieldName,
              value,
              submission.updatedAt
            );
            
            // Generate flat metadata with Analysis suffix for backward compatibility
            const analysisFieldName = this.FIELD_TO_ANALYSIS_MAP[fieldName];
            if (analysisFieldName) {
              flatMetadata[analysisFieldName] = this.generateFlatMetadata(
                fieldName,
                value,
                submission.updatedAt
              );
            } else if (fieldName === 'coreObjectives') {
              // Special handling for Step 4 fields (no Analysis suffix)
              flatMetadata.enhancedObjectives = value;
              flatMetadata.rawObjectives = value;
              flatMetadata.analysisMetadata = {
                confidence: this.calculateConfidenceScore(value),
                dataSource: 'ai_analysis',
                analysisTimestamp: submission.updatedAt ? submission.updatedAt.toISOString() : new Date().toISOString()
              };
            }
            
            fieldsAdded++;
          }
        }
        
        if (Object.keys(stepMetadata).length > 0) {
          fieldMetadata[stepKey] = stepMetadata;
        }
      }
      
      // If no fields were added and normalization didn't change anything, skip
      if (fieldsAdded === 0 && 
          JSON.stringify(normalizedScores.fieldMetadata) === JSON.stringify(existingScores.fieldMetadata) &&
          Object.keys(flatMetadata).length === 0) {
        SharedAnalysisLogger.debug('No migration needed for submission', {
          id: submission.id,
          shareToken: submission.shareToken
        });
        return false;
      }

      // Merge with normalized scores and add flat metadata
      const updatedScores = {
        ...normalizedScores,
        ...flatMetadata,  // Add flat structure with Analysis suffix
        fieldMetadata,    // Keep nested structure for compatibility
        migrationVersion: '2.0.0',
        migrationTimestamp: new Date().toISOString()
      };

      // Update the record
      await db
        .update(sharedAnalysisWorkflowSubmissions)
        .set({
          aiConfidenceScores: updatedScores,
          updatedAt: new Date()
        })
        .where(eq(sharedAnalysisWorkflowSubmissions.id, submission.id));

      SharedAnalysisLogger.info('Successfully migrated submission', {
        id: submission.id,
        shareToken: submission.shareToken,
        fieldsWithMetadata: Object.keys(fieldMetadata).reduce((acc, step) => {
          acc[step] = Object.keys(fieldMetadata[step]);
          return acc;
        }, {} as any),
        flatFieldsAdded: Object.keys(flatMetadata)
      });

      return true;
    } catch (error) {
      SharedAnalysisLogger.error('Failed to migrate submission', error, {
        id: submission.id,
        shareToken: submission.shareToken
      });
      throw error;
    }
  }

  /**
   * Run the migration for all submissions or a specific token
   */
  public static async runMigration(shareToken?: string): Promise<MigrationStats> {
    const stats: MigrationStats = {
      totalRecords: 0,
      updatedRecords: 0,
      skippedRecords: 0,
      errors: [],
      processedTokens: []
    };

    try {
      SharedAnalysisLogger.info('Starting AI metadata migration', { 
        shareToken: shareToken || 'all' 
      });

      // Get submissions to migrate
      let submissions;
      if (shareToken) {
        submissions = await db
          .select()
          .from(sharedAnalysisWorkflowSubmissions)
          .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken));
      } else {
        submissions = await db
          .select()
          .from(sharedAnalysisWorkflowSubmissions);
      }

      stats.totalRecords = submissions.length;
      SharedAnalysisLogger.info(`Found ${stats.totalRecords} submissions to process`);

      // Process each submission
      for (const submission of submissions) {
        try {
          const wasUpdated = await this.migrateSubmission(submission);
          
          if (wasUpdated) {
            stats.updatedRecords++;
          } else {
            stats.skippedRecords++;
          }
          
          stats.processedTokens.push(submission.shareToken);
        } catch (error) {
          const errorMessage = `Failed to migrate submission ${submission.id}: ${error instanceof Error ? error.message : String(error)}`;
          stats.errors.push(errorMessage);
          SharedAnalysisLogger.error('Migration error for submission', error, {
            id: submission.id,
            shareToken: submission.shareToken
          });
        }
      }

      SharedAnalysisLogger.info('AI metadata migration completed', stats);
      return stats;
    } catch (error) {
      SharedAnalysisLogger.error('AI metadata migration failed', error);
      throw error;
    }
  }

  /**
   * Verify migration for a specific token
   */
  public static async verifyMigration(shareToken: string): Promise<{
    success: boolean;
    hasFieldMetadata: boolean;
    stepCoverage: { [step: string]: string[] };
    missingFields: { [step: string]: string[] };
  }> {
    try {
      const [submission] = await db
        .select()
        .from(sharedAnalysisWorkflowSubmissions)
        .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken));

      if (!submission) {
        throw new Error(`No submission found for token: ${shareToken}`);
      }

      const hasFieldMetadata = this.hasFieldMetadata(submission.aiConfidenceScores);
      const stepCoverage: { [step: string]: string[] } = {};
      const missingFields: { [step: string]: string[] } = {};

      if (hasFieldMetadata && submission.aiConfidenceScores?.fieldMetadata) {
        // Check coverage for each step
        for (const [stepKey, expectedFields] of Object.entries(this.STEP_FIELDS)) {
          const stepMetadata = submission.aiConfidenceScores.fieldMetadata[stepKey] || {};
          const coveredFields = Object.keys(stepMetadata);
          stepCoverage[stepKey] = coveredFields;

          // Check for missing fields that have values
          const missing = [];
          for (const fieldName of expectedFields) {
            const dbFieldName = this.DB_FIELD_MAP[fieldName] || fieldName;
            const value = submission[dbFieldName];
            
            if (value && !coveredFields.includes(fieldName)) {
              missing.push(fieldName);
            }
          }
          
          if (missing.length > 0) {
            missingFields[stepKey] = missing;
          }
        }
      }

      return {
        success: hasFieldMetadata,
        hasFieldMetadata,
        stepCoverage,
        missingFields
      };
    } catch (error) {
      SharedAnalysisLogger.error('Failed to verify migration', error, { shareToken });
      throw error;
    }
  }
}