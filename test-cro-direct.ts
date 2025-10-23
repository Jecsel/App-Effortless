#!/usr/bin/env tsx
// Direct test of CRO Bot webhook

import 'dotenv/config';

async function testDirectCROBot() {
  try {
    console.log('🚀 Testing CRO Bot Direct Send\n');
    
    // Check environment
    console.log('Environment Check:');
    console.log(`  CRO_BOT_WEBHOOK_URL: ${process.env.CRO_BOT_WEBHOOK_URL ? '✅ Configured' : '❌ Missing'}`);
    console.log(`  GHL_CRO_WEBHOOK_URL: ${process.env.GHL_CRO_WEBHOOK_URL ? '✅ Configured' : '❌ Missing'}`);
    console.log(`  AUTO_ANALYSIS_ENABLED: ${process.env.AUTO_ANALYSIS_ENABLED || 'true'}`);
    
    if (!process.env.CRO_BOT_WEBHOOK_URL) {
      console.error('\n❌ CRO_BOT_WEBHOOK_URL not configured');
      return;
    }
    
    // Create test payload
    const payload = {
      clientName: "Test Client",
      clientEmail: "test@example.com",
      clientMobile: "+61400123456",
      zoomTranscript: "Speaker 1: This is a test transcript for CRO Bot integration testing.",
      clientMeetingTitle: "Test Meeting",
      clientMeetingDate: new Date().toISOString()
    };
    
    console.log('\n📤 Sending test payload to CRO Bot...');
    console.log(`  URL: ${process.env.CRO_BOT_WEBHOOK_URL}`);
    
    const response = await fetch(process.env.CRO_BOT_WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });
    
    const responseText = await response.text();
    
    if (response.ok) {
      try {
        const data = JSON.parse(responseText);
        console.log('\n✅ CRO Bot responded successfully!');
        console.log(`  Status: ${response.status}`);
        console.log(`  Chat URL: ${data.chatUrl}`);
        console.log(`  Conversation ID: ${data.conversationId}`);
        
        // If we have a chat URL and GHL webhook is configured, test forwarding
        if (data.chatUrl && process.env.GHL_CRO_WEBHOOK_URL) {
          console.log('\n📤 Testing GHL webhook forwarding...');
          
          const ghlPayload = {
            url: data.chatUrl,
            token: `cro_test_${Date.now()}`,
            mode: 'cro_bot',
            expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
            full_name: payload.clientName,
            email: payload.clientEmail,
            phone: payload.clientMobile,
            platform: 'CRO_BOT',
            source: 'cro_bot_chat_created'
          };
          
          const ghlResponse = await fetch(process.env.GHL_CRO_WEBHOOK_URL, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(ghlPayload)
          });
          
          if (ghlResponse.ok) {
            console.log(`✅ GHL webhook sent successfully! Status: ${ghlResponse.status}`);
          } else {
            console.log(`⚠️  GHL webhook returned: ${ghlResponse.status} ${ghlResponse.statusText}`);
          }
        }
        
      } catch (e) {
        console.log('\n⚠️  Response received but not JSON:', responseText);
      }
    } else {
      console.error(`\n❌ CRO Bot request failed: ${response.status} ${response.statusText}`);
      console.error(`  Response: ${responseText}`);
    }
    
  } catch (error) {
    console.error('\n❌ Error:', error);
  }
}

// Run the test
testDirectCROBot().then(() => {
  console.log('\n✨ Test complete');
  process.exit(0);
});