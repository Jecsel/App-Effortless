import { db } from '../db';
import { meetings, ghlContacts, meetingClientLinks } from '../../shared/schema';
import { eq, and, notExists, sql } from 'drizzle-orm';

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
          
          if ((matchResult.confidenceScore || 0) >= 90) {
            result.highConfidenceMatches++;
          } else if ((matchResult.confidenceScore || 0) >= 70) {
            result.lowConfidenceMatches++;
          }
          
          console.log(`✅ Meeting ${meeting.id} matched to contact ${matchResult.contactId} (${matchResult.confidenceScore || 0}% confidence)`);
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
   * Match a single meeting to GHL contacts using multiple strategies
   */
  private async matchSingleMeeting(meeting: any): Promise<{
    success: boolean;
    contactId?: number;
    confidenceScore?: number;
    matchMethod?: string;
    error?: string;
  }> {
    if (!meeting.participants || !Array.isArray(meeting.participants)) {
      return { success: false, error: 'No participants found in meeting data' };
    }

    // Strategy 1: Email matching (95% confidence - most reliable)
    for (const participant of meeting.participants) {
      if (participant.email && participant.email.includes('@')) {
        try {
          const emailMatch = await this.findContactByEmail(participant.email);
          if (emailMatch) {
            const success = await this.createMeetingLink(
              meeting.id,
              emailMatch.id,
              'participant',
              95,
              'email'
            );
            
            if (success) {
              return {
                success: true,
                contactId: emailMatch.id,
                confidenceScore: 95,
                matchMethod: 'email'
              };
            }
          }
        } catch (error) {
          console.error(`Error matching email ${participant.email}:`, error);
          continue;
        }
      }
    }

    // Strategy 2: Name matching (70% confidence - secondary)
    for (const participant of meeting.participants) {
      if (participant.name && participant.name.length >= 3) {
        try {
          const nameMatch = await this.findContactByName(participant.name);
          if (nameMatch) {
            const success = await this.createMeetingLink(
              meeting.id,
              nameMatch.id,
              'participant',
              70,
              'name'
            );
            
            if (success) {
              return {
                success: true,
                contactId: nameMatch.id,
                confidenceScore: 70,
                matchMethod: 'name'
              };
            }
          }
        } catch (error) {
          console.error(`Error matching name ${participant.name}:`, error);
          continue;
        }
      }
    }

    return { success: false, error: 'No matching contacts found using email or name strategies' };
  }

  /**
   * Find contact by email (exact match)
   */
  private async findContactByEmail(email: string) {
    const contacts = await db.select()
      .from(ghlContacts)
      .where(eq(ghlContacts.email, email.toLowerCase()));
    
    return contacts.length > 0 ? contacts[0] : null;
  }

  /**
   * Find contact by phone (fuzzy matching) - for future use
   */
  private async findContactByPhone(phone: string) {
    // Clean phone number (remove spaces, dashes, parentheses)
    const cleanPhone = phone.replace(/[\s\-\(\)]/g, '');
    
    // Try exact match first
    const contacts = await db.select()
      .from(ghlContacts)
      .where(eq(ghlContacts.phone, cleanPhone));
    
    if (contacts.length > 0) return contacts[0];
    
    return null;
  }

  /**
   * Find contact by name (fuzzy matching)
   */
  private async findContactByName(fullName: string) {
    const nameParts = fullName.trim().split(/\s+/);
    if (nameParts.length < 2) return null;
    
    const firstName = nameParts[0];
    const lastName = nameParts[nameParts.length - 1];
    
    // Try exact first + last name match
    let contacts = await db.select()
      .from(ghlContacts)
      .where(
        and(
          sql`LOWER(first_name) = ${firstName.toLowerCase()}`,
          sql`LOWER(last_name) = ${lastName.toLowerCase()}`
        )
      );
    
    if (contacts.length > 0) return contacts[0];
    
    // Try partial name matching
    contacts = await db.select()
      .from(ghlContacts)
      .where(
        sql`(LOWER(first_name) LIKE '%${firstName.toLowerCase()}%' AND LOWER(last_name) LIKE '%${lastName.toLowerCase()}%') OR 
            (LOWER(CONCAT(first_name, ' ', last_name)) LIKE '%${fullName.toLowerCase()}%')`
      );
    
    return contacts.length > 0 ? contacts[0] : null;
  }

  /**
   * Create meeting-client link
   */
  private async createMeetingLink(
    meetingId: number,
    contactId: number,
    relationshipType: string,
    confidenceScore: number,
    matchMethod: string
  ): Promise<boolean> {
    try {
      await db.insert(meetingClientLinks).values({
        meetingId,
        ghlContactId: contactId,
        relationshipType,
        confidenceScore,
        matchMethod,
        verifiedByUser: false
      });
      return true;
    } catch (error) {
      console.error('Error creating meeting link:', error);
      return false;
    }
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