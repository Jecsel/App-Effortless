// Business Overview Orchestrator - coordinates all business analysis services
import { GHLContactPrefillingService } from './ghlContactPrefillingService';
import { BusinessFieldsAnalysisService } from './businessFieldsAnalysisService';
import { WebsiteAnalysisService } from './websiteAnalysisService';
import { SocialMediaDiscoveryService } from './socialMediaDiscoveryService';
import { EnhancedBusinessAnalysisService } from './enhancedBusinessAnalysisService';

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
      console.log('🔍 Step 1: Extracting GHL contact data...');
      const ghlData = await GHLContactPrefillingService.getContactDataForMeeting(meetingId);
      if (ghlData.source !== 'none') {
        sources.push('GHL Contact Data');
      }

      // Step 2: Enhanced transcript analysis for business fields (with rate limit handling)
      console.log('🧠 Step 2: Analyzing meeting transcript...');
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
      console.log('🌐 Step 3: Analyzing website content...');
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
      console.log('🎯 Step 4: Enhanced array fields analysis...');
      let enhancedArrayAnalysis = null;
      try {
        // Minimal delay with higher rate limits (450k tokens/min)
        await new Promise(resolve => setTimeout(resolve, 1000));
        const industryType = transcriptAnalysis?.industryType || ghlData.industryType || 'Professional Services';
        
        enhancedArrayAnalysis = await EnhancedBusinessAnalysisService.analyzeBusinessArrayFields(meetingId, industryType);
        if (enhancedArrayAnalysis) {
          sources.push('Enhanced Array Fields Analysis');
        }
      } catch (error: any) {
        console.warn('Enhanced array analysis failed:', error.message);
        // Continue without enhanced analysis
      }

      // Step 5: Social media discovery (if website available)
      console.log('📱 Step 5: Discovering social media presence...');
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
      console.log('🔄 Step 6: Consolidating analysis results...');
      const consolidatedResult = this.consolidateAnalysisResults(
        ghlData,
        transcriptAnalysis,
        websiteAnalysis,
        socialAnalysis,
        enhancedArrayAnalysis
      );

      const processingTime = Date.now() - startTime;
      console.log(`✅ Business overview analysis completed in ${processingTime}ms`);

      return {
        ...consolidatedResult,
        analysisMetadata: {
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
          })
        }
      };

    } catch (error) {
      console.error('Error in business overview orchestration:', error);
      
      // Return fallback result
      return {
        industryType: 'Professional Services',
        businessDescription: 'Professional business services',
        analysisMetadata: {
          ghlConfidence: 0,
          transcriptConfidence: 0,
          websiteConfidence: 0,
          socialConfidence: 0,
          combinedConfidence: 0.3,
          sources: ['Fallback Data'],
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

    // Business Running Length - primarily from transcript analysis
    result.businessRunningLength = transcriptAnalysis?.businessRunningLength;

    // Primary Client Types - prioritize enhanced analysis, then website, then transcript
    result.primaryClientTypes = enhancedArrayAnalysis?.primaryClientTypes || 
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
   * Quick analysis for Step 2 auto-trigger (optimized for speed and rate limits)
   */
  static async quickBusinessAnalysis(meetingId: number): Promise<Partial<BusinessOverviewResult>> {
    const startTime = Date.now();
    
    try {
      // First, get GHL data only (no AI calls to avoid rate limits)
      console.log('⚡ Starting quick business analysis (GHL data only)...');
      const ghlData = await GHLContactPrefillingService.getContactDataForMeeting(meetingId);

      // Build result from GHL data only for immediate response
      const result: Partial<BusinessOverviewResult> = {};

      if (ghlData?.website) result.website = ghlData.website;
      if (ghlData?.industryType) result.industryType = ghlData.industryType;
      if (ghlData?.businessDescription) result.businessDescription = ghlData.businessDescription;
      if (ghlData?.businessRunningLength) result.businessRunningLength = ghlData.businessRunningLength;

      console.log(`⚡ Quick business analysis completed in ${Date.now() - startTime}ms (GHL only)`);
      
      // Schedule comprehensive analysis with rate limiting for background processing
      this.scheduleDelayedComprehensiveAnalysis(meetingId);
      
      return result;

    } catch (error) {
      console.error('Error in quick business analysis:', error);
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
        console.log(`🔄 Starting delayed comprehensive analysis for meeting ${meetingId}...`);
        const result = await this.analyzeBusinessOverview(meetingId);
        console.log(`✅ Delayed comprehensive analysis completed for meeting ${meetingId}:`, {
          fieldsPopulated: Object.keys(result).length - 1,
          confidence: result.analysisMetadata.combinedConfidence,
          sources: result.analysisMetadata.sources.length
        });
      } catch (error) {
        console.error(`❌ Delayed comprehensive analysis failed for meeting ${meetingId}:`, error);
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
        console.error(`❌ Background analysis failed for meeting ${meetingId}:`, error);
      });
  }
}