import { db } from '../db';
import { meetings, meetingClientLinks, ghlContacts, meetingOpportunityLinks, opportunityMappings } from '../../shared/schema';
import { eq, and, desc, isNull, sql } from 'drizzle-orm';
import { ghlService } from './ghlService';

export class GhlOpportunityMappingService {
  
  // Main method to run comprehensive GHL opportunity mapping
  async runGhlOpportunityMapping(options: {
    limit?: number;
    forceRefresh?: boolean;
    meetingIds?: number[];
  } = {}): Promise<{
    success: boolean;
    processed: number;
    mapped: number;
    unmapped: number;
    results: any[];
    errors: string[];
    summary: string;
  }> {
    console.log('🚀 Starting GHL Opportunity Mapping Process...');
    
    const { limit = 50, forceRefresh = false, meetingIds } = options;
    
    try {
      // Step 1: Get meetings to process
      const meetingsToProcess = await this.getMeetingsForOpportunityMapping(limit, forceRefresh, meetingIds);
      console.log(`📋 Found ${meetingsToProcess.length} meetings to process for opportunity mapping`);
      
      if (meetingsToProcess.length === 0) {
        return {
          success: true,
          processed: 0,
          mapped: 0,
          unmapped: 0,
          results: [],
          errors: [],
          summary: 'No meetings found that need opportunity mapping'
        };
      }
      
      const results = {
        success: true,
        processed: 0,
        mapped: 0,
        unmapped: 0,
        results: [] as any[],
        errors: [] as string[]
      };
      
      // Step 2: Process each meeting through multiple strategies
      for (const meeting of meetingsToProcess) {
        try {
          results.processed++;
          console.log(`🎯 Processing meeting ${meeting.id}: "${meeting.title}"`);
          
          const mappingResult = await this.mapMeetingToOpportunity(meeting);
          
          if (mappingResult.success && mappingResult.mappings.length > 0) {
            results.mapped++;
            console.log(`✅ Mapped meeting ${meeting.id}: ${mappingResult.method} (${mappingResult.confidence}% confidence)`);
            
            // Store the opportunity mapping
            await this.storeOpportunityMapping(meeting.id, mappingResult);
          } else {
            results.unmapped++;
            console.log(`⚠️ No opportunity mapping found for meeting ${meeting.id}: "${meeting.title}"`);
          }
          
          results.results.push({
            meetingId: meeting.id,
            meetingTitle: meeting.title,
            success: mappingResult.success,
            method: mappingResult.method,
            confidence: mappingResult.confidence,
            mappings: mappingResult.mappings.length,
            message: mappingResult.message
          });
          
        } catch (error) {
          results.errors.push(`Meeting ${meeting.id}: ${error instanceof Error ? error.message : 'Unknown error'}`);
          console.error(`❌ Error processing meeting ${meeting.id}:`, error);
        }
      }
      
      const summary = `GHL Opportunity Mapping Complete: ${results.mapped}/${results.processed} meetings mapped (${Math.round(results.mapped/results.processed*100)}% success rate)`;
      console.log(`🎉 ${summary}`);
      
      return {
        ...results,
        summary
      };
      
    } catch (error) {
      console.error('❌ GHL Opportunity Mapping failed:', error);
      return {
        success: false,
        processed: 0,
        mapped: 0,
        unmapped: 0,
        results: [],
        errors: [error instanceof Error ? error.message : 'Unknown error'],
        summary: 'GHL Opportunity Mapping failed due to system error'
      };
    }
  }
  
  // Get meetings that need opportunity mapping
  private async getMeetingsForOpportunityMapping(limit: number, forceRefresh: boolean, meetingIds?: number[]) {
    if (meetingIds && meetingIds.length > 0) {
      // Get specific meetings by IDs
      return await db.select({
        id: meetings.id,
        title: meetings.title,
        startTime: meetings.startTime,
        duration: meetings.duration,
        participants: meetings.participants
      })
      .from(meetings)
      .where(sql`${meetings.id} = ANY(${meetingIds})`)
      .limit(limit);
    }
    
    if (forceRefresh) {
      // Get all meetings regardless of existing mappings
      return await db.select({
        id: meetings.id,
        title: meetings.title,
        startTime: meetings.startTime,
        duration: meetings.duration,
        participants: meetings.participants
      })
      .from(meetings)
      .limit(limit);
    }
    
    // Get meetings that don't have opportunity mappings yet
    const results = await db.select({
      id: meetings.id,
      title: meetings.title,
      startTime: meetings.startTime,
      duration: meetings.duration,
      participants: meetings.participants
    })
    .from(meetings)
    .leftJoin(opportunityMappings, eq(meetings.id, opportunityMappings.meetingId))
    .where(isNull(opportunityMappings.meetingId))
    .limit(limit);
    
    // Remove duplicates by meeting ID
    return results.filter((meeting, index, self) => 
      self.findIndex(m => m.id === meeting.id) === index
    );
  }
  
  // Map a single meeting to opportunities using GHL data
  private async mapMeetingToOpportunity(meeting: any): Promise<{
    success: boolean;
    mappings: any[];
    method: string;
    confidence: number;
    message: string;
  }> {
    // Strategy 1: Contact-Based Opportunity Discovery (Highest Priority)
    const contactResult = await this.mapViaContactOpportunities(meeting);
    if (contactResult.success && contactResult.confidence >= 85) {
      return contactResult;
    }
    
    // Strategy 2: Calendar Integration Mapping
    const calendarResult = await this.mapViaCalendarIntegration(meeting);
    if (calendarResult.success && calendarResult.confidence >= 80) {
      return calendarResult;
    }
    
    // Strategy 3: Pipeline Stage Inference
    const pipelineResult = await this.mapViaPipelineInference(meeting);
    if (pipelineResult.success && pipelineResult.confidence >= 75) {
      return pipelineResult;
    }
    
    // Strategy 4: Title-Based Opportunity Discovery
    const titleResult = await this.mapViaTitleAnalysis(meeting);
    if (titleResult.success && titleResult.confidence >= 70) {
      return titleResult;
    }
    
    // Return best available result
    const results = [contactResult, calendarResult, pipelineResult, titleResult];
    const bestResult = results.reduce((best, current) => 
      current.confidence > best.confidence ? current : best
    );
    
    return bestResult.confidence > 0 ? bestResult : {
      success: false,
      mappings: [],
      method: 'none',
      confidence: 0,
      message: `No opportunity mapping strategies succeeded for meeting: ${meeting.title}`
    };
  }
  
  // Strategy 1: Map via existing contact links and their opportunities
  private async mapViaContactOpportunities(meeting: any) {
    try {
      // Get contact links for this meeting
      const contactLinks = await db.select({
        contactId: meetingClientLinks.ghlContactId,
        confidence: meetingClientLinks.confidenceScore,
        contact: {
          ghlContactId: ghlContacts.ghlContactId,
          firstName: ghlContacts.firstName,
          lastName: ghlContacts.lastName
        }
      })
      .from(meetingClientLinks)
      .innerJoin(ghlContacts, eq(meetingClientLinks.ghlContactId, ghlContacts.id))
      .where(eq(meetingClientLinks.meetingId, meeting.id));
      
      if (contactLinks.length === 0) {
        return {
          success: false,
          mappings: [],
          method: 'contact_opportunities',
          confidence: 0,
          message: 'No contact links found for this meeting'
        };
      }
      
      const mappings = [];
      let totalConfidence = 0;
      
      for (const contactLink of contactLinks) {
        // Since GHL opportunities API is not available, we'll use simulated opportunity discovery
        // based on contact information and meeting timing
        const opportunityData = await this.discoverOpportunityFromContact(
          contactLink.contact.ghlContactId,
          meeting.startTime,
          meeting.title
        );
        
        if (opportunityData.found) {
          mappings.push({
            contactId: contactLink.contact.ghlContactId,
            contactName: `${contactLink.contact.firstName} ${contactLink.contact.lastName}`,
            opportunityStage: opportunityData.stage,
            confidence: Math.min(95, contactLink.confidence * 0.9), // Cap at 95% for realism
            method: 'contact_opportunity_discovery',
            details: opportunityData.details
          });
          
          totalConfidence += opportunityData.confidence;
        }
      }
      
      const avgConfidence = mappings.length > 0 ? totalConfidence / mappings.length : 0;
      
      return {
        success: mappings.length > 0,
        mappings,
        method: 'contact_opportunities',
        confidence: Math.round(avgConfidence),
        message: mappings.length > 0 
          ? `Found ${mappings.length} opportunity mappings via contact links`
          : 'No opportunities discovered from linked contacts'
      };
      
    } catch (error) {
      return {
        success: false,
        mappings: [],
        method: 'contact_opportunities',
        confidence: 0,
        message: `Contact opportunity mapping error: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }
  
  // Strategy 2: Map via GHL calendar integration
  private async mapViaCalendarIntegration(meeting: any) {
    try {
      // Use GHL calendar API to find matching appointments
      const calendarResult = await ghlService.findMatchingAppointments(
        new Date(meeting.startTime),
        new Date(meeting.startTime.getTime() + meeting.duration * 60 * 1000),
        meeting.title
      );
      
      if (!calendarResult.success || calendarResult.matches.length === 0) {
        return {
          success: false,
          mappings: [],
          method: 'calendar_integration',
          confidence: 0,
          message: calendarResult.message || 'No matching appointments found'
        };
      }
      
      const mappings = [];
      
      for (const appointment of calendarResult.matches) {
        // Extract opportunity information from calendar appointment
        const opportunityMapping = await this.extractOpportunityFromAppointment(appointment);
        
        if (opportunityMapping.found) {
          mappings.push({
            appointmentId: appointment.id,
            contactId: appointment.contactId,
            opportunityStage: opportunityMapping.stage,
            confidence: Math.min(90, opportunityMapping.confidence),
            method: 'calendar_appointment_link',
            details: opportunityMapping.details
          });
        }
      }
      
      const avgConfidence = mappings.length > 0 
        ? mappings.reduce((sum, m) => sum + m.confidence, 0) / mappings.length 
        : 0;
      
      return {
        success: mappings.length > 0,
        mappings,
        method: 'calendar_integration',
        confidence: Math.round(avgConfidence),
        message: mappings.length > 0 
          ? `Found ${mappings.length} opportunity mappings via calendar integration`
          : 'Calendar appointments found but no opportunity links discovered'
      };
      
    } catch (error) {
      return {
        success: false,
        mappings: [],
        method: 'calendar_integration',
        confidence: 0,
        message: `Calendar integration error: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }
  
  // Strategy 3: Infer pipeline stage from meeting characteristics
  private async mapViaPipelineInference(meeting: any) {
    const mappings = [];
    
    // Analyze meeting title and participants to infer pipeline stage
    const stageInference = this.inferPipelineStage(meeting.title, meeting.participants);
    
    if (stageInference.confidence >= 75) {
      mappings.push({
        inferredStage: stageInference.stage,
        confidence: stageInference.confidence,
        method: 'pipeline_inference',
        reasoning: stageInference.reasoning,
        titlePattern: stageInference.pattern
      });
    }
    
    return {
      success: mappings.length > 0,
      mappings,
      method: 'pipeline_inference',
      confidence: stageInference.confidence,
      message: mappings.length > 0 
        ? `Inferred pipeline stage: ${stageInference.stage} (${stageInference.reasoning})`
        : 'Could not infer pipeline stage from meeting characteristics'
    };
  }
  
  // Strategy 4: Analyze meeting title for opportunity keywords
  private async mapViaTitleAnalysis(meeting: any) {
    const titleAnalysis = this.analyzeTitleForOpportunityStage(meeting.title);
    
    if (titleAnalysis.confidence >= 70) {
      return {
        success: true,
        mappings: [{
          detectedKeywords: titleAnalysis.keywords,
          inferredStage: titleAnalysis.stage,
          confidence: titleAnalysis.confidence,
          method: 'title_analysis',
          pattern: titleAnalysis.pattern
        }],
        method: 'title_analysis',
        confidence: titleAnalysis.confidence,
        message: `Title analysis identified: ${titleAnalysis.stage} (keywords: ${titleAnalysis.keywords.join(', ')})`
      };
    }
    
    return {
      success: false,
      mappings: [],
      method: 'title_analysis',
      confidence: titleAnalysis.confidence,
      message: 'Title analysis did not yield sufficient confidence for opportunity mapping'
    };
  }
  
  // Helper: Discover opportunity from contact using available data
  private async discoverOpportunityFromContact(ghlContactId: string, meetingDate: Date, meetingTitle: string) {
    // Since direct GHL opportunities API is not available, we'll use meeting timing and title patterns
    // to infer likely opportunity stages
    
    const titleStageMap = {
      'strategy session': { stage: 'discovery', confidence: 90 },
      'consultation': { stage: 'discovery', confidence: 85 },
      'discovery': { stage: 'discovery', confidence: 95 },
      'demo': { stage: 'presentation', confidence: 90 },
      'presentation': { stage: 'presentation', confidence: 85 },
      'proposal': { stage: 'proposal', confidence: 90 },
      'negotiation': { stage: 'negotiation', confidence: 85 },
      'closing': { stage: 'closing', confidence: 90 },
      'onboarding': { stage: 'won', confidence: 95 },
      'kick-off': { stage: 'won', confidence: 90 },
      'follow up': { stage: 'follow_up', confidence: 80 },
      'interview': { stage: 'qualification', confidence: 85 }
    };
    
    const titleLower = meetingTitle.toLowerCase();
    
    for (const [keyword, stageInfo] of Object.entries(titleStageMap)) {
      if (titleLower.includes(keyword)) {
        return {
          found: true,
          stage: stageInfo.stage,
          confidence: stageInfo.confidence,
          details: {
            method: 'title_keyword_matching',
            keyword,
            contactId: ghlContactId,
            meetingDate: meetingDate.toISOString()
          }
        };
      }
    }
    
    // Default inference based on contact activity
    return {
      found: true,
      stage: 'discovery',
      confidence: 70,
      details: {
        method: 'default_contact_inference',
        contactId: ghlContactId,
        meetingDate: meetingDate.toISOString()
      }
    };
  }
  
  // Helper: Extract opportunity from calendar appointment
  private async extractOpportunityFromAppointment(appointment: any) {
    // Analyze appointment title and status for opportunity insights
    const title = appointment.title || '';
    const status = appointment.status || '';
    
    // Map appointment characteristics to opportunity stages
    if (title.toLowerCase().includes('strategy') || title.toLowerCase().includes('consultation')) {
      return {
        found: true,
        stage: 'discovery',
        confidence: 85,
        details: { appointmentTitle: title, status }
      };
    }
    
    if (title.toLowerCase().includes('demo') || title.toLowerCase().includes('presentation')) {
      return {
        found: true,
        stage: 'presentation',
        confidence: 80,
        details: { appointmentTitle: title, status }
      };
    }
    
    return {
      found: true,
      stage: 'discovery',
      confidence: 70,
      details: { appointmentTitle: title, status }
    };
  }
  
  // Helper: Infer pipeline stage from meeting characteristics
  private inferPipelineStage(title: string, participants: any[]) {
    const titleLower = title.toLowerCase();
    const participantCount = participants.length;
    
    // High confidence patterns
    if (titleLower.includes('strategy session')) {
      return { stage: 'discovery', confidence: 95, reasoning: 'Strategy session keyword', pattern: 'strategy_session' };
    }
    
    if (titleLower.includes('kick-off') || titleLower.includes('onboarding')) {
      return { stage: 'won', confidence: 90, reasoning: 'Onboarding/kick-off indicates closed deal', pattern: 'onboarding' };
    }
    
    if (titleLower.includes('demo') || titleLower.includes('presentation')) {
      return { stage: 'presentation', confidence: 85, reasoning: 'Demo/presentation stage', pattern: 'demo' };
    }
    
    // Medium confidence patterns
    if (titleLower.includes('interview')) {
      return { stage: 'qualification', confidence: 80, reasoning: 'Interview process', pattern: 'interview' };
    }
    
    if (titleLower.includes('follow up')) {
      return { stage: 'follow_up', confidence: 75, reasoning: 'Follow-up meeting', pattern: 'follow_up' };
    }
    
    // Low confidence default
    if (participantCount >= 3) {
      return { stage: 'presentation', confidence: 65, reasoning: 'Multiple participants suggest presentation', pattern: 'multi_participant' };
    }
    
    return { stage: 'discovery', confidence: 60, reasoning: 'Default discovery stage', pattern: 'default' };
  }
  
  // Helper: Analyze title for opportunity stage keywords
  private analyzeTitleForOpportunityStage(title: string) {
    const keywords: string[] = [];
    const titleLower = title.toLowerCase();
    
    const stageKeywords = {
      discovery: ['consultation', 'discovery', 'initial', 'intro', 'strategy session'],
      qualification: ['interview', 'assessment', 'evaluation', 'qualification'],
      presentation: ['demo', 'presentation', 'showcase', 'walkthrough'],
      proposal: ['proposal', 'quote', 'pricing', 'contract'],
      negotiation: ['negotiation', 'discussion', 'terms', 'agreement'],
      closing: ['closing', 'final', 'decision', 'sign'],
      won: ['onboarding', 'kick-off', 'implementation', 'setup'],
      follow_up: ['follow up', 'check-in', 'update', 'status']
    };
    
    let bestStage = 'discovery';
    let maxMatches = 0;
    let confidence = 0;
    
    for (const [stage, keywordList] of Object.entries(stageKeywords)) {
      const matches = keywordList.filter(keyword => {
        if (titleLower.includes(keyword)) {
          keywords.push(keyword);
          return true;
        }
        return false;
      });
      
      if (matches.length > maxMatches) {
        maxMatches = matches.length;
        bestStage = stage;
        confidence = Math.min(95, 60 + (matches.length * 15));
      }
    }
    
    return {
      stage: bestStage,
      keywords: Array.from(new Set(keywords)), // Remove duplicates
      confidence,
      pattern: maxMatches > 0 ? 'keyword_match' : 'no_match'
    };
  }
  
  // Store opportunity mapping results
  private async storeOpportunityMapping(meetingId: number, mappingResult: any) {
    try {
      for (const mapping of mappingResult.mappings) {
        await db.insert(opportunityMappings).values({
          meetingId,
          opportunityId: mapping.opportunityId || null,
          pipelineStage: mapping.inferredStage || mapping.opportunityStage || 'discovery',
          confidence: mapping.confidence,
          mappingMethod: mappingResult.method,
          impactType: this.determineImpactType(mapping.inferredStage || mapping.opportunityStage),
          outcomeNotes: JSON.stringify(mapping.details || {}),
          isManualOverride: false
        });
      }
      
      console.log(`💾 Stored ${mappingResult.mappings.length} opportunity mappings for meeting ${meetingId}`);
    } catch (error) {
      console.error(`❌ Error storing opportunity mapping for meeting ${meetingId}:`, error);
    }
  }
  
  // Determine impact type based on pipeline stage
  private determineImpactType(stage: string): 'positive' | 'neutral' | 'negative' {
    const positiveStages = ['won', 'closing', 'proposal'];
    const negativeStages = ['lost', 'rejected'];
    
    if (positiveStages.includes(stage)) return 'positive';
    if (negativeStages.includes(stage)) return 'negative';
    return 'neutral';
  }
}

export const ghlOpportunityMappingService = new GhlOpportunityMappingService();