import { Router } from 'express';
import { db } from '../db';
import { analysisShareLinks, salesAnalyses, meetings, meetingClientLinks, ghlContacts } from '../../shared/schema';
import { eq, and, gt, desc } from 'drizzle-orm';
import crypto from 'crypto';

const router = Router();

// Generate a shareable magic link for analysis
router.post('/meetings/:meetingId/share', async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    const { expiresInDays = 30 } = req.body;

    // Check if meeting has analysis
    const analysis = await db.select()
      .from(salesAnalyses)
      .where(eq(salesAnalyses.meetingId, meetingId))
      .limit(1);

    if (analysis.length === 0) {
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
      const shareUrl = `${req.protocol}://${req.get('host')}/share/${existingLink[0].shareToken}`;
      return res.json({
        success: true,
        shareUrl,
        expiresAt: existingLink[0].expiresAt
      });
    }

    // Generate new share token
    const shareToken = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + expiresInDays);

    await db.insert(analysisShareLinks).values({
      meetingId,
      shareToken,
      expiresAt
    });

    const shareUrl = `${req.protocol}://${req.get('host')}/share/${shareToken}`;

    res.json({
      success: true,
      shareUrl,
      expiresAt
    });
  } catch (error) {
    console.error('Error creating share link:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create share link'
    });
  }
});

// Get analysis by share token (public endpoint)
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

    // Get the analysis data
    const analysis = await db.select()
      .from(salesAnalyses)
      .where(eq(salesAnalyses.meetingId, link.meetingId))
      .limit(1);

    if (analysis.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Analysis not found'
      });
    }

    // Get GHL contact data for pre-filling contact form
    const ghlContactData = await getGHLContactForMeeting(link.meetingId);

    // Update access count and last accessed time
    await db.update(analysisShareLinks)
      .set({
        accessCount: (link.accessCount || 0) + 1,
        lastAccessedAt: new Date()
      })
      .where(eq(analysisShareLinks.id, link.id));

    res.json({
      success: true,
      meeting: link.meeting,
      analysis: analysis[0],
      ghlContact: ghlContactData,
      accessCount: (link.accessCount || 0) + 1,
      expiresAt: link.expiresAt,
      isAccepted: link.isAccepted,
      acceptedAt: link.acceptedAt
    });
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
      console.log(`📧 Found direct GHL contact for meeting ${meetingId}:`, directLink[0].contact.email);
      return {
        ...directLink[0].contact,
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
          console.log(`📧 Found email-based GHL contact for meeting ${meetingId}:`, participant.email);
          return {
            ...emailContact[0],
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

export default router;