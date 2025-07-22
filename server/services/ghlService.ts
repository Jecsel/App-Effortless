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
    this.accessToken = process.env.GHL_ACCESS_TOKEN || '';
    this.locationId = process.env.GHL_LOCATION_ID || '';
    if (!this.accessToken) {
      throw new Error('GHL_ACCESS_TOKEN environment variable is required');
    }
    if (!this.locationId) {
      throw new Error('GHL_LOCATION_ID environment variable is required');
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

  async syncContacts(): Promise<{ success: boolean; contactsSynced: number; message: string }> {
    try {
      let contactsSynced = 0;
      let startAfter = null;
      let startAfterId = null;
      const limit = 100;

      while (true) {
        let url = `/contacts/?locationId=${this.locationId}&limit=${limit}`;
        
        // Add pagination parameters if available
        if (startAfter && startAfterId) {
          url += `&startAfter=${startAfter}&startAfterId=${startAfterId}`;
        }
        
        const response = await this.makeGHLRequest(url);

        if (!response.contacts || response.contacts.length === 0) break;

        for (const contact of response.contacts) {
          try {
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

            await db.insert(ghlContacts)
              .values(insertData)
              .onConflictDoUpdate({
                target: ghlContacts.ghlContactId,
                set: insertData
              });

            contactsSynced++;
          } catch (insertError) {
            console.error('Error inserting contact:', contact.id, insertError);
          }
        }

        // Update pagination parameters for next page
        if (response.meta && response.meta.nextPageUrl) {
          startAfter = response.meta.startAfter;
          startAfterId = response.meta.startAfterId;
        } else {
          break; // No more pages
        }
        
        // Safety check - don't sync more than 500 contacts to prevent rate limiting
        if (contactsSynced >= 500) {
          break;
        }
      }

      return {
        success: true,
        contactsSynced,
        message: `Successfully synced ${contactsSynced} contacts from GHL`
      };
    } catch (error) {
      console.error('Error syncing contacts:', error);
      return {
        success: false,
        contactsSynced: 0,
        message: `Failed to sync contacts: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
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
      let url = `/calendars/events?locationId=${this.locationId}&startTime=${startTime}&endTime=${endTime}`;
      
      // Add optional parameters
      if (calendarId) url += `&calendarId=${calendarId}`;
      if (userId) url += `&userId=${userId}`;
      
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
        return calendarResult;
      }
      
      // Filter appointments that might match the Zoom meeting
      const potentialMatches = calendarResult.events.filter(event => {
        const eventStart = new Date(event.startTime);
        const eventEnd = new Date(event.endTime);
        
        // Check time overlap (within 30 minutes)
        const timeDiff = Math.abs(eventStart.getTime() - meetingStartTime.getTime());
        const withinTimeWindow = timeDiff <= 30 * 60 * 1000; // 30 minutes
        
        // Check contact match if available
        let contactMatches = true;
        if (contactEmail && event.contactId) {
          // This would require additional contact lookup
          contactMatches = true; // Placeholder for now
        }
        if (contactId) {
          contactMatches = event.contactId === contactId;
        }
        
        return withinTimeWindow && contactMatches;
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

  async getContactOpportunities(contactId: string): Promise<GhlOpportunity[]> {
    try {
      return await db.select().from(ghlOpportunities).where(eq(ghlOpportunities.contactId, parseInt(contactId)));
    } catch (error) {
      console.error('Error getting contact opportunities:', error);
      return [];
    }
  }
}

// Export singleton instance
export const ghlService = new GHLService();