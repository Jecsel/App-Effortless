// Service for pre-filling contact information from GHL data
import { eq, ilike, or } from 'drizzle-orm';
import { db } from '../db';
import { meetingClientLinks, ghlContacts, meetings } from '../../shared/schema';

interface ContactPrefillData {
  fullName?: string;
  email?: string;
  mobile?: string;
  companyName?: string;
  website?: string;
  industryType?: string;
  businessDescription?: string;
  businessRunningLength?: string;
  source: 'ghl_linked' | 'ghl_auto_match' | 'none';
  confidence: number;
}

export class GHLContactPrefillingService {
  /**
   * Get pre-fill contact data for a specific meeting
   */
  static async getContactDataForMeeting(meetingId: number): Promise<ContactPrefillData> {
    try {
      // First, try to find a linked contact via meeting_client_links
      const linkedContact = await db
        .select({
          id: ghlContacts.id,
          firstName: ghlContacts.firstName,
          lastName: ghlContacts.lastName,
          email: ghlContacts.email,
          phone: ghlContacts.phone,
          companyName: ghlContacts.companyName,
          customFields: ghlContacts.customFields,
          confidenceScore: meetingClientLinks.confidenceScore,
          matchMethod: meetingClientLinks.matchMethod,
        })
        .from(meetingClientLinks)
        .leftJoin(ghlContacts, eq(meetingClientLinks.ghlContactId, ghlContacts.id))
        .where(eq(meetingClientLinks.meetingId, meetingId))
        .limit(1);

      if (linkedContact.length > 0 && linkedContact[0].email) {
        const contact = linkedContact[0];
        const fullName = this.formatFullName(contact.firstName, contact.lastName);
        const website = this.extractWebsiteFromContact(contact);
        const industryType = this.extractIndustryFromContact(contact);
        const businessDescription = this.extractBusinessDescriptionFromContact(contact);
        
        console.log(`[GHL Prefill] Found linked contact for meeting ${meetingId}:`, {
          fullName,
          email: contact.email,
          method: contact.matchMethod,
          confidence: contact.confidenceScore
        });
        
        return {
          fullName: fullName || undefined,
          email: contact.email || undefined,
          mobile: contact.phone || undefined,
          companyName: contact.companyName || undefined,
          website: website || undefined,
          industryType: industryType || undefined,
          businessDescription: businessDescription || undefined,
          source: 'ghl_linked',
          confidence: (contact.confidenceScore || 80) / 100, // Convert to 0-1 scale
        };
      }

      // If no linked contact, try auto-matching by meeting title
      const autoMatchResult = await this.autoMatchContactByMeetingTitle(meetingId);
      if (autoMatchResult) {
        console.log(`[GHL Prefill] Auto-matched contact for meeting ${meetingId} by title`);
        return autoMatchResult;
      }

      // Try auto-matching by participant emails as last resort
      const participantMatchResult = await this.autoMatchContactByParticipants(meetingId);
      if (participantMatchResult) {
        console.log(`[GHL Prefill] Auto-matched contact for meeting ${meetingId} by participants`);
        return participantMatchResult;
      }

      // No matches found
      console.log(`[GHL Prefill] No contact match found for meeting ${meetingId}`);
      return {
        source: 'none',
        confidence: 0,
      };

    } catch (error) {
      console.error(`[GHL Prefill] Error getting contact data for meeting ${meetingId}:`, error);
      return {
        source: 'none',
        confidence: 0,
      };
    }
  }

  /**
   * Auto-match contact by analyzing meeting title for names
   */
  static async autoMatchContactByMeetingTitle(meetingId: number): Promise<ContactPrefillData | null> {
    try {
      // Get meeting title
      const meeting = await db
        .select({ title: meetings.title })
        .from(meetings)
        .where(eq(meetings.id, meetingId))
        .limit(1);

      if (meeting.length === 0 || !meeting[0].title) {
        return null;
      }

      const meetingTitle = meeting[0].title;
      const extractedNames = this.extractNamesFromMeetingTitle(meetingTitle);

      if (extractedNames.length === 0) {
        return null;
      }

      // Search for matching contacts
      const matchingContacts = await this.findMatchingContacts(extractedNames);

      if (matchingContacts.length === 0) {
        return null;
      }

      // Sort contacts by match quality and take the best one
      const rankedContacts = matchingContacts
        .map(contact => ({
          contact,
          confidence: this.calculateNameMatchConfidence(extractedNames, contact)
        }))
        .sort((a, b) => b.confidence - a.confidence);

      const bestMatch = rankedContacts[0].contact;
      const confidence = rankedContacts[0].confidence;
      const fullName = this.formatFullName(bestMatch.firstName, bestMatch.lastName);

      const website = this.extractWebsiteFromContact(bestMatch);
      const industryType = this.extractIndustryFromContact(bestMatch);
      const businessDescription = this.extractBusinessDescriptionFromContact(bestMatch);

      return {
        fullName: fullName || undefined,
        email: bestMatch.email || undefined,
        mobile: bestMatch.phone || undefined,
        companyName: bestMatch.companyName || undefined,
        website: website || undefined,
        industryType: industryType || undefined,
        businessDescription: businessDescription || undefined,
        source: 'ghl_auto_match',
        confidence: confidence,
      };

    } catch (error) {
      console.error('Error in autoMatchContactByMeetingTitle:', error);
      return null;
    }
  }

  /**
   * Extract potential names from meeting titles
   */
  static extractNamesFromMeetingTitle(title: string): string[] {
    const names: string[] = [];
    
    // Common patterns in meeting titles:
    // "TradieVA Strategy Session - CL Charlotte Liaris"
    // "Strategy Session with Dion"
    // "Meeting with John Smith"
    // "Call - Sarah Johnson"
    
    // First, try to extract names using specific patterns
    
    // Pattern 1: "... with [Name]" - Works for "Strategy Session with Dion", "Meeting with John", etc.
    const withPattern = /\bwith\s+([A-Z][a-zA-Z]*(?:\s+[A-Z][a-zA-Z]*)*)/i;
    const withMatch = title.match(withPattern);
    if (withMatch && withMatch[1]) {
      const extractedName = withMatch[1].trim();
      // Handle initials before the name (e.g., "with CL Charlotte")
      const nameWithoutInitials = extractedName.replace(/^[A-Z]{1,3}\s+/, '');
      if (nameWithoutInitials) {
        names.push(nameWithoutInitials);
      }
    }
    
    // Pattern 2: "... - [Name]" - Works for "TradieVA Strategy Session - Charlotte", "Call - Sarah"
    const dashPattern = /[-–]\s*([A-Z]{1,3}\s+)?([A-Z][a-zA-Z]*(?:\s+[A-Z][a-zA-Z]*)*)/;
    const dashMatch = title.match(dashPattern);
    if (dashMatch && dashMatch[2]) {
      const extractedName = dashMatch[2].trim();
      if (!names.includes(extractedName)) {
        names.push(extractedName);
      }
    }
    
    // If no names found with specific patterns, try the general approach
    if (names.length === 0) {
      // Remove common meeting prefixes but preserve the structure for further analysis
      let cleanTitle = title
        .replace(/^(TradieVA|TradeVA)\s+/i, '') // Remove TradieVA prefix
        .replace(/\s*\(.*\)$/g, '') // Remove parentheses content
        .trim();
      
      // Skip common meeting-only terms that don't contain names
      const meetingOnlyTerms = [
        'Strategy Session', 'Strategy Meeting', 'Team Meeting', 
        'Staff Meeting', 'Board Meeting', 'Planning Session'
      ];
      
      const isMeetingOnlyTerm = meetingOnlyTerms.some(term => 
        cleanTitle.toLowerCase() === term.toLowerCase()
      );
      
      if (!isMeetingOnlyTerm) {
        // Remove meeting-related prefixes only if they're not followed by "with"
        cleanTitle = cleanTitle
          .replace(/^(Meeting|Call|Session|Interview|Discussion)\s+(?!with)/i, '')
          .replace(/^Strategy\s+Session\s+(?!with)/i, '') // Handle "Strategy Session" specifically
          .trim();
        
        // Split by separators and extract potential names
        const segments = cleanTitle.split(/[|,;&]/);
        
        for (const segment of segments) {
          let trimmed = segment.trim();
          
          // Skip if this segment is just meeting terminology
          if (/^(Strategy|Session|Meeting|Call|Discussion|Interview)$/i.test(trimmed)) {
            continue;
          }
          
          // Handle initials format like "CL Charlotte Liaris"
          const initialsMatch = trimmed.match(/^[A-Z]{1,3}\s+(.+)$/);
          if (initialsMatch) {
            trimmed = initialsMatch[1];
          }
          
          // Look for name patterns (1-3 words that could be names)
          const words = trimmed.split(/\s+/);
          
          if (words.length >= 1 && words.length <= 3) {
            const isLikelyName = words.every(word => 
              /^[A-Z][a-z]*$/.test(word) || // Capitalized word
              /^[A-Z]{2,}$/.test(word) // All caps
            );
            
            if (isLikelyName) {
              const possibleName = words.join(' ');
              
              // Exclude common meeting terms
              const excludeTerms = ['Strategy Session', 'Meeting Call', 'Discussion Session'];
              const isExcluded = excludeTerms.some(term => 
                possibleName.toLowerCase() === term.toLowerCase()
              );
              
              if (!isExcluded && !names.includes(possibleName)) {
                names.push(possibleName);
              }
            }
          }
        }
      }
    }

    return names;
  }

  /**
   * Format full name by removing initials and properly capitalizing
   */
  static formatFullName(firstName?: string | null, lastName?: string | null): string {
    // Helper to capitalize words properly
    const capitalize = (str: string): string => {
      return str.split(' ').map(word => 
        word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
      ).join(' ');
    };

    // Helper to check if string looks like initials
    const isInitials = (str: string): boolean => {
      // Only consider single letters or 2-letter combos (like "CL", "MP") as initials
      // But not 3-letter words which are likely short names (like "max", "ben", "joe")
      return str.length <= 2 && /^[a-zA-Z]{1,2}$/.test(str);
    };

    let first = firstName?.trim() || '';
    let last = lastName?.trim() || '';

    // If first name looks like initials, try to extract real name from last name
    if (first && isInitials(first)) {
      // Check if last name contains multiple words (might have the real first name)
      const lastWords = last.split(' ').filter(w => w.length > 0);
      
      if (lastWords.length >= 2) {
        // Last name contains multiple words, first word might be the real first name
        first = lastWords[0];
        last = lastWords.slice(1).join(' ');
      } else {
        // Just remove the initials
        first = '';
      }
    }

    // Build the full name
    const nameParts = [];
    if (first && !isInitials(first)) {
      nameParts.push(capitalize(first));
    }
    if (last) {
      nameParts.push(capitalize(last));
    }

    return nameParts.join(' ').trim();
  }

  /**
   * Find matching contacts by name similarity
   */
  static async findMatchingContacts(names: string[]): Promise<any[]> {
    const contacts = [];
    const { and } = await import('drizzle-orm');
    
    for (const name of names) {
      const nameParts = name.split(' ');
      const firstName = nameParts[0];
      const lastName = nameParts.slice(1).join(' ');

      if (lastName) {
        // Search for contacts with both first AND last name matching (case-insensitive)
        const exactMatches = await db
          .select()
          .from(ghlContacts)
          .where(
            and(
              ilike(ghlContacts.firstName, firstName),
              ilike(ghlContacts.lastName, lastName)
            )
          )
          .limit(10);

        if (exactMatches.length > 0) {
          contacts.push(...exactMatches);
        } else {
          // If no exact match, try partial matches
          const partialMatches = await db
            .select()
            .from(ghlContacts)
            .where(
              or(
                and(
                  ilike(ghlContacts.firstName, `%${firstName}%`),
                  ilike(ghlContacts.lastName, `%${lastName}%`)
                ),
                // Also try searching by full name in either field
                ilike(ghlContacts.firstName, `%${name}%`),
                ilike(ghlContacts.lastName, `%${name}%`)
              )
            )
            .limit(10);
          
          contacts.push(...partialMatches);
        }
      } else {
        // Search by first name only
        const firstNameMatches = await db
          .select()
          .from(ghlContacts)
          .where(
            ilike(ghlContacts.firstName, firstName)
          )
          .limit(5);

        contacts.push(...firstNameMatches);
      }
    }

    // Remove duplicates based on contact ID
    const uniqueContacts = Array.from(
      new Map(contacts.map(c => [c.id, c])).values()
    );

    return uniqueContacts;
  }

  /**
   * Calculate confidence score for name matching
   */
  static calculateNameMatchConfidence(extractedNames: string[], contact: any): number {
    const contactFullName = `${contact.firstName || ''} ${contact.lastName || ''}`.trim().toLowerCase();
    let maxConfidence = 0;
    
    for (const name of extractedNames) {
      const extractedNameLower = name.toLowerCase();
      let confidence = 0;
      
      // Exact full name match gets very high confidence
      if (contactFullName === extractedNameLower) {
        confidence = 0.95;
      }
      // Both first and last name match (even if order different)
      else if (this.hasBothNamesMatch(extractedNameLower, contactFullName)) {
        confidence = 0.90;
      }
      // Partial full name match gets high confidence
      else if (contactFullName.includes(extractedNameLower) || extractedNameLower.includes(contactFullName)) {
        confidence = 0.75;
      }
      // First name or last name match gets medium confidence
      else {
        const nameParts = extractedNameLower.split(' ');
        const contactParts = contactFullName.split(' ');
        
        const matchingParts = nameParts.filter(part => contactParts.includes(part));
        if (matchingParts.length > 0) {
          confidence = 0.50 + (matchingParts.length * 0.1); // Higher for more matching parts
        }
      }
      
      maxConfidence = Math.max(maxConfidence, confidence);
    }
    
    return maxConfidence;
  }

  /**
   * Check if both first and last names match between extracted and contact
   */
  static hasBothNamesMatch(extractedName: string, contactName: string): boolean {
    const extractedParts = extractedName.split(' ');
    const contactParts = contactName.split(' ');
    
    if (extractedParts.length >= 2 && contactParts.length >= 2) {
      const firstName = extractedParts[0];
      const lastName = extractedParts[extractedParts.length - 1];
      
      return contactParts.includes(firstName) && contactParts.includes(lastName);
    }
    
    return false;
  }

  /**
   * Format phone number for display/input
   */
  static formatPhoneNumber(phone: string): string {
    if (!phone) return '';
    
    // Remove non-digits
    const cleaned = phone.replace(/\D/g, '');
    
    // Format as +61 xxx xxx xxx for Australian numbers
    if (cleaned.startsWith('61') && cleaned.length === 11) {
      return `+${cleaned.slice(0, 2)} ${cleaned.slice(2, 5)} ${cleaned.slice(5, 8)} ${cleaned.slice(8)}`;
    }
    
    // Format as +1 xxx xxx xxxx for US numbers
    if (cleaned.startsWith('1') && cleaned.length === 11) {
      return `+${cleaned.slice(0, 1)} ${cleaned.slice(1, 4)} ${cleaned.slice(4, 7)} ${cleaned.slice(7)}`;
    }
    
    // For other formats, just return with + prefix if it doesn't have one
    return phone.startsWith('+') ? phone : `+${cleaned}`;
  }

  /**
   * Validate and clean contact data
   */
  static validateContactData(data: Partial<ContactPrefillData>): Partial<ContactPrefillData> {
    const result: Partial<ContactPrefillData> = {};

    if (data.fullName && data.fullName.trim().length > 0) {
      result.fullName = data.fullName.trim();
    }

    if (data.email && this.isValidEmail(data.email)) {
      result.email = data.email.toLowerCase().trim();
    }

    if (data.mobile && data.mobile.trim().length > 0) {
      result.mobile = this.formatPhoneNumber(data.mobile);
    }

    if (data.companyName && data.companyName.trim().length > 0) {
      result.companyName = data.companyName.trim();
    }

    return result;
  }

  /**
   * Extract website URL from GHL contact data
   */
  private static extractWebsiteFromContact(contact: any): string {
    if (!contact) return '';

    // Check custom fields for website
    if (contact.customFields) {
      const customFields = typeof contact.customFields === 'string' 
        ? JSON.parse(contact.customFields) 
        : contact.customFields;
      
      const websiteFields = ['website', 'companyWebsite', 'url', 'domain', 'Website', 'Company Website'];
      for (const field of websiteFields) {
        if (customFields[field]) {
          return this.formatWebsiteUrl(customFields[field]);
        }
      }
    }

    // Derive from email domain if available
    if (contact.email) {
      const domain = contact.email.split('@')[1];
      if (domain && !this.isCommonEmailProvider(domain)) {
        return `https://www.${domain}`;
      }
    }

    // Derive from company name if available
    if (contact.companyName) {
      const cleanName = contact.companyName.toLowerCase()
        .replace(/[^a-z0-9]/g, '')
        .replace(/\s+/g, '');
      return `https://www.${cleanName}.com.au`;
    }

    return '';
  }

  /**
   * Format website URL to ensure proper protocol
   */
  private static formatWebsiteUrl(url: string): string {
    if (!url) return '';
    
    const cleanUrl = url.trim();
    if (cleanUrl.startsWith('http://') || cleanUrl.startsWith('https://')) {
      return cleanUrl;
    }
    
    return `https://${cleanUrl}`;
  }

  /**
   * Check if domain is a common email provider
   */
  private static isCommonEmailProvider(domain: string): boolean {
    const commonProviders = [
      'gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 
      'icloud.com', 'aol.com', 'live.com', 'msn.com'
    ];
    return commonProviders.includes(domain.toLowerCase());
  }

  /**
   * Extract industry type from GHL contact data
   */
  private static extractIndustryFromContact(contact: any): string {
    if (!contact) return '';

    // Check custom fields for industry
    if (contact.customFields) {
      const customFields = typeof contact.customFields === 'string' 
        ? JSON.parse(contact.customFields) 
        : contact.customFields;
      
      const industryFields = ['industry', 'Industry', 'business_type', 'Business Type', 'sector', 'Sector'];
      for (const field of industryFields) {
        if (customFields[field]) {
          return customFields[field];
        }
      }
    }

    // Derive from company name patterns
    if (contact.companyName) {
      const name = contact.companyName.toLowerCase();
      if (name.includes('plumbing')) return 'Plumbing Services';
      if (name.includes('electrical')) return 'Electrical Services';
      if (name.includes('construction') || name.includes('building')) return 'Construction';
      if (name.includes('marketing') || name.includes('digital')) return 'Marketing Agency';
      if (name.includes('consulting')) return 'Business Consulting';
    }

    return '';
  }

  /**
   * Extract business description from GHL contact data
   */
  private static extractBusinessDescriptionFromContact(contact: any): string {
    if (!contact) return '';

    // Check custom fields for business description
    if (contact.customFields) {
      const customFields = typeof contact.customFields === 'string' 
        ? JSON.parse(contact.customFields) 
        : contact.customFields;
      
      const descriptionFields = [
        'business_description', 'Business Description', 'description', 'Description',
        'company_overview', 'Company Overview', 'about', 'About', 'services', 'Services'
      ];
      for (const field of descriptionFields) {
        if (customFields[field]) {
          return customFields[field];
        }
      }
    }

    // Generate basic description from company name and industry
    if (contact.companyName) {
      const industry = this.extractIndustryFromContact(contact);
      if (industry) {
        return `${contact.companyName} specializes in ${industry.toLowerCase()}, providing professional services to clients.`;
      }
      return `${contact.companyName} is a professional service provider.`;
    }

    return '';
  }

  /**
   * Simple email validation
   */
  private static isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  /**
   * Auto-match contact by participant emails
   */
  static async autoMatchContactByParticipants(meetingId: number): Promise<ContactPrefillData | null> {
    try {
      // Get meeting with participants
      const meeting = await db
        .select({ 
          title: meetings.title,
          participants: meetings.participants 
        })
        .from(meetings)
        .where(eq(meetings.id, meetingId))
        .limit(1);

      if (meeting.length === 0 || !meeting[0].participants) {
        return null;
      }

      // Extract emails from participants field
      const participantsData = meeting[0].participants as Array<{name: string, email?: string}> | string | null;
      const emails: string[] = [];
      
      if (typeof participantsData === 'string') {
        // Try to parse if it's JSON string
        try {
          const parsed = JSON.parse(participantsData);
          if (Array.isArray(parsed)) {
            parsed.forEach((p: any) => {
              if (p.email && this.isValidEmail(p.email)) {
                emails.push(p.email.toLowerCase());
              }
            });
          }
        } catch {
          // If not JSON, try to extract emails from the string
          const emailMatches = (participantsData as string).match(/[^\s@]+@[^\s@]+\.[^\s@]+/g);
          if (emailMatches) {
            emails.push(...emailMatches.map((e: string) => e.toLowerCase()));
          }
        }
      } else if (Array.isArray(participantsData)) {
        participantsData.forEach((p: {name: string, email?: string}) => {
          if (p.email && this.isValidEmail(p.email)) {
            emails.push(p.email.toLowerCase());
          }
        });
      }

      if (emails.length === 0) {
        return null;
      }

      // Search for GHL contacts with matching emails
      const matchingContacts = await db
        .select()
        .from(ghlContacts)
        .where(
          or(
            ...emails.map(email => ilike(ghlContacts.email, email))
          )
        )
        .limit(5);

      if (matchingContacts.length === 0) {
        return null;
      }

      // Use the first matching contact
      const bestMatch = matchingContacts[0];
      const fullName = this.formatFullName(bestMatch.firstName, bestMatch.lastName);
      const website = this.extractWebsiteFromContact(bestMatch);
      const industryType = this.extractIndustryFromContact(bestMatch);
      const businessDescription = this.extractBusinessDescriptionFromContact(bestMatch);

      // Create the link in the database for future use
      try {
        const { meetingClientLinks } = await import('../../shared/schema');
        await db.insert(meetingClientLinks).values({
          meetingId: meetingId,
          ghlContactId: bestMatch.id,
          relationshipType: 'participant',
          confidenceScore: 85, // High confidence for email match
          matchMethod: 'email',
          verifiedByUser: false,
        }).onConflictDoNothing();
        
        console.log(`[GHL Prefill] Created new link between meeting ${meetingId} and contact ${bestMatch.id}`);
      } catch (linkError) {
        console.error('[GHL Prefill] Error creating meeting-contact link:', linkError);
      }

      return {
        fullName: fullName || undefined,
        email: bestMatch.email || undefined,
        mobile: bestMatch.phone || undefined,
        companyName: bestMatch.companyName || undefined,
        website: website || undefined,
        industryType: industryType || undefined,
        businessDescription: businessDescription || undefined,
        source: 'ghl_auto_match',
        confidence: 0.85,
      };

    } catch (error) {
      console.error('Error in autoMatchContactByParticipants:', error);
      return null;
    }
  }
}