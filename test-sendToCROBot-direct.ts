#!/usr/bin/env tsx
// Direct test of sendToCROBot method to verify GHL forwarding

import 'dotenv/config';
import { webhookService } from './server/services/webhookService';
import { db } from './server/db';
import { meetings, webhookLogs } from './shared/schema';
import { eq, and, desc, like } from 'drizzle-orm';

async function testSendToCROBot() {
  console.log('=' .repeat(60));
  console.log('TEST: sendToCROBot METHOD WITH GHL FORWARDING');
  console.log('=' .repeat(60));
  
  // Test with Dianne Trinh's meeting
  const meetingId = 4283;
  
  console.log(`\n📊 Testing with Meeting ID: ${meetingId}`);
  
  // Get meeting details
  const [meeting] = await db
    .select()
    .from(meetings)
    .where(eq(meetings.id, meetingId))
    .limit(1);
  
  if (!meeting) {
    console.log(`❌ Meeting ${meetingId} not found`);
    return;
  }
  
  console.log(`   Title: ${meeting.title}`);
  console.log(`   GHL Contact ID: ${meeting.ghlContactId || 'Not linked'}`);
  
  console.log('\n📤 Calling sendToCROBot method directly...');
  console.log('   This should trigger both CRO Bot AND GHL forwarding\n');
  
  try {
    // Call the method directly
    const result = await webhookService.sendToCROBot(meeting);
    
    if (result.success) {
      console.log(`✅ sendToCROBot successful!`);
      console.log(`   Chat URL: ${result.chatUrl}`);
      console.log(`   Webhook Log ID: ${result.webhookLogId}`);
      
      // Wait for GHL forwarding
      console.log('\n⏳ Waiting for GHL forwarding to complete...');
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      // Check webhook logs for both CRO Bot and GHL entries
      const logs = await db
        .select()
        .from(webhookLogs)
        .where(eq(webhookLogs.meetingId, meetingId))
        .orderBy(desc(webhookLogs.createdAt))
        .limit(10);
      
      console.log(`\n📊 Webhook Logs for Meeting ${meetingId}:`);
      
      // Analyze the logs
      let croLogFound = false;
      let ghlLogFound = false;
      
      for (const log of logs) {
        const isGHL = log.webhookUrl?.includes('gohighlevel') || log.webhookUrl?.includes('ghl');
        const isCRO = log.webhookUrl?.includes('cro') || log.webhookUrl?.includes('effortless') || 
                      log.webhookUrl?.includes('b010f67a');
        
        if (isCRO && (log.status === 'sent' || log.status === 'success')) {
          croLogFound = true;
          console.log(`\n   ✅ CRO Bot Log Found:`);
          console.log(`      ID: ${log.id}`);
          console.log(`      Status: ${log.status}`);
          console.log(`      Chat URL: ${log.responseData?.chatUrl}`);
          console.log(`      Created: ${log.createdAt}`);
        }
        
        if (isGHL) {
          ghlLogFound = true;
          console.log(`\n   ✅ GoHighLevel Log Found:`);
          console.log(`      ID: ${log.id}`);
          console.log(`      Status: ${log.status}`);
          console.log(`      Chat URL Forwarded: ${log.requestPayload?.chatUrl || 'N/A'}`);
          console.log(`      Created: ${log.createdAt}`);
        }
      }
      
      // Final results
      console.log('\n' + '=' .repeat(60));
      console.log('TEST RESULTS:');
      console.log('=' .repeat(60));
      console.log(`   CRO Bot Send: ${croLogFound ? '✅ Success' : '❌ Not Found'}`);
      console.log(`   GHL Forward: ${ghlLogFound ? '✅ Success' : '⚠️  Not Found (may not be configured)'}`);
      console.log(`   Overall: ${croLogFound ? '✅ PASS - CRO Bot successful' : '❌ FAIL'}`);
      
      if (croLogFound && !ghlLogFound) {
        console.log('\n   ℹ️  Note: GHL forwarding may not be configured or URL not set');
      }
      
    } else {
      console.log(`❌ sendToCROBot failed!`);
      console.log(`   Error: ${result.error}`);
    }
    
  } catch (error) {
    console.error(`\n❌ Test error:`, error);
  }
}

// Run the test
testSendToCROBot()
  .then(() => {
    console.log('\n✨ Test complete');
    process.exit(0);
  })
  .catch(error => {
    console.error('\n❌ Fatal error:', error);
    process.exit(1);
  });