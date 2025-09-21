// Unified metadata generation for all analysis steps (Step 1, Step 2, Step 3)
import { SharedAnalysisLogger } from './logger';

// Standardized metadata structure for all analysis fields across all steps
export interface UnifiedAnalysisMetadata {
  analysisPrompt?: string;
  sourceQuotes: Array<{
    quote: string;
    speaker: string;
    timestamp?: string;
    reason: string;
    confidence: number;
  }>;
  aiModel?: string;
  aiProvider?: string;
  logicSummary: string;
  analysisTimestamp?: string;
  confidence?: number;
  summary: string;
  value?: any;
}

export interface UnifiedMetadataGeneratorOptions {
  transcript: string;
  analysisValue: any;
  confidence: number;
  fieldName: string;
  analysisPrompt?: string;
  customSummary?: string;
  extractSourceQuotes?: boolean;
  aiModel?: string;
  aiProvider?: string;
}

export class UnifiedMetadataGenerator {
  private static readonly AI_MODEL = 'claude-3-5-sonnet-20241022';
  private static readonly AI_PROVIDER = 'anthropic';

  /**
   * Generate unified metadata for any analysis field from any step
   */
  static generateMetadata(options: UnifiedMetadataGeneratorOptions): UnifiedAnalysisMetadata {
    const {
      transcript,
      analysisValue,
      confidence,
      fieldName,
      analysisPrompt,
      customSummary,
      extractSourceQuotes = true,
      aiModel,
      aiProvider
    } = options;

    try {
      const sourceQuotes = extractSourceQuotes 
        ? this.extractRelevantQuotes(transcript, fieldName, analysisValue)
        : [];

      const logicSummary = this.generateLogicSummary(fieldName, analysisValue, confidence);
      
      const summary = customSummary || this.generateFieldSummary(fieldName, analysisValue, confidence);

      const metadata: UnifiedAnalysisMetadata = {
        analysisPrompt: analysisPrompt || this.getDefaultPrompt(fieldName),
        sourceQuotes,
        aiModel: aiModel || this.AI_MODEL,
        aiProvider: aiProvider || this.AI_PROVIDER,
        logicSummary,
        analysisTimestamp: new Date().toISOString(),
        confidence,
        summary,
        value: analysisValue
      };

      SharedAnalysisLogger.info(`Generated metadata for ${fieldName}`, {
        confidence,
        sourceQuotesCount: sourceQuotes.length,
        hasValue: !!analysisValue
      });

      return metadata;
    } catch (error) {
      SharedAnalysisLogger.error(`Failed to generate metadata for ${fieldName}`, error);
      
      // Return minimal metadata on error
      return {
        sourceQuotes: [],
        logicSummary: `Analysis attempted for ${fieldName} but metadata generation failed`,
        summary: `AI analysis completed with ${Math.round(confidence * 100)}% confidence`,
        confidence,
        analysisTimestamp: new Date().toISOString(),
        aiModel: this.AI_MODEL,
        aiProvider: this.AI_PROVIDER,
        value: analysisValue
      };
    }
  }

  /**
   * Generate comprehensive metadata for all analysis fields from any step
   */
  static generateAllAnalysisMetadata(
    transcript: string,
    analysisData: any,
    confidenceScores: Record<string, number> = {},
    steps: Array<'step1' | 'step2' | 'step3'> = ['step1', 'step2', 'step3']
  ): Record<string, UnifiedAnalysisMetadata> {
    const allMetadata: Record<string, UnifiedAnalysisMetadata> = {};

    // Define all analysis fields by step
    const step1Fields = [
      'passionAnalysis',
      'personalityAnalysis', 
      'techComfortAnalysis',
      'freeTimeAnalysis',
      'currentReadingAnalysis'
    ];

    const step2Fields = [
      'businessDescriptionAnalysis',
      'industryAnalysis',
      'primaryClientTypesAnalysis',
      'coreCompanyValuesAnalysis',
      'currentSoftwareToolsAnalysis'
    ];

    const step3Fields = [
      'currentChallengesAnalysis',
      'goals12MonthsAnalysis', 
      'teamStructureAnalysis',
      'busyImpactAnalysis',
      'timeAllocationAnalysis',
      'currentToolsAnalysis',
      'processImprovementsAnalysis',
      'efficiencyMetricsAnalysis',
      'workflowOptimizationAnalysis',
      'technologyGapsAnalysis',
      'resourceConstraintsAnalysis',
      'performanceBottlenecksAnalysis'
    ];

    // Combine fields based on requested steps
    let fieldsToProcess: string[] = [];
    if (steps.includes('step1')) fieldsToProcess.push(...step1Fields);
    if (steps.includes('step2')) fieldsToProcess.push(...step2Fields);
    if (steps.includes('step3')) fieldsToProcess.push(...step3Fields);

    fieldsToProcess.forEach(fieldName => {
      const fieldValue = analysisData[fieldName] || analysisData[fieldName.replace('Analysis', '')];
      const confidence = confidenceScores[fieldName] || 0.75; // Default confidence

      if (fieldValue || confidence > 0.3) {
        allMetadata[fieldName] = this.generateMetadata({
          transcript,
          analysisValue: fieldValue,
          confidence,
          fieldName,
          extractSourceQuotes: true
        });
      }
    });

    SharedAnalysisLogger.info('Generated comprehensive unified metadata', {
      stepsProcessed: steps.join(', '),
      fieldsProcessed: fieldsToProcess.length,
      metadataGenerated: Object.keys(allMetadata).length
    });

    return allMetadata;
  }

  /**
   * Extract relevant quotes from transcript for a specific field
   */
  private static extractRelevantQuotes(
    transcript: string, 
    fieldName: string, 
    analysisValue: any
  ): Array<{
    quote: string;
    speaker: string;
    timestamp?: string;
    reason: string;
    confidence: number;
  }> {
    try {
      // Get keywords relevant to the field
      const keywords = this.getFieldKeywords(fieldName);
      
      // Split transcript into segments (simplified approach)
      const segments = transcript.split(/\n\n|\. [A-Z]/).filter(seg => seg.trim().length > 20);
      
      const relevantQuotes = segments
        .filter(segment => {
          const lowerSegment = segment.toLowerCase();
          return keywords.some(keyword => lowerSegment.includes(keyword.toLowerCase()));
        })
        .slice(0, 3) // Limit to top 3 quotes
        .map((quote, index) => ({
          quote: quote.trim(),
          speaker: this.extractSpeaker(quote) || 'Participant',
          reason: `Relevant to ${fieldName} analysis`,
          confidence: 0.8 - (index * 0.1) // Decreasing confidence for lower matches
        }));

      return relevantQuotes;
    } catch (error) {
      SharedAnalysisLogger.error(`Failed to extract quotes for ${fieldName}`, error);
      return [];
    }
  }

  /**
   * Generate logic summary explaining how the analysis was performed
   */
  private static generateLogicSummary(fieldName: string, analysisValue: any, confidence: number): string {
    const baseLogic = `AI analyzed transcript for ${fieldName} using natural language processing`;
    
    const confidenceText = confidence > 0.8 ? 'high confidence' : 
                          confidence > 0.6 ? 'moderate confidence' : 'preliminary confidence';
    
    const valueText = analysisValue ? 
      (Array.isArray(analysisValue) ? `Found ${analysisValue.length} items` : 'Specific data identified') :
      'No specific data found';
    
    return `${baseLogic}. Analysis completed with ${confidenceText}. ${valueText}.`;
  }

  /**
   * Generate human-readable summary for the field
   */
  private static generateFieldSummary(fieldName: string, analysisValue: any, confidence: number): string {
    // Normalize field name by removing Analysis suffix for lookup
    const baseFieldName = fieldName.replace('Analysis', '');
    
    const fieldDisplayNames: Record<string, string> = {
      // Step 1 fields
      passion: 'Passions & Interests',
      personality: 'Personality Traits',
      techComfort: 'Technology Comfort Level',
      freeTime: 'Free Time Activities',
      currentReading: 'Current Reading',
      // Step 2 fields
      businessDescription: 'Business Description',
      industry: 'Industry Type',
      primaryClientTypes: 'Primary Client Types',
      coreCompanyValues: 'Company Values',
      currentSoftwareTools: 'Software Tools',
      // Step 3 fields
      currentChallenges: 'Current Challenges',
      goals12Months: '12-Month Goals',
      teamStructure: 'Team Structure',
      busyImpact: 'Busy Impact Analysis',
      timeAllocation: 'Time Allocation',
      currentTools: 'Current Tools',
      processImprovements: 'Process Improvements',
      efficiencyMetrics: 'Efficiency Metrics',
      workflowOptimization: 'Workflow Optimization',
      technologyGaps: 'Technology Gaps',
      resourceConstraints: 'Resource Constraints',
      performanceBottlenecks: 'Performance Bottlenecks'
    };

    const displayName = fieldDisplayNames[baseFieldName] || fieldName;
    const confidencePercent = Math.round(confidence * 100);
    
    if (analysisValue && Array.isArray(analysisValue)) {
      return `AI identified ${analysisValue.length} ${displayName.toLowerCase()} with ${confidencePercent}% confidence`;
    } else if (analysisValue) {
      return `AI analyzed ${displayName.toLowerCase()} with ${confidencePercent}% confidence`;
    } else {
      return `AI analysis attempted for ${displayName.toLowerCase()} (${confidencePercent}% confidence)`;
    }
  }

  /**
   * Get default analysis prompt for a field
   */
  private static getDefaultPrompt(fieldName: string): string {
    // Normalize field name by removing Analysis suffix for lookup
    const baseFieldName = fieldName.replace('Analysis', '');
    
    const prompts: Record<string, string> = {
      // Step 1 prompts
      passion: 'Analyze the transcript to identify the person\'s passions, hobbies, and personal interests',
      personality: 'Assess personality traits and characteristics based on communication style and responses',
      techComfort: 'Evaluate the person\'s comfort level and familiarity with technology and digital tools',
      freeTime: 'Identify how the person spends their free time and leisure activities',
      currentReading: 'Extract information about what the person is currently reading or their reading preferences',
      // Step 2 prompts
      businessDescription: 'Analyze the transcript to understand the business description and what the company does',
      industry: 'Identify the industry sector and business category from the conversation',
      primaryClientTypes: 'Determine the primary types of clients or customers the business serves',
      coreCompanyValues: 'Extract the core values and principles that guide the company',
      currentSoftwareTools: 'Identify software tools and systems currently used in the business',
      // Step 3 prompts
      currentChallenges: 'Analyze transcript to identify current business challenges and pain points',
      goals12Months: 'Extract 12-month business goals and objectives from the conversation',
      teamStructure: 'Analyze team structure, roles, and organizational composition',
      busyImpact: 'Assess how business busyness affects operations and customer service',
      timeAllocation: 'Analyze how time is allocated across different business activities',
      currentTools: 'Identify current tools and technologies being used',
      processImprovements: 'Identify potential process improvements and optimizations',
      efficiencyMetrics: 'Analyze efficiency metrics and performance indicators',
      workflowOptimization: 'Assess workflow optimization opportunities',
      technologyGaps: 'Identify technology gaps and missing digital solutions',
      resourceConstraints: 'Analyze resource constraints and capacity limitations',
      performanceBottlenecks: 'Identify performance bottlenecks and obstacles'
    };

    return prompts[baseFieldName] || `Analyze transcript for ${fieldName} insights`;
  }

  /**
   * Get relevant keywords for a specific field
   */
  private static getFieldKeywords(fieldName: string): string[] {
    // Normalize field name by removing Analysis suffix for lookup
    const baseFieldName = fieldName.replace('Analysis', '');
    
    const keywords: Record<string, string[]> = {
      // Step 1 keywords
      passion: ['passion', 'hobby', 'interest', 'enjoy', 'love', 'favorite', 'like', 'passionate'],
      personality: ['personality', 'character', 'style', 'approach', 'type', 'nature', 'attitude'],
      techComfort: ['tech', 'technology', 'digital', 'computer', 'online', 'software', 'comfortable', 'familiar'],
      freeTime: ['free time', 'leisure', 'hobby', 'weekend', 'evening', 'relaxation', 'fun', 'personal time'],
      currentReading: ['reading', 'book', 'read', 'currently reading', 'literature', 'novel', 'magazine'],
      // Step 2 keywords
      businessDescription: ['business', 'company', 'service', 'product', 'what we do', 'industry', 'work'],
      industry: ['industry', 'sector', 'field', 'market', 'business type', 'category'],
      primaryClientTypes: ['client', 'customer', 'target market', 'serve', 'audience', 'demographic'],
      coreCompanyValues: ['values', 'principles', 'mission', 'culture', 'beliefs', 'important', 'core'],
      currentSoftwareTools: ['software', 'tool', 'system', 'platform', 'application', 'program', 'technology'],
      // Step 3 keywords
      currentChallenges: ['challenge', 'problem', 'issue', 'struggle', 'difficult', 'pain point'],
      goals12Months: ['goal', 'objective', 'plan', 'target', 'achieve', 'next year', '12 months'],
      teamStructure: ['team', 'employee', 'staff', 'person', 'role', 'hire', 'work with'],
      busyImpact: ['busy', 'overwhelmed', 'time', 'rush', 'behind', 'delay'],
      timeAllocation: ['time', 'hours', 'spend', 'allocate', 'admin', 'client work'],
      currentTools: ['tool', 'software', 'system', 'platform', 'app', 'technology'],
      processImprovements: ['improve', 'better', 'optimize', 'streamline', 'efficient'],
      efficiencyMetrics: ['efficiency', 'metric', 'measure', 'performance', 'KPI'],
      workflowOptimization: ['workflow', 'process', 'optimize', 'automate', 'step'],
      technologyGaps: ['technology', 'digital', 'missing', 'need', 'lack', 'upgrade'],
      resourceConstraints: ['resource', 'budget', 'limited', 'capacity', 'constrain'],
      performanceBottlenecks: ['bottleneck', 'slow', 'delay', 'obstacle', 'block']
    };

    return keywords[baseFieldName] || ['business', 'operation', 'work'];
  }

  /**
   * Extract speaker name from a quote segment
   */
  private static extractSpeaker(quote: string): string | null {
    // Look for common speaker patterns like "John: text" or "Interviewer: text"
    const speakerMatch = quote.match(/^([A-Za-z\s]+):\s*/);
    if (speakerMatch) {
      return speakerMatch[1].trim();
    }
    
    // Look for "said" patterns
    const saidMatch = quote.match(/([A-Za-z\s]+)\s+said/i);
    if (saidMatch) {
      return saidMatch[1].trim();
    }
    
    return null;
  }
}