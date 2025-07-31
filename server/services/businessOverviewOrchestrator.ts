// Business Overview Orchestrator - coordinates all business analysis services
import { GHLContactPrefillingService } from './ghlContactPrefillingService';
import { BusinessFieldsAnalysisService } from './businessFieldsAnalysisService';
import { WebsiteAnalysisService } from './websiteAnalysisService';
import { SocialMediaDiscoveryService } from './socialMediaDiscoveryService';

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

      // Step 2: Enhanced transcript analysis for business fields
      console.log('🧠 Step 2: Analyzing meeting transcript...');
      const transcriptAnalysis = await BusinessFieldsAnalysisService.analyzeBusinessFields(meetingId);
      if (transcriptAnalysis) {
        sources.push('Meeting Transcript Analysis');
      }

      // Step 3: Website analysis (if website URL available)
      console.log('🌐 Step 3: Analyzing website content...');
      let websiteAnalysis = null;
      const websiteUrl = transcriptAnalysis?.websiteUrl || ghlData.website;
      if (websiteUrl) {
        websiteAnalysis = await WebsiteAnalysisService.analyzeWebsite(websiteUrl);
        if (websiteAnalysis) {
          sources.push('Website Content Analysis');
        }
      }

      // Step 4: Social media discovery (if website available)
      console.log('📱 Step 4: Discovering social media presence...');
      let socialAnalysis = null;
      if (websiteUrl) {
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
      }

      // Step 5: Intelligent field consolidation
      console.log('🔄 Step 5: Consolidating analysis results...');
      const consolidatedResult = this.consolidateAnalysisResults(
        ghlData,
        transcriptAnalysis,
        websiteAnalysis,
        socialAnalysis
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
            socialAnalysis
          ),
          sources,
          analysisDate: new Date().toISOString(),
          processingTime,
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
    socialAnalysis: any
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

    // Primary Client Types - extract from website analysis or transcript
    result.primaryClientTypes = websiteAnalysis?.targetMarket ? 
      [websiteAnalysis.targetMarket] : [];

    // Core Company Values - placeholder for future implementation
    result.coreCompanyValues = [];

    // Current Software Tools - placeholder for future implementation  
    result.currentSoftwareTools = [];

    return result;
  }

  /**
   * Calculate combined confidence score from all sources
   */
  private static calculateCombinedConfidence(
    ghlData: any,
    transcriptAnalysis: any,
    websiteAnalysis: any,
    socialAnalysis: any
  ): number {
    const confidences: number[] = [];
    
    if (ghlData?.confidence) confidences.push(ghlData.confidence * 0.6); // 60% weight
    if (transcriptAnalysis?.confidence) confidences.push(transcriptAnalysis.confidence * 0.8); // 80% weight
    if (websiteAnalysis?.confidence) confidences.push(websiteAnalysis.confidence * 0.9); // 90% weight
    if (socialAnalysis?.confidence) confidences.push(socialAnalysis.confidence * 0.7); // 70% weight

    if (confidences.length === 0) return 0.3;

    // Calculate weighted average
    const sum = confidences.reduce((acc, conf) => acc + conf, 0);
    const average = sum / confidences.length;

    // Boost confidence based on number of sources
    const sourceBonus = Math.min(confidences.length * 0.05, 0.2);

    return Math.min(average + sourceBonus, 1.0);
  }

  /**
   * Quick analysis for Step 2 auto-trigger (optimized for speed)
   */
  static async quickBusinessAnalysis(meetingId: number): Promise<Partial<BusinessOverviewResult>> {
    const startTime = Date.now();
    
    try {
      // Run GHL and transcript analysis in parallel for speed
      const [ghlData, transcriptAnalysis] = await Promise.allSettled([
        GHLContactPrefillingService.getContactDataForMeeting(meetingId),
        BusinessFieldsAnalysisService.analyzeBusinessFields(meetingId)
      ]);

      const ghlResult = ghlData.status === 'fulfilled' ? ghlData.value : null;
      const transcriptResult = transcriptAnalysis.status === 'fulfilled' ? transcriptAnalysis.value : null;

      // Quick consolidation - prioritize most confident sources
      const result: Partial<BusinessOverviewResult> = {};

      if (ghlResult?.website) result.website = ghlResult.website;
      if (transcriptResult?.industryType || ghlResult?.industryType) {
        result.industryType = transcriptResult?.industryType || ghlResult?.industryType;
      }
      if (transcriptResult?.businessDescription || ghlResult?.businessDescription) {
        result.businessDescription = transcriptResult?.businessDescription || ghlResult?.businessDescription;
      }
      if (transcriptResult?.businessRunningLength) {
        result.businessRunningLength = transcriptResult.businessRunningLength;
      }

      console.log(`⚡ Quick business analysis completed in ${Date.now() - startTime}ms`);
      return result;

    } catch (error) {
      console.error('Error in quick business analysis:', error);
      return {};
    }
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