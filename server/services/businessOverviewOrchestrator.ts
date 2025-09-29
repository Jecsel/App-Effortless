// Business Overview Orchestrator - coordinates all business analysis services
import { GHLContactPrefillingService } from './ghlContactPrefillingService';
import { BusinessFieldsAnalysisService } from './businessFieldsAnalysisService';
import { WebsiteAnalysisService } from './websiteAnalysisService';
import { SocialMediaDiscoveryService } from './socialMediaDiscoveryService';
import { EnhancedBusinessAnalysisService } from './enhancedBusinessAnalysisService';
import { SharedAnalysisLogger } from '../utils/logger';
import { db } from '../db';
import { transcripts as meetingTranscripts } from '../../shared/schema';
import { eq } from 'drizzle-orm';

export interface BusinessOverviewResult {
  // Core 8 fields for Business Overview
  website?: string;
  socialPages?: string[];
  industryType?: string;
  businessDescription?: string;
  primaryClientTypes?: string[];
  coreCompanyValues?: string[];
  businessRunningLength?: string;
  currentSoftwareTools?: string[];
  
  // Enhanced industry fields
  selectedIndustries?: string[];  // Array of matches from INDUSTRY_TYPES
  customIndustries?: string[];    // Custom entries when 'Other' is selected
  reasoning?: string;              // Explanation of selection logic
  
  // Analysis metadata
  analysisMetadata: {
    ghlConfidence: number;
    transcriptConfidence: number;
    websiteConfidence: number;
    socialConfidence: number;
    combinedConfidence: number;
    sources: string[];
    analysisDate: string;
    processingTime: number;
  };
}

export class BusinessOverviewOrchestrator {
  
  /**
   * Comprehensive business overview analysis using all available sources
   */
  static async analyzeBusinessOverview(meetingId: number): Promise<BusinessOverviewResult> {
    const startTime = Date.now();
    const sources: string[] = [];
    
    try {
      // Step 1: Get GHL contact data (website URL, basic info)
      
      const ghlData = await GHLContactPrefillingService.getContactDataForMeeting(meetingId);
      if (ghlData.source !== 'none') {
        sources.push('GHL Contact Data');
      }

      // Step 2: Enhanced transcript analysis for business fields (with rate limit handling)
      
      let transcriptAnalysis = null;
      try {
        // Add delay before transcript analysis to avoid rate limits
        await new Promise(resolve => setTimeout(resolve, 2000));
        transcriptAnalysis = await BusinessFieldsAnalysisService.analyzeBusinessFields(meetingId);
        if (transcriptAnalysis) {
          sources.push('Meeting Transcript Analysis');
        }
      } catch (error: any) {
        console.warn('Transcript analysis failed, likely due to rate limits:', error.message);
        // Continue without transcript analysis - use other sources
      }

      // Step 3: Website analysis (if website URL available)
      
      let websiteAnalysis = null;
      const websiteUrl = transcriptAnalysis?.websiteUrl || ghlData.website;
      if (websiteUrl) {
        try {
          // Reduced delay with higher rate limits (450k tokens/min)
          await new Promise(resolve => setTimeout(resolve, 500));
          websiteAnalysis = await WebsiteAnalysisService.analyzeWebsite(websiteUrl);
          if (websiteAnalysis) {
            sources.push('Website Content Analysis');
          }
        } catch (error: any) {
          console.warn('Website analysis failed:', error.message);
          // Continue without website analysis
        }
      }

      // Step 4: Enhanced array fields analysis (Primary Client Types, Core Company Values, Software Tools)
      
      let enhancedArrayAnalysis = null;
      try {
        // Minimal delay with higher rate limits (450k tokens/min)
        await new Promise(resolve => setTimeout(resolve, 1000));
        const industryType = transcriptAnalysis?.industryType || ghlData.industryType || 'Professional Services';
        
        console.log('[BusinessOverviewOrchestrator] Starting enhanced array analysis for industry:', industryType);
        enhancedArrayAnalysis = await EnhancedBusinessAnalysisService.analyzeBusinessArrayFields(meetingId, industryType);
        console.log('[BusinessOverviewOrchestrator] Enhanced array analysis result:', {
          primaryClientTypes: enhancedArrayAnalysis?.primaryClientTypes,
          coreCompanyValues: enhancedArrayAnalysis?.coreCompanyValues?.length,
          currentSoftwareTools: enhancedArrayAnalysis?.currentSoftwareTools?.length,
          metadata: enhancedArrayAnalysis?.metadata
        });
        if (enhancedArrayAnalysis) {
          sources.push('Enhanced Array Fields Analysis');
        }
      } catch (error: any) {
        console.error('[BusinessOverviewOrchestrator] Enhanced array analysis failed:', error.message);
        console.error('[BusinessOverviewOrchestrator] Full error:', error);
        // Continue without enhanced analysis
      }

      // Step 5: Social media discovery (if website available)
      
      let socialAnalysis = null;
      if (websiteUrl) {
        try {
          // Minimal delay with higher rate limits (450k tokens/min)
          await new Promise(resolve => setTimeout(resolve, 500));
          const businessName = websiteAnalysis?.companyName || ghlData.companyName;
          const industryType = websiteAnalysis?.industryType || transcriptAnalysis?.industryType || ghlData.industryType;
          
          socialAnalysis = await SocialMediaDiscoveryService.discoverSocialMediaPages(
            websiteUrl, 
            businessName, 
            industryType
          );
          if (socialAnalysis && socialAnalysis.totalFound > 0) {
            sources.push('Social Media Discovery');
          }
        } catch (error: any) {
          console.warn('Social media discovery failed:', error.message);
          // Continue without social media analysis
        }
      }

      // Step 6: Intelligent field consolidation
      
      const consolidatedResult = this.consolidateAnalysisResults(
        ghlData,
        transcriptAnalysis,
        websiteAnalysis,
        socialAnalysis,
        enhancedArrayAnalysis
      );

      // Step 7: Generate detailed metadata for each Step 2 field
      let detailedMetadata = {};
      try {
        const transcript = await this.getTranscriptForMeeting(meetingId);
        if (transcript?.rawText) {
          console.log('[BusinessOverviewOrchestrator] Generating detailed Step 2 metadata');
          detailedMetadata = await BusinessFieldsAnalysisService.generateDetailedStep2Metadata(
            transcript.rawText,
            consolidatedResult
          );
          SharedAnalysisLogger.info('Generated detailed Step 2 metadata', { 
            fieldsWithMetadata: Object.keys(detailedMetadata).length,
            metadataFields: Object.keys(detailedMetadata),
            hasWebsiteAnalysis: !!detailedMetadata.websiteAnalysis,
            hasSocialPagesAnalysis: !!detailedMetadata.socialPagesAnalysis,
            hasPrimaryClientTypesAnalysis: !!detailedMetadata.primaryClientTypesAnalysis,
            hasCoreCompanyValuesAnalysis: !!detailedMetadata.coreCompanyValuesAnalysis,
            hasCurrentSoftwareToolsAnalysis: !!detailedMetadata.currentSoftwareToolsAnalysis,
            hasIndustryTypeAnalysis: !!detailedMetadata.industryTypeAnalysis,
            hasBusinessDescriptionAnalysis: !!detailedMetadata.businessDescriptionAnalysis,
            hasBusinessRunningLengthAnalysis: !!detailedMetadata.businessRunningLengthAnalysis
          });
        }
      } catch (error) {
        SharedAnalysisLogger.error('Failed to generate detailed Step 2 metadata', error);
      }

      const processingTime = Date.now() - startTime;
      
      // Log what's in detailedMetadata before merging
      SharedAnalysisLogger.info('About to merge detailedMetadata into analysisMetadata', {
        detailedMetadataKeys: Object.keys(detailedMetadata),
        detailedMetadataCount: Object.keys(detailedMetadata).length,
        hasWebsite: !!detailedMetadata.websiteAnalysis,
        hasSocialPages: !!detailedMetadata.socialPagesAnalysis,
        hasPrimaryClientTypes: !!detailedMetadata.primaryClientTypesAnalysis,
        hasCoreCompanyValues: !!detailedMetadata.coreCompanyValuesAnalysis,
        hasCurrentSoftwareTools: !!detailedMetadata.currentSoftwareToolsAnalysis,
        hasIndustryType: !!detailedMetadata.industryTypeAnalysis,
        hasBusinessDescription: !!detailedMetadata.businessDescriptionAnalysis,
        hasBusinessRunningLength: !!detailedMetadata.businessRunningLengthAnalysis
      });
      
      const analysisMetadata = {
        ghlConfidence: ghlData.confidence || 0,
        transcriptConfidence: transcriptAnalysis?.confidence || 0,
        websiteConfidence: websiteAnalysis?.confidence || 0,
        socialConfidence: socialAnalysis?.confidence || 0,
        combinedConfidence: this.calculateCombinedConfidence(
          ghlData,
          transcriptAnalysis,
          websiteAnalysis,
          socialAnalysis,
          enhancedArrayAnalysis
        ),
        sources,
        analysisDate: new Date().toISOString(),
        processingTime,
        // Pass through enhanced analysis metadata for field-specific evidence
        ...(enhancedArrayAnalysis?.metadata && {
          clientTypesAnalysis: enhancedArrayAnalysis.metadata.clientTypesAnalysis,
          companyValuesAnalysis: enhancedArrayAnalysis.metadata.companyValuesAnalysis,
          softwareToolsAnalysis: enhancedArrayAnalysis.metadata.softwareToolsAnalysis
        }),
        // Include detailed Step 2 metadata - explicit spread
        ...detailedMetadata
      };
      
      // Log what's actually in the merged analysisMetadata
      SharedAnalysisLogger.info('After merging detailedMetadata', {
        analysisMetadataKeys: Object.keys(analysisMetadata),
        analysisMetadataCount: Object.keys(analysisMetadata).length,
        hasWebsiteAnalysisAfterMerge: !!analysisMetadata.websiteAnalysis,
        hasSocialPagesAnalysisAfterMerge: !!analysisMetadata.socialPagesAnalysis,
        hasPrimaryClientTypesAnalysisAfterMerge: !!analysisMetadata.primaryClientTypesAnalysis,
        hasCoreCompanyValuesAnalysisAfterMerge: !!analysisMetadata.coreCompanyValuesAnalysis,
        hasCurrentSoftwareToolsAnalysisAfterMerge: !!analysisMetadata.currentSoftwareToolsAnalysis,
        hasIndustryTypeAnalysisAfterMerge: !!analysisMetadata.industryTypeAnalysis,
        hasBusinessDescriptionAnalysisAfterMerge: !!analysisMetadata.businessDescriptionAnalysis,
        hasBusinessRunningLengthAnalysisAfterMerge: !!analysisMetadata.businessRunningLengthAnalysis
      });
      
      const result = {
        ...consolidatedResult,
        analysisMetadata
      };

      // Log the final metadata being returned
      SharedAnalysisLogger.info('BusinessOverviewOrchestrator returning complete result', {
        meetingId,
        totalMetadataFields: Object.keys(result.analysisMetadata).length,
        hasAllStep2Metadata: !!(
          result.analysisMetadata.websiteAnalysis &&
          result.analysisMetadata.socialPagesAnalysis &&
          result.analysisMetadata.primaryClientTypesAnalysis &&
          result.analysisMetadata.coreCompanyValuesAnalysis &&
          result.analysisMetadata.currentSoftwareToolsAnalysis &&
          result.analysisMetadata.industryTypeAnalysis &&
          result.analysisMetadata.businessDescriptionAnalysis &&
          result.analysisMetadata.businessRunningLengthAnalysis
        ),
        step2MetadataFields: Object.keys(result.analysisMetadata).filter(k => k.includes('Analysis'))
      });

      return result;

    } catch (error) {
      
      
      // Return empty result - no synthetic defaults
      return {
        industryType: '',
        businessDescription: '',
        analysisMetadata: {
          ghlConfidence: 0,
          transcriptConfidence: 0,
          websiteConfidence: 0,
          socialConfidence: 0,
          combinedConfidence: 0,
          sources: ['Error - No Data Available'],
          analysisDate: new Date().toISOString(),
          processingTime: Date.now() - startTime,
        }
      };
    }
  }

  /**
   * Intelligently consolidate results from all analysis sources
   */
  private static consolidateAnalysisResults(
    ghlData: any,
    transcriptAnalysis: any,
    websiteAnalysis: any,
    socialAnalysis: any,
    enhancedArrayAnalysis: any
  ): Partial<BusinessOverviewResult> {
    
    const result: Partial<BusinessOverviewResult> = {};

    // Website URL - prioritize GHL then transcript then website analysis
    result.website = ghlData.website || 
                    transcriptAnalysis?.websiteUrl || 
                    websiteAnalysis?.url;

    // Social Pages - from social media discovery
    result.socialPages = socialAnalysis?.socialPages?.map((page: any) => page.url) || [];

    // Industry Type - prioritize website analysis, then transcript, then GHL
    result.industryType = websiteAnalysis?.industryType || 
                         transcriptAnalysis?.industryType || 
                         ghlData.industryType;

    // Business Description - prioritize website analysis, then transcript, then GHL
    result.businessDescription = websiteAnalysis?.businessDescription || 
                                transcriptAnalysis?.businessDescription || 
                                ghlData.businessDescription;

    // Enhanced industry fields - from transcript analysis with website fallback
    result.selectedIndustries = transcriptAnalysis?.selectedIndustries || [];
    result.customIndustries = transcriptAnalysis?.customIndustries || [];
    result.reasoning = transcriptAnalysis?.reasoning || '';

    // Business Running Length - primarily from transcript analysis
    result.businessRunningLength = transcriptAnalysis?.businessRunningLength;

    // Primary Client Types - prioritize enhanced analysis, then website, then transcript
    result.primaryClientTypes = enhancedArrayAnalysis?.primaryClientTypes || 
                               transcriptAnalysis?.primaryClientTypes ||
                               (websiteAnalysis?.targetMarket ? [websiteAnalysis.targetMarket] : []);

    // Core Company Values - from enhanced analysis
    result.coreCompanyValues = enhancedArrayAnalysis?.coreCompanyValues || [];

    // Current Software Tools - from enhanced analysis
    result.currentSoftwareTools = enhancedArrayAnalysis?.currentSoftwareTools || [];
    
    // Business Running Length - prioritize enhanced analysis, then transcript
    if (enhancedArrayAnalysis?.businessRunningLength) {
      result.businessRunningLength = enhancedArrayAnalysis.businessRunningLength;
    }

    return result;
  }

  /**
   * Get default client types based on industry
   */
  private static getDefaultClientTypesForIndustry(industryType: string | string[]): string[] {
    const industry = Array.isArray(industryType) ? industryType[0] : industryType;
    const normalized = industry?.toLowerCase() || '';
    
    if (normalized.includes('water') || normalized.includes('infrastructure')) {
      return ['Government Authorities', 'Municipal Councils'];
    } else if (normalized.includes('plumb')) {
      return ['Residential Homeowners', 'Commercial Properties'];
    } else if (normalized.includes('electric')) {
      return ['Residential Homeowners', 'Commercial Properties'];
    } else if (normalized.includes('build') || normalized.includes('construction')) {
      return ['Residential Developers', 'Commercial Clients'];
    } else if (normalized.includes('roof')) {
      return ['Residential Homeowners', 'Commercial Properties'];
    } else if (normalized.includes('solar')) {
      return ['Residential Homeowners', 'Commercial Properties'];
    } else if (normalized.includes('hvac')) {
      return ['Residential Homeowners', 'Commercial Properties'];
    } else if (normalized.includes('paint')) {
      return ['Residential Homeowners', 'Commercial Properties'];
    } else if (normalized.includes('marketing') || normalized.includes('agency')) {
      return ['Small Businesses', 'E-commerce Companies'];
    } else if (normalized.includes('consult')) {
      return ['Small Businesses', 'Professional Services'];
    } else if (normalized.includes('ndis') || normalized.includes('allied health')) {
      return ['NDIS Participants', 'Healthcare Providers'];
    } else {
      // Generic defaults
      return ['Small Businesses', 'Professional Services'];
    }
  }

  /**
   * Calculate combined confidence score from all sources
   */
  private static calculateCombinedConfidence(
    ghlData: any,
    transcriptAnalysis: any,
    websiteAnalysis: any,
    socialAnalysis: any,
    enhancedArrayAnalysis: any
  ): number {
    const confidences: number[] = [];
    
    if (ghlData?.confidence) confidences.push(ghlData.confidence * 0.6); // 60% weight
    if (transcriptAnalysis?.confidence) confidences.push(transcriptAnalysis.confidence * 0.8); // 80% weight
    if (websiteAnalysis?.confidence) confidences.push(websiteAnalysis.confidence * 0.9); // 90% weight
    if (socialAnalysis?.confidence) confidences.push(socialAnalysis.confidence * 0.7); // 70% weight
    if (enhancedArrayAnalysis?.metadata?.clientTypesAnalysis?.confidence) {
      confidences.push(enhancedArrayAnalysis.metadata.clientTypesAnalysis.confidence * 0.85); // 85% weight for array analysis
    }

    if (confidences.length === 0) return 0.3;

    // Calculate weighted average
    const sum = confidences.reduce((acc, conf) => acc + conf, 0);
    const average = sum / confidences.length;

    // Boost confidence based on number of sources
    const sourceBonus = Math.min(confidences.length * 0.05, 0.2);

    return Math.min(average + sourceBonus, 1.0);
  }

  /**
   * Get transcript for meeting
   */
  private static async getTranscriptForMeeting(meetingId: number) {
    try {
      const transcripts = await db.select()
        .from(meetingTranscripts)
        .where(eq(meetingTranscripts.meetingId, meetingId))
        .limit(1);
      return transcripts.length > 0 ? transcripts[0] : null;
    } catch (error) {
      SharedAnalysisLogger.error('Failed to get transcript for meeting', error);
      return null;
    }
  }

  /**
   * Quick analysis for Step 2 auto-trigger (optimized for speed and rate limits)
   */
  static async quickBusinessAnalysis(meetingId: number): Promise<Partial<BusinessOverviewResult>> {
    const startTime = Date.now();
    
    try {
      // First, get GHL data only (no AI calls to avoid rate limits)
      
      const ghlData = await GHLContactPrefillingService.getContactDataForMeeting(meetingId);

      // Build result from GHL data only for immediate response
      const result: Partial<BusinessOverviewResult> = {};

      if (ghlData?.website) result.website = ghlData.website;
      if (ghlData?.industryType) result.industryType = ghlData.industryType;
      if (ghlData?.businessDescription) result.businessDescription = ghlData.businessDescription;
      if (ghlData?.businessRunningLength) result.businessRunningLength = ghlData.businessRunningLength;

      
      
      // Schedule comprehensive analysis with rate limiting for background processing
      this.scheduleDelayedComprehensiveAnalysis(meetingId);
      
      return result;

    } catch (error) {
      
      return {};
    }
  }

  /**
   * Schedule comprehensive analysis with delay to avoid rate limits
   */
  private static scheduleDelayedComprehensiveAnalysis(meetingId: number): void {
    // Wait 30 seconds before running comprehensive analysis to avoid rate limits
    setTimeout(async () => {
      try {
        
        const result = await this.analyzeBusinessOverview(meetingId);
        console.log(`✅ Delayed comprehensive analysis completed for meeting ${meetingId}:`, {
          fieldsPopulated: Object.keys(result).length - 1,
          confidence: result.analysisMetadata.combinedConfidence,
          sources: result.analysisMetadata.sources.length
        });
      } catch (error) {
        
      }
    }, 30000); // 30 second delay
  }

  /**
   * Background analysis trigger for auto-population
   */
  static async triggerBackgroundAnalysis(meetingId: number): Promise<void> {
    // Start comprehensive analysis in background (don't await)
    this.analyzeBusinessOverview(meetingId)
      .then(result => {
        console.log(`🎯 Background analysis completed for meeting ${meetingId}:`, {
          fieldsPopulated: Object.keys(result).length - 1, // -1 for metadata
          confidence: result.analysisMetadata.combinedConfidence,
          sources: result.analysisMetadata.sources.length
        });
      })
      .catch(error => {
        
      });
  }
}