import { db } from '../db';
import { pipelineMappings, meetingOpportunityLinks, meetings, ghlOpportunities } from '../../shared/schema';
import { eq, and, like, isNull } from 'drizzle-orm';
import type { InsertPipelineMapping, InsertMeetingOpportunityLink } from '../../shared/schema';

export class PipelineMappingService {
  
  // Initialize default pipeline mappings based on TradieVA meeting patterns
  async initializeDefaultMappings() {
    const defaultMappings: InsertPipelineMapping[] = [
      {
        meetingTitlePattern: '.*Strategy Session.*',
        pipelineStage: 'Discovery',
        opportunityStatus: 'open',
        confidence: 85,
        isActive: true
      },
      {
        meetingTitlePattern: '.*Follow Up.*',
        pipelineStage: 'Proposal',
        opportunityStatus: 'open',
        confidence: 80,
        isActive: true
      },
      {
        meetingTitlePattern: '.*Kick[\\s-]?off.*',
        pipelineStage: 'Closed Won',
        opportunityStatus: 'won',
        confidence: 90,
        isActive: true
      },
      {
        meetingTitlePattern: '.*Email Implementation.*',
        pipelineStage: 'Implementation',
        opportunityStatus: 'won',
        confidence: 85,
        isActive: true
      },
      {
        meetingTitlePattern: '.*Interview.*',
        pipelineStage: 'Qualification',
        opportunityStatus: 'open',
        confidence: 75,
        isActive: true
      },
      {
        meetingTitlePattern: '.*Debrief.*',
        pipelineStage: 'Follow-up',
        opportunityStatus: 'open',
        confidence: 70,
        isActive: true
      }
    ];

    // Check if mappings already exist
    const existingMappings = await db.select().from(pipelineMappings);
    if (existingMappings.length === 0) {
      await db.insert(pipelineMappings).values(defaultMappings);
      console.log('✅ Initialized default pipeline mappings');
    }

    return defaultMappings;
  }

  // Find pipeline mapping for a meeting title
  async findPipelineMapping(meetingTitle: string) {
    const mappings = await db.select().from(pipelineMappings)
      .where(eq(pipelineMappings.isActive, true));

    for (const mapping of mappings) {
      const regex = new RegExp(mapping.meetingTitlePattern, 'i');
      if (regex.test(meetingTitle)) {
        return mapping;
      }
    }

    return null;
  }

  // Map a meeting to opportunities based on pipeline stage
  async mapMeetingToOpportunities(meetingId: number) {
    // Get meeting details
    const meeting = await db.select().from(meetings)
      .where(eq(meetings.id, meetingId))
      .limit(1);

    if (!meeting.length) {
      throw new Error(`Meeting ${meetingId} not found`);
    }

    const meetingData = meeting[0];

    // Find pipeline mapping
    const mapping = await this.findPipelineMapping(meetingData.title);
    if (!mapping) {
      console.log(`No pipeline mapping found for meeting: ${meetingData.title}`);
      return [];
    }

    // For now, create a placeholder opportunity link with pipeline stage info
    // In Phase 2, we'll enhance this to find actual GHL opportunities
    const opportunityLink: Partial<InsertMeetingOpportunityLink> = {
      meetingId: meetingId,
      meetingStage: mapping.pipelineStage.toLowerCase().replace(' ', '_'),
      confidence: mapping.confidence,
      matchMethod: 'pipeline_mapping',
      impactType: mapping.opportunityStatus === 'won' ? 'positive' : 'neutral',
      outcomeNotes: `Automatically mapped based on meeting title pattern: ${mapping.meetingTitlePattern}`
    };

    console.log(`✅ Mapped meeting "${meetingData.title}" to pipeline stage: ${mapping.pipelineStage} (${mapping.confidence}% confidence)`);
    
    return [opportunityLink];
  }

  // Bulk process meetings for pipeline mapping
  async processMeetingsForPipelineMapping(limit: number = 50) {
    // Get meetings that don't have opportunity links yet
    const meetingsToProcess = await db.select({
      id: meetings.id,
      title: meetings.title,
      startTime: meetings.startTime
    })
    .from(meetings)
    .leftJoin(meetingOpportunityLinks, eq(meetings.id, meetingOpportunityLinks.meetingId))
    .where(isNull(meetingOpportunityLinks.meetingId))
    .limit(limit);

    const results = {
      processed: 0,
      mapped: 0,
      unmapped: 0,
      errors: [] as string[]
    };

    for (const meeting of meetingsToProcess) {
      try {
        results.processed++;
        const opportunityLinks = await this.mapMeetingToOpportunities(meeting.id);
        
        if (opportunityLinks.length > 0) {
          results.mapped++;
          console.log(`✅ Mapped meeting ${meeting.id}: "${meeting.title}"`);
        } else {
          results.unmapped++;
          console.log(`⚠️ No mapping found for meeting ${meeting.id}: "${meeting.title}"`);
        }
      } catch (error) {
        results.errors.push(`Meeting ${meeting.id}: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    return results;
  }

  // Get all pipeline mappings
  async getAllMappings() {
    return await db.select().from(pipelineMappings)
      .where(eq(pipelineMappings.isActive, true));
  }

  // Create new pipeline mapping
  async createMapping(mapping: InsertPipelineMapping) {
    const [newMapping] = await db.insert(pipelineMappings)
      .values(mapping)
      .returning();
    return newMapping;
  }

  // Update pipeline mapping
  async updateMapping(id: number, updates: Partial<InsertPipelineMapping>) {
    const [updatedMapping] = await db.update(pipelineMappings)
      .set(updates)
      .where(eq(pipelineMappings.id, id))
      .returning();
    return updatedMapping;
  }

  // Deactivate pipeline mapping
  async deactivateMapping(id: number) {
    return await this.updateMapping(id, { isActive: false });
  }
}

export const pipelineMappingService = new PipelineMappingService();