import { db } from '../db';
import { meetingOpportunityLinks, meetings, ghlContacts, ghlOpportunities, meetingClientLinks } from '../../shared/schema';
import { eq, and, desc } from 'drizzle-orm';
import { pipelineMappingService } from './pipelineMappingService';
import { ghlService } from './ghlService';
import type { InsertMeetingOpportunityLink } from '../../shared/schema';

export class OpportunityMappingService {

  // Main method to map meetings to opportunities using both pipeline and calendar approaches
  async mapMeetingToOpportunities(meetingId: number): Promise<{ 
    success: boolean; 
    mappings: any[]; 
    method: string; 
    confidence: number;
    message: string;
  }> {
    try {
      // Get meeting details
      const meeting = await db.select().from(meetings)
        .where(eq(meetings.id, meetingId))
        .limit(1);

      if (!meeting.length) {
        return {
          success: false,
          mappings: [],
          method: 'none',
          confidence: 0,
          message: `Meeting ${meetingId} not found`
        };
      }

      const meetingData = meeting[0];

      // Strategy 1: Pipeline Stage Mapping (85% confidence)
      const pipelineResult = await this.mapViaPipelineStage(meetingData);
      if (pipelineResult.success && pipelineResult.confidence >= 80) {
        return pipelineResult;
      }

      // Strategy 2: Calendar + Contact Integration (90% confidence)
      const calendarResult = await this.mapViaCalendarIntegration(meetingData);
      if (calendarResult.success && calendarResult.confidence >= 85) {
        return calendarResult;
      }

      // Strategy 3: Contact + Date Range (75% confidence)
      const contactDateResult = await this.mapViaContactAndDate(meetingData);
      if (contactDateResult.success && contactDateResult.confidence >= 70) {
        return contactDateResult;
      }

      // Return the best result found
      const results = [pipelineResult, calendarResult, contactDateResult];
      const bestResult = results.reduce((best, current) => 
        current.confidence > best.confidence ? current : best
      );

      return bestResult.confidence > 0 ? bestResult : {
        success: false,
        mappings: [],
        method: 'none',
        confidence: 0,
        message: `No opportunity mapping found for meeting: ${meetingData.title}`
      };

    } catch (error) {
      return {
        success: false,
        mappings: [],
        method: 'error',
        confidence: 0,
        message: `Error mapping meeting: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  // Strategy 1: Pipeline Stage Mapping
  private async mapViaPipelineStage(meetingData: any): Promise<any> {
    const mapping = await pipelineMappingService.findPipelineMapping(meetingData.title);
    
    if (!mapping) {
      return {
        success: false,
        mappings: [],
        method: 'pipeline_mapping',
        confidence: 0,
        message: 'No pipeline mapping found'
      };
    }

    // For now, create a conceptual mapping without actual GHL opportunity
    // In production, this would search for opportunities in the corresponding pipeline stage
    const conceptualMapping = {
      meetingId: meetingData.id,
      meetingStage: mapping.pipelineStage.toLowerCase().replace(' ', '_'),
      confidence: mapping.confidence,
      matchMethod: 'pipeline_mapping',
      impactType: mapping.opportunityStatus === 'won' ? 'positive' : 'neutral',
      outcomeNotes: `Mapped to ${mapping.pipelineStage} stage based on title pattern: ${mapping.meetingTitlePattern}`,
      pipelineInfo: {
        stage: mapping.pipelineStage,
        status: mapping.opportunityStatus,
        pattern: mapping.meetingTitlePattern
      }
    };

    return {
      success: true,
      mappings: [conceptualMapping],
      method: 'pipeline_mapping',
      confidence: mapping.confidence,
      message: `Mapped to ${mapping.pipelineStage} stage (${mapping.confidence}% confidence)`
    };
  }

  // Strategy 2: Enhanced Calendar Integration
  private async mapViaCalendarIntegration(meetingData: any): Promise<any> {
    try {
      console.log(`🔍 Calendar integration for meeting: "${meetingData.title}"`);
      
      // Find calendar appointments that match this meeting
      const matchResult = await ghlService.findMatchingAppointments(
        new Date(meetingData.startTime),
        new Date(meetingData.startTime + meetingData.duration * 1000),
        meetingData.title
      );

      if (!matchResult.success || matchResult.matches.length === 0) {
        console.log(`⚠️ No calendar appointments found for: ${meetingData.title}`);
        return {
          success: false,
          mappings: [],
          method: 'calendar_link',
          confidence: 0,
          message: 'No matching calendar appointments found'
        };
      }

      console.log(`📅 Found ${matchResult.matches.length} calendar appointments`);
      const mappings = [];
      
      for (const appointment of matchResult.matches) {
        // Enhanced opportunity linking with confidence scoring
        const opportunityLink = await ghlService.getAppointmentOpportunity(appointment.id);
        
        if (opportunityLink.opportunity) {
          const calendarMapping = {
            meetingId: meetingData.id,
            appointmentId: appointment.id,
            opportunityId: opportunityLink.opportunity.id,
            meetingStage: this.inferStageFromOpportunity(opportunityLink.opportunity),
            confidence: opportunityLink.confidence,
            matchMethod: `calendar_${opportunityLink.linkMethod}`,
            impactType: 'positive',
            outcomeNotes: `Linked via ${opportunityLink.linkMethod}: ${appointment.title}`,
            calendarInfo: {
              appointmentTitle: appointment.title,
              appointmentTime: appointment.startTime,
              opportunityName: opportunityLink.opportunity.name,
              opportunityValue: opportunityLink.opportunity.monetaryValue,
              linkMethod: opportunityLink.linkMethod,
              linkConfidence: opportunityLink.confidence
            }
          };
          mappings.push(calendarMapping);
          console.log(`✅ Mapped appointment "${appointment.title}" to opportunity "${opportunityLink.opportunity.name}" (${opportunityLink.confidence}%)`);
        } else {
          console.log(`⚠️ Appointment "${appointment.title}" found but no linked opportunity`);
        }
      }

      const bestConfidence = mappings.length > 0 
        ? Math.max(...mappings.map(m => m.confidence))
        : 0;

      return {
        success: mappings.length > 0,
        mappings,
        method: 'calendar_link',
        confidence: bestConfidence,
        message: mappings.length > 0 
          ? `Found ${mappings.length} calendar-linked opportunities (best: ${bestConfidence}%)`
          : 'Calendar appointments found but no linked opportunities'
      };

    } catch (error) {
      console.error('Calendar integration error:', error);
      return {
        success: false,
        mappings: [],
        method: 'calendar_link',
        confidence: 0,
        message: `Calendar integration error: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  // Strategy 3: Contact + Date Range
  private async mapViaContactAndDate(meetingData: any): Promise<any> {
    try {
      // Get contacts linked to this meeting
      const contactLinks = await db.select({
        contactId: meetingClientLinks.ghlContactId,
        contact: {
          id: ghlContacts.id,
          ghlContactId: ghlContacts.ghlContactId,
          firstName: ghlContacts.firstName,
          lastName: ghlContacts.lastName
        }
      })
      .from(meetingClientLinks)
      .innerJoin(ghlContacts, eq(meetingClientLinks.ghlContactId, ghlContacts.id))
      .where(eq(meetingClientLinks.meetingId, meetingData.id));

      if (contactLinks.length === 0) {
        return {
          success: false,
          mappings: [],
          method: 'contact_date',
          confidence: 0,
          message: 'No contacts linked to this meeting'
        };
      }

      const mappings = [];
      for (const contactLink of contactLinks) {
        // Find opportunities for this contact around the meeting date
        const opportunities = await ghlService.findOpportunitiesByContact(
          contactLink.contact.ghlContactId,
          new Date(meetingData.startTime),
          7 // 7-day tolerance
        );

        for (const opportunity of opportunities) {
          const contactDateMapping = {
            meetingId: meetingData.id,
            contactId: contactLink.contact.id,
            opportunityId: opportunity.id,
            meetingStage: this.inferStageFromOpportunity(opportunity),
            confidence: 75,
            matchMethod: 'contact_date',
            impactType: 'neutral',
            outcomeNotes: `Linked via contact proximity: ${contactLink.contact.firstName} ${contactLink.contact.lastName}`,
            contactInfo: {
              contactName: `${contactLink.contact.firstName} ${contactLink.contact.lastName}`,
              opportunityName: opportunity.name,
              opportunityValue: opportunity.monetaryValue,
              dateDifference: Math.abs(new Date(opportunity.dateCreated).getTime() - new Date(meetingData.startTime).getTime()) / (1000 * 60 * 60 * 24)
            }
          };
          mappings.push(contactDateMapping);
        }
      }

      return {
        success: mappings.length > 0,
        mappings,
        method: 'contact_date',
        confidence: mappings.length > 0 ? 75 : 0,
        message: mappings.length > 0 
          ? `Found ${mappings.length} contact-proximate opportunities`
          : 'Contacts found but no proximate opportunities'
      };

    } catch (error) {
      return {
        success: false,
        mappings: [],
        method: 'contact_date',
        confidence: 0,
        message: `Contact-date mapping error: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  // Helper method to infer meeting stage from opportunity
  private inferStageFromOpportunity(opportunity: any): string {
    if (!opportunity.stage) return 'unknown';
    
    const stage = opportunity.stage.toLowerCase();
    if (stage.includes('discovery') || stage.includes('initial')) return 'discovery';
    if (stage.includes('demo') || stage.includes('presentation')) return 'demo';
    if (stage.includes('proposal') || stage.includes('quote')) return 'negotiation';
    if (stage.includes('closing') || stage.includes('final')) return 'closing';
    if (stage.includes('won') || stage.includes('closed')) return 'closed_won';
    if (stage.includes('follow') || stage.includes('nurture')) return 'follow_up';
    
    return 'discovery'; // default
  }

  // Bulk process meetings for opportunity mapping
  async processMeetingsForOpportunityMapping(limit: number = 25): Promise<{
    processed: number;
    mapped: number;
    unmapped: number;
    results: any[];
    errors: string[];
  }> {
    // Get meetings that have contact links but no opportunity links yet
    const meetingsToProcess = await db.select({
      id: meetings.id,
      title: meetings.title,
      startTime: meetings.startTime
    })
    .from(meetings)
    .innerJoin(meetingClientLinks, eq(meetings.id, meetingClientLinks.meetingId))
    .leftJoin(meetingOpportunityLinks, eq(meetings.id, meetingOpportunityLinks.meetingId))
    .where(eq(meetingOpportunityLinks.meetingId, null))
    .limit(limit);

    const results = {
      processed: 0,
      mapped: 0,
      unmapped: 0,
      results: [] as any[],
      errors: [] as string[]
    };

    // Remove duplicates by meeting ID
    const uniqueMeetings = meetingsToProcess.filter((meeting, index, self) => 
      self.findIndex(m => m.id === meeting.id) === index
    );

    for (const meeting of uniqueMeetings) {
      try {
        results.processed++;
        const mappingResult = await this.mapMeetingToOpportunities(meeting.id);
        
        results.results.push({
          meetingId: meeting.id,
          meetingTitle: meeting.title,
          ...mappingResult
        });

        if (mappingResult.success && mappingResult.mappings.length > 0) {
          results.mapped++;
          console.log(`✅ Mapped meeting ${meeting.id}: "${meeting.title}" via ${mappingResult.method} (${mappingResult.confidence}%)`);
        } else {
          results.unmapped++;
          console.log(`⚠️ No opportunity mapping for meeting ${meeting.id}: "${meeting.title}"`);
        }
      } catch (error) {
        results.errors.push(`Meeting ${meeting.id}: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    return results;
  }
}

export const opportunityMappingService = new OpportunityMappingService();