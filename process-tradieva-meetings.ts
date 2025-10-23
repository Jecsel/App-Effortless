#!/usr/bin/env tsx
// Process TradieVA meetings through CRO Bot pipeline

import 'dotenv/config';
import { db } from './server/db';
import { meetings, transcripts, webhookLogs } from './shared/schema';
import { eq, and, isNull, like } from 'drizzle-orm';
import { webhookService } from './server/services/webhookService';

// Set environment to ensure CRO Bot is enabled
process.env.AUTO_ANALYSIS_ENABLED = 'false';

async function processMeetingThroughCROBot(meetingId: number) {
  try {
    // Get meeting details
    const [meeting] = await db
      .select()
      .from(meetings)
      .where(eq(meetings.id, meetingId))
      .limit(1);
    
    if (!meeting) {
      console.log(`⚠️  Meeting ${meetingId} not found`);
      return false;
    }
    
    // Get transcript
    const [transcript] = await db
      .select()
      .from(transcripts)
      .where(eq(transcripts.meetingId, meetingId))
      .limit(1);
    
    if (!transcript) {
      console.log(`⚠️  No transcript for meeting ${meetingId}`);
      return false;
    }
    
    console.log(`\n📊 Processing: ${meeting.title}`);
    console.log(`   Meeting ID: ${meetingId}`);
    console.log(`   Start Time: ${meeting.startTime}`);
    
    // Send to CRO Bot (which will auto-forward to GHL)
    const transcriptContent = transcript.rawText || transcript.content || '';
    const result = await webhookService.sendToCROBot(meeting, transcriptContent);
    
    if (result.success) {
      console.log(`   ✅ CRO Bot: Sent successfully`);
      console.log(`   📱 Chat URL: ${result.chatUrl}`);
      
      // Check if GHL was also sent
      await new Promise(resolve => setTimeout(resolve, 1000)); // Brief wait
      
      const ghlLogs = await db
        .select()
        .from(webhookLogs)
        .where(and(
          eq(webhookLogs.meetingId, meetingId),
          like(webhookLogs.webhookUrl, '%gohighlevel%')
        ))
        .limit(1);
      
      if (ghlLogs.length > 0) {
        console.log(`   ✅ GoHighLevel: Forwarded successfully`);
      } else {
        console.log(`   ⏳ GoHighLevel: Pending or not configured`);
      }
      
      return true;
    } else {
      console.log(`   ❌ CRO Bot: Failed - ${result.error}`);
      return false;
    }
    
  } catch (error) {
    console.error(`   ❌ Error processing meeting ${meetingId}:`, error);
    return false;
  }
}

async function processBatchMeetings() {
  console.log('=' .repeat(60));
  console.log('TRADIEVA MEETINGS - CRO BOT BATCH PROCESSING');
  console.log('=' .repeat(60));
  
  console.log('\nConfiguration:');
  console.log(`  CRO_BOT_WEBHOOK_URL: ${process.env.CRO_BOT_WEBHOOK_URL ? '✅' : '❌'}`);
  console.log(`  GHL_CRO_WEBHOOK_URL: ${process.env.GHL_CRO_WEBHOOK_URL ? '✅' : '❌'}`);
  console.log(`  AUTO_ANALYSIS_ENABLED: ${process.env.AUTO_ANALYSIS_ENABLED}`);
  
  // Get meetings to process
  const meetingsToProcess = await db
    .select({
      id: meetings.id,
      title: meetings.title,
      startTime: meetings.startTime
    })
    .from(meetings)
    .innerJoin(transcripts, eq(meetings.id, transcripts.meetingId))
    .leftJoin(webhookLogs, and(
      eq(meetings.id, webhookLogs.meetingId),
      like(webhookLogs.webhookUrl, '%cro%')
    ))
    .where(and(
      like(meetings.title, '%TradieVA%'),
      isNull(webhookLogs.id) // Not sent to CRO Bot yet
    ))
    .limit(5); // Process 5 at a time
  
  console.log(`\nFound ${meetingsToProcess.length} TradieVA meetings to process\n`);
  
  if (meetingsToProcess.length === 0) {
    console.log('No meetings to process. All TradieVA meetings with transcripts have been sent to CRO Bot.');
    return;
  }
  
  let successCount = 0;
  let failureCount = 0;
  
  for (const meeting of meetingsToProcess) {
    const success = await processMeetingThroughCROBot(meeting.id);
    
    if (success) {
      successCount++;
    } else {
      failureCount++;
    }
    
    // Brief pause between requests
    await new Promise(resolve => setTimeout(resolve, 2000));
  }
  
  console.log('\n' + '=' .repeat(60));
  console.log('BATCH PROCESSING COMPLETE');
  console.log('=' .repeat(60));
  console.log(`\nResults:`);
  console.log(`  ✅ Successful: ${successCount}`);
  console.log(`  ❌ Failed: ${failureCount}`);
  console.log(`  📊 Total: ${successCount + failureCount}`);
}

// Run the batch processing
processBatchMeetings()
  .then(() => {
    console.log('\n✨ Batch processing complete');
    process.exit(0);
  })
  .catch(error => {
    console.error('\n❌ Fatal error:', error);
    process.exit(1);
  });