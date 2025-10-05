import { storage } from '../storage';
import { meetings, ghlContacts } from '@shared/schema';
import { eq, ilike, or, and, sql } from 'drizzle-orm';
import { db } from '../db';

// Logger for GHL matching operations
const GHLMatchingLogger = {
  info: (message: string, context?: any) => {
    console.log(`[GHL-MATCH] ${message}`, context || '');
  },
  error: (message: string, error: any) => {
    console.error(`[GHL-MATCH ERROR] ${message}`, error);
  },
  debug: (message: string, data?: any) => {
    if (process.env.DEBUG) {
      console.log(`[GHL-MATCH DEBUG] ${message}`, data || '');
    }
  }
};

export interface MatchResult {
  ghlContactId: number | null;
  confidence: number;
  matchMethod: 'email' | 'exact_name' | 'title_pattern' | 'fuzzy' | 'none';
  debugInfo?: {
    extractedName?: { firstName?: string; lastName?: string };
    matchedContact?: { firstName?: string; lastName?: string; email?: string };
  };
}

export class GHLMatchingService {
  // Title patterns for extracting names from meeting titles
  private titlePatterns = [
    // "TradieVA Strategy Session - John Doe"
    { 
      pattern: /TradieVA.*?[-–]\s*(.+?)$/i,
      namePosition: 1,
      type: 'dash_separated'
    },
    // "John Doe TradieVA interview"
    { 
      pattern: /^(.+?)\s+TradieVA\s+/i,
      namePosition: 1,
      type: 'prefix_name'
    },
    // "Check in with John Doe", "Follow up with Jane Smith"
    { 
      pattern: /(?:with|for)\s+(.+?)$/i,
      namePosition: 1,
      type: 'with_pattern'
    },
    // "JOHN DOE mentorship evaluation", "Jane Smith interview"
    { 
      pattern: /^([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)\s+(?:mentorship|evaluation|interview|check|follow)/i,
      namePosition: 1,
      type: 'name_prefix_action'
    },
    // "John / Jane" (collaborative meetings - take first)
    { 
      pattern: /^([^\/]+)\s*\//,
      namePosition: 1,
      type: 'slash_separated'
    },
    // "Mark Christopher Angelo Serrano TradieVA interview" - handle multi-part names
    { 
      pattern: /^([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)\s+TradieVA/i,
      namePosition: 1,
      type: 'multipart_name'
    },
    // "Google Calendar Meeting (not synced)" - skip these
    { 
      pattern: /^Google Calendar Meeting/i,
      namePosition: -1, // Special flag to skip
      type: 'skip'
    }
  ];

  constructor() {
    // Use the imported storage singleton
  }

  /**
   * Main method to match a meeting to a GHL contact
   */
  async matchMeetingToContact(meetingId: number): Promise<MatchResult> {
    try {
      GHLMatchingLogger.info(`Starting match for meeting ${meetingId}`);
      
      // Get meeting details
      const meeting = await storage.getMeetingById(meetingId);
      if (!meeting) {
        GHLMatchingLogger.error(`Meeting ${meetingId} not found`);
        return { ghlContactId: null, confidence: 0, matchMethod: 'none' };
      }

      GHLMatchingLogger.debug('Meeting details', {
        id: meeting.id,
        title: meeting.title,
        participants: meeting.participants
      });

      // Strategy 1: Try email match from participants (highest confidence)
      if (meeting.participants && Array.isArray(meeting.participants)) {
        const participantEmails = (meeting.participants as Array<{name: string, email?: string}>)
          .filter(p => p.email)
          .map(p => p.email!);

        if (participantEmails.length > 0) {
          GHLMatchingLogger.debug('Trying email match', { emails: participantEmails });
          const emailMatch = await this.findContactByEmails(participantEmails);
          if (emailMatch) {
            GHLMatchingLogger.info(`Email match found for meeting ${meetingId}`, {
              contactId: emailMatch.id,
              email: emailMatch.email
            });
            return { 
              ghlContactId: emailMatch.id, 
              confidence: 100, 
              matchMethod: 'email',
              debugInfo: {
                matchedContact: {
                  firstName: emailMatch.firstName || undefined,
                  lastName: emailMatch.lastName || undefined,
                  email: emailMatch.email || undefined
                }
              }
            };
          }
        }
      }

      // Strategy 2: Extract names from title and match
      const extractedName = this.extractNamesFromTitle(meeting.title);
      GHLMatchingLogger.debug('Extracted names from title', extractedName);

      if (extractedName.firstName || extractedName.lastName) {
        // Try exact match first
        const exactMatch = await this.findContactByExactName(extractedName);
        if (exactMatch) {
          GHLMatchingLogger.info(`Exact name match found for meeting ${meetingId}`, {
            contactId: exactMatch.id,
            name: `${exactMatch.firstName} ${exactMatch.lastName}`
          });
          return { 
            ghlContactId: exactMatch.id, 
            confidence: 95, 
            matchMethod: 'exact_name',
            debugInfo: {
              extractedName,
              matchedContact: {
                firstName: exactMatch.firstName || undefined,
                lastName: exactMatch.lastName || undefined,
                email: exactMatch.email || undefined
              }
            }
          };
        }

        // Try title pattern match (case-insensitive)
        const patternMatch = await this.findContactByTitlePattern(meeting.title);
        if (patternMatch) {
          GHLMatchingLogger.info(`Title pattern match found for meeting ${meetingId}`, {
            contactId: patternMatch.id,
            name: `${patternMatch.firstName} ${patternMatch.lastName}`
          });
          return { 
            ghlContactId: patternMatch.id, 
            confidence: 90, 
            matchMethod: 'title_pattern',
            debugInfo: {
              extractedName,
              matchedContact: {
                firstName: patternMatch.firstName || undefined,
                lastName: patternMatch.lastName || undefined,
                email: patternMatch.email || undefined
              }
            }
          };
        }

        // Try fuzzy match as last resort
        const fuzzyMatch = await this.findContactByFuzzyName(extractedName);
        if (fuzzyMatch) {
          GHLMatchingLogger.info(`Fuzzy match found for meeting ${meetingId}`, {
            contactId: fuzzyMatch.id,
            name: `${fuzzyMatch.firstName} ${fuzzyMatch.lastName}`
          });
          return { 
            ghlContactId: fuzzyMatch.id, 
            confidence: 80, 
            matchMethod: 'fuzzy',
            debugInfo: {
              extractedName,
              matchedContact: {
                firstName: fuzzyMatch.firstName || undefined,
                lastName: fuzzyMatch.lastName || undefined,
                email: fuzzyMatch.email || undefined
              }
            }
          };
        }
      }

      GHLMatchingLogger.info(`No match found for meeting ${meetingId}`);
      return { 
        ghlContactId: null, 
        confidence: 0, 
        matchMethod: 'none',
        debugInfo: { extractedName }
      };

    } catch (error) {
      GHLMatchingLogger.error(`Error matching meeting ${meetingId}`, error);
      return { ghlContactId: null, confidence: 0, matchMethod: 'none' };
    }
  }

  /**
   * Find a matching GHL contact using multiple strategies
   * Public method for use by migration scripts
   */
  async findMatchingContact(
    extractedName: { firstName?: string; lastName?: string },
    participants: any[],
    allContacts?: any[]
  ): Promise<any | null> {
    // Try email match from participants first (highest confidence)
    if (participants && Array.isArray(participants)) {
      const participantEmails = participants
        .filter(p => p.email)
        .map(p => p.email!);

      if (participantEmails.length > 0) {
        const emailMatch = await this.findContactByEmails(participantEmails);
        if (emailMatch) {
          return emailMatch;
        }
      }
    }

    // Try exact name match
    if (extractedName.firstName || extractedName.lastName) {
      const exactMatch = await this.findContactByExactName(extractedName);
      if (exactMatch) {
        return exactMatch;
      }

      // Try fuzzy match as last resort
      const fuzzyMatch = await this.findContactByFuzzyName(extractedName);
      if (fuzzyMatch) {
        return fuzzyMatch;
      }
    }

    return null;
  }

  /**
   * Extract names from meeting title using various patterns
   */
  extractNamesFromTitle(title: string): { firstName?: string; lastName?: string } {
    if (!title) return {};

    // Try each pattern
    for (const { pattern, namePosition, type } of this.titlePatterns) {
      // Skip patterns
      if (namePosition === -1) {
        if (pattern.test(title)) {
          GHLMatchingLogger.debug(`Skipping title due to pattern type: ${type}`);
          return {};
        }
        continue;
      }

      const match = title.match(pattern);
      if (match && match[namePosition]) {
        const fullName = match[namePosition].trim();
        GHLMatchingLogger.debug(`Pattern matched`, { type, fullName });

        // Parse the full name into first and last
        return this.parseFullName(fullName);
      }
    }

    // If no patterns match, try to extract any name-like strings
    // This is a fallback for unusual title formats
    const namePattern = /([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)/g;
    const matches = title.match(namePattern);
    if (matches && matches.length > 0) {
      // Take the longest match as it's likely the full name
      const longestMatch = matches.reduce((a, b) => a.length > b.length ? a : b);
      return this.parseFullName(longestMatch);
    }

    return {};
  }

  /**
   * Parse a full name string into first and last name
   */
  private parseFullName(fullName: string): { firstName?: string; lastName?: string } {
    if (!fullName) return {};

    // Clean up the name (remove extra spaces, normalize)
    const cleaned = fullName.trim().replace(/\s+/g, ' ');
    
    // Handle ALL CAPS names
    const normalized = cleaned.split(' ').map(word => {
      // If the entire name is in caps, convert to title case
      if (word === word.toUpperCase() && word.length > 1) {
        return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
      }
      return word;
    }).join(' ');

    const parts = normalized.split(' ').filter(p => p.length > 0);
    
    if (parts.length === 0) return {};
    if (parts.length === 1) {
      // Single name - could be first or last
      return { firstName: parts[0] };
    }
    if (parts.length === 2) {
      return { firstName: parts[0], lastName: parts[1] };
    }
    
    // For multi-part names, take first as firstName and last as lastName
    // Middle names are ignored for matching purposes
    return { 
      firstName: parts[0], 
      lastName: parts[parts.length - 1]
    };
  }

  /**
   * Find contact by email addresses
   */
  private async findContactByEmails(emails: string[]): Promise<any> {
    try {
      const contact = await db
        .select()
        .from(ghlContacts)
        .where(
          or(
            ...emails.map(email => 
              eq(ghlContacts.email, email)
            )
          )
        )
        .limit(1);

      return contact[0] || null;
    } catch (error) {
      GHLMatchingLogger.error('Error finding contact by email', error);
      return null;
    }
  }

  /**
   * Find contact by exact name match
   */
  private async findContactByExactName(name: { firstName?: string; lastName?: string }): Promise<any> {
    if (!name.firstName && !name.lastName) return null;

    try {
      const conditions = [];
      
      if (name.firstName && name.lastName) {
        // Both names provided - match both
        conditions.push(
          and(
            eq(ghlContacts.firstName, name.firstName),
            eq(ghlContacts.lastName, name.lastName)
          )
        );
      } else if (name.firstName) {
        // Only first name
        conditions.push(eq(ghlContacts.firstName, name.firstName));
      } else if (name.lastName) {
        // Only last name
        conditions.push(eq(ghlContacts.lastName, name.lastName));
      }

      if (conditions.length === 0) return null;

      const contact = await db
        .select()
        .from(ghlContacts)
        .where(or(...conditions))
        .limit(1);

      return contact[0] || null;
    } catch (error) {
      GHLMatchingLogger.error('Error finding contact by exact name', error);
      return null;
    }
  }

  /**
   * Find contact by matching names in the title (case-insensitive)
   */
  private async findContactByTitlePattern(title: string): Promise<any> {
    try {
      // Use SQL to check if firstName or lastName appears in the title (case-insensitive)
      const contact = await db
        .select()
        .from(ghlContacts)
        .where(
          or(
            sql`LOWER(${title}) LIKE LOWER('%' || ${ghlContacts.firstName} || '%')`,
            sql`LOWER(${title}) LIKE LOWER('%' || ${ghlContacts.lastName} || '%')`
          )
        )
        .limit(1);

      return contact[0] || null;
    } catch (error) {
      GHLMatchingLogger.error('Error finding contact by title pattern', error);
      return null;
    }
  }

  /**
   * Find contact using fuzzy matching (for typos and variations)
   */
  private async findContactByFuzzyName(name: { firstName?: string; lastName?: string }): Promise<any> {
    if (!name.firstName && !name.lastName) return null;

    try {
      const conditions = [];
      
      // Use ILIKE for case-insensitive partial matching
      if (name.firstName) {
        conditions.push(ilike(ghlContacts.firstName, `%${name.firstName}%`));
      }
      if (name.lastName) {
        conditions.push(ilike(ghlContacts.lastName, `%${name.lastName}%`));
      }

      if (conditions.length === 0) return null;

      const contact = await db
        .select()
        .from(ghlContacts)
        .where(or(...conditions))
        .limit(1);

      return contact[0] || null;
    } catch (error) {
      GHLMatchingLogger.error('Error finding contact by fuzzy name', error);
      return null;
    }
  }

  /**
   * Batch process all meetings to match with GHL contacts
   */
  async matchAllMeetings(batchSize = 100): Promise<{ matched: number; failed: number; total: number }> {
    GHLMatchingLogger.info('Starting batch matching of all meetings');
    
    let matched = 0;
    let failed = 0;
    let offset = 0;
    let total = 0;

    try {
      while (true) {
        // Get batch of meetings without GHL contact ID
        const meetingsBatch = await db
          .select()
          .from(meetings)
          .where(sql`ghl_contact_id IS NULL`)
          .limit(batchSize)
          .offset(offset);

        if (meetingsBatch.length === 0) break;

        total += meetingsBatch.length;
        GHLMatchingLogger.info(`Processing batch: ${offset} to ${offset + meetingsBatch.length}`);

        // Process each meeting
        for (const meeting of meetingsBatch) {
          const result = await this.matchMeetingToContact(meeting.id);
          
          if (result.ghlContactId) {
            // Update the meeting with the matched contact ID
            await db
              .update(meetings)
              .set({ ghlContactId: result.ghlContactId })
              .where(eq(meetings.id, meeting.id));
            
            matched++;
            GHLMatchingLogger.debug(`Matched meeting ${meeting.id} to contact ${result.ghlContactId}`);
          } else {
            failed++;
            GHLMatchingLogger.debug(`No match for meeting ${meeting.id}: ${meeting.title}`);
          }
        }

        offset += batchSize;
        
        // Progress update
        if (total % 500 === 0) {
          GHLMatchingLogger.info(`Progress: ${total} meetings processed, ${matched} matched, ${failed} unmatched`);
        }
      }

      GHLMatchingLogger.info('Batch matching completed', { total, matched, failed });
      return { total, matched, failed };
      
    } catch (error) {
      GHLMatchingLogger.error('Error in batch matching', error);
      return { total, matched, failed };
    }
  }

  /**
   * Update a single meeting with GHL contact ID
   */
  async updateMeetingContact(meetingId: number, ghlContactId: number): Promise<void> {
    try {
      await db
        .update(meetings)
        .set({ ghlContactId })
        .where(eq(meetings.id, meetingId));
      
      GHLMatchingLogger.info(`Updated meeting ${meetingId} with GHL contact ${ghlContactId}`);
    } catch (error) {
      GHLMatchingLogger.error(`Error updating meeting ${meetingId}`, error);
      throw error;
    }
  }
}