import { Router } from 'express';
import { db } from '../db';
import { analysisShareLinks, salesAnalyses, meetings, meetingClientLinks, ghlContacts, transcripts, analyses, sharedAnalysisWorkflowSubmissions } from '../../shared/schema';
import { eq, and, gt, desc, lt, sql } from 'drizzle-orm';
import crypto from 'crypto';
import { AnalysisCacheService } from '../services/analysisCacheService';
import { clickSendService } from '../services/clickSendSmsService';
import { emailService } from '../services/emailService';
import { ghlService } from '../services/ghlService';

const router = Router();

// Generate a shareable magic link for analysis
router.post('/meetings/:meetingId/share', async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    const { expiresInDays = 40, mode = 'standard' } = req.body;

    // Check if meeting has either a traditional sales analysis OR a shared analysis workflow
    const [salesAnalysis, sharedAnalysis] = await Promise.all([
      // Check for traditional sales analysis
      db.select()
        .from(salesAnalyses)
        .where(eq(salesAnalyses.meetingId, meetingId))
        .limit(1),
      // Check for shared analysis workflow
      db.select()
        .from(analysisShareLinks)
        .where(eq(analysisShareLinks.meetingId, meetingId))
        .limit(1)
    ]);

    // Meeting must have at least one type of analysis to create a share link
    if (salesAnalysis.length === 0 && sharedAnalysis.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No analysis found for this meeting'
      });
    }

    // Check if there's an existing valid share link that hasn't been accepted
    const existingLink = await db.select()
      .from(analysisShareLinks)
      .where(and(
        eq(analysisShareLinks.meetingId, meetingId),
        gt(analysisShareLinks.expiresAt, new Date()),
        eq(analysisShareLinks.isAccepted, false)
      ))
      .limit(1);

    if (existingLink.length > 0) {
      // Check for batch processing conflicts with existing link
      const conflictResult = await AnalysisCacheService.handleShareConflict(
        existingLink[0].shareToken, 
        meetingId
      );

      // Determine URL based on mode
      const shareUrl = mode === 'typeform' 
        ? `${req.protocol}://${req.get('host')}/share/typeform/${existingLink[0].shareToken}`
        : `${req.protocol}://${req.get('host')}/share/${existingLink[0].shareToken}`;
      
      return res.json({
        success: true,
        shareUrl,
        expiresAt: existingLink[0].expiresAt,
        isExisting: true,  // Indicate this is an existing link
        conflict: conflictResult.conflict,
        conflictInfo: conflictResult.conflict ? {
          action: conflictResult.action,
          message: conflictResult.message,
          estimatedWaitTime: conflictResult.estimatedWaitTime
        } : null
      });
    }

    // Generate new share token with mode prefix for typeform
    const tokenPrefix = mode === 'typeform' ? 'tf_' : '';
    const shareToken = tokenPrefix + crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + expiresInDays);

    // Check for batch processing conflicts with new token
    const conflictResult = await AnalysisCacheService.handleShareConflict(shareToken, meetingId);

    await db.insert(analysisShareLinks).values({
      meetingId,
      shareToken,
      expiresAt,
      analysisStatus: conflictResult.conflict && conflictResult.action === 'queue_manual' ? 'pending' : 'pending'
    });

    // Create appropriate URL based on mode
    const shareUrl = mode === 'typeform' 
      ? `${req.protocol}://${req.get('host')}/share/typeform/${shareToken}`
      : `${req.protocol}://${req.get('host')}/share/${shareToken}`;

    res.json({
      success: true,
      shareUrl,
      expiresAt,
      isExisting: false,  // Indicate this is a new link
      conflict: conflictResult.conflict,
      conflictInfo: conflictResult.conflict ? {
        action: conflictResult.action,
        message: conflictResult.message,
        estimatedWaitTime: conflictResult.estimatedWaitTime
      } : null
    });
  } catch (error) {
    console.error('Error creating share link:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create share link'
    });
  }
});

// Get current domain information
router.get('/current-domain', async (req, res) => {
  try {
    const detectedDomain = {
      // What the Express request detects
      requestProtocol: req.protocol,
      requestHost: req.get('host'),
      requestHostname: req.hostname,
      requestHeaders: {
        host: req.headers.host,
        'x-forwarded-host': req.headers['x-forwarded-host'],
        'x-forwarded-proto': req.headers['x-forwarded-proto'],
        origin: req.headers.origin,
        referer: req.headers.referer
      },
      
      // Environment variables
      environment: {
        FRONTEND_URL: process.env.FRONTEND_URL || 'not set',
        BASE_URL: process.env.BASE_URL || 'not set', 
        APP_URL: process.env.APP_URL || 'not set',
        REPLIT_DEV_DOMAIN: process.env.REPLIT_DEV_DOMAIN || 'not set',
        REPLIT_DOMAINS: process.env.REPLIT_DOMAINS || 'not set',
        AUTH0_PROD_CALLBACK_URL: process.env.AUTH0_PROD_CALLBACK_URL || 'not set'
      },
      
      // What would be used for share URLs
      standardShareUrl: `${req.protocol}://${req.get('host')}/share/{shareToken}`,
      typeformShareUrl: `${req.protocol}://${req.get('host')}/share/typeform/{shareToken}`,
      
      // Alternative constructions if FRONTEND_URL was set
      withFrontendUrl: process.env.FRONTEND_URL 
        ? `${process.env.FRONTEND_URL}/share/{shareToken}` 
        : 'FRONTEND_URL not configured',
        
      // Production vs Development detection
      isProduction: req.get('host')?.includes('effortlessva.ai') || false,
      isDevelopment: req.get('host')?.includes('replit.dev') || req.get('host')?.includes('localhost') || false,
      
      // Recommended domain
      recommendedDomain: req.get('host')?.includes('effortlessva.ai') 
        ? 'https://app.effortlessva.ai' 
        : `${req.protocol}://${req.get('host')}`
    };

    res.json({
      success: true,
      message: 'Domain detection successful',
      currentDomain: `${req.protocol}://${req.get('host')}`,
      domainDetails: detectedDomain
    });
  } catch (error) {
    console.error('Error detecting domain:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to detect domain',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Test SMS endpoint
router.post('/test-sms', async (req, res) => {
  try {
    const { phoneNumber, message } = req.body;

    if (!phoneNumber || !message) {
      return res.status(400).json({
        success: false,
        message: 'Phone number and message are required'
      });
    }

    // Check if ClickSend is configured
    if (!clickSendService.isInitialized()) {
      return res.status(503).json({
        success: false,
        message: 'SMS service is not configured. Please add ClickSend credentials.'
      });
    }

    // Send test SMS
    const smsResult = await clickSendService.sendSms({
      to: phoneNumber,
      body: message
    });

    if (!smsResult.success) {
      return res.status(500).json({
        success: false,
        message: smsResult.error || 'Failed to send SMS'
      });
    }

    res.json({
      success: true,
      message: 'Test SMS sent successfully',
      messageId: smsResult.messageId,
      to: phoneNumber
    });
  } catch (error) {
    console.error('Error sending test SMS:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send test SMS'
    });
  }
});

// Send analysis link via SMS
router.post('/meetings/:meetingId/share-sms', async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    const { phoneNumber, expiresInDays = 40, mode = 'typeform' } = req.body;
    
    console.log('📱 [SMS Debug Server] SMS request received:', {
      meetingId,
      phoneNumber,
      mode,
      expiresInDays,
      timestamp: new Date().toISOString()
    });

    if (!phoneNumber) {
      return res.status(400).json({
        success: false,
        message: 'Phone number is required'
      });
    }

    // Check if ClickSend is configured
    if (!clickSendService.isInitialized()) {
      return res.status(503).json({
        success: false,
        message: 'SMS service is not configured. Please add ClickSend credentials.'
      });
    }

    // Get meeting details
    console.log('🔍 [SMS Debug Server] Fetching meeting details...');
    const [meeting] = await db.select()
      .from(meetings)
      .where(eq(meetings.id, meetingId))
      .limit(1);
    
    console.log('ℹ️ [SMS Debug Server] Meeting found:', {
      found: !!meeting,
      title: meeting?.title,
      meetingId: meeting?.id
    });

    if (!meeting) {
      return res.status(404).json({
        success: false,
        message: 'Meeting not found'
      });
    }

    // Check if meeting has analysis
    console.log('🔍 [SMS Debug Server] Checking for analysis data...');
    const [salesAnalysis, sharedAnalysis] = await Promise.all([
      db.select()
        .from(salesAnalyses)
        .where(eq(salesAnalyses.meetingId, meetingId))
        .limit(1),
      db.select()
        .from(analysisShareLinks)
        .where(eq(analysisShareLinks.meetingId, meetingId))
        .limit(1)
    ]);
    
    console.log('📊 [SMS Debug Server] Analysis check:', {
      hasSalesAnalysis: salesAnalysis.length > 0,
      salesAnalysisId: salesAnalysis[0]?.id,
      hasSharedAnalysis: sharedAnalysis.length > 0,
      sharedAnalysisToken: sharedAnalysis[0]?.shareToken
    });

    if (salesAnalysis.length === 0 && sharedAnalysis.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No analysis found for this meeting'
      });
    }

    // Check for existing valid share link
    console.log('🔗 [SMS Debug Server] Checking for existing share link...');
    const existingLink = await db.select()
      .from(analysisShareLinks)
      .where(and(
        eq(analysisShareLinks.meetingId, meetingId),
        gt(analysisShareLinks.expiresAt, new Date()),
        eq(analysisShareLinks.isAccepted, false)
      ))
      .limit(1);
    
    console.log('🔍 [SMS Debug Server] Existing link check:', {
      found: existingLink.length > 0,
      token: existingLink[0]?.shareToken,
      expiresAt: existingLink[0]?.expiresAt
    });

    let shareToken;
    let shareUrl;
    let expiresAt;

    if (existingLink.length > 0) {
      // Use existing link
      console.log('♾️ [SMS Debug Server] Using existing share link');
      shareToken = existingLink[0].shareToken;
      expiresAt = existingLink[0].expiresAt;
      shareUrl = mode === 'typeform'
        ? `${req.protocol}://${req.get('host')}/share/typeform/${shareToken}`
        : `${req.protocol}://${req.get('host')}/share/${shareToken}`;
    } else {
      // Create new share link
      console.log('🆕 [SMS Debug Server] Creating new share link...');
      const tokenPrefix = mode === 'typeform' ? 'tf_' : '';
      shareToken = tokenPrefix + crypto.randomBytes(32).toString('hex');
      expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + expiresInDays);

      await db.insert(analysisShareLinks).values({
        meetingId,
        shareToken,
        expiresAt,
        analysisStatus: 'pending'
      });

      shareUrl = mode === 'typeform'
        ? `${req.protocol}://${req.get('host')}/share/typeform/${shareToken}`
        : `${req.protocol}://${req.get('host')}/share/${shareToken}`;
        
      console.log('✅ [SMS Debug Server] New share link created:', {
        token: shareToken,
        mode,
        expiresAt: expiresAt.toISOString(),
        shareUrl
      });
    }

    // Send SMS
    console.log('📨 [SMS Debug Server] Sending SMS via ClickSend:', {
      to: phoneNumber,
      shareUrl,
      meetingTitle: meeting.title
    });
    
    const smsResult = await clickSendService.sendAnalysisLink(
      phoneNumber,
      shareUrl,
      meeting.title
    );
    
    console.log('📥 [SMS Debug Server] ClickSend response:', {
      success: smsResult.success,
      messageId: smsResult.messageId,
      error: smsResult.error
    });

    if (!smsResult.success) {
      return res.status(500).json({
        success: false,
        message: smsResult.error || 'Failed to send SMS'
      });
    }

    console.log('✅ [SMS Debug Server] SMS successfully sent, preparing response');
    res.json({
      success: true,
      message: 'Analysis link sent successfully via SMS',
      shareUrl,
      expiresAt,
      messageId: smsResult.messageId
    });
  } catch (error) {
    console.error('❌ [SMS Debug Server] Error sending share link via SMS:', error);
    console.error('[SMS Debug Server] Error stack:', error instanceof Error ? error.stack : undefined);
    res.status(500).json({
      success: false,
      message: 'Failed to send share link via SMS'
    });
  }
});

// Send analysis link via Email
router.post('/meetings/:meetingId/share-email', async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    const { emailAddress, expiresInDays = 40, mode = 'typeform' } = req.body;
    
    console.log('📧 [Email Debug Server] Email request received:', {
      meetingId,
      emailAddress,
      mode,
      expiresInDays,
      timestamp: new Date().toISOString()
    });

    if (!emailAddress) {
      return res.status(400).json({
        success: false,
        message: 'Email address is required'
      });
    }

    // Get meeting details
    console.log('🔍 [Email Debug Server] Fetching meeting details...');
    const [meeting] = await db.select()
      .from(meetings)
      .where(eq(meetings.id, meetingId))
      .limit(1);
    
    console.log('ℹ️ [Email Debug Server] Meeting found:', {
      found: !!meeting,
      title: meeting?.title,
      meetingId: meeting?.id
    });

    if (!meeting) {
      return res.status(404).json({
        success: false,
        message: 'Meeting not found'
      });
    }

    // Check if meeting has analysis
    console.log('🔍 [Email Debug Server] Checking for analysis data...');
    const [salesAnalysis, sharedAnalysis] = await Promise.all([
      db.select()
        .from(salesAnalyses)
        .where(eq(salesAnalyses.meetingId, meetingId))
        .limit(1),
      db.select()
        .from(analysisShareLinks)
        .where(eq(analysisShareLinks.meetingId, meetingId))
        .limit(1)
    ]);
    
    console.log('📊 [Email Debug Server] Analysis check:', {
      hasSalesAnalysis: salesAnalysis.length > 0,
      salesAnalysisId: salesAnalysis[0]?.id,
      hasSharedAnalysis: sharedAnalysis.length > 0,
      sharedAnalysisToken: sharedAnalysis[0]?.shareToken
    });

    if (salesAnalysis.length === 0 && sharedAnalysis.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No analysis found for this meeting'
      });
    }

    // Check for existing valid share link
    console.log('🔗 [Email Debug Server] Checking for existing share link...');
    const existingLink = await db.select()
      .from(analysisShareLinks)
      .where(and(
        eq(analysisShareLinks.meetingId, meetingId),
        gt(analysisShareLinks.expiresAt, new Date()),
        eq(analysisShareLinks.isAccepted, false)
      ))
      .limit(1);
    
    console.log('🔍 [Email Debug Server] Existing link check:', {
      found: existingLink.length > 0,
      token: existingLink[0]?.shareToken,
      expiresAt: existingLink[0]?.expiresAt
    });

    let shareToken;
    let shareUrl;
    let expiresAt;

    if (existingLink.length > 0) {
      // Use existing link
      console.log('♾️ [Email Debug Server] Using existing share link');
      shareToken = existingLink[0].shareToken;
      expiresAt = existingLink[0].expiresAt;
      shareUrl = mode === 'typeform'
        ? `${req.protocol}://${req.get('host')}/share/typeform/${shareToken}`
        : `${req.protocol}://${req.get('host')}/share/${shareToken}`;
    } else {
      // Create new share link
      console.log('🆕 [Email Debug Server] Creating new share link...');
      const tokenPrefix = mode === 'typeform' ? 'tf_' : '';
      shareToken = tokenPrefix + crypto.randomBytes(32).toString('hex');
      expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + expiresInDays);

      await db.insert(analysisShareLinks).values({
        meetingId,
        shareToken,
        expiresAt,
        analysisStatus: 'pending'
      });

      shareUrl = mode === 'typeform'
        ? `${req.protocol}://${req.get('host')}/share/typeform/${shareToken}`
        : `${req.protocol}://${req.get('host')}/share/${shareToken}`;
        
      console.log('✅ [Email Debug Server] New share link created:', {
        token: shareToken,
        mode,
        expiresAt: expiresAt.toISOString(),
        shareUrl
      });
    }

    // Send Email
    console.log('📨 [Email Debug Server] Sending email via Email Service:', {
      to: emailAddress,
      shareUrl,
      meetingTitle: meeting.title
    });
    
    // Prepare email content
    const emailHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h2 style="color: #333;">Your EVA Analysis is Ready</h2>
        <p style="color: #666; line-height: 1.6;">
          Hi there,
        </p>
        <p style="color: #666; line-height: 1.6;">
          The analysis for your meeting "<strong>${meeting.title}</strong>" is ready for review.
        </p>
        <div style="margin: 30px 0; text-align: center;">
          <a href="${shareUrl}" 
             style="display: inline-block; padding: 12px 30px; background-color: #3b82f6; color: white; text-decoration: none; border-radius: 6px; font-weight: bold;">
            View Analysis
          </a>
        </div>
        <p style="color: #999; font-size: 14px; line-height: 1.6;">
          This link will expire on ${expiresAt ? new Date(expiresAt).toLocaleDateString() : 'Never'}.
        </p>
        <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
        <p style="color: #999; font-size: 12px;">
          This email was sent from EVA Platform. If you didn't request this analysis, please ignore this email.
        </p>
      </div>
    `;
    
    const emailText = `
      Your EVA Analysis is Ready
      
      Hi there,
      
      The analysis for your meeting "${meeting.title}" is ready for review.
      
      View your analysis here: ${shareUrl}
      
      This link will expire on ${expiresAt ? new Date(expiresAt).toLocaleDateString() : 'Never'}.
      
      ---
      This email was sent from EVA Platform.
    `;
    
    const emailResult = await emailService.sendEmail({
      to: emailAddress,
      subject: `Analysis Ready: ${meeting.title}`,
      html: emailHtml,
      text: emailText,
      category: 'analysis-share'
    });
    
    console.log('📥 [Email Debug Server] Email service response:', {
      success: emailResult,
      to: emailAddress
    });

    if (!emailResult) {
      return res.status(500).json({
        success: false,
        message: 'Failed to send email'
      });
    }

    console.log('✅ [Email Debug Server] Email successfully sent, preparing response');
    res.json({
      success: true,
      message: 'Analysis link sent successfully via email',
      shareUrl,
      expiresAt,
      to: emailAddress
    });
  } catch (error) {
    console.error('❌ [Email Debug Server] Error sending share link via email:', error);
    console.error('[Email Debug Server] Error stack:', error instanceof Error ? error.stack : undefined);
    res.status(500).json({
      success: false,
      message: 'Failed to send share link via email'
    });
  }
});

// Update GHL contact with analysis link
router.post('/meetings/:meetingId/update-ghl', async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    const { mode = 'typeform', expiresInDays = 40 } = req.body;
    
    console.log('🔗 [GHL Update] Request received:', {
      meetingId,
      mode,
      timestamp: new Date().toISOString()
    });

    // Get meeting details
    const [meeting] = await db.select()
      .from(meetings)
      .where(eq(meetings.id, meetingId))
      .limit(1);
    
    if (!meeting) {
      return res.status(404).json({
        success: false,
        message: 'Meeting not found'
      });
    }

    // Extract client name from meeting title
    // Common patterns: 
    // "TradieVA Strategy Session - John Smith"
    // "TradieVA Strategy Session (Type) - Jane Doe"
    // "Meeting with Bob Johnson"  
    // "Jessa Artacho TradieVA interview"
    // "Michael Spencer TradieVA Interview"
    console.log('📝 [GHL Update] Extracting client name from title:', meeting.title);
    
    let clientName = null;
    const titleParts = meeting.title.split(' - ');
    if (titleParts.length > 1) {
      // Take everything after the last hyphen
      clientName = titleParts[titleParts.length - 1].trim();
    } else if (meeting.title.toLowerCase().includes('with ')) {
      // Handle "Meeting with X" pattern
      const withIndex = meeting.title.toLowerCase().indexOf('with ');
      clientName = meeting.title.substring(withIndex + 5).trim();
    } else if (meeting.title.toLowerCase().includes('tradieva')) {
      // Handle "Client Name TradieVA interview" pattern
      const tradieIndex = meeting.title.toLowerCase().indexOf('tradieva');
      clientName = meeting.title.substring(0, tradieIndex).trim();
    }
    
    if (!clientName) {
      console.log('⚠️ [GHL Update] Could not extract client name from title');
      return res.status(400).json({
        success: false,
        message: 'Could not identify client from meeting title. Title should contain client name before "TradieVA", after " - " or after "with"'
      });
    }
    
    console.log('👤 [GHL Update] Extracted client name:', clientName);

    // Check for existing valid share link or create new one
    console.log('🔗 [GHL Update] Checking for existing share link...');
    const existingLink = await db.select()
      .from(analysisShareLinks)
      .where(and(
        eq(analysisShareLinks.meetingId, meetingId),
        gt(analysisShareLinks.expiresAt, new Date()),
        eq(analysisShareLinks.isAccepted, false)
      ))
      .limit(1);
    
    let shareToken;
    let shareUrl;
    let expiresAt;

    if (existingLink.length > 0) {
      // Use existing link
      console.log('♾️ [GHL Update] Using existing share link');
      shareToken = existingLink[0].shareToken;
      expiresAt = existingLink[0].expiresAt;
      shareUrl = mode === 'typeform'
        ? `${req.protocol}://${req.get('host')}/share/typeform/${shareToken}`
        : `${req.protocol}://${req.get('host')}/share/${shareToken}`;
    } else {
      // Create new share link
      console.log('🆕 [GHL Update] Creating new share link...');
      const tokenPrefix = mode === 'typeform' ? 'tf_' : '';
      shareToken = tokenPrefix + crypto.randomBytes(32).toString('hex');
      expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + expiresInDays);

      await db.insert(analysisShareLinks).values({
        meetingId,
        shareToken,
        expiresAt,
        analysisStatus: 'pending'
      });

      shareUrl = mode === 'typeform'
        ? `${req.protocol}://${req.get('host')}/share/typeform/${shareToken}`
        : `${req.protocol}://${req.get('host')}/share/${shareToken}`;
    }

    // Parse contact name  
    const nameParts = clientName.split(' ');
    const firstName = nameParts[0] || '';
    const lastName = nameParts.slice(1).join(' ') || '';
    const contactFullName = clientName;

    // Try to get contact email and phone from meeting participants or GHL contacts
    let contactEmail = null;
    let contactNumber = null;
    let contactId = null;
    
    console.log('🔍 [GHL Update] Looking for contact data for:', clientName);
    
    // Enhanced contact lookup - try multiple search strategies
    try {
      // Strategy 1: Search by exact name match (first + last)
      let ghlContact = await db.select()
        .from(ghlContacts)
        .where(sql`
          LOWER(CONCAT(${ghlContacts.firstName}, ' ', ${ghlContacts.lastName})) = LOWER(${clientName})
          OR LOWER(CONCAT(${ghlContacts.lastName}, ' ', ${ghlContacts.firstName})) = LOWER(${clientName})
        `)
        .limit(1);
      
      // Strategy 2: If no exact match, try partial matching on first and last name
      if (ghlContact.length === 0 && firstName && lastName) {
        console.log('🔍 [GHL Update] Trying partial name matching...');
        ghlContact = await db.select()
          .from(ghlContacts)
          .where(sql`
            (LOWER(${ghlContacts.firstName}) LIKE LOWER(${'%' + firstName + '%'}) 
             AND LOWER(${ghlContacts.lastName}) LIKE LOWER(${'%' + lastName + '%'}))
            OR (LOWER(${ghlContacts.lastName}) LIKE LOWER(${'%' + firstName + '%'}) 
                AND LOWER(${ghlContacts.firstName}) LIKE LOWER(${'%' + lastName + '%'}))
          `)
          .limit(1);
      }
      
      // Strategy 3: If still no match, try searching by any part of the name
      if (ghlContact.length === 0) {
        console.log('🔍 [GHL Update] Trying broader name search...');
        ghlContact = await db.select()
          .from(ghlContacts)
          .where(sql`
            LOWER(${ghlContacts.firstName}) LIKE LOWER(${'%' + firstName + '%'})
            OR LOWER(${ghlContacts.lastName}) LIKE LOWER(${'%' + lastName + '%'})
            OR LOWER(CONCAT(${ghlContacts.firstName}, ' ', ${ghlContacts.lastName})) LIKE LOWER(${'%' + clientName + '%'})
          `)
          .limit(1);
      }
      
      if (ghlContact.length > 0) {
        contactEmail = ghlContact[0].email;
        contactNumber = ghlContact[0].phone;
        contactId = ghlContact[0].ghlContactId;
        console.log('✅ [GHL Update] Found contact in database:', { 
          name: `${ghlContact[0].firstName} ${ghlContact[0].lastName}`,
          email: contactEmail, 
          phone: contactNumber, 
          ghlContactId: contactId 
        });
      } else {
        console.log('❌ [GHL Update] No contact found in database for name:', clientName);
        // Let's see what contacts are actually in the database
        const allContacts = await db.select({
          firstName: ghlContacts.firstName,
          lastName: ghlContacts.lastName,
          email: ghlContacts.email,
          ghlContactId: ghlContacts.ghlContactId
        }).from(ghlContacts).limit(5);
        console.log('📋 [GHL Update] Sample contacts in database:', allContacts);
      }
    } catch (error) {
      console.log('⚠️ [GHL Update] Database error retrieving contact details:', error);
    }
    
    // Check if we have participant email in the meeting data as fallback
    if (!contactEmail && meeting.participants && meeting.participants.length > 0) {
      console.log('🔍 [GHL Update] Checking meeting participants for email...');
      const participant = meeting.participants.find((p: any) => 
        p.name?.toLowerCase().includes(firstName.toLowerCase()) || 
        p.name?.toLowerCase().includes(lastName.toLowerCase())
      );
      if (participant?.email) {
        contactEmail = participant.email;
        console.log('📧 [GHL Update] Found email in participants:', contactEmail);
      }
    }

    // Send comprehensive data to GHL webhook
    console.log('🔗 [GHL Update] Sending data to GHL webhook...');
    
    const webhookPayload = {
      // Analysis Link Information
      url: shareUrl,
      token: shareToken,
      mode: mode,
      expires_at: expiresAt ? expiresAt.toISOString() : null,
      updated_date: new Date().toISOString(),
      
      // Contact Information
      full_name: contactFullName,
      first_name: firstName,
      last_name: lastName,
      client_name: clientName,
      email: contactEmail,
      phone: contactNumber,
      ghl_contact_id: contactId,
      id: contactId,
      
      // Meeting Details
      meeting_id: meetingId,
      meeting_title: meeting.title,
      meeting_start_time: meeting.startTime ? meeting.startTime.toISOString() : null,
      meeting_duration: meeting.duration || null,
      meeting_participants: meeting.participants || [],
      
      // System Information
      platform: 'EVA',
      webhook_triggered_at: new Date().toISOString(),
      source: 'share_analysis_update'
    };

    try {
      const webhookUrl = 'https://services.leadconnectorhq.com/hooks/lYTmNQLXempcoysCpeaw/webhook-trigger/8a89566d-58c5-443a-b10e-bb1680af97b9';
      
      console.log('📤 [GHL Update] Sending webhook payload:', JSON.stringify(webhookPayload, null, 2));
      
      const webhookResponse = await fetch(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'EVA-Platform/1.0'
        },
        body: JSON.stringify(webhookPayload)
      });

      const responseText = await webhookResponse.text();
      console.log('📥 [GHL Update] Webhook response:', {
        status: webhookResponse.status,
        statusText: webhookResponse.statusText,
        response: responseText
      });

      if (webhookResponse.ok) {
        console.log('✅ [GHL Update] Successfully sent data to GHL webhook');
        
        res.json({
          success: true,
          message: `Successfully sent analysis link for ${contactFullName} to GHL`,
          shareUrl,
          expiresAt,
          contactName: contactFullName,
          webhookStatus: webhookResponse.status,
          webhookResponse: responseText
        });
      } else {
        console.error('❌ [GHL Update] Webhook request failed:', webhookResponse.status, responseText);
        
        res.status(500).json({
          success: false,
          message: `Failed to send data to GHL webhook: ${webhookResponse.status} ${webhookResponse.statusText}`,
          webhookStatus: webhookResponse.status,
          webhookResponse: responseText
        });
      }
    } catch (error) {
      console.error('❌ [GHL Update] Error sending webhook:', error);
      
      res.status(500).json({
        success: false,
        message: 'Failed to send data to GHL webhook',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }

  } catch (error) {
    console.error('❌ [GHL Update] Error updating GHL contacts:', error);
    console.error('[GHL Update] Error details:', {
      errorMessage: error instanceof Error ? error.message : 'Unknown error',
      errorStack: error instanceof Error ? error.stack : undefined
    });
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to update GHL contacts',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Get analysis by share token (public endpoint) with caching
router.get('/share/:token', async (req, res) => {
  try {
    const { token } = req.params;

    // Find the share link and check if it's valid
    const shareLink = await db.select({
      id: analysisShareLinks.id,
      meetingId: analysisShareLinks.meetingId,
      expiresAt: analysisShareLinks.expiresAt,
      accessCount: analysisShareLinks.accessCount,
      isAccepted: analysisShareLinks.isAccepted,
      acceptedAt: analysisShareLinks.acceptedAt,
      analysisStatus: analysisShareLinks.analysisStatus,
      cachedAnalysisData: analysisShareLinks.cachedAnalysisData,
      analysisStartedAt: analysisShareLinks.analysisStartedAt,
      meeting: {
        id: meetings.id,
        title: meetings.title,
        startTime: meetings.startTime,
        duration: meetings.duration,
        participants: meetings.participants
      }
    })
    .from(analysisShareLinks)
    .innerJoin(meetings, eq(analysisShareLinks.meetingId, meetings.id))
    .where(eq(analysisShareLinks.shareToken, token))
    .limit(1);

    if (shareLink.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Share link not found'
      });
    }

    const link = shareLink[0];

    // Check if link has expired or been accepted
    if (link.expiresAt && new Date() > link.expiresAt) {
      return res.status(410).json({
        success: false,
        message: 'Share link has expired'
      });
    }

    if (link.isAccepted) {
      return res.status(410).json({
        success: false,
        message: 'Share link has been accepted and is no longer valid'
      });
    }

    // Get cached analysis using new caching service
    const cacheResult = await AnalysisCacheService.getAnalysisForShare(token, link.meetingId);

    // Get the traditional sales analysis data (for backward compatibility)
    const analysis = await db.select()
      .from(salesAnalyses)
      .where(eq(salesAnalyses.meetingId, link.meetingId))
      .limit(1);

    // Get structured workflow data (includes coreObjectives with structured format)
    const workflowSubmission = await db.select()
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token))
      .limit(1);

    // Get GHL contact data for pre-filling contact form
    const ghlContactData = await getGHLContactForMeeting(link.meetingId);

    // Update access count and last accessed time
    await db.update(analysisShareLinks)
      .set({
        accessCount: (link.accessCount || 0) + 1,
        lastAccessedAt: new Date()
      })
      .where(eq(analysisShareLinks.id, link.id));

    // Build response based on cache status
    const response: any = {
      success: true,
      meeting: link.meeting,
      analysis: analysis.length > 0 ? analysis[0] : null,
      workflowData: workflowSubmission.length > 0 ? workflowSubmission[0] : null,
      ghlContact: ghlContactData,
      accessCount: (link.accessCount || 0) + 1,
      expiresAt: link.expiresAt,
      isAccepted: link.isAccepted,
      acceptedAt: link.acceptedAt,
      
      // Cache-specific fields
      cacheStatus: cacheResult.status,
      cachedAnalysis: cacheResult.data || null,
      isStale: cacheResult.isStale || false,
      processingStartedAt: cacheResult.processingStartedAt || link.analysisStartedAt
    };

    console.log(`Share analysis accessed: ${token} - Cache status: ${cacheResult.status}`);

    res.json(response);
  } catch (error) {
    console.error('Error accessing shared analysis:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to access shared analysis'
    });
  }
});

// Accept a shared analysis (expires the link)
router.post('/share/:token/accept', async (req, res) => {
  try {
    const { token } = req.params;

    // Find the share link
    const shareLink = await db.select()
      .from(analysisShareLinks)
      .where(eq(analysisShareLinks.shareToken, token))
      .limit(1);

    if (shareLink.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Share link not found'
      });
    }

    const link = shareLink[0];

    // Check if link has already expired
    if (link.expiresAt && new Date() > link.expiresAt) {
      return res.status(410).json({
        success: false,
        message: 'Share link has expired'
      });
    }

    // Check if already accepted
    if (link.isAccepted) {
      return res.status(410).json({
        success: false,
        message: 'Share link has already been accepted'
      });
    }

    // Mark as accepted
    await db.update(analysisShareLinks)
      .set({
        isAccepted: true,
        acceptedAt: new Date()
      })
      .where(eq(analysisShareLinks.shareToken, token));

    res.json({
      success: true,
      message: 'Analysis accepted successfully'
    });
  } catch (error) {
    console.error('Error accepting shared analysis:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to accept shared analysis'
    });
  }
});

// Delete/revoke a share link
router.delete('/meetings/:meetingId/share', async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId);

    await db.delete(analysisShareLinks)
      .where(eq(analysisShareLinks.meetingId, meetingId));

    res.json({
      success: true,
      message: 'Share link revoked successfully'
    });
  } catch (error) {
    console.error('Error revoking share link:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to revoke share link'
    });
  }
});

// Get cache status for a share token
router.get('/share/:token/cache-status', async (req, res) => {
  try {
    const { token } = req.params;

    const cacheResult = await AnalysisCacheService.getAnalysisForShare(token); // meetingId will be looked up in service
    
    res.json({
      success: true,
      cacheStatus: cacheResult.status,
      data: cacheResult.data,
      isStale: cacheResult.isStale,
      processingStartedAt: cacheResult.processingStartedAt
    });
  } catch (error) {
    console.error('Error getting cache status:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get cache status'
    });
  }
});

// Get overall cache statistics (admin endpoint)
router.get('/cache/stats', async (req, res) => {
  try {
    const stats = await AnalysisCacheService.getCacheStats();
    res.json({
      success: true,
      stats
    });
  } catch (error) {
    console.error('Error getting cache stats:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get cache statistics'
    });
  }
});

// Get cache meetings table
router.get('/cache/meetings', async (req, res) => {
  try {
    const result = await db.select({
      shareToken: analysisShareLinks.shareToken,
      meetingId: analysisShareLinks.meetingId,
      analysisStatus: analysisShareLinks.analysisStatus,
      analysisStartedAt: analysisShareLinks.analysisStartedAt,
      analysisCompletedAt: analysisShareLinks.analysisCompletedAt,
      createdAt: analysisShareLinks.createdAt,
      title: meetings.title,
      startTime: meetings.startTime,
      duration: meetings.duration,
      participants: meetings.participants
    })
    .from(analysisShareLinks)
    .leftJoin(meetings, eq(analysisShareLinks.meetingId, meetings.id))
    .orderBy(desc(analysisShareLinks.createdAt));

    res.json({
      success: true,
      meetings: result
    });
  } catch (error) {
    console.error('Error getting cache meetings:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get cache meetings'
    });
  }
});

// Invalidate cache for a meeting (admin endpoint)
router.delete('/meetings/:meetingId/cache', async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    
    await AnalysisCacheService.invalidateMeetingCache(meetingId);
    
    res.json({
      success: true,
      message: 'Cache invalidated successfully'
    });
  } catch (error) {
    console.error('Error invalidating cache:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to invalidate cache'
    });
  }
});

// Helper function to extract website from email domain
function extractWebsiteFromEmail(email: string): string {
  if (!email) return '';
  
  const domain = email.split('@')[1];
  if (!domain) return '';
  
  // Skip common email providers
  const commonProviders = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'icloud.com', 'aol.com'];
  if (commonProviders.includes(domain.toLowerCase())) {
    return '';
  }
  
  return `https://${domain}`;
}

// Helper function to extract website from GHL contact data
function extractWebsiteFromGHL(contact: any): string {
  // Try website field first
  if (contact.website) {
    return contact.website.startsWith('http') ? contact.website : `https://${contact.website}`;
  }
  
  // Try custom fields
  if (contact.customFields) {
    const customFields = typeof contact.customFields === 'string' 
      ? JSON.parse(contact.customFields) 
      : contact.customFields;
    
    // Look for website-related fields
    const websiteFields = ['website', 'url', 'company_website', 'business_website'];
    for (const field of websiteFields) {
      if (customFields[field]) {
        const url = customFields[field];
        return url.startsWith('http') ? url : `https://${url}`;
      }
    }
  }
  
  // Fallback to email domain extraction
  return extractWebsiteFromEmail(contact.email);
}

// Helper function to get best GHL contact match for a meeting
async function getGHLContactForMeeting(meetingId: number) {
  try {
    // First try to get direct GHL contact link with highest confidence
    const directLink = await db.select({
      contact: {
        ghlContactId: ghlContacts.ghlContactId,
        firstName: ghlContacts.firstName,
        lastName: ghlContacts.lastName,
        email: ghlContacts.email,
        phone: ghlContacts.phone,
        companyName: ghlContacts.companyName,

        customFields: ghlContacts.customFields
      },
      confidence: meetingClientLinks.confidenceScore,
      matchMethod: meetingClientLinks.matchMethod
    })
    .from(meetingClientLinks)
    .innerJoin(ghlContacts, eq(meetingClientLinks.ghlContactId, ghlContacts.id))
    .where(eq(meetingClientLinks.meetingId, meetingId))
    .orderBy(desc(meetingClientLinks.confidenceScore))
    .limit(1);

    if (directLink.length > 0) {
      const contact = directLink[0].contact;
      return {
        ...contact,
        website: extractWebsiteFromGHL(contact),
        matchConfidence: directLink[0].confidence,
        matchMethod: directLink[0].matchMethod
      };
    }

    // Fallback: try email-based matching with meeting participants
    const meetingData = await db.select()
      .from(meetings)
      .where(eq(meetings.id, meetingId))
      .limit(1);

    if (meetingData.length === 0) return null;

    const participants = meetingData[0].participants as Array<{name: string, email?: string}>;
    
    // Find first participant with email that matches GHL contact
    for (const participant of participants) {
      if (participant.email) {
        const emailContact = await db.select()
          .from(ghlContacts)
          .where(eq(ghlContacts.email, participant.email.toLowerCase()))
          .limit(1);

        if (emailContact.length > 0) {
          const contact = emailContact[0];
          return {
            ...contact,
            website: extractWebsiteFromGHL(contact),
            matchConfidence: 85, // Email-based match confidence
            matchMethod: 'email_fallback'
          };
        }
      }
    }

    return null;
  } catch (error) {
    console.error('Error fetching GHL contact for meeting:', error);
    return null;
  }
}

// Progressive Analysis endpoint - generates Job Description, Talent Profile, Task List, Tools
router.post('/progressive-analyze', async (req, res) => {
  try {
    const { shareToken, confirmedInputs } = req.body;

    if (!shareToken || !confirmedInputs) {
      return res.status(400).json({ error: 'Share token and confirmed inputs are required' });
    }

    console.log('🔄 Starting progressive analysis for share token:', shareToken);

    // Get the share link and original meeting data
    const shareLinks = await db.select()
      .from(analysisShareLinks)
      .where(eq(analysisShareLinks.shareToken, shareToken))
      .limit(1);

    if (shareLinks.length === 0) {
      return res.status(404).json({ error: 'Share link not found or expired' });
    }

    const shareLink = shareLinks[0];

    const meetingResults = await db.select()
      .from(meetings)
      .where(eq(meetings.id, shareLink.meetingId))
      .limit(1);

    if (meetingResults.length === 0) {
      return res.status(404).json({ error: 'Meeting not found' });
    }

    const meeting = meetingResults[0];

    // Get the transcript for context
    const transcriptResults = await db.select()
      .from(transcripts)
      .where(eq(transcripts.meetingId, meeting.id))
      .limit(1);

    const transcript = transcriptResults.length > 0 ? transcriptResults[0] : null;
    
    // Prepare analysis request focusing only on the 4 generated sections
    const analysisRequest = {
      meeting: {
        title: meeting.title,
        duration: meeting.duration,
        participantEmails: meeting.participants?.filter(p => p.email).map(p => p.email!) || []
      },
      transcript: transcript?.content || '',
      confirmedInputs: {
        currentChallenges: confirmedInputs.currentChallenges,
        companyValues: confirmedInputs.companyValues,
        roleSpecifications: confirmedInputs.roleSpecifications,
        industry: confirmedInputs.industry
      },
      progressiveMode: true // Flag to indicate this is progressive analysis
    };

    console.log('📝 Performing progressive AI analysis...');
    
    // Call Anthropic API for progressive analysis
    const aiResponse = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY!,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 6000,
        temperature: 0.2,
        messages: [{
          role: 'user',
          content: `You are an expert business analyst and technology consultant. Based on the confirmed user inputs and meeting transcript below, generate ONLY the following 4 sections for a comprehensive hiring analysis:

CONFIRMED USER INPUTS:
- Current Challenges: ${JSON.stringify(confirmedInputs.currentChallenges?.challenges || [])}
- Company Values: ${JSON.stringify(confirmedInputs.companyValues?.values || [])}  
- Role Specifications: ${JSON.stringify(confirmedInputs.roleSpecifications?.coreOutcomes || [])}
- Industry: ${confirmedInputs.industry || 'General'}

MEETING CONTEXT FOR ANALYSIS:
Title: ${meeting.title}
Transcript: ${transcript?.rawText || transcript?.content || 'No transcript available'}

ANALYSIS INSTRUCTIONS:

1. JOB DESCRIPTION: Create primary responsibilities that directly address the identified challenges and align with role specifications.

2. CORE ROLE OBJECTIVES: Generate specific SMART objectives for VAs based on meeting content and confirmed inputs. Each objective should be actionable, measurable, achievable, relevant, and time-bound.

3. TASK LIST: Generate specific, actionable tasks that the hire should execute to resolve the current challenges.

4. TOOLS & SOFTWARE: **CRITICAL ANALYSIS** - Based on the following sources, identify specific tools and software:
   - Any tools/software mentioned in the transcript
   - Tools needed to address the current challenges
   - Industry-standard tools for the "${confirmedInputs.industry || 'General'}" industry
   - Tools that support the role specifications and outcomes
   - Consider project management, communication, design, development, CRM, automation, analytics tools
   - For tradie/construction: Consider scheduling, invoicing, job management, safety, compliance tools
   - For marketing: Consider automation, analytics, social media, content creation tools
   - For operations: Consider workflow, process management, documentation tools

Return your response as valid JSON in this exact format:
{
  "jobDescription": {
    "primaryResponsibilities": ["responsibility 1", "responsibility 2", "responsibility 3", "responsibility 4", "responsibility 5"],
    "confidenceScore": 85
  },
  "coreRoleObjectives": {
    "objectives": [
      {
        "objective": "Clear, actionable objective statement",
        "measurableMetric": "Specific metric or KPI to track success",
        "timeline": "Timeframe for completion (e.g., 'Within 30 days', 'Weekly')",
        "dependencies": ["Resource 1", "Tool 2", "Process 3"]
      }
    ],
    "confidenceScore": 88
  },
  "taskList": {
    "tasks": ["specific task 1", "specific task 2", "specific task 3", "specific task 4", "specific task 5"],
    "confidenceScore": 80
  },
  "tools": {
    "recommendations": ["Tool Name - Purpose", "Software Name - Use case", "Platform Name - Function", "System Name - Application", "Service Name - Benefit"],
    "confidenceScore": 85
  }
}

REQUIREMENTS:
- Provide exactly 6 items for each array
- Use confidence scores from 0-100 (not 0-1 decimals)
- For tools, specify both the tool name AND its purpose/use case
- Base recommendations on transcript analysis, challenges, role specs, and industry standards
- Prioritize tools that directly address the identified challenges`
        }]
      })
    });

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text();
      console.error('❌ Anthropic API error:', errorText);
      throw new Error(`Anthropic API error: ${aiResponse.status} ${errorText}`);
    }

    const aiResult = await aiResponse.json();
    const content = aiResult.content[0].text;
    
    console.log('🤖 Raw AI response:', content.substring(0, 500) + '...');

    // Parse the AI response
    let analysisData;
    try {
      // Try to find JSON in the response
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        analysisData = JSON.parse(jsonMatch[0]);
        
        // Convert confidence scores from 0-1 range to 0-100 percentage range
        if (analysisData.jobDescription?.confidenceScore && analysisData.jobDescription.confidenceScore <= 1) {
          analysisData.jobDescription.confidenceScore = Math.round(analysisData.jobDescription.confidenceScore * 100);
        }
        if (analysisData.coreRoleObjectives?.confidenceScore && analysisData.coreRoleObjectives.confidenceScore <= 1) {
          analysisData.coreRoleObjectives.confidenceScore = Math.round(analysisData.coreRoleObjectives.confidenceScore * 100);
        }
        if (analysisData.taskList?.confidenceScore && analysisData.taskList.confidenceScore <= 1) {
          analysisData.taskList.confidenceScore = Math.round(analysisData.taskList.confidenceScore * 100);
        }
        if (analysisData.tools?.confidenceScore && analysisData.tools.confidenceScore <= 1) {
          analysisData.tools.confidenceScore = Math.round(analysisData.tools.confidenceScore * 100);
        }
      } else {
        throw new Error('No valid JSON found in AI response');
      }
    } catch (parseError) {
      console.error('❌ Failed to parse AI response:', parseError);
      // Fallback structure with proper percentage scores
      analysisData = {
        jobDescription: { primaryResponsibilities: ['Analysis in progress...'], confidenceScore: 50 },
        coreRoleObjectives: { objectives: [{ objective: 'Analysis in progress...', measurableMetric: 'TBD', timeline: 'TBD', dependencies: [] }], confidenceScore: 50 },
        taskList: { tasks: ['Analysis in progress...'], confidenceScore: 50 },
        tools: { recommendations: ['Analysis in progress...'], confidenceScore: 50 }
      };
    }

    // Update the database with the generated analysis
    try {
      await db.update(salesAnalyses)
        .set({
          jobDescription: analysisData.jobDescription,
          coreRoleObjectives: analysisData.coreRoleObjectives,
          taskList: analysisData.taskList,
          tools: analysisData.tools,
          analyzedAt: new Date()
        })
        .where(eq(salesAnalyses.meetingId, shareLink.meetingId));
      
      console.log('💾 Updated database with Core Role Objectives and analysis results');
    } catch (dbError) {
      console.error('❌ Database update error:', dbError);
      // Continue anyway - at least return the analysis
    }

    console.log('✅ Progressive analysis completed successfully');

    res.json({
      success: true,
      analysis: analysisData,
      message: 'Progressive analysis completed successfully'
    });

  } catch (error) {
    console.error('❌ Progressive analysis error:', error);
    res.status(500).json({ 
      error: 'Failed to perform progressive analysis',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Re-analyze objectives endpoint - generates alternative versions
router.post('/re-analyze-objectives', async (req, res) => {
  console.log('🎯 Re-analyze endpoint hit!', {
    method: req.method,
    path: req.path,
    body: req.body
  });
  
  try {
    const { shareToken, currentObjectives } = req.body;

    if (!shareToken || !currentObjectives) {
      console.error('❌ Missing required fields:', { shareToken: !!shareToken, currentObjectives: !!currentObjectives });
      return res.status(400).json({ error: 'Share token and current objectives are required' });
    }

    console.log('🔄 Starting re-analysis of objectives for share token:', shareToken, 'with', currentObjectives?.length, 'objectives');

    // Get the share link and original meeting data
    const shareLinks = await db.select()
      .from(analysisShareLinks)
      .where(eq(analysisShareLinks.shareToken, shareToken))
      .limit(1);

    if (shareLinks.length === 0) {
      return res.status(404).json({ error: 'Share link not found or expired' });
    }

    const shareLink = shareLinks[0];

    const meetingResults = await db.select()
      .from(meetings)
      .where(eq(meetings.id, shareLink.meetingId))
      .limit(1);

    if (meetingResults.length === 0) {
      return res.status(404).json({ error: 'Meeting not found' });
    }

    const meeting = meetingResults[0];

    // Get the transcript for context
    const transcriptResults = await db.select()
      .from(transcripts)
      .where(eq(transcripts.meetingId, meeting.id))
      .limit(1);

    const transcript = transcriptResults.length > 0 ? transcriptResults[0] : null;
    
    // Call Anthropic API for re-analysis
    const aiResponse = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY!,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 4000,
        temperature: 0.5, // Higher temperature for more variation
        messages: [{
          role: 'user',
          content: `You are an expert business strategist. Generate ALTERNATIVE versions of the following core role objectives. Create meaningful variations that provide different perspectives or approaches while maintaining the same core business goals.

CURRENT OBJECTIVES:
${JSON.stringify(currentObjectives, null, 2)}

MEETING CONTEXT:
Title: ${meeting.title}
Transcript excerpt: ${transcript?.rawText ? transcript.rawText.substring(0, 2000) : 'No transcript available'}

INSTRUCTIONS:
1. Generate EXACTLY 6 alternative objectives that correspond to the current 6
2. Each alternative should:
   - Address the same core business need but with a different approach
   - Have EXACTLY 5 core responsibilities and EXACTLY 5 success metrics
   - Be equally valid and valuable
   - NOT be just a rewording - provide meaningful alternatives
3. Maintain the "Systems/Processes" objective as one of the 5
4. Make alternatives that are:
   - More specific or more broad
   - Focus on different aspects of the same goal
   - Use different metrics or timelines
   - Emphasize different priorities

Return as JSON array with this structure:
[
  {
    "text": "Alternative objective text",
    "priorityStructure": {
      "keyPriority": "Priority name",
      "coreResponsibilities": ["resp 1", "resp 2", "resp 3", "resp 4", "resp 5"],
      "successMetrics": ["metric 1", "metric 2", "metric 3", "metric 4", "metric 5"]
    },
    "confidence": 85,
    "source": "re-analysis"
  }
  // ... 4 more objectives
]`
        }]
      })
    });

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text();
      console.error('❌ Anthropic API error:', errorText);
      throw new Error(`Anthropic API error: ${aiResponse.status} ${errorText}`);
    }

    const aiResult = await aiResponse.json();
    const content = aiResult.content[0].text;
    
    console.log('🤖 Raw AI re-analysis response:', content.substring(0, 500) + '...');

    // Parse the AI response
    let alternativeObjectives;
    try {
      const jsonMatch = content.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        alternativeObjectives = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('No valid JSON array found in AI response');
      }
    } catch (parseError) {
      console.error('❌ Failed to parse AI response:', parseError);
      return res.status(500).json({ error: 'Failed to parse re-analysis results' });
    }

    console.log('✅ Re-analysis completed successfully');

    res.json({
      success: true,
      alternativeObjectives,
      message: 'Re-analysis completed successfully'
    });

  } catch (error) {
    console.error('❌ Re-analysis error:', error);
    res.status(500).json({ 
      error: 'Failed to re-analyze objectives',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Endpoint to get GHL contact data for a specific meeting
router.get('/meeting-contact/:meetingId', async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    
    if (isNaN(meetingId)) {
      return res.status(400).json({ error: 'Invalid meeting ID' });
    }

    const contactData = await getGHLContactForMeeting(meetingId);
    
    if (!contactData) {
      return res.status(404).json({ error: 'No GHL contact found for this meeting' });
    }

    res.json(contactData);
  } catch (error) {
    console.error('Error fetching GHL contact for meeting:', error);
    res.status(500).json({ error: 'Failed to fetch contact data' });
  }
});

// Re-analyze key tasks endpoint - generates alternative versions  
router.post('/re-analyze-tasks', async (req, res) => {
  console.log('🎯 Re-analyze tasks endpoint hit!', {
    method: req.method,
    path: req.path,
    body: req.body
  });
  
  try {
    const { shareToken, currentTasks } = req.body;

    if (!shareToken || !currentTasks) {
      console.error('❌ Missing required fields:', { shareToken: !!shareToken, currentTasks: !!currentTasks });
      return res.status(400).json({ error: 'Share token and current tasks are required' });
    }

    console.log('🔄 Starting re-analysis of tasks for share token:', shareToken, 'with', currentTasks?.length, 'tasks');

    // Get the share link and original meeting data
    const shareLinks = await db.select()
      .from(analysisShareLinks)
      .where(eq(analysisShareLinks.shareToken, shareToken))
      .limit(1);

    if (shareLinks.length === 0) {
      return res.status(404).json({ error: 'Share link not found or expired' });
    }

    const shareLink = shareLinks[0];

    const meetingResults = await db.select()
      .from(meetings)
      .where(eq(meetings.id, shareLink.meetingId))
      .limit(1);

    if (meetingResults.length === 0) {
      return res.status(404).json({ error: 'Meeting not found' });
    }

    const meeting = meetingResults[0];

    // Get the transcript for context
    const transcriptResults = await db.select()
      .from(transcripts)
      .where(eq(transcripts.meetingId, meeting.id))
      .limit(1);

    const transcript = transcriptResults.length > 0 ? transcriptResults[0] : null;
    
    // Get existing analysis data for context
    const analysisResults = await db.select()
      .from(analyses)
      .where(eq(analyses.meetingId, meeting.id))
      .orderBy(desc(analyses.createdAt))
      .limit(1);
      
    const analysisData = analysisResults[0]?.data as any || {};
    
    // Call Anthropic API for re-analysis
    const aiResponse = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY!,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 8000,
        temperature: 0.5, // Higher temperature for more variation
        messages: [{
          role: 'user',
          content: `You are an expert business operations specialist. Generate ALTERNATIVE versions of the following key tasks for delegation to a virtual assistant. Create meaningful variations that provide different approaches or more specific implementations.

CURRENT TASKS (${currentTasks.length} tasks):
${JSON.stringify(currentTasks, null, 2)}

BUSINESS CONTEXT:
${analysisData.businessIntelligence ? `
Industry: ${analysisData.businessIntelligence.industryType?.join(', ') || 'Not specified'}
Business: ${analysisData.businessIntelligence.businessDescription || 'Not specified'}
Tools: ${analysisData.businessIntelligence.currentSoftwareTools?.join(', ') || 'Not specified'}
` : ''}

MEETING CONTEXT:
Title: ${meeting.title}
Transcript excerpt: ${transcript?.rawText ? transcript.rawText.substring(0, 2000) : 'No transcript available'}

INSTRUCTIONS:
1. Generate EXACTLY 16 alternative tasks that provide better, more actionable versions
2. Each alternative task should:
   - Be MORE specific and detailed than the original
   - Include clear step-by-step actions where applicable
   - Specify tools, systems, or processes to use
   - Add measurable outcomes or quality standards
   - Include time estimates and priority levels
3. Maintain the same categories but improve the tasks:
   - Communication
   - Bookkeeping  
   - Operations/Compliance
   - Administrative Support
   - Systems/Processes
   - Other relevant categories
4. For each task provide:
   - A clear, action-oriented title
   - A comprehensive 3-4 sentence description
   - Impact rating (1-10)
   - Effort rating (1-10)
   - Estimated hours per week
   - Priority level (High/Medium/Low)

Return as JSON array with this EXACT structure:
[
  {
    "title": "Specific action-oriented task title",
    "description": "Detailed 3-4 sentence description explaining exactly what needs to be done, how to do it, what tools to use, and expected outcomes.",
    "category": "Communication|Bookkeeping|Operations/Compliance|Administrative Support|Systems/Processes|Other",
    "impactRating": 8,
    "effortRating": 4,
    "estimatedHours": 10,
    "priority": "High",
    "delegationScore": 8.5
  }
  // ... 15 more tasks
]`
        }]
      })
    });

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text();
      console.error('❌ Anthropic API error:', errorText);
      throw new Error(`Anthropic API error: ${aiResponse.status} ${errorText}`);
    }

    const aiResult = await aiResponse.json();
    const content = aiResult.content[0].text;
    
    console.log('🤖 Raw AI re-analysis response:', content.substring(0, 500) + '...');

    // Parse the AI response
    let alternativeTasks;
    try {
      const jsonMatch = content.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        alternativeTasks = JSON.parse(jsonMatch[0]);
        // Ensure we have exactly 16 tasks
        if (alternativeTasks.length !== 16) {
          console.warn(`⚠️ AI returned ${alternativeTasks.length} tasks instead of 16, adjusting...`);
          if (alternativeTasks.length > 16) {
            alternativeTasks = alternativeTasks.slice(0, 16);
          }
        }
      } else {
        throw new Error('No valid JSON array found in AI response');
      }
    } catch (parseError) {
      console.error('❌ Failed to parse AI response:', parseError);
      return res.status(500).json({ error: 'Failed to parse re-analysis results' });
    }

    console.log('✅ Task re-analysis completed successfully');

    res.json({
      success: true,
      alternativeTasks,
      message: 'Task re-analysis completed successfully'
    });

  } catch (error) {
    console.error('❌ Task re-analysis error:', error);
    res.status(500).json({ 
      error: 'Failed to re-analyze tasks',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Reset stuck analysis endpoint
router.post('/cache/reset/:shareToken', async (req, res) => {
  try {
    const { shareToken } = req.params;
    
    console.log(`🔄 Resetting stuck analysis for token: ${shareToken}`);
    
    // Reset the analysis status to pending and clear timestamps
    await db.update(analysisShareLinks)
      .set({
        analysisStatus: 'pending',
        analysisStartedAt: null,
        analysisCompletedAt: null,
        cachedAnalysisData: null,
        cacheUpdatedAt: new Date()
      })
      .where(eq(analysisShareLinks.shareToken, shareToken));
    
    console.log(`✅ Analysis reset complete for token: ${shareToken}`);
    
    res.json({
      success: true,
      message: 'Analysis reset successfully'
    });
    
  } catch (error) {
    console.error('❌ Failed to reset analysis:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to reset analysis'
    });
  }
});

// Cleanup stuck analyses endpoint
router.post('/cache/cleanup-stuck', async (req, res) => {
  try {
    console.log('🧹 Starting cleanup of stuck analyses...');
    
    // Find analyses that have been processing for more than 10 minutes
    const stuckAnalyses = await db
      .select()
      .from(analysisShareLinks)
      .where(
        and(
          eq(analysisShareLinks.analysisStatus, 'processing'),
          lt(analysisShareLinks.analysisStartedAt, new Date(Date.now() - 10 * 60 * 1000)) // 10 minutes ago
        )
      );
    
    console.log(`Found ${stuckAnalyses.length} stuck analyses`);
    
    // Reset all stuck analyses to pending
    if (stuckAnalyses.length > 0) {
      await db.update(analysisShareLinks)
        .set({
          analysisStatus: 'pending',
          analysisStartedAt: null,
          analysisCompletedAt: null
        })
        .where(
          and(
            eq(analysisShareLinks.analysisStatus, 'processing'),
            lt(analysisShareLinks.analysisStartedAt, new Date(Date.now() - 10 * 60 * 1000))
          )
        );
      
      console.log(`✅ Reset ${stuckAnalyses.length} stuck analyses to pending`);
    }
    
    res.json({
      success: true,
      message: `Cleaned up ${stuckAnalyses.length} stuck analyses`
    });
    
  } catch (error) {
    console.error('❌ Failed to cleanup stuck analyses:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to cleanup stuck analyses'
    });
  }
});

// Process all pending analyses endpoint using Claude Batch API
router.post('/cache/process-all-pending', async (req, res) => {
  try {
    console.log('🚀 Starting batch processing of all pending analyses using Claude Batch API...');
    
    // Find all pending analyses
    const pendingAnalyses = await db
      .select()
      .from(analysisShareLinks)
      .where(eq(analysisShareLinks.analysisStatus, 'pending'));
    
    console.log(`Found ${pendingAnalyses.length} pending analyses`);
    
    if (pendingAnalyses.length === 0) {
      return res.json({
        success: true,
        count: 0,
        message: 'No pending analyses found'
      });
    }
    
    // Start processing each pending analysis by calling the cache service (now uses batch API)
    let processedCount = 0;
    for (const analysis of pendingAnalyses) {
      try {
        console.log(`▶️ Triggering batch analysis for token: ${analysis.shareToken}`);
        
        // Trigger analysis by calling the cache service (which now uses batch API)
        await AnalysisCacheService.getAnalysisForShare(analysis.shareToken, analysis.meetingId);
        processedCount++;
        
        console.log(`✅ Started batch processing analysis ${processedCount}/${pendingAnalyses.length}`);
      } catch (error) {
        console.error(`❌ Failed to start batch analysis for token ${analysis.shareToken}:`, error);
      }
    }
    
    console.log(`🎉 Batch processing started for ${processedCount}/${pendingAnalyses.length} analyses`);
    
    res.json({
      success: true,
      count: processedCount,
      total: pendingAnalyses.length,
      message: `Started batch processing ${processedCount} pending analyses. Results will be available in ~2-10 minutes.`,
      batchProcessing: true,
      estimatedCompletionTime: '2-10 minutes'
    });
    
  } catch (error) {
    console.error('❌ Failed to process pending analyses:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to start batch analysis'
    });
  }
});

// Endpoint to refine a single objective with custom prompt
router.post('/shared-workflow/:shareToken/step/4/objectives/:objectiveId/refine', async (req, res) => {
  try {
    const { shareToken, objectiveId } = req.params;
    console.log(`🔧 Refinement request for objective ${objectiveId} in share ${shareToken}`);
    const { prompt, objective, meetingId } = req.body;
    
    if (!prompt || !objective) {
      return res.status(400).json({
        success: false,
        message: 'Prompt and current objective are required'
      });
    }

    // Validate objective structure
    if (!objective.text || !objective.priorityStructure?.keyPriority || 
        !Array.isArray(objective.priorityStructure?.coreResponsibilities) ||
        !Array.isArray(objective.priorityStructure?.successMetrics)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid objective structure'
      });
    }

    // Get the transcript for context
    let transcript = null;
    if (meetingId) {
      const transcriptResults = await db.select()
        .from(transcripts)
        .where(eq(transcripts.meetingId, meetingId))
        .limit(1);
      
      transcript = transcriptResults.length > 0 ? transcriptResults[0] : null;
    }
    
    // Call Anthropic API for single objective refinement
    const aiResponse = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY!,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 2000,
        temperature: 0.4, // Lower temperature for controlled refinement
        messages: [{
          role: 'user',
          content: `You are an expert business strategist. Refine the following core role objective based on the user's specific request.

CURRENT OBJECTIVE:
${JSON.stringify(objective, null, 2)}

USER REQUEST:
"${prompt}"

${transcript ? `MEETING CONTEXT:
Transcript excerpt: ${transcript.rawText ? transcript.rawText.substring(0, 1500) : 'No transcript available'}` : ''}

INSTRUCTIONS:
1. Maintain the core intent and business goal of the original objective
2. Apply the user's refinement request precisely
3. Generate EXACTLY 5 core responsibilities (no more, no less)
4. Generate EXACTLY 5 success metrics (no more, no less)
5. Make meaningful improvements based on the user's prompt, not just rewording
6. Keep the same professional tone and style

Return ONLY a JSON object with this exact structure:
{
  "text": "Refined objective text",
  "priorityStructure": {
    "keyPriority": "Priority name",
    "coreResponsibilities": ["resp 1", "resp 2", "resp 3", "resp 4", "resp 5"],
    "successMetrics": ["metric 1", "metric 2", "metric 3", "metric 4", "metric 5"]
  },
  "confidence": 85,
  "source": "user-refined"
}`
        }]
      })
    });

    if (!aiResponse.ok) {
      throw new Error(`AI API failed: ${await aiResponse.text()}`);
    }

    const aiData = await aiResponse.json();
    const content = aiData.content[0].text;
    
    // Parse and validate the response
    let refinedObjective;
    try {
      refinedObjective = JSON.parse(content);
      
      // Ensure exactly 5 responsibilities and metrics
      if (!refinedObjective.priorityStructure?.coreResponsibilities || 
          refinedObjective.priorityStructure.coreResponsibilities.length !== 5) {
        // Pad or trim to exactly 5
        const responsibilities = refinedObjective.priorityStructure?.coreResponsibilities || [];
        while (responsibilities.length < 6) {
          responsibilities.push(`Responsibility ${responsibilities.length + 1}`);
        }
        refinedObjective.priorityStructure.coreResponsibilities = responsibilities.slice(0, 5);
      }
      
      if (!refinedObjective.priorityStructure?.successMetrics || 
          refinedObjective.priorityStructure.successMetrics.length !== 5) {
        // Pad or trim to exactly 5
        const metrics = refinedObjective.priorityStructure?.successMetrics || [];
        while (metrics.length < 6) {
          metrics.push(`Metric ${metrics.length + 1}`);
        }
        refinedObjective.priorityStructure.successMetrics = metrics.slice(0, 5);
      }
      
    } catch (parseError) {
      console.error('Failed to parse AI response:', parseError);
      return res.status(500).json({
        success: false,
        message: 'Failed to parse AI refinement'
      });
    }

    console.log(`✅ Successfully refined objective ${objectiveId}`);
    res.json({
      success: true,
      refinedObjective,
      originalObjectiveId: objectiveId
    });
    
  } catch (error) {
    console.error('Failed to refine objective:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to refine objective'
    });
  }
});

// Endpoint to refine a single task with custom prompt
router.post('/shared-workflow/:shareToken/step/5/tasks/:taskIndex/refine', async (req, res) => {
  try {
    const { shareToken, taskIndex } = req.params;
    console.log(`🔧 Refinement request for task ${taskIndex} in share ${shareToken}`);
    const { prompt, task, meetingId } = req.body;
    
    if (!prompt || !task) {
      return res.status(400).json({
        success: false,
        message: 'Prompt and current task are required'
      });
    }

    // Validate task structure
    if (!task.title || !task.description || !task.category) {
      return res.status(400).json({
        success: false,
        message: 'Invalid task structure'
      });
    }

    // Get the transcript for context
    let transcript = null;
    if (meetingId) {
      const transcriptResults = await db.select()
        .from(transcripts)
        .where(eq(transcripts.meetingId, meetingId))
        .limit(1);
      
      transcript = transcriptResults.length > 0 ? transcriptResults[0] : null;
    }
    
    // Call Anthropic API for single task refinement
    const aiResponse = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY!,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 2000,
        temperature: 0.4, // Lower temperature for controlled refinement
        messages: [{
          role: 'user',
          content: `You are an expert business operations specialist. Refine the following delegation task based on the user's specific request.

CURRENT TASK:
${JSON.stringify(task, null, 2)}

USER REQUEST:
"${prompt}"

${transcript ? `MEETING CONTEXT:
Transcript excerpt: ${transcript.rawText ? transcript.rawText.substring(0, 1500) : 'No transcript available'}` : ''}

INSTRUCTIONS:
1. Maintain the core intent and business value of the original task
2. Apply the user's refinement request precisely
3. Make the task MORE specific and actionable
4. Include clear step-by-step actions where applicable
5. Specify tools, systems, or processes to use
6. Add measurable outcomes or quality standards
7. Keep the same professional tone and delegation-ready format

Return ONLY a JSON object with this exact structure:
{
  "title": "Refined task title (action-oriented)",
  "description": "Detailed 3-4 sentence description explaining exactly what needs to be done, how to do it, what tools to use, and expected outcomes.",
  "category": "Communication|Bookkeeping|Operations/Compliance|Administrative Support|Systems/Processes|Other",
  "impactRating": 8,
  "effortRating": 4,
  "estimatedHours": 10,
  "priority": "High|Medium|Low",
  "delegationScore": 8.5
}`
        }]
      })
    });

    if (!aiResponse.ok) {
      throw new Error(`AI API failed: ${await aiResponse.text()}`);
    }

    const aiData = await aiResponse.json();
    const content = aiData.content[0].text;
    
    // Parse and validate the response
    let refinedTask;
    try {
      refinedTask = JSON.parse(content);
      
      // Ensure all required fields are present
      if (!refinedTask.title || !refinedTask.description || !refinedTask.category) {
        throw new Error('Missing required fields in refined task');
      }
      
      // Ensure priority is valid (case-insensitive)
      if (refinedTask.priority) {
        const validPriorities = ['high', 'medium', 'low'];
        const normalizedPriority = refinedTask.priority.toLowerCase();
        if (!validPriorities.includes(normalizedPriority)) {
          refinedTask.priority = 'medium';
        } else {
          // Capitalize first letter for consistent display
          refinedTask.priority = normalizedPriority.charAt(0).toUpperCase() + normalizedPriority.slice(1);
        }
      }
      
    } catch (parseError) {
      console.error('Failed to parse AI response:', parseError);
      return res.status(500).json({
        success: false,
        message: 'Failed to parse AI refinement'
      });
    }

    console.log(`✅ Successfully refined task ${taskIndex}`);
    res.json({
      success: true,
      refinedTask,
      originalTaskIndex: taskIndex
    });
    
  } catch (error) {
    console.error('Failed to refine task:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to refine task'
    });
  }
});

export default router;