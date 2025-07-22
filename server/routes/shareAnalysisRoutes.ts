import { Router } from 'express';
import { db } from '../db';
import { analysisShareLinks, salesAnalyses, meetings } from '../../shared/schema';
import { eq, and, gt } from 'drizzle-orm';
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

    // Check if there's an existing valid share link
    const existingLink = await db.select()
      .from(analysisShareLinks)
      .where(and(
        eq(analysisShareLinks.meetingId, meetingId),
        gt(analysisShareLinks.expiresAt, new Date())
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

    // Check if link has expired
    if (link.expiresAt && new Date() > link.expiresAt) {
      return res.status(410).json({
        success: false,
        message: 'Share link has expired'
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
      accessCount: (link.accessCount || 0) + 1,
      expiresAt: link.expiresAt
    });
  } catch (error) {
    console.error('Error accessing shared analysis:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to access shared analysis'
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

export default router;