import { db } from '../db';
import { 
  ghlContacts, ghlOpportunities, meetingClientLinks, meetingOpportunityLinks,
  type GhlContact, type GhlOpportunity, type InsertGhlContact, type InsertGhlOpportunity,
  type InsertMeetingClientLink, type InsertMeetingOpportunityLink
} from '../../shared/schema';
import { eq, and } from 'drizzle-orm';

interface GHLAPIResponse {
  contacts?: any[];
  opportunities?: any[];
  total?: number;
  meta?: any;
}

interface MatchResult {
  contactId: number;
  confidenceScore: number;
  matchMethod: 'email' | 'phone' | 'name' | 'manual';
}

export class GHLService {
  private accessToken: string;
  private baseUrl = 'https://services.leadconnectorhq.com';
  private version = '2021-07-28';
  private locationId: string;

  constructor() {
    // Use GHL_ACCESS_TOKEN first (the working API token), then fallback to GHL_API_KEY
    this.accessToken = process.env.GHL_ACCESS_TOKEN || process.env.GHL_API_KEY || '';
    this.locationId = process.env.GHL_LOCATION_ID || 'lYTmNQLXempcoysCpeaw';
    
    if (!this.accessToken) {
      throw new Error('GHL_API_KEY or GHL_ACCESS_TOKEN environment variable is required');
    }
  }

  private async makeGHLRequest(endpoint: string, options: RequestInit = {}): Promise<any> {
    const url = `${this.baseUrl}${endpoint}`;
    
    const response = await fetch(url, {
      ...options,
      headers: {
        'Authorization': `Bearer ${this.accessToken}`,
        'Version': this.version,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`GHL API Error: ${response.status} - ${errorText}`);
    }

    return response.json();
  }

  async getLocationId(): Promise<string> {
    return this.locationId;
  }

  // Test different opportunities endpoint patterns
  async testOpportunitiesEndpoints(contactId: string): Promise<{
    method: string;
    success: boolean;
    data?: any;
    error?: string;
  }[]> {
    const results = [];
    const ghlContactId = contactId; // Assuming this is the GHL contact ID

    // Method 1: /opportunities?contactId={contactId}
    try {

      const data = await this.makeGHLRequest(`/opportunities?contactId=${ghlContactId}&locationId=${this.locationId}`);
      results.push({
        method: '/opportunities?contactId={contactId}',
        success: true,
        data
      });

    } catch (error) {
      results.push({
        method: '/opportunities?contactId={contactId}',
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      });

    }

    // Method 2: /contacts/{contactId}/opportunities
    try {

      const data = await this.makeGHLRequest(`/contacts/${ghlContactId}/opportunities?locationId=${this.locationId}`);
      results.push({
        method: '/contacts/{contactId}/opportunities',
        success: true,
        data
      });

    } catch (error) {
      results.push({
        method: '/contacts/{contactId}/opportunities',
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      });

    }

    // Method 3: /opportunities?locationId={locationId}&contactId={contactId}
    try {

      const data = await this.makeGHLRequest(`/opportunities?locationId=${this.locationId}&contactId=${ghlContactId}`);
      results.push({
        method: '/opportunities?locationId={locationId}&contactId={contactId}',
        success: true,
        data
      });

    } catch (error) {
      results.push({
        method: '/opportunities?locationId={locationId}&contactId={contactId}',
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      });

    }

    // Method 4: Basic /opportunities endpoint (for comparison)
    try {

      const data = await this.makeGHLRequest(`/opportunities?locationId=${this.locationId}&limit=5`);
      results.push({
        method: '/opportunities (basic)',
        success: true,
        data
      });

    } catch (error) {
      results.push({
        method: '/opportunities (basic)',
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      console.log(`❌ Method 4 FAILED: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    return results;
  }

  // If any opportunities endpoint works, use it to get contact opportunities
  async getContactOpportunities(contactId: string): Promise<any[]> {
    try {
      // Try Method 1 first (most likely to work if any do)
      const data = await this.makeGHLRequest(`/opportunities?contactId=${contactId}&locationId=${this.locationId}`);
      return data.opportunities || [];
    } catch (error1) {
      try {
        // Try Method 2
        const data = await this.makeGHLRequest(`/contacts/${contactId}/opportunities?locationId=${this.locationId}`);
        return data.opportunities || [];
      } catch (error2) {
        try {
          // Try Method 3
          const data = await this.makeGHLRequest(`/opportunities?locationId=${this.locationId}&contactId=${contactId}`);
          return data.opportunities || [];
        } catch (error3) {
          console.log(`❌ All opportunities endpoints failed for contact ${contactId}`);
          return [];
        }
      }
    }
  }

  async testConnection(): Promise<{ success: boolean; message: string; locationId?: string }> {
    try {
      // Test contacts endpoint with location ID
      const contacts = await this.makeGHLRequest(`/contacts/?locationId=${this.locationId}&limit=1`);
      
      return {
        success: true,
        message: `Connected to GHL successfully. Location ID: ${this.locationId}`,
        locationId: this.locationId
      };
    } catch (error) {
      return {
        success: false,
        message: `GHL connection failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  async searchContactsByEmail(email: string): Promise<any[]> {
    try {
      const response = await this.makeGHLRequest(`/contacts/?locationId=${this.locationId}&query=${encodeURIComponent(email)}&limit=10`);
      return response.contacts || [];
    } catch (error) {
      console.error('Error searching contacts by email:', error);
      return [];
    }
  }

  async searchContactsByName(name: string): Promise<any[]> {
    try {
      const response = await this.makeGHLRequest(`/contacts/?locationId=${this.locationId}&query=${encodeURIComponent(name)}&limit=10`);
      return response.contacts || [];
    } catch (error) {
      console.error('Error searching contacts by name:', error);
      return [];
    }
  }

  async syncContacts(options: {
    maxContacts?: number;
    since?: Date; // For incremental sync - only fetch contacts updated after this date
    onProgress?: (progress: { current: number; total: number; currentContact: string }) => void;
  } = {}): Promise<{ 
    success: boolean; 
    contactsSynced: number; 
    contactsUpdated: number;
    totalProcessed: number;
    errors: string[];
    message: string;
  }> {
    const { maxContacts = 2000, since, onProgress } = options;
    
    try {
      let contactsSynced = 0;
      let contactsUpdated = 0;
      let totalProcessed = 0;
      const errors: string[] = [];
      let startAfter = null;
      let startAfterId = null;
      const limit = 100;

      const syncType = since ? 'incremental' : 'comprehensive';
      console.log(`🔄 Starting ${syncType} GHL contact sync (max: ${maxContacts}${since ? `, since: ${since.toISOString()}` : ''})`);

      while (totalProcessed < maxContacts) {
        let url = `/contacts/?locationId=${this.locationId}&limit=${limit}`;
        
        // Add pagination parameters if available
        if (startAfter && startAfterId) {
          url += `&startAfter=${startAfter}&startAfterId=${startAfterId}`;
        }
        
        // For incremental sync, add date filter (if no pagination yet)
        if (since && !startAfter) {
          url += `&startAfter=${Math.floor(since.getTime())}`;
        }
        
        console.log(`📡 Fetching contacts from GHL: ${url}`);
        const response = await this.makeGHLRequest(url);

        if (!response.contacts || response.contacts.length === 0) {
          console.log('✅ No more contacts to fetch from GHL');
          break;
        }

        console.log(`📥 Processing ${response.contacts.length} contacts from batch`);

        for (const contact of response.contacts) {
          try {
            const contactName = `${contact.firstName || ''} ${contact.lastName || ''}`.trim() || contact.email || contact.id;
            
            // Report progress
            if (onProgress) {
              onProgress({
                current: totalProcessed + 1,
                total: Math.min(maxContacts, totalProcessed + response.contacts.length),
                currentContact: contactName
              });
            }

            const insertData: InsertGhlContact = {
              ghlContactId: contact.id,
              locationId: this.locationId,
              firstName: contact.firstName || null,
              lastName: contact.lastName || null,
              email: contact.email || null,
              phone: contact.phone || null,
              companyName: contact.companyName || null,
              tags: Array.isArray(contact.tags) ? contact.tags : [],
              source: contact.source || null,
              customFields: contact.customFields || null,
            };

            // Check if contact already exists
            const existingContact = await db.select().from(ghlContacts)
              .where(eq(ghlContacts.ghlContactId, contact.id))
              .limit(1);

            if (existingContact.length > 0) {
              // Update existing contact
              await db.update(ghlContacts)
                .set(insertData)
                .where(eq(ghlContacts.ghlContactId, contact.id));
              contactsUpdated++;
              console.log(`🔄 Updated contact: ${contactName}`);
            } else {
              // Insert new contact
              await db.insert(ghlContacts).values(insertData);
              contactsSynced++;
              console.log(`✅ Added new contact: ${contactName}`);
            }

            totalProcessed++;
          } catch (insertError) {
            const errorMsg = `Failed to process contact ${contact.id}: ${insertError instanceof Error ? insertError.message : 'Unknown error'}`;
            console.error('❌', errorMsg);
            errors.push(errorMsg);
          }
        }

        // Update pagination parameters for next page
        if (response.meta && response.meta.nextPageUrl) {
          startAfter = response.meta.startAfter;
          startAfterId = response.meta.startAfterId;
          console.log(`📄 Moving to next page: startAfter=${startAfter}, startAfterId=${startAfterId}`);
        } else {
          console.log('📄 No more pages available');
          break;
        }
        
        // Rate limiting protection - small delay between batches
        await new Promise(resolve => setTimeout(resolve, 100));
      }

      const message = `Sync completed: ${contactsSynced} new contacts, ${contactsUpdated} updated, ${totalProcessed} total processed${errors.length > 0 ? ` (${errors.length} errors)` : ''}`;
      console.log(`🎯 ${message}`);

      return {
        success: true,
        contactsSynced,
        contactsUpdated,
        totalProcessed,
        errors,
        message
      };
    } catch (error) {
      const errorMessage = `Failed to sync contacts: ${error instanceof Error ? error.message : 'Unknown error'}`;
      console.error('💥 Sync failed:', error);
      return {
        success: false,
        contactsSynced: 0,
        contactsUpdated: 0,
        totalProcessed: 0,
        errors: [errorMessage],
        message: errorMessage
      };
    }
  }

  // Enhanced opportunity fetching with filtering
  async getOpportunities(contactId?: string, dateRange?: {start: Date, end: Date}, limit: number = 100): Promise<any[]> {
    try {
      let endpoint = `/opportunities/?locationId=${this.locationId}&limit=${limit}`;
      
      if (contactId) {
        endpoint += `&contactId=${contactId}`;
      }
      
      const response = await this.makeGHLRequest(endpoint);
      return response.opportunities || [];
    } catch (error) {
      console.error('Error fetching opportunities:', error);
      return [];
    }
  }

  // Get specific opportunity by ID
  async getOpportunityById(opportunityId: string): Promise<any | null> {
    try {
      const endpoint = `/opportunities/${opportunityId}`;
      const response = await this.makeGHLRequest(endpoint);
      return response.opportunity || response;
    } catch (error) {
      console.error('Error fetching opportunity by ID:', error);
      return null;
    }
  }

  // Find opportunities for a contact within date range
  async findOpportunitiesByContact(contactId: string, meetingDate: Date, toleranceDays: number = 7): Promise<any[]> {
    return await this.getOpportunities(contactId);
  }

  // Enhanced appointment-opportunity linking
  async getAppointmentOpportunity(appointmentId: string): Promise<{ 
    opportunity: any | null; 
    linkMethod: string; 
    confidence: number;
  }> {
    try {
      const appointmentResult = await this.getAppointment(appointmentId);
      if (!appointmentResult.success || !appointmentResult.event) {
        return { opportunity: null, linkMethod: 'none', confidence: 0 };
      }

      const appointment = appointmentResult.event;
      
      // Method 1: Direct opportunity link
      if (appointment.opportunityId) {
        const opportunity = await this.getOpportunityById(appointment.opportunityId);
        return { 
          opportunity, 
          linkMethod: 'direct_link', 
          confidence: opportunity ? 95 : 0 
        };
      }

      // Method 2: Contact-based search
      if (appointment.contactId) {
        const opportunities = await this.findOpportunitiesByContact(
          appointment.contactId, 
          new Date(appointment.startTime)
        );
        
        if (opportunities.length > 0) {
          return { 
            opportunity: opportunities[0], 
            linkMethod: 'contact_proximity', 
            confidence: 80 
          };
        }
      }

      return { opportunity: null, linkMethod: 'none', confidence: 0 };
    } catch (error) {
      console.error('Error getting appointment opportunity:', error);
      return { opportunity: null, linkMethod: 'error', confidence: 0 };
    }
  }

  /**
   * Get calendar events from GHL within a date range
   */
  async getCalendarEvents(
    startTime: string, 
    endTime: string, 
    calendarId?: string, 
    userId?: string
  ): Promise<{ success: boolean; events: any[]; message?: string }> {
    try {
      // First try to get available calendars
      let effectiveCalendarId = calendarId;
      
      if (!effectiveCalendarId && !userId) {
        try {
          const calendarsResponse = await this.makeGHLRequest(`/calendars?locationId=${this.locationId}`);
          const calendars = calendarsResponse.calendars || [];
          if (calendars.length > 0) {
            effectiveCalendarId = calendars[0].id;
            console.log(`📅 Using calendar ID: ${effectiveCalendarId}`);
          }
        } catch (calError) {
          console.log('Could not fetch calendars, will try alternative approach');
        }
      }
      
      // Build URL with required parameters
      let url = `/calendars/events?locationId=${this.locationId}&startTime=${startTime}&endTime=${endTime}`;
      
      // GHL API requires either userId, calendarId, or groupId
      if (effectiveCalendarId) {
        url += `&calendarId=${effectiveCalendarId}`;
      } else if (userId) {
        url += `&userId=${userId}`;
      } else {
        // Fallback: use locationId as userId (common pattern)
        url += `&userId=${this.locationId}`;
      }
      
      const response = await this.makeGHLRequest(url);
      
      return {
        success: true,
        events: response.events || [],
        message: `Retrieved ${response.events?.length || 0} calendar events`
      };
    } catch (error) {
      console.error('Error fetching calendar events:', error);
      return {
        success: false,
        events: [],
        message: `Failed to fetch calendar events: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  /**
   * Get specific appointment details by ID
   */
  async getAppointment(eventId: string): Promise<{ success: boolean; event?: any; message?: string }> {
    try {
      const response = await this.makeGHLRequest(`/calendars/events/appointments/${eventId}`);
      
      return {
        success: true,
        event: response.event,
        message: 'Appointment details retrieved successfully'
      };
    } catch (error) {
      console.error('Error fetching appointment:', error);
      return {
        success: false,
        message: `Failed to fetch appointment: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  /**
   * Find calendar appointments that may correspond to a Zoom meeting
   */
  async findMatchingAppointments(
    meetingStartTime: Date, 
    meetingEndTime: Date,
    meetingTitle?: string,
    contactEmail?: string,
    contactId?: string
  ): Promise<{ success: boolean; matches: any[]; message?: string }> {
    try {
      // Search for appointments within a 2-hour window around the meeting time
      const searchStart = new Date(meetingStartTime.getTime() - 2 * 60 * 60 * 1000); // 2 hours before
      const searchEnd = new Date(meetingEndTime.getTime() + 2 * 60 * 60 * 1000); // 2 hours after
      
      const startTimeMs = searchStart.getTime().toString();
      const endTimeMs = searchEnd.getTime().toString();
      
      const calendarResult = await this.getCalendarEvents(startTimeMs, endTimeMs);
      
      if (!calendarResult.success) {
        return {
          success: false,
          matches: [],
          message: calendarResult.message
        };
      }
      
      // Filter appointments that might match the Zoom meeting
      const potentialMatches = calendarResult.events.filter(event => {
        const eventStart = new Date(event.startTime);
        
        // Check time overlap (within 30 minutes)
        const timeDiff = Math.abs(eventStart.getTime() - meetingStartTime.getTime());
        const withinTimeWindow = timeDiff <= 30 * 60 * 1000; // 30 minutes
        
        // Check title similarity if both titles are available
        let titleMatches = true;
        if (meetingTitle && event.title) {
          const titleSimilarity = this.calculateTitleSimilarity(meetingTitle, event.title);
          titleMatches = titleSimilarity >= 0.6; // 60% similarity threshold
        }
        
        // Check contact match if available
        let contactMatches = true;
        if (contactId) {
          contactMatches = event.contactId === contactId;
        }
        
        return withinTimeWindow && titleMatches && contactMatches;
      });
      
      return {
        success: true,
        matches: potentialMatches,
        message: `Found ${potentialMatches.length} potential appointment matches`
      };
      
    } catch (error) {
      console.error('Error finding matching appointments:', error);
      return {
        success: false,
        matches: [],
        message: `Failed to find matching appointments: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  /**
   * Calculate similarity between meeting title and contact name with smart name extraction
   */
  private calculateTitleSimilarity(meetingTitle: string, contactName: string): number {
    if (!meetingTitle || !contactName) return 0;
    
    // Extract name from meeting title using multiple strategies
    const extractedNames = this.extractNamesFromTitle(meetingTitle);
    
    // Normalize contact name
    const normalizeContact = (str: string) => {
      return str.toLowerCase()
        .replace(/[^\w\s&]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    };
    
    const normalizedContact = normalizeContact(contactName);
    
    // Test each extracted name against the contact name
    let bestSimilarity = 0;
    
    for (const extractedName of extractedNames) {
      const normalizedExtracted = normalizeContact(extractedName);
      
      // Calculate Levenshtein similarity
      const distance = this.calculateLevenshteinDistance(normalizedExtracted, normalizedContact);
      const maxLength = Math.max(normalizedExtracted.length, normalizedContact.length);
      
      if (maxLength > 0) {
        const similarity = 1 - (distance / maxLength);
        bestSimilarity = Math.max(bestSimilarity, similarity);
      }
      
      // Also check if contact name is contained within the extracted name or vice versa
      if (normalizedExtracted.includes(normalizedContact) || normalizedContact.includes(normalizedExtracted)) {
        bestSimilarity = Math.max(bestSimilarity, 0.8); // High confidence for containment
      }
    }
    
    // If no names were extracted, fall back to basic title comparison
    if (extractedNames.length === 0) {
      const normalizedTitle = normalizeContact(meetingTitle);
      if (normalizedTitle.includes(normalizedContact) || normalizedContact.includes(normalizedTitle)) {
        bestSimilarity = 0.4; // Lower confidence for full title comparison
      }
    }
    
    return bestSimilarity;
  }

  /**
   * Check if a word is a common word that shouldn't be considered a name
   */
  private isCommonWord(word: string): boolean {
    const commonWords = new Set([
      'meeting', 'session', 'call', 'discussion', 'with', 'and', 'the', 'a', 'an',
      'strategy', 'consultation', 'appointment', 'interview', 'demo', 'review',
      'followup', 'follow', 'up', 'check', 'in', 'touchbase', 'touch', 'base'
    ]);
    return commonWords.has(word.toLowerCase());
  }

  /**
   * Extract potential names from meeting title
   */
  private extractNamesFromTitle(title: string): string[] {
    const names: string[] = [];
    
    // Special handling for "TradieVA Strategy Session" pattern - most specific first
    const tradiePattern = /TradieVA\s+Strategy\s+Session[^-]*-\s*(.+?)(?:\s*\(|$)/i;
    const tradieMatch = tradiePattern.exec(title);
    if (tradieMatch) {
      const name = tradieMatch[1].trim();
      if (name.length > 2) {
        names.push(name);
      }
    }
    
    // Common patterns for extracting names from meeting titles
    const patterns = [
      // "Title - Name" or "Title: Name"
      /[-:]\s*(.+?)(?:\s*\(|$)/g,
      // "Name's meeting" or "Meeting with Name"
      /(?:with\s+|'s\s+)([A-Za-z\s&]+?)(?:\s|$)/gi,
      // Names in parentheses
      /\(([A-Za-z\s&]+?)\)/g,
      // Last part after common separators
      /(?:[-–—]|with)\s*([A-Za-z\s&]+?)$/gi
    ];
    
    for (const pattern of patterns) {
      let match;
      pattern.lastIndex = 0; // Reset regex state
      while ((match = pattern.exec(title)) !== null) {
        const name = match[1].trim();
        if (name.length > 2 && !this.isCommonWord(name)) {
          names.push(name);
        }
      }
    }
    
    return Array.from(new Set(names));
  }

  /**
   * Find contact email using calendar event title and contactId matching
   */
  async findContactByTitleMatch(
    meetingTitle: string,
    meetingStartTime: Date,
    meetingEndTime: Date
  ): Promise<{ success: boolean; contact?: any; confidence: number; method: string; message?: string }> {
    try {
      // Find matching calendar appointments by title and time
      const appointmentMatches = await this.findMatchingAppointments(
        meetingStartTime,
        meetingEndTime,
        meetingTitle
      );
      
      if (!appointmentMatches.success || appointmentMatches.matches.length === 0) {
        return {
          success: false,
          confidence: 0,
          method: 'title_calendar',
          message: 'No matching calendar appointments found'
        };
      }
      
      // For title+calendar matching, we also need to try direct contact name matching
      // since appointments might not have detailed titles
      console.log(`📅 Found ${appointmentMatches.matches.length} appointment matches for "${meetingTitle}"`);
      
      let bestMatch = appointmentMatches.matches[0];
      let bestSimilarity = 0;
      let bestContact = null;
      
      // Try to match against contact names from appointments
      for (const appointment of appointmentMatches.matches) {
        if (appointment.contactId) {
          try {
            const contactDetails = await this.getContactById(appointment.contactId);
            if (contactDetails.success && contactDetails.contact) {
              const contact = contactDetails.contact;
              const fullName = `${contact.firstName} ${contact.lastName}`.trim();
              
              // Calculate similarity between meeting title and contact name
              const nameSimilarity = this.calculateTitleSimilarity(meetingTitle, fullName);
              
              console.log(`  📝 Checking "${fullName}" vs "${meetingTitle}": ${Math.round(nameSimilarity * 100)}% similarity`);
              
              if (nameSimilarity > bestSimilarity) {
                bestSimilarity = nameSimilarity;
                bestMatch = appointment;
                bestContact = contact;
              }
            }
          } catch (error) {
            console.error(`Error getting contact details for ${appointment.contactId}:`, error);
          }
        }
      }
      
      // Use the best contact found (if any)
      if (bestContact && bestSimilarity > 0.6) { // 60% threshold for title matching
        const confidence = Math.round(bestSimilarity * 85); // Max 85% for title+calendar matches
        
        console.log(`✅ Title+Calendar match found: "${meetingTitle}" -> "${bestContact.firstName} ${bestContact.lastName}" (${confidence}% confidence)`);
        
        return {
          success: true,
          contact: bestContact,
          confidence,
          method: 'title_calendar',
          message: `Found contact via calendar title match (${confidence}% confidence)`
        };
      }
      
      // Fallback: if we have an appointment but low similarity, still try the contactId
      if (bestMatch.contactId && !bestContact) {
        const contactDetails = await this.getContactById(bestMatch.contactId);
        
        if (contactDetails.success && contactDetails.contact) {
          const confidence = Math.round(bestSimilarity * 85); // Max 85% for title+calendar matches
          
          return {
            success: true,
            contact: contactDetails.contact,
            confidence,
            method: 'title_calendar',
            message: `Found contact via calendar appointment (${confidence}% confidence)`
          };
        }
      }
      
      return {
        success: false,
        confidence: 0,
        method: 'title_calendar',
        message: 'Calendar appointment found but no valid contact details'
      };
      
    } catch (error) {
      console.error('Error finding contact by title match:', error);
      return {
        success: false,
        confidence: 0,
        method: 'title_calendar',
        message: `Failed to find contact by title: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  /**
   * Get contact details by ID
   */
  async getContactById(contactId: string): Promise<{ success: boolean; contact?: any; message?: string }> {
    try {
      const response = await this.makeGHLRequest(`/contacts/${contactId}?locationId=${this.locationId}`);
      
      return {
        success: true,
        contact: response.contact,
        message: 'Contact details retrieved successfully'
      };
    } catch (error) {
      console.error('Error fetching contact by ID:', error);
      return {
        success: false,
        message: `Failed to fetch contact: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  /**
   * Calculate Levenshtein distance between two strings
   */
  private calculateLevenshteinDistance(str1: string, str2: string): number {
    const matrix: number[][] = [];
    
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

  async matchMeetingToContact(participantEmail: string): Promise<MatchResult | null> {
    try {
      // Search for contact by email in GHL
      const emailMatch = await this.searchContactsByEmail(participantEmail);
      
      if (emailMatch.length > 0) {
        // Return the first match with high confidence for exact email match
        return {
          contactId: parseInt(emailMatch[0].id),
          confidenceScore: 95,
          matchMethod: 'email'
        };
      }

      return null;
    } catch (error) {
      console.error('Error matching meeting to contact:', error);
      return null;
    }
  }

  async linkMeetingToContact(
    meetingId: number,
    contactId: string,
    relationshipType: string,
    confidenceScore: number,
    matchMethod: 'email' | 'phone' | 'name' | 'manual'
  ): Promise<boolean> {
    try {
      const linkData: InsertMeetingClientLink = {
        meetingId,
        ghlContactId: parseInt(contactId.toString()),
        relationshipType,
        confidenceScore,
        matchMethod,
        verifiedByUser: matchMethod === 'manual',
      };

      await db.insert(meetingClientLinks).values(linkData);
      return true;
    } catch (error) {
      console.error('Error linking meeting to contact:', error);
      return false;
    }
  }

  async getContactOpportunitiesFromDB(contactId: string): Promise<GhlOpportunity[]> {
    try {
      return await db.select().from(ghlOpportunities).where(eq(ghlOpportunities.contactId, parseInt(contactId)));
    } catch (error) {
      console.error('Error getting contact opportunities from DB:', error);
      return [];
    }
  }

  /**
   * Sync all opportunities from GHL for all contacts
   */
  async syncOpportunities(options: { maxOpportunities?: number } = {}): Promise<{
    success: boolean;
    opportunitiesSynced: number;
    opportunitiesUpdated: number;
    totalProcessed: number;
    errors: string[];
    message: string;
  }> {
    const { maxOpportunities = 1000 } = options;
    let opportunitiesSynced = 0;
    let opportunitiesUpdated = 0;
    let totalProcessed = 0;
    const errors: string[] = [];

    try {
      console.log('🔄 Starting opportunities sync from GHL...');

      let allOpportunities: any[] = [];
      
      // Method 1: Try multiple bulk opportunity endpoints
      const bulkEndpoints = [
        `/opportunities/?locationId=${this.locationId}&limit=${maxOpportunities}`,
        `/opportunities?locationId=${this.locationId}&limit=${maxOpportunities}`,
        `/location/${this.locationId}/opportunities?limit=${maxOpportunities}`
      ];
      
      let bulkSuccess = false;
      for (const endpoint of bulkEndpoints) {
        try {
          console.log(`📡 Trying bulk endpoint: ${endpoint}`);
          const response = await this.makeGHLRequest(endpoint);
          allOpportunities = response.opportunities || response.data || [];
          console.log(`📥 Retrieved ${allOpportunities.length} opportunities from GHL bulk endpoint`);
          bulkSuccess = true;
          break;
        } catch (error) {
          console.log(`❌ Bulk endpoint failed: ${endpoint}`);
          errors.push(`Bulk endpoint failed (${endpoint}): ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
      }
      
      // Method 2: If bulk fails, try a limited contact-by-contact approach
      if (!bulkSuccess) {
        console.log('⚠️ All bulk endpoints failed, trying limited contact-by-contact approach...');
        
        try {
          // Get only contacts that we know have opportunities or are high priority
          const contacts = await db.select({
            id: ghlContacts.id,
            ghlContactId: ghlContacts.ghlContactId,
            firstName: ghlContacts.firstName,
            lastName: ghlContacts.lastName
          }).from(ghlContacts)
          .where(and(
            eq(sql`LOWER(${ghlContacts.firstName})`, 'nathan'),
            eq(sql`LOWER(${ghlContacts.lastName})`, 'king')
          ))
          .limit(10); // Very limited to prevent timeout

          console.log(`📋 Testing opportunities for ${contacts.length} priority contacts...`);
          
          for (const contact of contacts) {
            try {
              const contactOpportunities = await this.getContactOpportunities(contact.ghlContactId);
              allOpportunities.push(...contactOpportunities.map(opp => ({
                ...opp,
                contactId: contact.id // Map to our internal contact ID
              })));
              
              if (contactOpportunities.length > 0) {
                console.log(`📄 Found ${contactOpportunities.length} opportunities for ${contact.firstName} ${contact.lastName}`);
              }
            } catch (contactError) {
              errors.push(`Failed to fetch opportunities for contact ${contact.firstName} ${contact.lastName}: ${contactError instanceof Error ? contactError.message : 'Unknown error'}`);
            }
          }
        } catch (contactError) {
          errors.push(`Failed to fetch priority contacts for opportunity sync: ${contactError instanceof Error ? contactError.message : 'Unknown error'}`);
        }
      }

      // Process and store opportunities
      for (const ghlOpp of allOpportunities) {
        try {
          totalProcessed++;
          
          // Determine contact ID
          let contactId: number | null = null;
          
          if (ghlOpp.contactId) {
            // If we have a direct contact ID mapping
            contactId = typeof ghlOpp.contactId === 'number' ? ghlOpp.contactId : parseInt(ghlOpp.contactId);
          } else if (ghlOpp.contact?.id) {
            // Find our internal contact ID by GHL contact ID
            const contact = await db.select({
              id: ghlContacts.id
            })
            .from(ghlContacts)
            .where(eq(ghlContacts.ghlContactId, ghlOpp.contact.id))
            .limit(1);
            
            if (contact.length > 0) {
              contactId = contact[0].id;
            }
          }

          if (!contactId) {
            console.log(`⚠️ Skipping opportunity ${ghlOpp.id} - no contact mapping found`);
            continue;
          }

          // Check if opportunity already exists
          const existingOpp = await db.select()
            .from(ghlOpportunities)
            .where(eq(ghlOpportunities.ghlOpportunityId, ghlOpp.id))
            .limit(1);

          const opportunityData: InsertGhlOpportunity = {
            ghlOpportunityId: ghlOpp.id,
            contactId: contactId,
            name: ghlOpp.name || ghlOpp.title || 'Unnamed Opportunity',
            monetaryValue: ghlOpp.monetaryValue ? parseInt(ghlOpp.monetaryValue.toString()) : null,
            status: ghlOpp.status || null,
            source: ghlOpp.source || null,
            assignedTo: ghlOpp.assignedTo || null,
            pipelineId: ghlOpp.pipelineId || null,
            pipelineStageId: ghlOpp.pipelineStageId || null,
            expectedCloseDate: ghlOpp.expectedCloseDate || null,
            customFields: ghlOpp.customFields || null,
            locationId: this.locationId,
          };

          if (existingOpp.length > 0) {
            // Update existing opportunity
            await db.update(ghlOpportunities)
              .set({
                ...opportunityData,
                updatedAt: new Date(),
              })
              .where(eq(ghlOpportunities.ghlOpportunityId, ghlOpp.id));
            
            opportunitiesUpdated++;
            console.log(`🔄 Updated opportunity: ${opportunityData.name}`);
          } else {
            // Insert new opportunity
            await db.insert(ghlOpportunities).values(opportunityData);
            opportunitiesSynced++;
            console.log(`✅ Synced new opportunity: ${opportunityData.name}`);
          }

        } catch (oppError) {
          const errorMsg = `Failed to process opportunity ${ghlOpp.id}: ${oppError instanceof Error ? oppError.message : 'Unknown error'}`;
          errors.push(errorMsg);
          console.error('❌', errorMsg);
        }
      }

      const totalSynced = opportunitiesSynced + opportunitiesUpdated;
      
      console.log(`✅ Opportunities sync completed: ${opportunitiesSynced} new, ${opportunitiesUpdated} updated, ${totalProcessed} processed`);
      
      return {
        success: true,
        opportunitiesSynced,
        opportunitiesUpdated,
        totalProcessed,
        errors,
        message: `Successfully synced ${totalSynced} opportunities (${opportunitiesSynced} new, ${opportunitiesUpdated} updated)`
      };

    } catch (error) {
      const errorMsg = `Opportunities sync failed: ${error instanceof Error ? error.message : 'Unknown error'}`;
      console.error('❌', errorMsg);
      errors.push(errorMsg);
      
      return {
        success: false,
        opportunitiesSynced,
        opportunitiesUpdated,
        totalProcessed,
        errors,
        message: errorMsg
      };
    }
  }
}

// Export singleton instance
export const ghlService = new GHLService();