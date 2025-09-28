import { AIWorkflowAnalyzer } from './aiWorkflowAnalyzer';
import { db } from '../db';
import { sharedAnalysisWorkflowSubmissions, analysisShareLinks } from '../../shared/schema';
import { eq } from 'drizzle-orm';
import { SharedAnalysisLogger } from './sharedAnalysisLogger';

export class SyncAIAnalysisService {
  /**
   * Execute AI analysis synchronously when Redis is unavailable
   */
  static async executeSynchronousAnalysis(
    meetingId: number,
    transcript: string,
    shareToken?: string
  ): Promise<{ success: boolean; message: string; data?: any }> {
    try {
      SharedAnalysisLogger.info('Starting synchronous AI analysis (Redis fallback)', { 
        meetingId, 
        shareToken,
        transcriptLength: transcript.length 
      });

      // Get or create submission record
      let submission;
      if (shareToken) {
        const existingSubmissions = await db
          .select()
          .from(sharedAnalysisWorkflowSubmissions)
          .where(eq(sharedAnalysisWorkflowSubmissions.share_token, shareToken))
          .limit(1);
        
        submission = existingSubmissions[0];
      }

      if (!submission) {
        SharedAnalysisLogger.error('No submission found for synchronous analysis', new Error('Missing submission'), { 
          meetingId, 
          shareToken 
        });
        return {
          success: false,
          message: 'No submission found for analysis'
        };
      }

      // Prepare AI context
      const aiContext = {
        meetingId,
        meetingTranscript: transcript,
        participantEmails: [],
        previousAnalysis: {},
        meetingDuration: 60, // Default 60 minutes
        confidenceThreshold: 0.3 // Lower threshold for better data extraction
      };

      SharedAnalysisLogger.info('Analyzing Step 1: Personal Profile', { meetingId });
      
      // Step 1: Personal Profile
      const profileResult = await AIWorkflowAnalyzer.analyzePersonalProfile(aiContext);
      
      SharedAnalysisLogger.info('Personal Profile analysis result', { 
        meetingId,
        hasData: !!profileResult.data,
        confidence: profileResult.overallConfidence
      });

      if (profileResult.data && profileResult.overallConfidence > 0) {
        const updates: any = {};
        
        // Only update fields that have data with sufficient confidence
        if (profileResult.data.passions && profileResult.data.passions.confidence > 0.3) {
          updates.passions = profileResult.data.passions.value;
        }
        if (profileResult.data.personality && profileResult.data.personality.confidence > 0.3) {
          updates.personality = profileResult.data.personality.value;
        }
        if (profileResult.data.techComfortLevel && profileResult.data.techComfortLevel.confidence > 0.3) {
          updates.tech_comfort_level = profileResult.data.techComfortLevel.value;
        }
        if (profileResult.data.freeTimeActivities && profileResult.data.freeTimeActivities.confidence > 0.3) {
          updates.free_time_activities = profileResult.data.freeTimeActivities.value;
        }
        if (profileResult.data.currentReading && profileResult.data.currentReading.confidence > 0.3) {
          updates.current_reading = profileResult.data.currentReading.value;
        }

        // Save Step 1 data with metadata
        updates.personal_profile_metadata = profileResult.metadata;
        updates.updated_at = new Date();

        await db
          .update(sharedAnalysisWorkflowSubmissions)
          .set(updates)
          .where(eq(sharedAnalysisWorkflowSubmissions.id, submission.id));

        SharedAnalysisLogger.info('Step 1 data saved', { 
          meetingId, 
          fieldsUpdated: Object.keys(updates).length 
        });
      }

      SharedAnalysisLogger.info('Analyzing Step 2: Business Core', { meetingId });
      
      // Step 2: Business Core
      const businessResult = await AIWorkflowAnalyzer.analyzeBusinessCore({
        ...aiContext,
        previousAnalysis: profileResult.data || {}
      });

      SharedAnalysisLogger.info('Business Core analysis result', { 
        meetingId,
        hasData: !!businessResult.data,
        confidence: businessResult.overallConfidence
      });

      if (businessResult.data && businessResult.overallConfidence > 0) {
        const updates: any = {};
        
        if (businessResult.data.businessDescription && businessResult.data.businessDescription.confidence > 0.3) {
          updates.business_description = businessResult.data.businessDescription.value;
        }
        if (businessResult.data.industryType && businessResult.data.industryType.confidence > 0.3) {
          updates.industry_type = businessResult.data.industryType.value;
        }
        if (businessResult.data.website && businessResult.data.website.confidence > 0.3) {
          updates.website = businessResult.data.website.value;
        }
        if (businessResult.data.socialPages && businessResult.data.socialPages.confidence > 0.3) {
          updates.social_pages = businessResult.data.socialPages.value;
        }
        if (businessResult.data.primaryClientTypes && businessResult.data.primaryClientTypes.confidence > 0.3) {
          updates.primary_client_types = businessResult.data.primaryClientTypes.value || [];
        }
        if (businessResult.data.coreCompanyValues && businessResult.data.coreCompanyValues.confidence > 0.3) {
          updates.core_company_values = businessResult.data.coreCompanyValues.value || [];
        }
        if (businessResult.data.currentSoftwareTools && businessResult.data.currentSoftwareTools.confidence > 0.3) {
          updates.current_software_tools = businessResult.data.currentSoftwareTools.value || [];
        }

        // Save Step 2 data with metadata
        updates.business_core_metadata = businessResult.metadata;
        updates.updated_at = new Date();

        await db
          .update(sharedAnalysisWorkflowSubmissions)
          .set(updates)
          .where(eq(sharedAnalysisWorkflowSubmissions.id, submission.id));

        SharedAnalysisLogger.info('Step 2 data saved', { 
          meetingId, 
          fieldsUpdated: Object.keys(updates).length 
        });
      }

      SharedAnalysisLogger.info('Analyzing Step 3: Operational Insights', { meetingId });
      
      // Step 3: Operational Insights
      const operationalResult = await AIWorkflowAnalyzer.analyzeOperationalInsights({
        ...aiContext,
        previousAnalysis: {
          ...profileResult.data || {},
          ...businessResult.data || {}
        }
      });

      SharedAnalysisLogger.info('Operational Insights analysis result', { 
        meetingId,
        hasData: !!operationalResult.data,
        confidence: operationalResult.overallConfidence
      });

      if (operationalResult.data && operationalResult.overallConfidence > 0) {
        const updates: any = {};
        
        if (operationalResult.data.currentChallenges && operationalResult.data.currentChallenges.confidence > 0.3) {
          updates.current_challenges = operationalResult.data.currentChallenges.value;
        }
        if (operationalResult.data.goals12Months && operationalResult.data.goals12Months.confidence > 0.3) {
          updates.goals_12_months = operationalResult.data.goals12Months.value;
        }
        if (operationalResult.data.teamStructure && operationalResult.data.teamStructure.confidence > 0.3) {
          updates.team_structure_data = operationalResult.data.teamStructure.value;
        }
        if (operationalResult.data.busyImpact && operationalResult.data.busyImpact.confidence > 0.3) {
          updates.busy_impact_data = operationalResult.data.busyImpact.value;
        }
        if (operationalResult.data.timeAllocation && operationalResult.data.timeAllocation.confidence > 0.3) {
          updates.time_allocation_data = operationalResult.data.timeAllocation.value;
        }

        // Save Step 3 data with metadata
        updates.operational_insights_metadata = operationalResult.metadata;
        updates.updated_at = new Date();

        await db
          .update(sharedAnalysisWorkflowSubmissions)
          .set(updates)
          .where(eq(sharedAnalysisWorkflowSubmissions.id, submission.id));

        SharedAnalysisLogger.info('Step 3 data saved', { 
          meetingId, 
          fieldsUpdated: Object.keys(updates).length 
        });
      }

      // Update analysis status in share links
      if (shareToken) {
        await db
          .update(analysisShareLinks)
          .set({
            analysisStatus: 'complete',
            analysisCompletedAt: new Date(),
            cacheUpdatedAt: new Date()
          })
          .where(eq(analysisShareLinks.shareToken, shareToken));
      }

      SharedAnalysisLogger.info('Synchronous AI analysis completed successfully', { 
        meetingId, 
        shareToken 
      });

      return {
        success: true,
        message: 'Analysis completed successfully',
        data: {
          personalProfile: profileResult.data,
          businessCore: businessResult.data,
          operationalInsights: operationalResult.data
        }
      };

    } catch (error) {
      SharedAnalysisLogger.error('Synchronous AI analysis failed', error, { meetingId, shareToken });
      
      // Update status to failed
      if (shareToken) {
        await db
          .update(analysisShareLinks)
          .set({
            analysisStatus: 'failed',
            cacheUpdatedAt: new Date()
          })
          .where(eq(analysisShareLinks.shareToken, shareToken));
      }

      return {
        success: false,
        message: 'Analysis failed: ' + (error instanceof Error ? error.message : String(error))
      };
    }
  }

  /**
   * Force re-run analysis for a specific meeting
   */
  static async forceRerunAnalysis(
    meetingId: number,
    shareToken: string
  ): Promise<{ success: boolean; message: string }> {
    try {
      // Get transcript
      const meetingData = await db.query.meetings.findFirst({
        where: (meetings, { eq }) => eq(meetings.id, meetingId),
        with: {
          transcripts: true
        }
      });

      if (!meetingData || !meetingData.transcripts || meetingData.transcripts.length === 0) {
        return {
          success: false,
          message: 'No transcript found for meeting'
        };
      }

      const transcript = meetingData.transcripts[0].content;
      
      // Clear existing data first
      await db
        .update(sharedAnalysisWorkflowSubmissions)
        .set({
          passions: null,
          personality: null,
          tech_comfort_level: null,
          free_time_activities: null,
          current_reading: null,
          personal_profile_metadata: null,
          business_core_metadata: null,
          operational_insights_metadata: null,
          updated_at: new Date()
        })
        .where(eq(sharedAnalysisWorkflowSubmissions.share_token, shareToken));

      // Run synchronous analysis
      return await this.executeSynchronousAnalysis(meetingId, transcript, shareToken);

    } catch (error) {
      SharedAnalysisLogger.error('Force rerun analysis failed', error, { meetingId, shareToken });
      return {
        success: false,
        message: 'Failed to rerun analysis'
      };
    }
  }
}