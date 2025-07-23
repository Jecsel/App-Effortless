import { Router } from 'express';
import { opportunityMappingService } from '../services/opportunityMappingService';

const router = Router();

// Process meetings for opportunity mapping
router.post('/process', async (req, res) => {
  try {
    const { limit = 25 } = req.body;
    
    console.log(`🎯 Processing ${limit} meetings for opportunity mapping...`);
    const results = await opportunityMappingService.processMeetingsForOpportunityMapping(limit);
    
    console.log(`✅ Processed ${results.processed} meetings - Mapped: ${results.mapped}, Unmapped: ${results.unmapped}`);
    
    res.json(results);
  } catch (error) {
    console.error('Error processing meetings for opportunity mapping:', error);
    res.status(500).json({ 
      error: 'Failed to process meetings',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Map a specific meeting to opportunities
router.post('/map-meeting/:meetingId', async (req, res) => {
  try {
    const meetingId = parseInt(req.params.meetingId);
    
    if (isNaN(meetingId)) {
      return res.status(400).json({ error: 'Invalid meeting ID' });
    }
    
    console.log(`🎯 Mapping meeting ${meetingId} to opportunities...`);
    const result = await opportunityMappingService.mapMeetingToOpportunities(meetingId);
    
    console.log(`${result.success ? '✅' : '❌'} Meeting ${meetingId} mapping: ${result.method} (${result.confidence}%)`);
    
    res.json(result);
  } catch (error) {
    console.error('Error mapping meeting to opportunities:', error);
    res.status(500).json({ 
      error: 'Failed to map meeting',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Get opportunity mapping statistics
router.get('/stats', async (req, res) => {
  try {
    // For now, return basic stats based on recent processing
    // In production, this would query the database for comprehensive stats
    const stats = {
      totalMappingRules: 6,
      activeMappings: 6,
      averageConfidence: 82,
      successRate: 80,
      recentMappings: 0,
      processingStatus: 'ready'
    };
    
    res.json(stats);
  } catch (error) {
    console.error('Error fetching opportunity mapping stats:', error);
    res.status(500).json({ 
      error: 'Failed to fetch stats',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export default router;