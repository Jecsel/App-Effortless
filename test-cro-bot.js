// Test script to trigger CRO Bot for meeting 4283
import { db } from './dist/server/db.js';
import { meetings, transcripts, webhookLogs, users } from './dist/shared/schema.js';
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
      const testTranscript = {
        content: [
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
        ],
        duration: 2700, // 45 minutes
        totalWords: 100
      };
      
      // Insert test transcript
      const [newTranscript] = await db
        .insert(transcripts)
        .values({
          meeting_id: 4283,
          content: testTranscript
        })
        .returning();
      
      // Update meeting with transcript ID
      await db
        .update(meetings)
        .set({ transcript_id: newTranscript.id })
        .where(eq(meetings.id, 4283));
      
      console.log(`✅ Test transcript created with ID: ${newTranscript.id}`);
    }
    
    // Now trigger the CRO Bot webhook
    console.log('\n🤖 Sending transcript to CRO Bot webhook...');
    const croWebhookUrl = process.env.CRO_BOT_WEBHOOK_URL || 'https://effortless-cro.replit.app/api/conversations';
    
    // Get the transcript content
    const meetingWithTranscript = await db
      .select({
        meeting: meetings,
        transcript: transcripts
      })
      .from(meetings)
      .leftJoin(transcripts, eq(meetings.transcript_id, transcripts.id))
      .where(eq(meetings.id, 4283))
      .limit(1);
    
    const transcriptData = meetingWithTranscript[0].transcript;
    
    // Prepare CRO Bot payload
    const payload = {
      meeting_id: 4283,
      meeting_title: meeting[0].title,
      participant_name: "Dianne Trinh",
      transcript: transcriptData.content,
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
    console.log('   Participant:', payload.participant_name);
    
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
      }
      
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