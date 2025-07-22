import { db } from '../db';
import { meetings, ghlContacts, meetingClientLinks } from '../../shared/schema';
import { eq, and, notExists } from 'drizzle-orm';
import { ghlService } from './ghlService';

interface MatchingResult {
  totalProcessed: number;
  successfulMatches: number;
  highConfidenceMatches: number;
  lowConfidenceMatches: number;
  failedMatches: number;
}

export class AutoMatcher {
  
  /**
   * Auto-match all meetings to GHL contacts based on participant emails
   */
  async matchAllMeetings(): Promise<MatchingResult> {
    console.log('🔍 Starting auto-matching process for all meetings...');
    
    const result: MatchingResult = {
      totalProcessed: 0,
      successfulMatches: 0,
      highConfidenceMatches: 0,
      lowConfidenceMatches: 0,
      failedMatches: 0
    };

    try {
      // Get all meetings that don't already have GHL links
      const unlinkedMeetings = await db.select()
        .from(meetings)
        .where(
          notExists(
            db.select()
              .from(meetingClientLinks)
              .where(eq(meetingClientLinks.meetingId, meetings.id))
          )
        );

      console.log(`📊 Found ${unlinkedMeetings.length} meetings without GHL links`);

      for (const meeting of unlinkedMeetings) {
        result.totalProcessed++;
        
        const matchResult = await this.matchSingleMeeting(meeting);
        
        if (matchResult.success) {
          result.successfulMatches++;
          
          if (matchResult.confidenceScore >= 90) {
            result.highConfidenceMatches++;
          } else if (matchResult.confidenceScore >= 70) {
            result.lowConfidenceMatches++;
          }
          
          console.log(`✅ Meeting ${meeting.id} matched to contact ${matchResult.contactId} (${matchResult.confidenceScore}% confidence)`);
        } else {
          result.failedMatches++;
        }

        // Add small delay to prevent overwhelming the system
        if (result.totalProcessed % 10 === 0) {
          await new Promise(resolve => setTimeout(resolve, 100));
        }
      }

      console.log(`🎯 Auto-matching complete:`, result);
      
    } catch (error) {
      console.error('❌ Error during auto-matching:', error);
      throw error;
    }

    return result;
  }

  /**
   * Match a single meeting to GHL contacts
   */
  private async matchSingleMeeting(meeting: any): Promise<{
    success: boolean;
    contactId?: number;
    confidenceScore?: number;
    matchMethod?: string;
    error?: string;
  }> {
    if (!meeting.participantEmails || meeting.participantEmails.length === 0) {
      return { success: false, error: 'No participant emails found' };
    }

    // Try to match each participant email (highest confidence first)
    for (const email of meeting.participantEmails) {
      if (!email || !email.includes('@')) continue;

      try {
        const match = await ghlService.matchMeetingToContact(email);
        
        if (match) {
          // Create the link in database
          const success = await ghlService.linkMeetingToContact(
            meeting.id,
            match.contactId,
            'participant',
            match.confidenceScore,
            match.matchMethod
          );

          if (success) {
            return {
              success: true,
              contactId: match.contactId,
              confidenceScore: match.confidenceScore,
              matchMethod: match.matchMethod
            };
          }
        }
      } catch (error) {
        console.error(`⚠️ Error matching email ${email} for meeting ${meeting.id}:`, error);
        continue; // Try next email
      }
    }

    return { success: false, error: 'No matching contacts found' };
  }

  /**
   * Get matching statistics for reporting
   */
  async getMatchingStats(): Promise<{
    totalMeetings: number;
    linkedMeetings: number;
    unlinkedMeetings: number;
    averageConfidence: number;
    matchMethodBreakdown: Record<string, number>;
  }> {
    const totalMeetingsResult = await db.select().from(meetings);
    const totalMeetings = totalMeetingsResult.length;

    const linkedMeetingsResult = await db.select({
      confidenceScore: meetingClientLinks.confidenceScore,
      matchMethod: meetingClientLinks.matchMethod
    }).from(meetingClientLinks);


    const linkedMeetings = linkedMeetingsResult.length;
    const unlinkedMeetings = totalMeetings - linkedMeetings;

    const averageConfidence = linkedMeetings > 0 
      ? linkedMeetingsResult.reduce((sum, link) => sum + (link.confidenceScore || 0), 0) / linkedMeetings
      : 0;

    const matchMethodBreakdown: Record<string, number> = {};
    linkedMeetingsResult.forEach(link => {
      const method = link.matchMethod || 'unknown';
      matchMethodBreakdown[method] = (matchMethodBreakdown[method] || 0) + 1;
    });

    return {
      totalMeetings,
      linkedMeetings,
      unlinkedMeetings,
      averageConfidence: Math.round(averageConfidence),
      matchMethodBreakdown
    };
  }
}

export const autoMatcher = new AutoMatcher();