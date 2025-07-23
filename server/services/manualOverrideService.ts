import { db } from '../db';
import { opportunityMappings, mappingOverrideHistory, meetings } from '../../shared/schema';
import { eq, and, desc } from 'drizzle-orm';

export interface ManualOverrideRequest {
  meetingId: number;
  newPipelineStage: string;
  newOpportunityId?: string;
  newImpactType: 'positive' | 'neutral' | 'negative';
  overrideReason: string;
  overriddenBy: number;
  newOutcomeNotes?: string;
}

export interface OverrideResult {
  success: boolean;
  overrideId?: number;
  historyId?: number;
  message: string;
  previousMapping?: any;
  newMapping?: any;
}

class ManualOverrideService {
  
  // Create a manual override for an existing mapping
  async createManualOverride(request: ManualOverrideRequest): Promise<OverrideResult> {
    try {
      console.log(`🔧 Creating manual override for meeting ${request.meetingId}...`);
      
      // Get existing mapping for this meeting
      const existingMappings = await db.select()
        .from(opportunityMappings)
        .where(and(
          eq(opportunityMappings.meetingId, request.meetingId),
          eq(opportunityMappings.isActive, true)
        ))
        .orderBy(desc(opportunityMappings.createdAt));

      const existingMapping = existingMappings[0];
      
      // Deactivate existing mapping if it exists
      if (existingMapping) {
        await db.update(opportunityMappings)
          .set({ isActive: false, updatedAt: new Date() })
          .where(eq(opportunityMappings.id, existingMapping.id));
        
        console.log(`📝 Deactivated existing mapping (ID: ${existingMapping.id})`);
      }

      // Create new manual override mapping
      const newMapping = await db.insert(opportunityMappings).values({
        meetingId: request.meetingId,
        opportunityId: request.newOpportunityId,
        pipelineStage: request.newPipelineStage,
        confidence: 100, // Manual overrides have 100% confidence
        mappingMethod: 'manual_override',
        impactType: request.newImpactType,
        outcomeNotes: request.newOutcomeNotes || `Manual override: ${request.overrideReason}`,
        isManualOverride: true,
        overriddenBy: request.overriddenBy,
        overrideReason: request.overrideReason,
        originalMappingId: existingMapping?.id || null,
        isActive: true
      }).returning();

      const newMappingRecord = newMapping[0];
      console.log(`✅ Created manual override mapping (ID: ${newMappingRecord.id})`);

      // Create history record
      const historyRecord = await db.insert(mappingOverrideHistory).values({
        meetingId: request.meetingId,
        originalMappingId: existingMapping?.id || null,
        newMappingId: newMappingRecord.id,
        overriddenBy: request.overriddenBy,
        overrideReason: request.overrideReason,
        previousStage: existingMapping?.pipelineStage || 'none',
        newStage: request.newPipelineStage,
        actionType: 'override',
        metadata: {
          previousMethod: existingMapping?.mappingMethod || 'none',
          previousConfidence: existingMapping?.confidence || 0,
          newMethod: 'manual_override',
          timestamp: new Date().toISOString()
        }
      }).returning();

      console.log(`📋 Created override history record (ID: ${historyRecord[0].id})`);

      return {
        success: true,
        overrideId: newMappingRecord.id,
        historyId: historyRecord[0].id,
        message: `Successfully overridden mapping from "${existingMapping?.pipelineStage || 'none'}" to "${request.newPipelineStage}"`,
        previousMapping: existingMapping,
        newMapping: newMappingRecord
      };

    } catch (error) {
      console.error('Error creating manual override:', error);
      return {
        success: false,
        message: `Failed to create override: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  // Get current active mapping for a meeting
  async getCurrentMapping(meetingId: number): Promise<any | null> {
    try {
      const mappings = await db.select()
        .from(opportunityMappings)
        .where(and(
          eq(opportunityMappings.meetingId, meetingId),
          eq(opportunityMappings.isActive, true)
        ))
        .orderBy(desc(opportunityMappings.createdAt))
        .limit(1);

      return mappings[0] || null;
    } catch (error) {
      console.error('Error getting current mapping:', error);
      return null;
    }
  }

  // Get override history for a meeting
  async getOverrideHistory(meetingId: number): Promise<any[]> {
    try {
      const history = await db.select()
        .from(mappingOverrideHistory)
        .where(eq(mappingOverrideHistory.meetingId, meetingId))
        .orderBy(desc(mappingOverrideHistory.createdAt));

      return history;
    } catch (error) {
      console.error('Error getting override history:', error);
      return [];
    }
  }

  // Approve an automatic mapping (mark as verified)
  async approveMapping(meetingId: number, userId: number, approvalNote?: string): Promise<OverrideResult> {
    try {
      const currentMapping = await this.getCurrentMapping(meetingId);
      
      if (!currentMapping) {
        return {
          success: false,
          message: 'No active mapping found to approve'
        };
      }

      if (currentMapping.isManualOverride) {
        return {
          success: false,
          message: 'Cannot approve a manual override - already manually verified'
        };
      }

      // Create history record for approval
      const historyRecord = await db.insert(mappingOverrideHistory).values({
        meetingId,
        originalMappingId: currentMapping.id,
        newMappingId: currentMapping.id, // Same mapping, just approved
        overriddenBy: userId,
        overrideReason: approvalNote || 'Automatic mapping approved by user',
        previousStage: currentMapping.pipelineStage,
        newStage: currentMapping.pipelineStage,
        actionType: 'approve',
        metadata: {
          originalMethod: currentMapping.mappingMethod,
          originalConfidence: currentMapping.confidence,
          approvalTimestamp: new Date().toISOString()
        }
      }).returning();

      return {
        success: true,
        historyId: historyRecord[0].id,
        message: 'Mapping approved successfully',
        newMapping: currentMapping
      };

    } catch (error) {
      console.error('Error approving mapping:', error);
      return {
        success: false,
        message: `Failed to approve mapping: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  // Reject an automatic mapping
  async rejectMapping(meetingId: number, userId: number, rejectionReason: string): Promise<OverrideResult> {
    try {
      const currentMapping = await this.getCurrentMapping(meetingId);
      
      if (!currentMapping) {
        return {
          success: false,
          message: 'No active mapping found to reject'
        };
      }

      // Deactivate current mapping
      await db.update(opportunityMappings)
        .set({ isActive: false, updatedAt: new Date() })
        .where(eq(opportunityMappings.id, currentMapping.id));

      // Create history record for rejection
      const historyRecord = await db.insert(mappingOverrideHistory).values({
        meetingId,
        originalMappingId: currentMapping.id,
        newMappingId: null, // No new mapping - rejected
        overriddenBy: userId,
        overrideReason: rejectionReason,
        previousStage: currentMapping.pipelineStage,
        newStage: 'rejected',
        actionType: 'reject',
        metadata: {
          originalMethod: currentMapping.mappingMethod,
          originalConfidence: currentMapping.confidence,
          rejectionTimestamp: new Date().toISOString()
        }
      }).returning();

      return {
        success: true,
        historyId: historyRecord[0].id,
        message: 'Mapping rejected successfully',
        previousMapping: currentMapping
      };

    } catch (error) {
      console.error('Error rejecting mapping:', error);
      return {
        success: false,
        message: `Failed to reject mapping: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  // Get all mappings requiring review (low confidence or flagged)
  async getMappingsRequiringReview(threshold: number = 75): Promise<any[]> {
    try {
      const lowConfidenceMappings = await db.select({
        mapping: opportunityMappings,
        meeting: meetings
      })
      .from(opportunityMappings)
      .leftJoin(meetings, eq(opportunityMappings.meetingId, meetings.id))
      .where(and(
        eq(opportunityMappings.isActive, true),
        eq(opportunityMappings.isManualOverride, false)
      ))
      .orderBy(opportunityMappings.confidence, desc(opportunityMappings.createdAt));

      // Filter by confidence threshold
      return lowConfidenceMappings.filter(item => 
        item.mapping.confidence < threshold
      );

    } catch (error) {
      console.error('Error getting mappings requiring review:', error);
      return [];
    }
  }

  // Get override statistics
  async getOverrideStatistics(): Promise<{
    totalOverrides: number;
    approvals: number;
    rejections: number;
    corrections: number;
    averageOriginalConfidence: number;
    mostCommonOverrideReasons: Array<{reason: string; count: number}>;
  }> {
    try {
      const allHistory = await db.select().from(mappingOverrideHistory);
      
      const totalOverrides = allHistory.length;
      const approvals = allHistory.filter(h => h.actionType === 'approve').length;
      const rejections = allHistory.filter(h => h.actionType === 'reject').length;
      const corrections = allHistory.filter(h => h.actionType === 'override').length;
      
      // Calculate average original confidence for overridden mappings
      const overriddenMappings = allHistory.filter(h => h.actionType === 'override');
      const avgConfidence = overriddenMappings.length > 0
        ? overriddenMappings.reduce((sum, h) => {
            const confidence = (h.metadata as any)?.previousConfidence || 0;
            return sum + confidence;
          }, 0) / overriddenMappings.length
        : 0;

      // Get most common override reasons
      const reasonCounts: {[key: string]: number} = {};
      allHistory.forEach(h => {
        if (h.overrideReason) {
          reasonCounts[h.overrideReason] = (reasonCounts[h.overrideReason] || 0) + 1;
        }
      });

      const mostCommonReasons = Object.entries(reasonCounts)
        .map(([reason, count]) => ({reason, count}))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);

      return {
        totalOverrides,
        approvals,
        rejections,
        corrections,
        averageOriginalConfidence: Math.round(avgConfidence),
        mostCommonOverrideReasons: mostCommonReasons
      };

    } catch (error) {
      console.error('Error getting override statistics:', error);
      return {
        totalOverrides: 0,
        approvals: 0,
        rejections: 0,
        corrections: 0,
        averageOriginalConfidence: 0,
        mostCommonOverrideReasons: []
      };
    }
  }
}

export const manualOverrideService = new ManualOverrideService();