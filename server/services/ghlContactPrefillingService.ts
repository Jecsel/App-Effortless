// Service for pre-filling contact information from GHL data
import { eq } from 'drizzle-orm';
import { db } from '../db';
import { meetingClientLinks, ghlContacts } from '../../shared/schema';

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

      // If no linked contact, try to auto-match based on meeting participants
      // This would require meeting participant data - for now return empty
      return {
        source: 'none',
        confidence: 0,
      };

    } catch (error) {
      console.error('Error getting contact data for meeting:', error);
      return {
        source: 'none',
        confidence: 0,
      };
    }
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