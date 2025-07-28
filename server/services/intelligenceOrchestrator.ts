import Anthropic from '@anthropic-ai/sdk';
import { extractSmartFields, extractSpecificFields } from './smartFieldExtractor';
import { detectIndustryFromTranscript } from './smartIndustryDetector';
import { db } from '../db';
import { meetingClientLinks, ghlContacts, salesAnalyses } from '../../shared/schema';
import { eq } from 'drizzle-orm';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export interface ContextualIntelligence {
  transcriptInsights: any;
  ghlContactData: any;
  previousAnalyses: any[];
  industryContext: any;
  businessStage: 'startup' | 'growing' | 'established' | 'scaling';
  urgencyLevel: 'low' | 'medium' | 'high' | 'critical';
}

export interface EnhancedFieldSuggestion {
  field: string;
  label: string;
  value: string;
  confidence: number;
  evidence: string[];
  alternatives?: string[];
  contextualFactors: {
    industryRelevance: number;
    businessStageAlignment: number;
    historicalAccuracy: number;
    urgencyIndicator: number;
  };
  intelligenceSource: 'transcript' | 'ghl_data' | 'previous_analysis' | 'multi_source';
  recommendedAction: 'auto_fill' | 'suggest' | 'flag_for_review' | 'skip';
}

export interface IntelligenceLayerResult {
  enhancedSuggestions: EnhancedFieldSuggestion[];
  contextualInsights: {
    businessMaturity: string;
    primaryChallenges: string[];
    opportunityAreas: string[];
    recommendedApproach: string;
  };
  confidenceFactors: {
    dataQuality: number;
    contextualRelevance: number;
    historicalAccuracy: number;
    overallReliability: number;
  };
  processingMetrics: {
    analysisDepth: 'surface' | 'moderate' | 'deep' | 'comprehensive';
    dataSourcesUsed: string[];
    processingTime: number;
    totalFieldsAnalyzed: number;
  };
}

export class IntelligenceOrchestrator {
  private async gatherContextualIntelligence(meetingId: number): Promise<ContextualIntelligence> {
    try {
      // Get GHL contact data for this meeting
      const meetingLinks = await db.select()
        .from(meetingClientLinks)
        .where(eq(meetingClientLinks.meetingId, meetingId));

      let ghlContactData = null;
      if (meetingLinks.length > 0) {
        const contact = await db.select()
          .from(ghlContacts)
          .where(eq(ghlContacts.id, meetingLinks[0].ghlContactId))
          .limit(1);
        ghlContactData = contact[0] || null;
      }

      // Get previous analyses for this meeting
      const previousAnalyses = await db.select()
        .from(salesAnalyses)
        .where(eq(salesAnalyses.meetingId, meetingId));

      return {
        transcriptInsights: null, // Will be populated by caller
        ghlContactData,
        previousAnalyses,
        industryContext: null, // Will be populated by industry detection
        businessStage: this.determineBusinessStage(ghlContactData),
        urgencyLevel: this.determineUrgencyLevel(ghlContactData, previousAnalyses)
      };

    } catch (error) {
      console.error('Error gathering contextual intelligence:', error);
      return {
        transcriptInsights: null,
        ghlContactData: null,
        previousAnalyses: [],
        industryContext: null,
        businessStage: 'growing',
        urgencyLevel: 'medium'
      };
    }
  }

  private determineBusinessStage(ghlContact: any): 'startup' | 'growing' | 'established' | 'scaling' {
    if (!ghlContact) return 'growing';

    // Analyze GHL data to determine business stage
    const customFields = ghlContact.customFields || {};
    const tags = ghlContact.tags || [];
    const companyName = ghlContact.companyName || '';

    // Simple heuristics - could be enhanced with ML
    if (tags.some((tag: string) => tag.toLowerCase().includes('startup'))) return 'startup';
    if (tags.some((tag: string) => tag.toLowerCase().includes('established'))) return 'established';
    if (tags.some((tag: string) => tag.toLowerCase().includes('scaling'))) return 'scaling';
    
    // Default based on company presence
    return companyName ? 'growing' : 'startup';
  }

  private determineUrgencyLevel(ghlContact: any, previousAnalyses: any[]): 'low' | 'medium' | 'high' | 'critical' {
    if (!ghlContact) return 'medium';

    // Analyze urgency indicators
    let urgencyScore = 0;
    
    // Recent contact activity
    if (ghlContact.lastActivity) {
      const daysSinceActivity = Math.floor((Date.now() - new Date(ghlContact.lastActivity).getTime()) / (1000 * 60 * 60 * 24));
      if (daysSinceActivity < 3) urgencyScore += 2;
      else if (daysSinceActivity < 7) urgencyScore += 1;
    }

    // Multiple previous analyses suggest ongoing engagement
    if (previousAnalyses.length > 2) urgencyScore += 2;
    else if (previousAnalyses.length > 0) urgencyScore += 1;

    // Tags indicating urgency
    const tags = ghlContact.tags || [];
    if (tags.some((tag: string) => tag.toLowerCase().includes('urgent'))) urgencyScore += 3;
    if (tags.some((tag: string) => tag.toLowerCase().includes('hot'))) urgencyScore += 2;

    if (urgencyScore >= 5) return 'critical';
    if (urgencyScore >= 3) return 'high';
    if (urgencyScore >= 1) return 'medium';
    return 'low';
  }

  async performIntelligentAnalysis(
    meetingId: number,
    transcriptContent: string,
    contactData?: any
  ): Promise<IntelligenceLayerResult> {
    const startTime = Date.now();

    try {
      // Gather contextual intelligence
      const context = await this.gatherContextualIntelligence(meetingId);
      context.transcriptInsights = transcriptContent;

      // Get industry context
      const industryDetection = await detectIndustryFromTranscript(
        transcriptContent,
        contactData?.fullName,
        contactData?.meetingTitle
      );
      context.industryContext = industryDetection;

      // Extract base field suggestions
      const baseExtraction = await extractSmartFields(transcriptContent, contactData);

      // Enhance suggestions with contextual intelligence
      const enhancedSuggestions = await this.enhanceSuggestionsWithIntelligence(
        baseExtraction,
        context
      );

      // Generate contextual insights
      const contextualInsights = await this.generateContextualInsights(
        transcriptContent,
        context,
        enhancedSuggestions
      );

      // Calculate confidence factors
      const confidenceFactors = this.calculateConfidenceFactors(
        context,
        enhancedSuggestions
      );

      const processingTime = Date.now() - startTime;

      return {
        enhancedSuggestions,
        contextualInsights,
        confidenceFactors,
        processingMetrics: {
          analysisDepth: this.determineAnalysisDepth(context, enhancedSuggestions),
          dataSourcesUsed: this.getDataSourcesUsed(context),
          processingTime,
          totalFieldsAnalyzed: enhancedSuggestions.length
        }
      };

    } catch (error) {
      console.error('Error in intelligent analysis:', error);
      
      // Fallback to basic extraction
      const fallbackExtraction = await extractSmartFields(transcriptContent, contactData);
      
      return {
        enhancedSuggestions: fallbackExtraction.highConfidenceFields.map(field => ({
          ...field,
          contextualFactors: {
            industryRelevance: 50,
            businessStageAlignment: 50,
            historicalAccuracy: 50,
            urgencyIndicator: 50
          },
          intelligenceSource: 'transcript' as const,
          recommendedAction: field.confidence >= 80 ? 'auto_fill' : 'suggest' as const
        })),
        contextualInsights: {
          businessMaturity: 'Unable to determine',
          primaryChallenges: ['Analysis limited due to processing error'],
          opportunityAreas: ['Manual review recommended'],
          recommendedApproach: 'Standard form completion process'
        },
        confidenceFactors: {
          dataQuality: 30,
          contextualRelevance: 30,
          historicalAccuracy: 30,
          overallReliability: 30
        },
        processingMetrics: {
          analysisDepth: 'surface',
          dataSourcesUsed: ['transcript'],
          processingTime: Date.now() - startTime,
          totalFieldsAnalyzed: fallbackExtraction.highConfidenceFields.length
        }
      };
    }
  }

  private async enhanceSuggestionsWithIntelligence(
    baseExtraction: any,
    context: ContextualIntelligence
  ): Promise<EnhancedFieldSuggestion[]> {
    const allSuggestions = [
      ...baseExtraction.highConfidenceFields,
      ...baseExtraction.mediumConfidenceFields,
      ...baseExtraction.lowConfidenceFields
    ];

    const enhancedSuggestions: EnhancedFieldSuggestion[] = [];

    for (const suggestion of allSuggestions) {
      // Calculate contextual factors
      const contextualFactors = {
        industryRelevance: this.calculateIndustryRelevance(suggestion, context.industryContext),
        businessStageAlignment: this.calculateBusinessStageAlignment(suggestion, context.businessStage),
        historicalAccuracy: this.calculateHistoricalAccuracy(suggestion, context.previousAnalyses),
        urgencyIndicator: this.calculateUrgencyIndicator(suggestion, context.urgencyLevel)
      };

      // Determine intelligence source
      const intelligenceSource = this.determineIntelligenceSource(suggestion, context);

      // Calculate enhanced confidence
      const enhancedConfidence = this.calculateEnhancedConfidence(
        suggestion.confidence,
        contextualFactors
      );

      // Determine recommended action
      const recommendedAction = this.determineRecommendedAction(
        enhancedConfidence,
        contextualFactors
      );

      enhancedSuggestions.push({
        ...suggestion,
        confidence: enhancedConfidence,
        contextualFactors,
        intelligenceSource,
        recommendedAction
      });
    }

    return enhancedSuggestions.sort((a, b) => b.confidence - a.confidence);
  }

  private calculateIndustryRelevance(suggestion: any, industryContext: any): number {
    if (!industryContext) return 50;

    // Industry-specific field relevance scoring
    const industrySpecificFields: Record<string, string[]> = {
      'Electrical Services': ['teamDetails', 'businessChallenges', 'clientTypes'],
      'Plumbing Services': ['timeManagement', 'busyImpactExperience', 'teamDetails'],
      'Construction': ['businessChallenges', 'teamDetails', 'overwhelmStress'],
      'Marketing Agency': ['clientTypes', 'companyValues', 'businessBrief'],
      'Other': ['businessBrief', 'clientTypes', 'companyValues']
    };

    const relevantFields = industrySpecificFields[industryContext.suggested] || industrySpecificFields['Other'];
    const isRelevant = relevantFields.includes(suggestion.field);

    return isRelevant ? Math.min(95, 70 + industryContext.confidence / 4) : Math.max(30, 50 - industryContext.confidence / 8);
  }

  private calculateBusinessStageAlignment(suggestion: any, businessStage: string): number {
    // Business stage field relevance
    const stageRelevance: Record<string, Record<string, number>> = {
      startup: {
        businessBrief: 90,
        companyValues: 85,
        businessChallenges: 95,
        teamDetails: 80,
        overwhelmStress: 85
      },
      growing: {
        businessChallenges: 90,
        timeManagement: 85,
        teamDetails: 95,
        busyImpactExperience: 90,
        clientTypes: 80
      },
      established: {
        companyValues: 95,
        clientTypes: 90,
        businessBrief: 85,
        teamDetails: 80
      },
      scaling: {
        teamDetails: 95,
        overwhelmStress: 90,
        timeManagement: 95,
        businessChallenges: 85
      }
    };

    return stageRelevance[businessStage]?.[suggestion.field] || 60;
  }

  private calculateHistoricalAccuracy(suggestion: any, previousAnalyses: any[]): number {
    if (previousAnalyses.length === 0) return 50;

    // Check if similar suggestions were accurate in previous analyses
    // This would require more sophisticated tracking in production
    return Math.min(85, 50 + (previousAnalyses.length * 10));
  }

  private calculateUrgencyIndicator(suggestion: any, urgencyLevel: string): number {
    const urgencyMultipliers: Record<string, number> = {
      low: 0.8,
      medium: 1.0,
      high: 1.2,
      critical: 1.4
    };

    return Math.min(100, 50 * (urgencyMultipliers[urgencyLevel] || 1.0));
  }

  private determineIntelligenceSource(suggestion: any, context: ContextualIntelligence): 'transcript' | 'ghl_data' | 'previous_analysis' | 'multi_source' {
    let sourceCount = 0;
    
    // Check if data could come from multiple sources
    if (context.transcriptInsights) sourceCount++;
    if (context.ghlContactData) sourceCount++;
    if (context.previousAnalyses.length > 0) sourceCount++;

    if (sourceCount > 1) return 'multi_source';
    if (context.ghlContactData) return 'ghl_data';
    if (context.previousAnalyses.length > 0) return 'previous_analysis';
    return 'transcript';
  }

  private calculateEnhancedConfidence(
    baseConfidence: number,
    contextualFactors: any
  ): number {
    const factorAverage = (
      contextualFactors.industryRelevance +
      contextualFactors.businessStageAlignment +
      contextualFactors.historicalAccuracy +
      contextualFactors.urgencyIndicator
    ) / 4;

    // Weighted combination: 70% base confidence, 30% contextual factors
    const enhancedConfidence = (baseConfidence * 0.7) + (factorAverage * 0.3);
    
    return Math.max(0, Math.min(100, Math.round(enhancedConfidence)));
  }

  private determineRecommendedAction(
    confidence: number,
    contextualFactors: any
  ): 'auto_fill' | 'suggest' | 'flag_for_review' | 'skip' {
    if (confidence >= 85 && contextualFactors.industryRelevance >= 70) return 'auto_fill';
    if (confidence >= 65 && contextualFactors.businessStageAlignment >= 60) return 'suggest';
    if (confidence >= 40) return 'flag_for_review';
    return 'skip';
  }

  private async generateContextualInsights(
    transcriptContent: string,
    context: ContextualIntelligence,
    suggestions: EnhancedFieldSuggestion[]
  ): Promise<any> {
    try {
      const prompt = `
Based on the comprehensive analysis of this business conversation and contextual data, provide strategic insights:

CONTEXT:
- Business Stage: ${context.businessStage}
- Urgency Level: ${context.urgencyLevel}
- Industry: ${context.industryContext?.suggested || 'Unknown'}
- Previous Analyses: ${context.previousAnalyses.length}

TRANSCRIPT ANALYSIS:
${transcriptContent.substring(0, 2000)}...

FIELD EXTRACTION RESULTS:
${suggestions.slice(0, 5).map(s => `${s.field}: ${s.confidence}% confidence`).join('\n')}

Provide JSON response:
{
  "businessMaturity": "Assessment of business sophistication and operational maturity",
  "primaryChallenges": ["List of 3-5 key challenges identified"],
  "opportunityAreas": ["List of 3-5 growth/improvement opportunities"],
  "recommendedApproach": "Strategic recommendation for engagement approach"
}
`;

      const response = await anthropic.messages.create({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 1500,
        temperature: 0.3,
        messages: [{ role: 'user', content: prompt }]
      });

      const responseText = response.content[0]?.type === 'text' ? response.content[0].text : '{}';
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      return JSON.parse(jsonMatch ? jsonMatch[0] : '{}');

    } catch (error) {
      console.error('Error generating contextual insights:', error);
      return {
        businessMaturity: 'Unable to determine',
        primaryChallenges: ['Analysis limited'],
        opportunityAreas: ['Manual review recommended'],
        recommendedApproach: 'Standard engagement approach'
      };
    }
  }

  private calculateConfidenceFactors(
    context: ContextualIntelligence,
    suggestions: EnhancedFieldSuggestion[]
  ): any {
    const dataQuality = this.assessDataQuality(context);
    const contextualRelevance = this.assessContextualRelevance(context, suggestions);
    const historicalAccuracy = context.previousAnalyses.length > 0 ? Math.min(90, 50 + (context.previousAnalyses.length * 15)) : 40;
    
    const overallReliability = (dataQuality + contextualRelevance + historicalAccuracy) / 3;

    return {
      dataQuality,
      contextualRelevance,
      historicalAccuracy,
      overallReliability: Math.round(overallReliability)
    };
  }

  private assessDataQuality(context: ContextualIntelligence): number {
    let score = 0;
    
    if (context.transcriptInsights && context.transcriptInsights.length > 500) score += 30;
    if (context.ghlContactData) score += 25;
    if (context.industryContext && context.industryContext.confidence > 60) score += 25;
    if (context.previousAnalyses.length > 0) score += 20;
    
    return Math.min(100, score);
  }

  private assessContextualRelevance(context: ContextualIntelligence, suggestions: EnhancedFieldSuggestion[]): number {
    if (suggestions.length === 0) return 30;
    
    const averageRelevance = suggestions.reduce((sum, s) => 
      sum + ((s.contextualFactors.industryRelevance + s.contextualFactors.businessStageAlignment) / 2), 0
    ) / suggestions.length;
    
    return Math.round(averageRelevance);
  }

  private determineAnalysisDepth(context: ContextualIntelligence, suggestions: EnhancedFieldSuggestion[]): 'surface' | 'moderate' | 'deep' | 'comprehensive' {
    let depthScore = 0;
    
    if (context.ghlContactData) depthScore += 1;
    if (context.previousAnalyses.length > 0) depthScore += 1;
    if (context.industryContext && context.industryContext.confidence > 70) depthScore += 1;
    if (suggestions.length > 5) depthScore += 1;
    
    if (depthScore >= 4) return 'comprehensive';
    if (depthScore >= 3) return 'deep';
    if (depthScore >= 2) return 'moderate';
    return 'surface';
  }

  private getDataSourcesUsed(context: ContextualIntelligence): string[] {
    const sources: string[] = ['transcript'];
    
    if (context.ghlContactData) sources.push('ghl_contact_data');
    if (context.previousAnalyses.length > 0) sources.push('previous_analyses');
    if (context.industryContext && context.industryContext.confidence > 50) sources.push('industry_detection');
    
    return sources;
  }
}

export const intelligenceOrchestrator = new IntelligenceOrchestrator();