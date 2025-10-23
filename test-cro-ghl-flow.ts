#!/usr/bin/env tsx
// Test the complete CRO Bot to GoHighLevel flow

import 'dotenv/config';
import { db } from './server/db';
import { meetings, transcripts, webhookLogs } from './shared/schema';
import { eq, desc } from 'drizzle-orm';
import { webhookService } from './server/services/webhookService';

// Set environment to ensure CRO Bot is enabled
process.env.AUTO_ANALYSIS_ENABLED = 'false';

async function testCROToGHLFlow(meetingId: number) {
  try {
    console.log(`\n🚀 Testing CRO Bot → GoHighLevel flow for meeting ${meetingId}\n`);
    
    // 1. Get meeting details
    const [meeting] = await db
      .select()
      .from(meetings)
      .where(eq(meetings.id, meetingId))
      .limit(1);
    
    if (!meeting) {
      console.error(`❌ Meeting ${meetingId} not found`);
      return;
    }
    
    console.log(`📅 Found meeting: ${meeting.title}`);
    console.log(`   Status: ${meeting.status}`);
    console.log(`   Participants:`, meeting.participants);
    
    // 2. Check if transcript exists
    const [transcript] = await db
      .select()
      .from(transcripts)
      .where(eq(transcripts.meetingId, meetingId))
      .limit(1);
    
    if (!transcript) {
      console.log(`📝 Creating test transcript...`);
      // Create a test transcript
      const testTranscript = `
Speaker 1: Hi, I'm interested in your TradieVA services.
Speaker 2: Great! Let me tell you about how we can help with your business operations.
Speaker 1: I need help with scheduling, invoicing, and customer management.
Speaker 2: We can definitely help with all of those. Our virtual assistants are trained in trade-specific software.
Speaker 1: How quickly can we get started?
Speaker 2: We can have someone onboarded within a week. Let me gather some information about your specific needs.
      `.trim();
      
      await db.insert(transcripts).values({
        meetingId: meetingId,
        content: testTranscript,
        rawText: testTranscript,
        createdAt: new Date(),
        updatedAt: new Date()
      });
      
      console.log(`✅ Test transcript created`);
    } else {
      console.log(`✅ Transcript already exists`);
    }
    
    // 3. Check existing webhook logs
    console.log(`\n📊 Checking existing webhook logs...`);
    const existingLogs = await db
      .select()
      .from(webhookLogs)
      .where(eq(webhookLogs.meetingId, meetingId))
      .orderBy(desc(webhookLogs.sentAt));
    
    if (existingLogs.length > 0) {
      console.log(`Found ${existingLogs.length} existing webhook log(s):`);
      existingLogs.forEach((log, index) => {
        console.log(`\n   Log #${index + 1}:`);
        console.log(`   - URL: ${log.webhookUrl}`);
        console.log(`   - Status: ${log.status}`);
        console.log(`   - Sent at: ${log.sentAt}`);
        
        if (log.responseData && typeof log.responseData === 'object') {
          const data = log.responseData as any;
          if (data.chatUrl) {
            console.log(`   - Chat URL: ${data.chatUrl}`);
          }
          if (data.platform) {
            console.log(`   - Platform: ${data.platform}`);
          }
        }
      });
    }
    
    // 4. Send to CRO Bot (which will auto-forward to GHL)
    console.log(`\n🤖 Sending transcript to CRO Bot...`);
    console.log(`   CRO Bot URL: ${process.env.CRO_BOT_WEBHOOK_URL || 'Not configured'}`);
    console.log(`   GHL URL: ${process.env.GHL_CRO_WEBHOOK_URL || 'Not configured'}`);
    
    const transcriptContent = transcript?.rawText || transcript?.content || '';
    const result = await webhookService.sendToCROBot(meeting, transcriptContent);
    
    if (result.success) {
      console.log(`\n✅ CRO Bot webhook sent successfully!`);
      console.log(`   Chat URL: ${result.chatUrl}`);
      console.log(`   Webhook Log ID: ${result.webhookLogId}`);
      
      // 5. Check if GHL webhook was sent
      console.log(`\n📤 Checking GoHighLevel forwarding...`);
      
      // Wait a moment for async GHL send to complete
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Check webhook logs for GHL send
      const ghlLogs = await db
        .select()
        .from(webhookLogs)
        .where(eq(webhookLogs.meetingId, meetingId))
        .orderBy(desc(webhookLogs.sentAt))
        .limit(5);
      
      const ghlLog = ghlLogs.find(log => 
        log.webhookUrl?.includes('gohighlevel') || 
        log.webhookUrl?.includes('ghl') ||
        (log.responseData && typeof log.responseData === 'object' && 
         (log.responseData as any).platform === 'GHL_CRO_BOT')
      );
      
      if (ghlLog) {
        console.log(`✅ GoHighLevel webhook sent successfully!`);
        console.log(`   GHL Webhook URL: ${ghlLog.webhookUrl}`);
        console.log(`   Status: ${ghlLog.status}`);
        if (ghlLog.responseData && typeof ghlLog.responseData === 'object') {
          const data = ghlLog.responseData as any;
          console.log(`   Platform: ${data.platform || 'N/A'}`);
        }
      } else {
        console.log(`⚠️  GoHighLevel webhook not found in logs`);
        console.log(`   This may be because GHL_CRO_WEBHOOK_URL is not configured`);
      }
      
      // 6. Summary
      console.log(`\n📊 FLOW SUMMARY:`);
      console.log(`   1. Meeting ${meetingId}: ${meeting.title}`);
      console.log(`   2. Transcript: Available`);
      console.log(`   3. CRO Bot: ✅ Sent (Chat URL: ${result.chatUrl})`);
      console.log(`   4. GoHighLevel: ${ghlLog ? '✅ Forwarded' : '⏳ Pending or not configured'}`);
      
    } else {
      console.error(`\n❌ CRO Bot webhook failed: ${result.error}`);
    }
    
  } catch (error) {
    console.error(`\n❌ Error testing flow:`, error);
  }
}

// Test with multiple meetings
async function runTests() {
  console.log('=' .repeat(60));
  console.log('CRO BOT → GOHIGHLEVEL INTEGRATION TEST');
  console.log('=' .repeat(60));
  
  // Test with Dianne Trinh's meeting
  await testCROToGHLFlow(4283);
  
  // Optionally test with other meetings
  // Uncomment to test more meetings:
  // await testCROToGHLFlow(4282);  // Another meeting
  
  console.log('\n' + '=' .repeat(60));
  console.log('TEST COMPLETE');
  console.log('=' .repeat(60));
  
  process.exit(0);
}

// Run the tests
runTests().catch(console.error);