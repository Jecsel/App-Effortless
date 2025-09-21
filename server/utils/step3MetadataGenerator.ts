// Unified metadata generation for Step 3 Operational Insights
import { SharedAnalysisLogger } from './logger';

// Standardized metadata structure for all Step 3 analysis fields
export interface Step3AnalysisMetadata {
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

export interface Step3MetadataGeneratorOptions {
  transcript: string;
  analysisValue: any;
  confidence: number;
  fieldName: string;
  analysisPrompt?: string;
  customSummary?: string;
  extractSourceQuotes?: boolean;
}

export class Step3MetadataGenerator {
  private static readonly AI_MODEL = 'claude-3-5-sonnet-20241022';
  private static readonly AI_PROVIDER = 'anthropic';

  /**
   * Generate unified metadata for any Step 3 operational insights field
   */
  static generateMetadata(options: Step3MetadataGeneratorOptions): Step3AnalysisMetadata {
    const {
      transcript,
      analysisValue,
      confidence,
      fieldName,
      analysisPrompt,
      customSummary,
      extractSourceQuotes = true
    } = options;

    try {
      const sourceQuotes = extractSourceQuotes 
        ? this.extractRelevantQuotes(transcript, fieldName, analysisValue)
        : [];

      const logicSummary = this.generateLogicSummary(fieldName, analysisValue, confidence);
      
      const summary = customSummary || this.generateFieldSummary(fieldName, analysisValue, confidence);

      const metadata: Step3AnalysisMetadata = {
        analysisPrompt: analysisPrompt || this.getDefaultPrompt(fieldName),
        sourceQuotes,
        aiModel: this.AI_MODEL,
        aiProvider: this.AI_PROVIDER,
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
   * Generate comprehensive metadata for all Step 3 fields at once
   */
  static generateAllStep3Metadata(
    transcript: string,
    analysisData: any,
    confidenceScores: Record<string, number> = {}
  ): Record<string, Step3AnalysisMetadata> {
    const allMetadata: Record<string, Step3AnalysisMetadata> = {};

    // Core Step 3 fields that need metadata (all with Analysis suffix for consistency)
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

    step3Fields.forEach(fieldName => {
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

    SharedAnalysisLogger.info('Generated comprehensive Step 3 metadata', {
      fieldsProcessed: step3Fields.length,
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
    const fieldDisplayNames: Record<string, string> = {
      currentChallenges: 'Current Challenges',
      goals12Months: '12-Month Goals',
      teamStructureAnalysis: 'Team Structure',
      busyImpactAnalysis: 'Busy Impact Analysis',
      timeAllocationAnalysis: 'Time Allocation',
      currentToolsAnalysis: 'Current Tools',
      processImprovementsAnalysis: 'Process Improvements',
      efficiencyMetricsAnalysis: 'Efficiency Metrics',
      workflowOptimizationAnalysis: 'Workflow Optimization',
      technologyGapsAnalysis: 'Technology Gaps',
      resourceConstraintsAnalysis: 'Resource Constraints',
      performanceBottlenecksAnalysis: 'Performance Bottlenecks'
    };

    const displayName = fieldDisplayNames[fieldName] || fieldName;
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
    const prompts: Record<string, string> = {
      currentChallenges: 'Analyze transcript to identify current business challenges and pain points',
      goals12Months: 'Extract 12-month business goals and objectives from the conversation',
      teamStructureAnalysis: 'Analyze team structure, roles, and organizational composition',
      busyImpactAnalysis: 'Assess how business busyness affects operations and customer service',
      timeAllocationAnalysis: 'Analyze how time is allocated across different business activities',
      currentToolsAnalysis: 'Identify current tools and technologies being used',
      processImprovementsAnalysis: 'Identify potential process improvements and optimizations',
      efficiencyMetricsAnalysis: 'Analyze efficiency metrics and performance indicators',
      workflowOptimizationAnalysis: 'Assess workflow optimization opportunities',
      technologyGapsAnalysis: 'Identify technology gaps and missing digital solutions',
      resourceConstraintsAnalysis: 'Analyze resource constraints and capacity limitations',
      performanceBottlenecksAnalysis: 'Identify performance bottlenecks and obstacles'
    };

    return prompts[fieldName] || `Analyze transcript for ${fieldName} insights`;
  }

  /**
   * Get relevant keywords for a specific field
   */
  private static getFieldKeywords(fieldName: string): string[] {
    const keywords: Record<string, string[]> = {
      currentChallenges: ['challenge', 'problem', 'issue', 'struggle', 'difficult', 'pain point'],
      goals12Months: ['goal', 'objective', 'plan', 'target', 'achieve', 'next year', '12 months'],
      teamStructureAnalysis: ['team', 'employee', 'staff', 'person', 'role', 'hire', 'work with'],
      busyImpactAnalysis: ['busy', 'overwhelmed', 'time', 'rush', 'behind', 'delay'],
      timeAllocationAnalysis: ['time', 'hours', 'spend', 'allocate', 'admin', 'client work'],
      currentToolsAnalysis: ['tool', 'software', 'system', 'platform', 'app', 'technology'],
      processImprovementsAnalysis: ['improve', 'better', 'optimize', 'streamline', 'efficient'],
      efficiencyMetricsAnalysis: ['efficiency', 'metric', 'measure', 'performance', 'KPI'],
      workflowOptimizationAnalysis: ['workflow', 'process', 'optimize', 'automate', 'step'],
      technologyGapsAnalysis: ['technology', 'digital', 'missing', 'need', 'lack', 'upgrade'],
      resourceConstraintsAnalysis: ['resource', 'budget', 'limited', 'capacity', 'constrain'],
      performanceBottlenecksAnalysis: ['bottleneck', 'slow', 'delay', 'obstacle', 'block']
    };

    return keywords[fieldName] || ['business', 'operation', 'work'];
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