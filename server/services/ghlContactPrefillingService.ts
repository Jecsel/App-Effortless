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
        const fullName = `${contact.firstName || ''} ${contact.lastName || ''}`.trim();
        const website = this.extractWebsiteFromContact(contact);
        const industryType = this.extractIndustryFromContact(contact);
        const businessDescription = this.extractBusinessDescriptionFromContact(contact);
        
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
        return autoMatchResult;
      }

      // No matches found
      return {
        source: 'none',
        confidence: 0,
      };

    } catch (error) {
      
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
        .map(contact => {
          const confidence = this.calculateNameMatchConfidence(extractedNames, contact);
          console.log(`Contact ${contact.firstName} ${contact.lastName} (ID: ${contact.id}) - Confidence: ${confidence}`);
          return { contact, confidence };
        })
        .sort((a, b) => b.confidence - a.confidence);

      console.log(`Best match selected: ${rankedContacts[0].contact.firstName} ${rankedContacts[0].contact.lastName} with confidence ${rankedContacts[0].confidence}`);

      const bestMatch = rankedContacts[0].contact;
      const confidence = rankedContacts[0].confidence;
      const fullName = `${bestMatch.firstName || ''} ${bestMatch.lastName || ''}`.trim();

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
    // "TradieVA Strategy Session - Jordan Burkett"
    // "Meeting with John Smith"
    // "Call - Sarah Johnson"
    
    // Remove common meeting prefixes and suffixes
    let cleanTitle = title
      .replace(/^(TradieVA|Meeting|Call|Session|Strategy|Interview|Discussion)\s*(with|-)?\s*/i, '')
      .replace(/\s*-\s*(Meeting|Call|Session|Strategy|Interview|Discussion).*$/i, '')
      .replace(/\s*\(.*\)$/g, '') // Remove parentheses content
      .trim();

    // Split by common separators and extract potential names
    const segments = cleanTitle.split(/[-–|,;&]/);
    
    for (const segment of segments) {
      const trimmed = segment.trim();
      
      // Look for name patterns (2-3 words, capitalized)
      const nameMatch = trimmed.match(/^([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})$/);
      if (nameMatch) {
        const possibleName = nameMatch[1];
        
        // Exclude common meeting terms
        const excludeTerms = ['Strategy Session', 'Meeting Call', 'Discussion Session', 'Interview Call', 'Training Session'];
        const isExcluded = excludeTerms.some(term => possibleName.toLowerCase().includes(term.toLowerCase()));
        
        if (!isExcluded) {
          names.push(possibleName);
        } else {
          console.log(`Excluding meeting term: "${possibleName}"`);
        }
      }
    }

    return names;
  }

  /**
   * Find matching contacts by name similarity
   */
  static async findMatchingContacts(names: string[]): Promise<any[]> {
    const contacts = [];
    
    for (const name of names) {
      const nameParts = name.split(' ');
      const firstName = nameParts[0].toLowerCase();
      const lastName = nameParts.slice(1).join(' ').toLowerCase();

      console.log(`Searching for: firstName="${firstName}", lastName="${lastName}"`);

      if (lastName) {
        // Search for exact first and last name matches (case-insensitive)
        const exactMatches = await db
          .select()
          .from(ghlContacts)
          .where(
            or(
              // Exact first name and last name combination
              eq(ghlContacts.firstName, firstName),
              eq(ghlContacts.lastName, lastName),
              // Case-insensitive matches
              ilike(ghlContacts.firstName, firstName),
              ilike(ghlContacts.lastName, lastName)
            )
          )
          .limit(10);

        console.log(`Found ${exactMatches.length} matches for "${name}"`);
        contacts.push(...exactMatches);
      } else {
        // Search by first name only
        const firstNameMatches = await db
          .select()
          .from(ghlContacts)
          .where(
            or(
              eq(ghlContacts.firstName, firstName),
              ilike(ghlContacts.firstName, firstName)
            )
          )
          .limit(5);

        console.log(`Found ${firstNameMatches.length} matches for first name "${firstName}"`);
        contacts.push(...firstNameMatches);
      }
    }

    return contacts;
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
}