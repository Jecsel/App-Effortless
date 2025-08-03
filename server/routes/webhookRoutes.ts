import { Router } from 'express';
import { db } from '../db';
import { meetings, ghlContacts, analysisShareLinks, salesAnalyses } from '../../shared/schema';
import { eq, and } from 'drizzle-orm';
import crypto from 'crypto';
import { AnalysisCacheService } from '../services/analysisCacheService';
import NotificationService from '../services/notificationService';
import { emailService } from '../services/emailService';

const router = Router();

// GoHighLevel webhook for opportunity status changes
router.post('/ghl/opportunity-status', async (req, res) => {
  try {
    console.log('🔔 Received GHL opportunity status webhook:', JSON.stringify(req.body, null, 2));
    
    const {
      type,
      locationId,
      objectId,
      objectType,
      eventType,
      object
    } = req.body;

    // Validate webhook payload
    if (!type || !objectId || objectType !== 'Opportunity') {
      return res.status(400).json({
        success: false,
        message: 'Invalid webhook payload - missing required fields or not an opportunity'
      });
    }

    // Check if this is a status change to "won"
    if (eventType !== 'OpportunityStatusUpdate' || !object?.status) {
      console.log('📋 Webhook not for status update or missing status, ignoring');
      return res.status(200).json({
        success: true,
        message: 'Webhook received but not a status update'
      });
    }

    const newStatus = object.status.toLowerCase();
    const pipelineStage = object.pipelineStage || '';
    
    console.log(`🎯 Opportunity ${objectId} status changed to: ${newStatus} in pipeline: ${pipelineStage}`);

    // Check if status is "won" or "closed won"
    if (!['won', 'closed won', 'closed-won'].includes(newStatus)) {
      console.log('📋 Status not "won", no action needed');
      return res.status(200).json({
        success: true,
        message: 'Status change received but not won status'
      });
    }

    // Find the contact associated with this opportunity
    const contactId = object.contactId || object.contact?.id;
    if (!contactId) {
      console.log('❌ No contact ID found in opportunity data');
      return res.status(400).json({
        success: false,
        message: 'No contact ID found in opportunity'
      });
    }

    // Find contact in our database by email address (more reliable than GHL contact ID)
    const contactEmail = object?.contact?.email;
    if (!contactEmail) {
      console.log(`❌ No contact email provided in webhook data`);
      return res.status(400).json({
        success: false,
        message: 'Contact email not provided in webhook'
      });
    }

    console.log(`🔍 Searching for contact with email: ${contactEmail}`);
    const contact = await db.select()
      .from(ghlContacts)
      .where(eq(ghlContacts.email, contactEmail))
      .limit(1);

    console.log(`📋 Database query result: found ${contact.length} contacts`);
    if (contact.length === 0) {
      // Try a more flexible search to help debug
      const allContacts = await db.select({ email: ghlContacts.email, firstName: ghlContacts.firstName })
        .from(ghlContacts)
        .limit(5);
      console.log(`📋 Sample contacts in database:`, allContacts);
      
      console.log(`❌ Contact ${contactEmail} not found in our database`);
      return res.status(404).json({
        success: false,
        message: 'Contact not found in database',
        debug: { 
          searchedEmail: contactEmail,
          sampleContacts: allContacts.map(c => c.email)
        }
      });
    }

    const dbContact = contact[0];
    console.log(`👤 Found contact: ${dbContact.firstName} ${dbContact.lastName} (${dbContact.email})`);

    // Find meetings associated with this contact (by email matching)
    const allMeetings = await db.select({
      id: meetings.id,
      title: meetings.title,
      startTime: meetings.startTime,
      participants: meetings.participants
    })
    .from(meetings);

    // Filter meetings by checking if contact email is in participants
    const contactMeetings = allMeetings.filter(meeting => {
      if (!dbContact.email || !meeting.participants) return false;
      
      return meeting.participants.some(participant => 
        participant.email && participant.email.toLowerCase() === dbContact.email!.toLowerCase()
      );
    });

    if (contactMeetings.length === 0) {
      console.log(`❌ No meetings found for contact ${dbContact.email}`);
      return res.status(404).json({
        success: false,
        message: 'No meetings found for this contact'
      });
    }

    console.log(`📅 Found ${contactMeetings.length} meetings for contact`);

    // Process each meeting to generate shared analysis links
    const results = [];
    for (const meeting of contactMeetings) {
      try {
        // Check if meeting has analysis
        const analysis = await db.select()
          .from(salesAnalyses)
          .where(eq(salesAnalyses.meetingId, meeting.id))
          .limit(1);

        if (analysis.length === 0) {
          console.log(`⚠️ No analysis found for meeting ${meeting.id}: ${meeting.title}`);
          results.push({
            meetingId: meeting.id,
            meetingTitle: meeting.title,
            success: false,
            message: 'No analysis found'
          });
          continue;
        }

        // Check if there's already a valid share link
        const existingLink = await db.select()
          .from(analysisShareLinks)
          .where(and(
            eq(analysisShareLinks.meetingId, meeting.id),
            eq(analysisShareLinks.isAccepted, false)
          ))
          .limit(1);

        let shareUrl = '';
        
        if (existingLink.length > 0) {
          // Use existing link
          shareUrl = `${req.protocol}://${req.get('host')}/share/${existingLink[0].shareToken}`;
          console.log(`🔗 Using existing share link for meeting ${meeting.id}`);
        } else {
          // Generate new share link
          const shareToken = crypto.randomBytes(32).toString('hex');
          const expiresAt = new Date();
          expiresAt.setDate(expiresAt.getDate() + 30); // 30 days expiry

          // Check for batch processing conflicts
          const conflictResult = await AnalysisCacheService.handleShareConflict(shareToken, meeting.id);

          await db.insert(analysisShareLinks).values({
            meetingId: meeting.id,
            shareToken,
            expiresAt,
            analysisStatus: conflictResult.conflict && conflictResult.action === 'queue_manual' ? 'pending' : 'pending'
          });

          shareUrl = `${req.protocol}://${req.get('host')}/share/${shareToken}`;
          console.log(`✨ Generated new share link for meeting ${meeting.id}`);
        }

        results.push({
          meetingId: meeting.id,
          meetingTitle: meeting.title,
          shareUrl,
          success: true,
          message: 'Share link generated successfully'
        });

        console.log(`📧 Share link ready for ${meeting.title}: ${shareUrl}`);

        // Send Mailtrap email notification
        try {
          const customerName = `${dbContact.firstName} ${dbContact.lastName}`.trim() || 'Customer';
          const customerEmail = dbContact.email;
          
          if (customerEmail) {
            console.log(`📧 Sending analysis complete email to ${customerEmail} using Mailtrap`);
            
            const emailSent = await emailService.sendEmailWithTemplate(
              'analysis_complete',
              customerEmail,
              {
                customerName,
                analysisUrl: shareUrl
              }
            );

            if (emailSent) {
              console.log(`✅ Analysis complete email sent successfully via Mailtrap to ${customerEmail}`);
            } else {
              console.log(`❌ Failed to send analysis complete email via Mailtrap to ${customerEmail}`);
            }
          } else {
            console.log(`⚠️ No email address found for contact, skipping Mailtrap notification`);
          }
        } catch (emailError) {
          console.error(`❌ Mailtrap email error for meeting ${meeting.id}:`, emailError);
          // Don't fail the webhook if email fails
        }

        // Send notification to client (existing system)
        try {
          const notificationResults = await NotificationService.sendShareLinkNotification({
            recipientEmail: dbContact.email || '',
            recipientName: `${dbContact.firstName} ${dbContact.lastName}`.trim(),
            shareUrl,
            meetingTitle: meeting.title,
            opportunityId: objectId,
            deliveryMethods: ['email', 'webhook']
          });

          const successfulNotifications = notificationResults.filter(r => r.success);
          console.log(`📬 Sent ${successfulNotifications.length}/${notificationResults.length} notifications successfully`);
          
        } catch (notificationError) {
          console.error(`⚠️ Failed to send notifications for meeting ${meeting.id}:`, notificationError);
          // Don't fail the webhook if notification fails
        }

      } catch (error) {
        console.error(`❌ Error processing meeting ${meeting.id}:`, error);
        results.push({
          meetingId: meeting.id,
          meetingTitle: meeting.title,
          success: false,
          message: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }

    // Log successful webhook processing
    console.log(`✅ Webhook processed successfully for contact ${dbContact.firstName} ${dbContact.lastName}`);
    console.log(`📊 Results: ${results.filter(r => r.success).length}/${results.length} share links generated`);

    res.status(200).json({
      success: true,
      message: 'Opportunity status webhook processed successfully',
      contact: {
        id: dbContact.id,
        name: `${dbContact.firstName} ${dbContact.lastName}`,
        email: dbContact.email
      },
      opportunity: {
        id: objectId,
        status: newStatus,
        pipelineStage
      },
      results
    });

  } catch (error) {
    console.error('❌ Error processing GHL opportunity webhook:', error);
    res.status(500).json({
      success: false,
      message: 'Webhook processing failed',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Test endpoint for webhook configuration
router.get('/ghl/test', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'GHL webhook endpoint is working',
    timestamp: new Date().toISOString()
  });
});

// Webhook verification endpoint (for GHL webhook setup)
router.get('/ghl/opportunity-status', (req, res) => {
  const challenge = req.query.challenge;
  if (challenge) {
    console.log('🔍 GHL webhook verification requested');
    res.status(200).send(challenge);
  } else {
    res.status(200).json({
      success: true,
      message: 'GHL opportunity status webhook endpoint',
      methods: ['POST']
    });
  }
});

// Test endpoint to simulate GHL opportunity status change webhook
router.post('/ghl/test-opportunity-status', async (req, res) => {
  try {
    console.log('🧪 Test webhook endpoint called');
    
    const { contactEmail, contactFirstName, contactLastName, opportunityId, status = 'won' } = req.body;

    if (!contactEmail || !contactFirstName || !contactLastName) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: contactEmail, contactFirstName, contactLastName'
      });
    }

    // Create test webhook payload that matches GHL format
    const testWebhookPayload = {
      type: 'OpportunityUpdate',
      locationId: 'test-location-id',
      objectId: opportunityId || 'test-opportunity-123',
      objectType: 'Opportunity',
      eventType: 'OpportunityStatusUpdate',
      object: {
        id: opportunityId || 'test-opportunity-123',
        status: status,
        pipelineStage: 'Closed Won',
        contactId: 'test-contact-456',
        contact: {
          id: 'test-contact-456',
          email: contactEmail,
          firstName: contactFirstName,
          lastName: contactLastName
        }
      }
    };

    console.log('🔄 Simulating GHL webhook with payload:', JSON.stringify(testWebhookPayload, null, 2));

    // Return test payload info and instructions for manual testing
    res.status(200).json({
      success: true,
      message: 'Test webhook payload generated successfully',
      testPayload: testWebhookPayload,
      instructions: [
        'Use this payload to test the main webhook endpoint manually',
        `POST ${req.protocol}://${req.get('host')}/api/webhooks/ghl/opportunity-status`,
        'Send the testPayload as the request body'
      ],
      manualTestCommand: `curl -X POST "${req.protocol}://${req.get('host')}/api/webhooks/ghl/opportunity-status" -H "Content-Type: application/json" -d '${JSON.stringify(testWebhookPayload)}'`
    });

    console.log('🔄 Test webhook payload generated. Use the returned curl command to test the actual webhook.');

  } catch (error) {
    console.error('❌ Error in test webhook endpoint:', error);
    res.status(500).json({
      success: false,
      message: 'Test webhook failed',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Endpoint to test notification service
router.post('/test-notification', async (req, res) => {
  try {
    const { email, name } = req.body;
    
    if (!email || !name) {
      return res.status(400).json({
        success: false,
        message: 'Email and name are required'
      });
    }

    console.log(`🧪 Testing notification service for ${name} (${email})`);
    
    const results = await NotificationService.testNotification(email, name);
    
    res.status(200).json({
      success: true,
      message: 'Notification test completed',
      results,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('❌ Error testing notifications:', error);
    res.status(500).json({
      success: false,
      message: 'Notification test failed',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Configuration and setup guide endpoint
router.get('/setup-guide', (req, res) => {
  const setupGuide = {
    title: 'GoHighLevel Webhook Setup Guide',
    description: 'Configure GHL to automatically send shared analysis links when opportunities are won',
    steps: [
      {
        step: 1,
        title: 'Access GHL Settings',
        description: 'In GoHighLevel, navigate to Settings > Integrations > Webhooks'
      },
      {
        step: 2,
        title: 'Create New Webhook',
        description: 'Click "Add Webhook" and configure the following:'
      },
      {
        step: 3,
        title: 'Configure Webhook URL',
        description: `Set the webhook URL to: ${req.protocol}://${req.get('host')}/api/webhooks/ghl/opportunity-status`
      },
      {
        step: 4,
        title: 'Select Events',
        description: 'Enable "Opportunity Status Update" or "Opportunity Update" events'
      },
      {
        step: 5,
        title: 'Test Configuration',
        description: `Use the test endpoint: POST ${req.protocol}://${req.get('host')}/api/webhooks/ghl/test-opportunity-status`
      }
    ],
    testEndpoints: {
      webhook: `/api/webhooks/ghl/opportunity-status`,
      test: `/api/webhooks/ghl/test-opportunity-status`,
      notification: `/api/webhooks/test-notification`,
      verification: `/api/webhooks/ghl/opportunity-status?challenge=test`
    },
    samplePayload: {
      type: 'OpportunityUpdate',
      locationId: 'your-location-id',
      objectId: 'opportunity-123',
      objectType: 'Opportunity',
      eventType: 'OpportunityStatusUpdate',
      object: {
        id: 'opportunity-123',
        status: 'won',
        pipelineStage: 'Closed Won',
        contactId: 'contact-456',
        contact: {
          id: 'contact-456',
          email: 'client@example.com',
          firstName: 'John',
          lastName: 'Doe'
        }
      }
    }
  };

  res.status(200).json(setupGuide);
});

export default router;