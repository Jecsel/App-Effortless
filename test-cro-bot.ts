// Test script to trigger CRO Bot for meeting 4283
import { db } from './server/db';
import { meetings, transcripts, webhookLogs } from './shared/schema';
import { eq } from 'drizzle-orm';

async function testCROBot() {
  console.log('🔍 Testing CRO Bot integration for meeting 4283 (Dianne Trinh)');
  
  try {
    // Get meeting details
    const meeting = await db
      .select()
      .from(meetings)
      .where(eq(meetings.id, 4283))
      .limit(1);
    
    if (!meeting[0]) {
      console.error('Meeting 4283 not found');
      return;
    }
    
    console.log(`📅 Found meeting: ${meeting[0].title}`);
    console.log(`   Zoom ID: ${meeting[0].zoom_meeting_id}`);
    console.log(`   Status: ${meeting[0].status}`);
    console.log(`   Has transcript: ${meeting[0].transcript_id ? 'Yes' : 'No'}`);
    
    // Since the meeting doesn't have a transcript, we'll create a dummy one for testing
    if (!meeting[0].transcript_id) {
      console.log('\n📝 Creating test transcript for CRO Bot...');
      
      // Create a simple test transcript
      const testTranscriptContent = [
        {
          speaker: "Dianne Trinh",
          timestamp: "00:00:10",
          text: "Hi, I'm Dianne Trinh and I'm interested in the TradieVA services."
        },
        {
          speaker: "Host",
          timestamp: "00:00:20",
          text: "Great to meet you Dianne! Let's talk about how TradieVA can help your business."
        },
        {
          speaker: "Dianne Trinh",
          timestamp: "00:00:30",
          text: "I run a landscaping business and I need help with admin tasks and customer management."
        },
        {
          speaker: "Host",
          timestamp: "00:00:45",
          text: "That's perfect. Our VAs specialize in helping trade businesses with exactly those types of tasks."
        }
      ];
      
      const testTranscript = {
        content: testTranscriptContent,
        duration: 2700, // 45 minutes
        totalWords: 100
      };
      
      // Generate raw text from transcript content
      const rawText = testTranscriptContent.map(t => `[${t.timestamp}] ${t.speaker}: ${t.text}`).join('\n');
      
      // Insert test transcript
      const [newTranscript] = await db
        .insert(transcripts)
        .values({
          meetingId: 4283,  // Use camelCase field name
          content: testTranscript,
          rawText: rawText
        })
        .returning();
      
      // Update meeting with transcript ID
      await db
        .update(meetings)
        .set({ transcriptId: newTranscript.id })
        .where(eq(meetings.id, 4283));
      
      console.log(`✅ Test transcript created with ID: ${newTranscript.id}`);
    }
    
    // Now trigger the CRO Bot webhook
    console.log('\n🤖 Sending transcript to CRO Bot webhook...');
    const croWebhookUrl = process.env.CRO_BOT_WEBHOOK_URL || 'https://effortless-cro.replit.app/api/conversations';
    
    // Get the transcript content
    const updatedMeeting = await db
      .select()
      .from(meetings)
      .where(eq(meetings.id, 4283))
      .limit(1);
    
    const transcriptData = await db
      .select()
      .from(transcripts)
      .where(eq(transcripts.meetingId, 4283))
      .limit(1);
    
    if (!transcriptData || !transcriptData[0]) {
      console.error('No transcript data found after creation');
      return;
    }
    
    // Prepare CRO Bot payload with required fields
    const payload = {
      clientName: "Dianne Trinh",
      clientEmail: "dianne@example.com",  // Test email
      clientMobile: "+61400000000",  // Test phone
      zoomTranscript: JSON.stringify(transcriptData[0].content),  // Convert to string
      meeting_id: 4283,
      meeting_title: meeting[0].title,
      metadata: {
        zoom_meeting_id: meeting[0].zoom_meeting_id,
        start_time: meeting[0].start_time,
        duration: meeting[0].duration,
        source: 'EVA_TEST'
      }
    };
    
    console.log('\n📤 Sending payload to CRO Bot...');
    console.log('   URL:', croWebhookUrl);
    console.log('   Meeting:', payload.meeting_title);
    console.log('   Client:', payload.clientName);
    
    // Send to CRO Bot
    const response = await fetch(croWebhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    
    const result = await response.json();
    
    if (response.ok && result.chatUrl) {
      console.log(`\n✅ CRO Bot webhook sent successfully!`);
      console.log(`   Chat URL: ${result.chatUrl}`);
      
      // Log the webhook send
      await db.insert(webhookLogs).values({
        meetingId: 4283,
        webhookUrl: croWebhookUrl,
        status: 'sent',
        requestPayload: payload,
        responseStatus: response.status,
        responseData: result,
        error: null,
        retryCount: 0,
        sentAt: new Date()
      });
      
      // Update meeting with CRO Bot chat URL
      await db
        .update(meetings)
        .set({ croBotChatUrl: result.chatUrl })
        .where(eq(meetings.id, 4283));
      
      // Now forward to GoHighLevel if configured
      const ghlWebhookUrl = process.env.GHL_CRO_WEBHOOK_URL;
      if (ghlWebhookUrl) {
        console.log('\n📤 Forwarding CRO Bot URL to GoHighLevel...');
        console.log('   URL:', ghlWebhookUrl);
        
        const ghlPayload = {
          type: 'cro_bot_chat_created',
          meeting_id: 4283,
          meeting_title: meeting[0].title,
          participant_name: "Dianne Trinh",
          chat_url: result.chatUrl,
          created_at: new Date().toISOString()
        };
        
        const ghlResponse = await fetch(ghlWebhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(ghlPayload)
        });
        
        if (ghlResponse.ok) {
          console.log('✅ GoHighLevel webhook sent successfully!');
          
          // Log GHL webhook
          await db.insert(webhookLogs).values({
            meetingId: 4283,
            webhookUrl: ghlWebhookUrl,
            status: 'sent',
            requestPayload: ghlPayload,
            responseStatus: ghlResponse.status,
            responseData: { platform: 'GHL_CRO_BOT', chatUrl: result.chatUrl },
            error: null,
            retryCount: 0,
            sentAt: new Date()
          });
        } else {
          console.error(`❌ GoHighLevel webhook failed: ${ghlResponse.status}`);
        }
      } else {
        console.log('ℹ️ GHL_CRO_WEBHOOK_URL not configured, skipping GoHighLevel forward');
      }
      
      console.log('\n🎉 Test complete! CRO Bot integration is working.');
      console.log(`   You can view the chat at: ${result.chatUrl}`);
      
    } else {
      console.error(`❌ CRO Bot webhook failed:`, result.error || result);
    }
    
  } catch (error) {
    console.error('❌ Error testing CRO Bot:', error);
  } finally {
    process.exit(0);
  }
}

// Run the test
testCROBot();