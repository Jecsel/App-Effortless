import { db } from '../db';
import { sharedAnalysisWorkflowSubmissions, analysisShareLinks } from '@shared/schema';
import { eq, isNull, or, sql } from 'drizzle-orm';
import { OperationalInsightsAnalysisService } from '../services/operationalInsightsAnalysisService';

/**
 * Re-analyze Step 3 data for meetings with missing operational insights
 * (timeAllocationData, teamStructureData, busyImpactData)
 */
export async function reanalyzeMissingStep3Data() {
  console.log('Starting re-analysis of missing Step 3 data...');
  
  try {
    // Find all submissions with missing Step 3 data
    const submissionsWithMissingData = await db
      .select({
        id: sharedAnalysisWorkflowSubmissions.id,
        meetingId: sharedAnalysisWorkflowSubmissions.meetingId,
        shareToken: sharedAnalysisWorkflowSubmissions.shareToken,
        hasGoals: sql`goals_12_months IS NOT NULL`,
        hasTimeAllocation: sql`time_allocation_data IS NOT NULL`,
        hasTeamStructure: sql`team_structure_data IS NOT NULL`,
        hasBusyImpact: sql`busy_impact_data IS NOT NULL`
      })
      .from(sharedAnalysisWorkflowSubmissions)
      .where(
        or(
          isNull(sharedAnalysisWorkflowSubmissions.timeAllocationData),
          isNull(sharedAnalysisWorkflowSubmissions.teamStructureData),
          isNull(sharedAnalysisWorkflowSubmissions.busyImpactData)
        )
      );

    console.log(`Found ${submissionsWithMissingData.length} submissions with missing Step 3 data`);

    let successCount = 0;
    let failCount = 0;

    for (const submission of submissionsWithMissingData) {
      if (!submission.meetingId) {
        console.log(`Skipping submission ${submission.id} - no meeting ID`);
        continue;
      }

      try {
        console.log(`\nAnalyzing meeting ${submission.meetingId} (token: ${submission.shareToken})...`);
        console.log(`Current state: Goals: ${submission.hasGoals}, TimeAlloc: ${submission.hasTimeAllocation}, TeamStruct: ${submission.hasTeamStructure}, BusyImpact: ${submission.hasBusyImpact}`);
        
        // Use the OperationalInsightsAnalysisService to analyze
        const result = await OperationalInsightsAnalysisService.analyzeOperationalInsights(submission.meetingId);
        
        if (result) {
          // Normalize goals12Months if needed
          const normalizedGoals = result.goals12Months;
          
          // Update the database with the new analysis
          const updateData: any = {
            lastModifiedAt: new Date()
          };
          
          // Only update fields that are currently null
          if (!submission.hasTimeAllocation && result.timeAllocation) {
            updateData.timeAllocationData = result.timeAllocation;
            console.log('  ✓ Added timeAllocationData');
          }
          
          if (!submission.hasTeamStructure && result.teamStructure) {
            updateData.teamStructureData = result.teamStructure;
            console.log('  ✓ Added teamStructureData');
          }
          
          if (!submission.hasBusyImpact && result.busyImpact) {
            updateData.busyImpactData = result.busyImpact;
            console.log('  ✓ Added busyImpactData');
          }
          
          // Update goals if they're missing
          if (!submission.hasGoals && normalizedGoals) {
            updateData.goals12Months = normalizedGoals;
            console.log('  ✓ Added goals12Months');
          }
          
          // Update AI confidence scores
          const currentSubmission = await db
            .select({ aiConfidenceScores: sharedAnalysisWorkflowSubmissions.aiConfidenceScores })
            .from(sharedAnalysisWorkflowSubmissions)
            .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, submission.shareToken))
            .limit(1);
          
          const currentAiScores = currentSubmission[0]?.aiConfidenceScores || {};
          updateData.aiConfidenceScores = {
            ...currentAiScores,
            autoAnalyzedStep3: true,
            analysisTimestampStep3: new Date().toISOString(),
            confidenceStep3: result.confidence || 0.75,
            currentChallengesAnalysis: result.metadata?.currentChallengesAnalysis,
            goals12MonthsAnalysis: result.metadata?.goals12MonthsAnalysis,

            teamStructureAnalysis: result.metadata?.teamStructureAnalysis,
            busyImpactAnalysis: result.metadata?.busyImpactAnalysis
          };
          
          // Save to database
          if (Object.keys(updateData).length > 1) { // More than just lastModifiedAt
            await db
              .update(sharedAnalysisWorkflowSubmissions)
              .set(updateData)
              .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, submission.shareToken));
            
            console.log(`  ✅ Successfully updated meeting ${submission.meetingId}`);
            successCount++;
          } else {
            console.log(`  ⚠️ No new data to update for meeting ${submission.meetingId}`);
          }
        } else {
          console.log(`  ⚠️ No analysis result for meeting ${submission.meetingId}`);
        }
      } catch (error) {
        console.error(`  ❌ Failed to analyze meeting ${submission.meetingId}:`, error);
        failCount++;
      }
    }

    console.log('\n========================================');
    console.log(`Re-analysis complete!`);
    console.log(`✅ Successfully updated: ${successCount}`);
    console.log(`❌ Failed: ${failCount}`);
    console.log(`⏭️ Skipped: ${submissionsWithMissingData.length - successCount - failCount}`);
    console.log('========================================');
    
    return { successCount, failCount, total: submissionsWithMissingData.length };
  } catch (error) {
    console.error('Failed to re-analyze Step 3 data:', error);
    throw error;
  }
}

// Function to run a single meeting re-analysis
export async function reanalyzeSingleMeetingStep3(meetingId: number) {
  console.log(`Re-analyzing Step 3 for meeting ${meetingId}...`);
  
  try {
    // Get the submission for this meeting
    const submission = await db
      .select()
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.meetingId, meetingId))
      .limit(1);
    
    if (submission.length === 0) {
      console.error(`No submission found for meeting ${meetingId}`);
      return { success: false, message: 'No submission found' };
    }
    
    // Use the OperationalInsightsAnalysisService to analyze
    const result = await OperationalInsightsAnalysisService.analyzeOperationalInsights(meetingId);
    
    if (result && (result.timeAllocation || result.teamStructure || result.busyImpact || result.goals12Months)) {
      const currentAiScores = submission[0].aiConfidenceScores || {};
      
      await db
        .update(sharedAnalysisWorkflowSubmissions)
        .set({
          goals12Months: result.goals12Months,
          currentChallenges: result.currentChallenges || [],
          timeAllocationData: result.timeAllocation || null,
          teamStructureData: result.teamStructure || null,
          busyImpactData: result.busyImpact || null,
          aiConfidenceScores: {
            ...currentAiScores,
            autoAnalyzedStep3: true,
            analysisTimestampStep3: new Date().toISOString(),
            confidenceStep3: result.confidence || 0.75,
            currentChallengesAnalysis: result.metadata?.currentChallengesAnalysis,
            goals12MonthsAnalysis: result.metadata?.goals12MonthsAnalysis,

            teamStructureAnalysis: result.metadata?.teamStructureAnalysis,
            busyImpactAnalysis: result.metadata?.busyImpactAnalysis
          },
          lastModifiedAt: new Date()
        })
        .where(eq(sharedAnalysisWorkflowSubmissions.meetingId, meetingId));
      
      console.log(`✅ Successfully re-analyzed Step 3 for meeting ${meetingId}`);
      return { 
        success: true, 
        message: 'Step 3 re-analyzed successfully',
        data: {
          hasTimeAllocation: !!result.timeAllocation,
          hasTeamStructure: !!result.teamStructure,
          hasBusyImpact: !!result.busyImpact,
          hasGoals: !!result.goals12Months
        }
      };
    } else {
      console.error(`No analysis result for meeting ${meetingId}`);
      return { success: false, message: 'No analysis result' };
    }
  } catch (error) {
    console.error(`Failed to re-analyze Step 3 for meeting ${meetingId}:`, error);
    return { success: false, message: error instanceof Error ? error.message : 'Unknown error' };
  }
}