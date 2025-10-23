// Test script to verify auto CRO Bot trigger when transcript is downloaded
import { db } from './server/db';
import { meetings, transcripts, webhookLogs } from './shared/schema';
import { eq } from 'drizzle-orm';
import { storage } from './server/storage';

async function testAutoCROTrigger() {
  console.log('🧪 Testing automatic CRO Bot trigger when transcript is downloaded...\n');
  
  try {
    // Step 1: Check if AUTO_ANALYSIS_ENABLED is set to false
    console.log('1️⃣ Checking AUTO_ANALYSIS_ENABLED setting...');
    const autoAnalysisEnabled = process.env.AUTO_ANALYSIS_ENABLED;
    console.log(`   AUTO_ANALYSIS_ENABLED = "${autoAnalysisEnabled}" (should be "false" for CRO Bot)`);
    
    if (autoAnalysisEnabled !== 'false') {
      console.log('⚠️  AUTO_ANALYSIS_ENABLED is not set to "false", CRO Bot will not trigger automatically');
      console.log('   Set AUTO_ANALYSIS_ENABLED=false to enable CRO Bot auto-send');
    }
    
    // Step 2: Find a meeting without transcript to test with
    console.log('\n2️⃣ Finding a meeting to test with...');
    const meetingsData = await db
      .select()
      .from(meetings)
      .orderBy(meetings.createdAt)
      .limit(5);
    
    if (meetingsData.length === 0) {
      console.log('❌ No meetings found in database');
      return;
    }
    
    // Find a meeting that doesn't have a transcript yet
    let testMeeting: typeof meetingsData[0] | null = null;
    for (const meeting of meetingsData) {
      const existingTranscript = await db
        .select()
        .from(transcripts)
        .where(eq(transcripts.meetingId, meeting.id))
        .limit(1);
      
      if (existingTranscript.length === 0) {
        testMeeting = meeting;
        break;
      }
    }
    
    if (!testMeeting) {
      // Use the first meeting as fallback
      testMeeting = meetingsData[0];
      console.log(`   Using meeting: "${testMeeting.title}" (ID: ${testMeeting.id})`);
      console.log('   ⚠️  This meeting may already have a transcript');
    } else {
      console.log(`   Found meeting without transcript: "${testMeeting.title}" (ID: ${testMeeting.id})`);
    }
    
    // Step 3: Check existing webhook logs for this meeting
    console.log('\n3️⃣ Checking existing webhook logs...');
    const existingLogs = await db
      .select()
      .from(webhookLogs)
      .where(eq(webhookLogs.meetingId, testMeeting.id));
    
    if (existingLogs.length > 0) {
      console.log(`   Found ${existingLogs.length} existing webhook log(s) for this meeting:`);
      existingLogs.forEach(log => {
        console.log(`     - ${log.status} to ${log.webhookUrl?.includes('cro') ? 'CRO Bot' : 'GoHighLevel'} at ${log.sentAt}`);
      });
    } else {
      console.log('   No existing webhook logs for this meeting');
    }
    
    // Step 4: Simulate creating a transcript (this should trigger auto-send)
    console.log('\n4️⃣ Simulating transcript creation (this should trigger CRO Bot auto-send)...');
    
    const mockTranscriptContent = [
      {
        speaker: "John Doe",
        text: "This is a test transcript for automatic CRO Bot triggering.",
        timestamp: "00:00:00",
        duration: 5
      },
      {
        speaker: "Jane Smith",
        text: "Testing the auto-send functionality when transcript is available.",
        timestamp: "00:00:05",
        duration: 5
      }
    ];
    
    const mockRawText = mockTranscriptContent.map(entry => 
      `${entry.timestamp} ${entry.speaker}: ${entry.text}`
    ).join('\n');
    
    console.log('   Creating transcript in database...');
    
    // This should trigger onTranscriptDownloaded automatically
    await storage.createTranscript({
      meetingId: testMeeting.id,
      content: mockTranscriptContent,
      rawText: mockRawText
    });
    
    console.log('   ✅ Transcript created successfully');
    console.log('   ⏳ Waiting 5 seconds for async processing...');
    await new Promise(resolve => setTimeout(resolve, 5000));
    
    // Step 5: Check if webhook was triggered
    console.log('\n5️⃣ Checking if CRO Bot webhook was triggered...');
    const newLogs = await db
      .select()
      .from(webhookLogs)
      .where(eq(webhookLogs.meetingId, testMeeting.id))
      .orderBy(webhookLogs.createdAt);
    
    const newCROLogs = newLogs.filter(log => 
      log.createdAt && log.createdAt > new Date(Date.now() - 10000) // Created in last 10 seconds
    );
    
    if (newCROLogs.length > 0) {
      console.log(`   ✅ CRO Bot webhook was triggered automatically!`);
      newCROLogs.forEach(log => {
        const target = log.webhookUrl?.includes('cro') ? 'CRO Bot' : 'GoHighLevel';
        console.log(`     - Sent to ${target}: ${log.status}`);
        if (log.responseData && typeof log.responseData === 'object' && 'chatUrl' in log.responseData) {
          console.log(`     - Chat URL: ${(log.responseData as any).chatUrl}`);
        }
      });
    } else {
      console.log('   ❌ No new webhook logs found');
      console.log('   Possible reasons:');
      console.log('     - AUTO_ANALYSIS_ENABLED is not set to "false"');
      console.log('     - CRO Bot webhook URL is not configured');
      console.log('     - CRO Bot service is not responding');
      console.log('     - Meeting already had a webhook sent previously');
    }
    
    // Step 6: Summary
    console.log('\n📊 Summary:');
    console.log(`   - Meeting ID: ${testMeeting.id}`);
    console.log(`   - Meeting Title: ${testMeeting.title}`);
    console.log(`   - AUTO_ANALYSIS_ENABLED: ${autoAnalysisEnabled}`);
    console.log(`   - Webhook Logs: ${newLogs.length} total, ${newCROLogs.length} new`);
    
    if (autoAnalysisEnabled === 'false' && newCROLogs.length > 0) {
      console.log('\n✅ Auto-send to CRO Bot is working correctly!');
      console.log('   When new transcripts become available, they are automatically sent to CRO Bot.');
    } else if (autoAnalysisEnabled !== 'false') {
      console.log('\n⚠️  Auto-send to CRO Bot is disabled (AUTO_ANALYSIS_ENABLED is not "false")');
      console.log('   Transcripts will trigger AI analysis instead of CRO Bot.');
    } else {
      console.log('\n⚠️  Auto-send might not be working. Check the logs for errors.');
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

// Run the test
testAutoCROTrigger().then(() => {
  console.log('\n🏁 Test complete');
  process.exit(0);
}).catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});