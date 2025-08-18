import { db } from './server/db';
import { analysisShareLinks, meetings, salesAnalyses, sharedAnalysisWorkflowSubmissions } from './shared/schema';
import { eq } from 'drizzle-orm';

const shareToken = 'a8657a083bc55edc30d99a129f300968d3678e232ce17a7da3c5abe9cc5ffe0f';

async function checkShareLink() {
  try {
    console.log('Checking share link:', shareToken);
    console.log('==========================================\n');
    
    // Check if share link exists
    const shareLink = await db
      .select()
      .from(analysisShareLinks)
      .where(eq(analysisShareLinks.shareToken, shareToken))
      .limit(1);
    
    if (shareLink.length === 0) {
      console.log('❌ Share link NOT found in database');
      console.log('\nPossible reasons:');
      console.log('1. The link was never created');
      console.log('2. The link expired and was deleted');
      console.log('3. The link token is incorrect');
      return;
    }
    
    const link = shareLink[0];
    console.log('✅ Share link found:');
    console.log('  - Meeting ID:', link.meetingId);
    console.log('  - Analysis Status:', link.analysisStatus);
    console.log('  - Created At:', link.createdAt);
    console.log('  - Expires At:', link.expiresAt);
    console.log('  - Is Accepted:', link.isAccepted);
    console.log('  - Has Cached Data:', !!link.cachedAnalysisData);
    
    if (link.cachedAnalysisData) {
      console.log('  - Cached Data Fields:', Object.keys(link.cachedAnalysisData));
    }
    console.log('\n');
    
    // Check if meeting exists
    const meeting = await db
      .select()
      .from(meetings)
      .where(eq(meetings.id, link.meetingId))
      .limit(1);
    
    if (meeting.length === 0) {
      console.log('❌ Meeting NOT found for ID:', link.meetingId);
      return;
    }
    
    console.log('✅ Meeting found:');
    console.log('  - Title:', meeting[0].title);
    console.log('  - Start Time:', meeting[0].startTime);
    console.log('  - Has Transcript:', !!meeting[0].transcript);
    console.log('  - Participants:', meeting[0].participants);
    console.log('\n');
    
    // Check if sales analysis exists
    const analysis = await db
      .select()
      .from(salesAnalyses)
      .where(eq(salesAnalyses.meetingId, link.meetingId))
      .limit(1);
    
    if (analysis.length === 0) {
      console.log('❌ Sales Analysis NOT found for meeting');
      console.log('   This is why there\'s no pre-filled data!');
      console.log('   The meeting needs to have AI analysis run first.');
    } else {
      console.log('✅ Sales Analysis found:');
      console.log('  - Has Personality:', !!analysis[0].personality);
      console.log('  - Has Passions:', !!analysis[0].passions);
      console.log('  - Has Tech Comfort:', !!analysis[0].techComfort);
      console.log('  - Has Free Time:', !!analysis[0].freeTime);
      console.log('  - Has Current Reading:', !!analysis[0].currentReading);
      console.log('  - Has Business Website:', !!analysis[0].businessWebsite);
      console.log('  - Has Business Industry:', !!analysis[0].businessIndustry);
    }
    console.log('\n');
    
    // Check if workflow submission exists
    const submission = await db
      .select()
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken))
      .limit(1);
    
    if (submission.length === 0) {
      console.log('❌ Workflow submission NOT found');
      console.log('   This means the workflow has not been initialized yet.');
      console.log('   The user needs to visit the share link to trigger initialization.');
      console.log('   Once initialized, it will attempt to populate data from:');
      console.log('   1. Sales Analysis (if exists)');
      console.log('   2. GHL Contact matching (if configured)');
      console.log('   3. AI Analysis (if triggered)');
    } else {
      console.log('✅ Workflow submission found:');
      console.log('  - Current Step:', submission[0].currentStep);
      console.log('  - Is Completed:', submission[0].isCompleted);
      console.log('  - Has Full Name:', !!submission[0].fullName);
      console.log('  - Has Email:', !!submission[0].email);
      console.log('  - Has Mobile:', !!submission[0].mobile);
      console.log('  - Has Passions:', !!submission[0].passions);
      console.log('  - Has Personality:', !!submission[0].personality);
      console.log('  - Has Tech Comfort:', !!submission[0].techComfortLevel);
      console.log('  - Has Website:', !!submission[0].website);
      console.log('  - Has Industry:', !!submission[0].industryType);
    }
    
    console.log('\n==========================================');
    console.log('SUMMARY:');
    if (shareLink.length === 0) {
      console.log('The share link does not exist in the database.');
    } else if (analysis.length === 0) {
      console.log('The share link exists but the meeting has NO AI analysis.');
      console.log('This is why there\'s no pre-filled data.');
      console.log('Solution: Run AI analysis on the meeting first before creating share links.');
    } else if (submission.length === 0) {
      console.log('The share link and analysis exist, but workflow not initialized.');
      console.log('Solution: Visit the share link URL to trigger initialization.');
    } else {
      console.log('All components exist. Data should be pre-filled if available.');
    }
    
  } catch (error) {
    console.error('Error checking share link:', error);
  } finally {
    process.exit(0);
  }
}

checkShareLink();