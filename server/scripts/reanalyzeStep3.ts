#!/usr/bin/env tsx
/**
 * Script to re-analyze Step 3 data for meetings with missing operational insights
 * Run with: npm run script:reanalyze-step3
 */

import { reanalyzeMissingStep3Data, reanalyzeSingleMeetingStep3 } from '../utils/reanalyzeMissingStep3Data';

async function main() {
  const args = process.argv.slice(2);
  
  console.log('========================================');
  console.log('Step 3 Re-analysis Script');
  console.log('========================================\n');
  
  try {
    if (args.length > 0 && args[0] === '--meeting') {
      // Re-analyze a specific meeting
      const meetingId = parseInt(args[1]);
      if (isNaN(meetingId)) {
        console.error('Invalid meeting ID. Usage: --meeting <meetingId>');
        process.exit(1);
      }
      
      console.log(`Re-analyzing Step 3 for meeting ${meetingId}...`);
      const result = await reanalyzeSingleMeetingStep3(meetingId);
      
      if (result.success) {
        console.log('\n✅ Success!', result.message);
        console.log('Data populated:', result.data);
      } else {
        console.error('\n❌ Failed:', result.message);
      }
    } else if (args.length > 0 && args[0] === '--test') {
      // Test mode - just show what would be analyzed
      console.log('Running in test mode - will only show which meetings need re-analysis...\n');
      
      const { db } = await import('../db');
      const { sharedAnalysisWorkflowSubmissions } = await import('@shared/schema');
      const { isNull, or, sql } = await import('drizzle-orm');
      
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
      
      console.log(`Found ${submissionsWithMissingData.length} submissions with missing Step 3 data:\n`);
      
      submissionsWithMissingData.forEach(sub => {
        const missing = [];
        if (!sub.hasTimeAllocation) missing.push('timeAllocation');
        if (!sub.hasTeamStructure) missing.push('teamStructure');
        if (!sub.hasBusyImpact) missing.push('busyImpact');
        if (!sub.hasGoals) missing.push('goals12Months');
        
        console.log(`Meeting ${sub.meetingId}: Missing [${missing.join(', ')}]`);
      });
      
      console.log('\nTo run the actual re-analysis, run without --test flag');
    } else {
      // Re-analyze all meetings with missing data
      console.log('Re-analyzing all meetings with missing Step 3 data...\n');
      console.log('This may take a while depending on the number of meetings...\n');
      
      const result = await reanalyzeMissingStep3Data();
      
      console.log('\n========================================');
      console.log('Final Results:');
      console.log(`✅ Successfully updated: ${result.successCount}`);
      console.log(`❌ Failed: ${result.failCount}`);
      console.log(`📊 Total processed: ${result.total}`);
      console.log('========================================');
    }
  } catch (error) {
    console.error('\n❌ Script failed:', error);
    process.exit(1);
  }
  
  process.exit(0);
}

main().catch(console.error);