// Service for pre-filling contact information from GHL data
import { eq } from 'drizzle-orm';
import { db } from '../db';
import { meetingClientLinks, ghlContacts } from '../../shared/schema';

interface ContactPrefillData {
  fullName?: string;
  email?: string;
  mobile?: string;
  companyName?: string;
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
        
        return {
          fullName: fullName || undefined,
          email: contact.email || undefined,
          mobile: contact.phone || undefined,
          companyName: contact.companyName || undefined,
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
   * Simple email validation
   */
  private static isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }
}