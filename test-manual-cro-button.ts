#!/usr/bin/env tsx
// Test manual CRO Bot button - simulates clicking the button in UI

import 'dotenv/config';
import { db } from './server/db';
import { meetings } from './shared/schema';
import { eq } from 'drizzle-orm';

// Simulate the API endpoint call that happens when button is clicked
async function testManualCROButton() {
  console.log('=' .repeat(60));
  console.log('TEST: MANUAL CRO BOT BUTTON');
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
  
  console.log('\n📤 Simulating button click - calling /api/cro-webhook/send endpoint...');
  
  // Call the endpoint directly (simulating what happens when button is clicked)
  const response = await fetch(`http://localhost:5000/api/cro-webhook/send/${meetingId}`, {
    method: 'POST',
    headers: {
      'Cookie': 'connect.sid=s%3AfN1ANucTr8XK0m0bTsvmC4qS7pcAeDGH.bKBBsYMwUFhyYLp3UpEacGAGk3%2BaBJDhxiJlJEv6r1A', // Replace with your session cookie
      'Content-Type': 'application/json'
    }
  });
  
  const result = await response.json();
  
  if (response.ok) {
    console.log(`\n✅ CRO Bot button click successful!`);
    console.log(`   Chat URL: ${result.chatUrl}`);
    console.log(`   Webhook Log ID: ${result.webhookLog?.id}`);
    
    // Wait a moment for GHL forwarding to complete
    console.log('\n⏳ Waiting for GHL forwarding to complete...');
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    // Check webhook logs
    const logsResponse = await fetch(`http://localhost:5000/api/cro-webhook/logs/${meetingId}`, {
      headers: {
        'Cookie': 'connect.sid=s%3AfN1ANucTr8XK0m0bTsvmC4qS7pcAeDGH.bKBBsYMwUFhyYLp3UpEacGAGk3%2BaBJDhxiJlJEv6r1A'
      }
    });
    
    const logsResult = await logsResponse.json();
    
    if (logsResult.success && logsResult.logs) {
      console.log(`\n📊 Webhook Logs for Meeting ${meetingId}:`);
      
      const recentLogs = logsResult.logs.slice(0, 5); // Show last 5 logs
      for (const log of recentLogs) {
        const isGHL = log.webhookUrl?.includes('gohighlevel') || log.webhookUrl?.includes('ghl');
        const isCRO = log.webhookUrl?.includes('cro') || log.webhookUrl?.includes('effortless');
        
        console.log(`\n   Log ID: ${log.id}`);
        console.log(`   Type: ${isGHL ? '🔗 GoHighLevel' : isCRO ? '🤖 CRO Bot' : '❓ Unknown'}`);
        console.log(`   Status: ${log.status}`);
        console.log(`   Sent At: ${log.sentAt || log.createdAt}`);
        
        if (log.responseData?.chatUrl) {
          console.log(`   Chat URL: ${log.responseData.chatUrl}`);
        }
        
        if (isGHL && log.requestPayload?.chatUrl) {
          console.log(`   GHL Received Chat URL: ${log.requestPayload.chatUrl}`);
        }
      }
      
      // Check if both CRO Bot and GHL were sent
      const hasCROLog = recentLogs.some(log => 
        (log.webhookUrl?.includes('cro') || log.webhookUrl?.includes('effortless')) && 
        log.status === 'sent'
      );
      
      const hasGHLLog = recentLogs.some(log => 
        (log.webhookUrl?.includes('gohighlevel') || log.webhookUrl?.includes('ghl')) &&
        (log.status === 'sent' || log.status === 'pending')
      );
      
      console.log('\n' + '=' .repeat(60));
      console.log('TEST RESULTS:');
      console.log('=' .repeat(60));
      console.log(`   CRO Bot Send: ${hasCROLog ? '✅ Success' : '❌ Failed'}`);
      console.log(`   GHL Forward: ${hasGHLLog ? '✅ Success' : '❌ Failed'}`);
      console.log(`   Overall: ${hasCROLog && hasGHLLog ? '✅ PASS - Both webhooks sent!' : '⚠️  PARTIAL - Check logs above'}`);
    }
    
  } else {
    console.log(`\n❌ CRO Bot button click failed!`);
    console.log(`   Error: ${result.error}`);
  }
}

// Run the test
testManualCROButton()
  .then(() => {
    console.log('\n✨ Test complete');
    process.exit(0);
  })
  .catch(error => {
    console.error('\n❌ Test error:', error);
    process.exit(1);
  });