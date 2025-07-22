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
  private locationId: string | undefined;

  constructor() {
    this.accessToken = process.env.GHL_ACCESS_TOKEN || '';
    if (!this.accessToken) {
      throw new Error('GHL_ACCESS_TOKEN environment variable is required');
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

  async discoverLocationId(): Promise<string> {
    if (this.locationId) return this.locationId;

    try {
      // Try getting user info to find location
      const userInfo = await this.makeGHLRequest('/users/search?limit=1');
      if (userInfo?.users?.[0]?.locationId) {
        this.locationId = userInfo.users[0].locationId;
        console.log(`📍 Discovered GHL Location ID: ${this.locationId}`);
        return this.locationId;
      }

      // Fallback: try the first contact to get location
      const contacts = await this.makeGHLRequest('/contacts/?limit=1');
      if (contacts?.contacts?.[0]?.locationId) {
        this.locationId = contacts.contacts[0].locationId;
        console.log(`📍 Discovered GHL Location ID from contact: ${this.locationId}`);
        return this.locationId;
      }

      throw new Error('Could not discover GHL location ID');
    } catch (error) {
      console.error('Error discovering GHL location ID:', error);
      throw error;
    }
  }

  async testConnection(): Promise<{ success: boolean; message: string; locationId?: string }> {
    try {
      const locationId = await this.discoverLocationId();
      
      // Test contacts endpoint
      const contacts = await this.makeGHLRequest(`/contacts/?locationId=${locationId}&limit=1`);
      
      return {
        success: true,
        message: `Connected to GHL successfully. Location ID: ${locationId}`,
        locationId
      };
    } catch (error) {
      return {
        success: false,
        message: `GHL connection failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  async syncContacts(): Promise<{ success: boolean; contactsSynced: number; message: string }> {
    try {
      const locationId = await this.discoverLocationId();
      let contactsSynced = 0;
      let offset = 0;
      const limit = 100;

      while (true) {
        const response = await this.makeGHLRequest(
          `/contacts/?locationId=${locationId}&limit=${limit}&offset=${offset}`
        );

        if (!response.contacts || response.contacts.length === 0) break;

        for (const ghlContact of response.contacts) {
          try {
            const contactData: InsertGhlContact = {
              ghlContactId: ghlContact.id,
              email: ghlContact.email?.toLowerCase(),
              phone: ghlContact.phone,
              firstName: ghlContact.firstName,
              lastName: ghlContact.lastName,
              companyName: ghlContact.companyName || ghlContact.businessName,
              source: ghlContact.source,
              tags: ghlContact.tags || [],
              customFields: JSON.stringify(ghlContact.customFields || {}),
              locationId
            };

            await db.insert(ghlContacts)
              .values(contactData)
              .onConflictDoUpdate({
                target: ghlContacts.ghlContactId,
                set: {
                  ...contactData,
                  updatedAt: new Date()
                }
              });

            contactsSynced++;
          } catch (contactError) {
            console.error(`Error syncing contact ${ghlContact.id}:`, contactError);
            continue;
          }
        }

        offset += limit;
        console.log(`📊 Synced ${contactsSynced} contacts so far...`);

        if (response.contacts.length < limit) break;
      }

      return {
        success: true,
        contactsSynced,
        message: `Successfully synced ${contactsSynced} contacts from GHL`
      };
    } catch (error) {
      console.error('Error syncing GHL contacts:', error);
      return {
        success: false,
        contactsSynced: 0,
        message: `Failed to sync contacts: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  async syncOpportunities(): Promise<{ success: boolean; opportunitiesSynced: number; message: string }> {
    try {
      const locationId = await this.discoverLocationId();
      let opportunitiesSynced = 0;
      let offset = 0;
      const limit = 100;

      while (true) {
        const response = await this.makeGHLRequest(
          `/opportunities/?locationId=${locationId}&limit=${limit}&offset=${offset}`
        );

        if (!response.opportunities || response.opportunities.length === 0) break;

        for (const ghlOpportunity of response.opportunities) {
          try {
            // Find matching contact
            const contact = await db.select()
              .from(ghlContacts)
              .where(eq(ghlContacts.ghlContactId, ghlOpportunity.contactId))
              .limit(1);

            const opportunityData: InsertGhlOpportunity = {
              ghlOpportunityId: ghlOpportunity.id,
              contactId: contact[0]?.id || null,
              pipelineId: ghlOpportunity.pipelineId,
              pipelineStageId: ghlOpportunity.pipelineStageId,
              name: ghlOpportunity.name,
              monetaryValue: Math.round((ghlOpportunity.monetaryValue || 0) * 100), // Convert to cents
              status: ghlOpportunity.status,
              source: ghlOpportunity.source,
              assignedTo: ghlOpportunity.assignedTo,
              expectedCloseDate: ghlOpportunity.expectedCloseDate ? new Date(ghlOpportunity.expectedCloseDate) : null,
              customFields: ghlOpportunity.customFields || {},
              locationId
            };

            await db.insert(ghlOpportunities)
              .values(opportunityData)
              .onConflictDoUpdate({
                target: ghlOpportunities.ghlOpportunityId,
                set: {
                  ...opportunityData,
                  updatedAt: new Date()
                }
              });

            opportunitiesSynced++;
          } catch (oppError) {
            console.error(`Error syncing opportunity ${ghlOpportunity.id}:`, oppError);
            continue;
          }
        }

        offset += limit;
        console.log(`🎯 Synced ${opportunitiesSynced} opportunities so far...`);

        if (response.opportunities.length < limit) break;
      }

      return {
        success: true,
        opportunitiesSynced,
        message: `Successfully synced ${opportunitiesSynced} opportunities from GHL`
      };
    } catch (error) {
      console.error('Error syncing GHL opportunities:', error);
      return {
        success: false,
        opportunitiesSynced: 0,
        message: `Failed to sync opportunities: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  async matchMeetingToContact(participantEmail: string): Promise<MatchResult | null> {
    if (!participantEmail) return null;

    try {
      // Try exact email match first (highest confidence)
      const emailMatch = await db.select()
        .from(ghlContacts)
        .where(eq(ghlContacts.email, participantEmail.toLowerCase()))
        .limit(1);

      if (emailMatch.length > 0) {
        return {
          contactId: emailMatch[0].id,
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
    contactId: number, 
    relationshipType: string = 'participant',
    confidenceScore: number,
    matchMethod: 'email' | 'phone' | 'name' | 'manual'
  ): Promise<boolean> {
    try {
      const linkData: InsertMeetingClientLink = {
        meetingId,
        ghlContactId: contactId,
        relationshipType,
        confidenceScore,
        matchMethod,
        verifiedByUser: matchMethod === 'manual'
      };

      await db.insert(meetingClientLinks)
        .values(linkData)
        .onConflictDoNothing();

      return true;
    } catch (error) {
      console.error('Error linking meeting to contact:', error);
      return false;
    }
  }

  async getContactOpportunities(contactId: number): Promise<GhlOpportunity[]> {
    try {
      return await db.select()
        .from(ghlOpportunities)
        .where(eq(ghlOpportunities.contactId, contactId));
    } catch (error) {
      console.error('Error getting contact opportunities:', error);
      return [];
    }
  }
}

export const ghlService = new GHLService();