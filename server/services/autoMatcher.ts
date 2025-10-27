import { db } from '../db';
import { meetings, ghlContacts, meetingClientLinks } from '../../shared/schema';
import { eq, and, notExists, sql } from 'drizzle-orm';
import { ghlService } from './ghlService';
import { SharedAnalysisLogger } from '../utils/logger';
import { GHLContactPrefillingService } from './ghlContactPrefillingService';

interface MatchingResult {
  totalProcessed: number;
  successfulMatches: number;
  highConfidenceMatches: number;
  lowConfidenceMatches: number;
  failedMatches: number;
}

export class AutoMatcher {
  
  /**
   * Public method to match a single meeting by ID
   */
  async matchMeetingById(meetingId: number): Promise<{
    success: boolean;
    contactId?: number;
    confidenceScore?: number;
    matchMethod?: string;
    error?: string;
  }> {
    try {
      // Fetch the meeting from database
      const [meeting] = await db.select()
        .from(meetings)
        .where(eq(meetings.id, meetingId))
        .limit(1);
      
      if (!meeting) {
        return { success: false, error: 'Meeting not found' };
      }
      
      // Check if already linked
      const existingLink = await db.select()
        .from(meetingClientLinks)
        .where(eq(meetingClientLinks.meetingId, meetingId))
        .limit(1);
      
      if (existingLink.length > 0) {
        SharedAnalysisLogger.info(`✅ Meeting ${meetingId} already linked to contact ${existingLink[0].ghlContactId}`);
        return {
          success: true,
          contactId: existingLink[0].ghlContactId,
          confidenceScore: existingLink[0].confidenceScore || 0,
          matchMethod: existingLink[0].matchMethod || 'existing'
        };
      }
      
      // Perform matching
      return await this.matchSingleMeeting(meeting);
    } catch (error) {
      SharedAnalysisLogger.error(`❌ Error matching meeting ${meetingId}:`, error);
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  }
  
  /**
   * Auto-match all meetings to GHL contacts based on participant emails
   */
  async matchAllMeetings(): Promise<MatchingResult> {
    SharedAnalysisLogger.info('🔍 Starting auto-matching process for all meetings...');
    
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

      SharedAnalysisLogger.info(`📊 Found ${unlinkedMeetings.length} meetings without GHL links`);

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
          
          SharedAnalysisLogger.info(`✅ Meeting ${meeting.id} matched to contact ${matchResult.contactId} (${matchResult.confidenceScore || 0}% confidence)`);
        } else {
          result.failedMatches++;
        }

        // Add small delay to prevent overwhelming the system
        if (result.totalProcessed % 10 === 0) {
          await new Promise(resolve => setTimeout(resolve, 100));
        }
      }

      SharedAnalysisLogger.info(`🎯 Auto-matching complete:`, result);
      
    } catch (error) {
      SharedAnalysisLogger.error('❌ Error during auto-matching:', error);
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
      SharedAnalysisLogger.info(`⚠️ Meeting ${meeting.id} has no participants data: ${JSON.stringify(meeting.participants)}`);
      return { success: false, error: 'No participants found in meeting data' };
    }

    SharedAnalysisLogger.info(`🔍 Processing meeting ${meeting.id}: "${meeting.title}" with ${meeting.participants.length} participants`);
    meeting.participants.forEach((p: any, i: number) => {
      SharedAnalysisLogger.info(`  Participant ${i + 1}: ${JSON.stringify(p)}`);
    });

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
          SharedAnalysisLogger.error(`Error matching email ${participant.email}:`, error);
          continue;
        }
      }
    }

    // Strategy 2: Phone matching (85% confidence - secondary)
    for (const participant of meeting.participants) {
      if (participant.phone && participant.phone.length >= 10) {
        try {
          const phoneMatch = await this.findContactByPhone(participant.phone);
          if (phoneMatch) {
            const success = await this.createMeetingLink(
              meeting.id,
              phoneMatch.id,
              'participant',
              85,
              'phone'
            );
            
            if (success) {
              return {
                success: true,
                contactId: phoneMatch.id,
                confidenceScore: 85,
                matchMethod: 'phone'
              };
            }
          }
        } catch (error) {
          SharedAnalysisLogger.error(`Error matching phone ${participant.phone}:`, error);
          continue;
        }
      }
    }

    // Strategy 3: Participant name matching (75% confidence - uses actual participant data)
    for (const participant of meeting.participants) {
      if (participant.name && participant.name.length >= 3) {
        try {
          const nameMatch = await this.findContactByName(participant.name);
          if (nameMatch) {
            const success = await this.createMeetingLink(
              meeting.id,
              nameMatch.id,
              'participant',
              75,  // Higher confidence than title matching since it's from actual participant data
              'participant_name'
            );
            
            if (success) {
              SharedAnalysisLogger.info(`👤 Participant name match found: "${participant.name}" -> ${nameMatch.firstName} ${nameMatch.lastName} (75% confidence)`);
              return {
                success: true,
                contactId: nameMatch.id,
                confidenceScore: 75,
                matchMethod: 'participant_name'
              };
            }
          }
        } catch (error) {
          SharedAnalysisLogger.error(`Error matching participant name ${participant.name}:`, error);
          continue;
        }
      }
    }

    // Strategy 4: Direct title-to-name matching (65% confidence - lower priority than participant data)
    if (meeting.title) {
      try {
        const directTitleMatch = await this.findContactByDirectTitleMatch(meeting.title);
        if (directTitleMatch) {
          // Check if the name from title conflicts with participant names
          const titleName = `${directTitleMatch.firstName || ''} ${directTitleMatch.lastName || ''}`.trim().toLowerCase();
          let conflictWithParticipants = false;
          
          for (const participant of meeting.participants) {
            if (participant.name) {
              const participantNameLower = participant.name.toLowerCase();
              // If participant name is substantially different from title name, skip title matching
              if (participantNameLower.length > 3 && !participantNameLower.includes(titleName) && !titleName.includes(participantNameLower)) {
                SharedAnalysisLogger.info(`⚠️ Title name "${titleName}" conflicts with participant "${participant.name}", skipping title match`);
                conflictWithParticipants = true;
                break;
              }
            }
          }
          
          if (!conflictWithParticipants) {
            const success = await this.createMeetingLink(
              meeting.id,
              directTitleMatch.id,
              'participant',
              65,  // Lower confidence since title may be unreliable
              'title_direct'
            );
            
            if (success) {
              SharedAnalysisLogger.info(`📝 Direct title match found: "${meeting.title}" -> ${directTitleMatch.firstName} ${directTitleMatch.lastName} (65% confidence)`);
              return {
                success: true,
                contactId: directTitleMatch.id,
                confidenceScore: 65,
                matchMethod: 'title_direct'
              };
            }
          }
        }
      } catch (error) {
        SharedAnalysisLogger.error(`❌ Error in direct title matching for "${meeting.title}":`, error?.message || error);
      }
    }

    // Strategy 5: Title + Calendar matching (70% confidence - calendar validation helps)
    if (meeting.title && meeting.startTime) {
      try {
        const titleMatch = await ghlService.findContactByTitleMatch(
          meeting.title,
          new Date(meeting.startTime),
          new Date(meeting.endTime || meeting.startTime)
        );
        
        if (titleMatch.success && titleMatch.contact) {
          const success = await this.createMeetingLink(
            meeting.id,
            parseInt(titleMatch.contact.id),
            'participant',
            Math.min(titleMatch.confidence, 70),  // Cap at 70% for title-based matching
            'title_calendar'
          );
          
          if (success) {
            SharedAnalysisLogger.info(`📅 Title+Calendar match found: ${meeting.title} -> ${titleMatch.contact.email} (${Math.min(titleMatch.confidence, 70)}% confidence)`);
            return {
              success: true,
              contactId: parseInt(titleMatch.contact.id),
              confidenceScore: Math.min(titleMatch.confidence, 70),
              matchMethod: 'title_calendar'
            };
          }
        } else if (titleMatch && titleMatch.message && !titleMatch.message.includes('No matching calendar appointments')) {
          SharedAnalysisLogger.info(`📅 Title matching attempted for "${meeting.title}": ${titleMatch.message}`);
        }
      } catch (error) {
        SharedAnalysisLogger.error(`❌ Error in title+calendar matching for "${meeting.title}":`, error?.message || error);
      }
    }

    return { success: false, error: 'No matching contacts found using email, phone, participant names, or title strategies' };
  }

  /**
   * Find contact by email with enhanced matching (exact match + domain variations)
   */
  private async findContactByEmail(email: string) {
    const cleanEmail = email.toLowerCase().trim();
    
    // First try exact match
    let contacts = await db.select()
      .from(ghlContacts)
      .where(eq(ghlContacts.email, cleanEmail));
    
    if (contacts.length > 0) return contacts[0];
    
    // Try variations for common email issues
    const emailVariations = this.generateEmailVariations(cleanEmail);
    
    for (const variation of emailVariations) {
      contacts = await db.select()
        .from(ghlContacts)
        .where(eq(ghlContacts.email, variation));
      
      if (contacts.length > 0) {
        SharedAnalysisLogger.info(`📧 Email match found with variation: ${cleanEmail} -> ${variation}`);
        return contacts[0];
      }
    }
    
    return null;
  }

  /**
   * Generate email variations for fuzzy matching
   */
  private generateEmailVariations(email: string): string[] {
    const variations: string[] = [];
    const [localPart, domain] = email.split('@');
    
    if (!localPart || !domain) return variations;
    
    // Remove dots from Gmail addresses (Gmail ignores dots)
    if (domain.includes('gmail.com') || domain.includes('googlemail.com')) {
      variations.push(`${localPart.replace(/\./g, '')}@${domain}`);
    }
    
    // Try with/without periods in local part
    if (localPart.includes('.')) {
      variations.push(`${localPart.replace(/\./g, '')}@${domain}`);
    } else {
      // Add period variations for common patterns
      if (localPart.length > 4) {
        variations.push(`${localPart.slice(0, -4)}.${localPart.slice(-4)}@${domain}`);
      }
    }
    
    // Try common domain variations
    const domainVariations: Record<string, string[]> = {
      'gmail.com': ['googlemail.com'],
      'googlemail.com': ['gmail.com'],
      'yahoo.com': ['yahoo.co.uk', 'ymail.com'],
      'hotmail.com': ['outlook.com', 'live.com'],
      'outlook.com': ['hotmail.com', 'live.com']
    };
    
    if (domainVariations[domain]) {
      domainVariations[domain].forEach((altDomain: string) => {
        variations.push(`${localPart}@${altDomain}`);
      });
    }
    
    return variations;
  }

  /**
   * Find contact by phone with enhanced normalization and fuzzy matching
   */
  private async findContactByPhone(phone: string) {
    const phoneVariations = this.normalizePhoneNumber(phone);
    
    for (const phoneVariation of phoneVariations) {
      const contacts = await db.select()
        .from(ghlContacts)
        .where(eq(ghlContacts.phone, phoneVariation));
      
      if (contacts.length > 0) {
        SharedAnalysisLogger.info(`📞 Phone match found: ${phone} -> ${phoneVariation}`);
        return contacts[0];
      }
    }
    
    return null;
  }

  /**
   * Normalize phone number and generate variations
   */
  private normalizePhoneNumber(phone: string): string[] {
    const variations: string[] = [];
    
    // Remove all non-digit characters
    const digitsOnly = phone.replace(/\D/g, '');
    
    if (digitsOnly.length < 10) return variations;
    
    // Add the clean digits version
    variations.push(digitsOnly);
    
    // For US numbers (10 or 11 digits)
    if (digitsOnly.length === 10) {
      variations.push(`+1${digitsOnly}`);
      variations.push(`1${digitsOnly}`);
      variations.push(`(${digitsOnly.slice(0, 3)}) ${digitsOnly.slice(3, 6)}-${digitsOnly.slice(6)}`);
      variations.push(`${digitsOnly.slice(0, 3)}-${digitsOnly.slice(3, 6)}-${digitsOnly.slice(6)}`);
    } else if (digitsOnly.length === 11 && digitsOnly.startsWith('1')) {
      const withoutCountryCode = digitsOnly.slice(1);
      variations.push(withoutCountryCode);
      variations.push(`+${digitsOnly}`);
      variations.push(`(${withoutCountryCode.slice(0, 3)}) ${withoutCountryCode.slice(3, 6)}-${withoutCountryCode.slice(6)}`);
    }
    
    return variations;
  }

  /**
   * Find contact by name with enhanced fuzzy matching
   */
  private async findContactByName(fullName: string) {
    const cleanName = fullName.trim();
    const nameParts = cleanName.split(/\s+/);
    
    if (nameParts.length < 1) return null;
    
    // Single name handling
    if (nameParts.length === 1) {
      const name = nameParts[0].toLowerCase();
      let contacts = await db.select()
        .from(ghlContacts)
        .where(
          sql`LOWER(first_name) = ${name} OR LOWER(last_name) = ${name}`
        );
      
      if (contacts.length > 0) return contacts[0];
      return null;
    }
    
    const firstName = nameParts[0];
    const lastName = nameParts[nameParts.length - 1];
    
    // Try exact first + last name match (highest confidence)
    let contacts = await db.select()
      .from(ghlContacts)
      .where(
        and(
          sql`LOWER(first_name) = ${firstName.toLowerCase()}`,
          sql`LOWER(last_name) = ${lastName.toLowerCase()}`
        )
      );
    
    if (contacts.length > 0) return contacts[0];
    
    // Try fuzzy matching with Levenshtein-like approach
    contacts = await db.select()
      .from(ghlContacts)
      .where(
        sql`(
          LOWER(first_name) LIKE '%${firstName.toLowerCase()}%' 
          AND LOWER(last_name) LIKE '%${lastName.toLowerCase()}%'
        ) OR (
          LOWER(CONCAT(first_name, ' ', last_name)) LIKE '%${cleanName.toLowerCase()}%'
        )`
      );
    
    // Score and rank results by similarity
    if (contacts.length > 0) {
      const scoredContacts = contacts.map(contact => {
        const contactFullName = `${contact.firstName || ''} ${contact.lastName || ''}`.trim();
        const similarity = this.calculateNameSimilarity(cleanName.toLowerCase(), contactFullName.toLowerCase());
        return { contact, similarity };
      });
      
      // Return the best match if similarity is > 0.6
      scoredContacts.sort((a, b) => b.similarity - a.similarity);
      const bestMatch = scoredContacts[0];
      
      if (bestMatch.similarity > 0.6) {
        SharedAnalysisLogger.info(`📛 Name match found: "${cleanName}" -> "${bestMatch.contact.firstName} ${bestMatch.contact.lastName}" (${Math.round(bestMatch.similarity * 100)}% similarity)`);
        return bestMatch.contact;
      }
    }
    
    return null;
  }

  /**
   * Calculate name similarity using a simple string similarity algorithm
   */
  private calculateNameSimilarity(name1: string, name2: string): number {
    if (name1 === name2) return 1.0;
    
    const longer = name1.length > name2.length ? name1 : name2;
    const shorter = name1.length > name2.length ? name2 : name1;
    
    if (longer.length === 0) return 1.0;
    
    const editDistance = this.levenshteinDistance(longer, shorter);
    return (longer.length - editDistance) / longer.length;
  }

  /**
   * Calculate Levenshtein distance between two strings
   */
  private levenshteinDistance(str1: string, str2: string): number {
    const matrix = [];
    
    for (let i = 0; i <= str2.length; i++) {
      matrix[i] = [i];
    }
    
    for (let j = 0; j <= str1.length; j++) {
      matrix[0][j] = j;
    }
    
    for (let i = 1; i <= str2.length; i++) {
      for (let j = 1; j <= str1.length; j++) {
        if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j] + 1
          );
        }
      }
    }
    
    return matrix[str2.length][str1.length];
  }

  /**
   * Find contact by direct title matching using the GHL Contact Prefilling Service
   */
  private async findContactByDirectTitleMatch(title: string) {
    try {
      // Extract names from meeting title
      const extractedNames = GHLContactPrefillingService.extractNamesFromMeetingTitle(title);
      
      if (extractedNames.length === 0) {
        return null;
      }

      // Find matching contacts
      const matchingContacts = await GHLContactPrefillingService.findMatchingContacts(extractedNames);
      
      if (matchingContacts.length === 0) {
        return null;
      }

      // Get the best match with confidence scoring
      const rankedContacts = matchingContacts
        .map(contact => ({
          contact,
          confidence: GHLContactPrefillingService.calculateNameMatchConfidence(extractedNames, contact)
        }))
        .sort((a, b) => b.confidence - a.confidence);

      const bestMatch = rankedContacts[0];
      
      // Only return high-confidence matches (85% or higher for direct title matching)
      if (bestMatch.confidence >= 0.85) {
        return bestMatch.contact;
      }

      return null;
    } catch (error) {
      SharedAnalysisLogger.error('Error in findContactByDirectTitleMatch:', error);
      return null;
    }
  }

  /**
   * Create meeting-client link with duplicate detection
   */
  private async createMeetingLink(
    meetingId: number,
    contactId: number,
    relationshipType: string,
    confidenceScore: number,
    matchMethod: string
  ): Promise<boolean> {
    try {
      // Check if link already exists
      const existingLink = await db.select()
        .from(meetingClientLinks)
        .where(
          and(
            eq(meetingClientLinks.meetingId, meetingId),
            eq(meetingClientLinks.ghlContactId, contactId)
          )
        );

      if (existingLink.length > 0) {
        SharedAnalysisLogger.info(`🔗 Meeting link already exists: Meeting ${meetingId} -> Contact ${contactId}`);
        
        // Update if new confidence is higher
        if (confidenceScore > (existingLink[0].confidenceScore || 0)) {
          await db.update(meetingClientLinks)
            .set({
              confidenceScore,
              matchMethod,
              relationshipType
            })
            .where(eq(meetingClientLinks.id, existingLink[0].id));
          
          SharedAnalysisLogger.info(`🔄 Updated meeting link with higher confidence: ${confidenceScore}% (${matchMethod})`);
        }
        
        return true;
      }

      // Create new link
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
      SharedAnalysisLogger.error('Error creating meeting link:', error);
      return false;
    }
  }

  /**
   * Bulk match meetings for improved performance
   */
  async bulkMatchMeetings(meetingIds: number[]): Promise<MatchingResult> {
    SharedAnalysisLogger.info(`🔍 Starting bulk matching for ${meetingIds.length} meetings...`);
    
    const result: MatchingResult = {
      totalProcessed: 0,
      successfulMatches: 0,
      highConfidenceMatches: 0,
      lowConfidenceMatches: 0,
      failedMatches: 0
    };

    try {
      // Get all specified meetings that don't already have GHL links
      const unlinkedMeetings = await db.select()
        .from(meetings)
        .where(
          and(
            sql`id = ANY(${meetingIds})`,
            notExists(
              db.select()
                .from(meetingClientLinks)
                .where(eq(meetingClientLinks.meetingId, meetings.id))
            )
          )
        );

      SharedAnalysisLogger.info(`📊 Found ${unlinkedMeetings.length} unlinked meetings from specified list`);

      // Process in batches for better performance
      const batchSize = 5;
      for (let i = 0; i < unlinkedMeetings.length; i += batchSize) {
        const batch = unlinkedMeetings.slice(i, i + batchSize);
        
        const batchPromises = batch.map(async (meeting) => {
          result.totalProcessed++;
          return this.matchSingleMeeting(meeting);
        });

        const batchResults = await Promise.allSettled(batchPromises);
        
        batchResults.forEach((promiseResult, index) => {
          if (promiseResult.status === 'fulfilled') {
            const matchResult = promiseResult.value;
            
            if (matchResult.success) {
              result.successfulMatches++;
              
              if ((matchResult.confidenceScore || 0) >= 90) {
                result.highConfidenceMatches++;
              } else if ((matchResult.confidenceScore || 0) >= 70) {
                result.lowConfidenceMatches++;
              }
              
              SharedAnalysisLogger.info(`✅ Bulk match: Meeting ${batch[index].id} -> Contact ${matchResult.contactId} (${matchResult.confidenceScore || 0}% confidence)`);
            } else {
              result.failedMatches++;
            }
          } else {
            result.failedMatches++;
            SharedAnalysisLogger.error(`❌ Bulk match error for meeting ${batch[index].id}:`, promiseResult.reason);
          }
        });

        // Small delay between batches
        if (i + batchSize < unlinkedMeetings.length) {
          await new Promise(resolve => setTimeout(resolve, 200));
        }
      }

      SharedAnalysisLogger.info(`🎯 Bulk matching complete:`, result);
      
    } catch (error) {
      SharedAnalysisLogger.error('❌ Error during bulk matching:', error);
      throw error;
    }

    return result;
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