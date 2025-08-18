const { db } = require('./server/db');
const { analysisShareLinks, meetings, salesAnalyses, sharedAnalysisWorkflowSubmissions } = require('./shared/schema');
const { eq } = require('drizzle-orm');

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
    console.log('\n');
    
    // Check if sales analysis exists
    const analysis = await db
      .select()
      .from(salesAnalyses)
      .where(eq(salesAnalyses.meetingId, link.meetingId))
      .limit(1);
    
    if (analysis.length === 0) {
      console.log('❌ Sales Analysis NOT found for meeting');
    } else {
      console.log('✅ Sales Analysis found:');
      console.log('  - Has Personality:', !!analysis[0].personality);
      console.log('  - Has Passions:', !!analysis[0].passions);
      console.log('  - Has Tech Comfort:', !!analysis[0].techComfort);
      console.log('  - Has Free Time:', !!analysis[0].freeTime);
      console.log('  - Has Current Reading:', !!analysis[0].currentReading);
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
    } else {
      console.log('✅ Workflow submission found:');
      console.log('  - Current Step:', submission[0].currentStep);
      console.log('  - Is Completed:', submission[0].isCompleted);
      console.log('  - Has Full Name:', !!submission[0].fullName);
      console.log('  - Has Email:', !!submission[0].email);
      console.log('  - Has Mobile:', !!submission[0].mobile);
      console.log('  - Has Passions:', !!submission[0].passions);
      console.log('  - Has Personality:', !!submission[0].personality);
    }
    
  } catch (error) {
    console.error('Error checking share link:', error);
  } finally {
    process.exit(0);
  }
}

checkShareLink();
