import { Router } from 'express';
import { pipelineMappingService } from '../services/pipelineMappingService';
import { requireAuth } from '../auth';
import { z } from 'zod';

const router = Router();

// Get all pipeline mappings
router.get('/mappings', requireAuth, async (req, res) => {
  try {
    const mappings = await pipelineMappingService.getAllMappings();
    res.json(mappings);
  } catch (error) {
    console.error('Error getting pipeline mappings:', error);
    res.status(500).json({ message: 'Failed to get pipeline mappings' });
  }
});

// Create new pipeline mapping
const createMappingSchema = z.object({
  meetingTitlePattern: z.string(),
  pipelineStage: z.string(),
  opportunityStatus: z.string().optional(),
  confidence: z.number().min(1).max(100)
});

router.post('/mappings', requireAuth, async (req, res) => {
  try {
    const validation = createMappingSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({ 
        message: 'Invalid mapping data',
        errors: validation.error.errors
      });
    }

    const mapping = await pipelineMappingService.createMapping({
      ...validation.data,
      isActive: true
    });

    res.json(mapping);
  } catch (error) {
    console.error('Error creating pipeline mapping:', error);
    res.status(500).json({ message: 'Failed to create pipeline mapping' });
  }
});

// Update pipeline mapping
router.put('/mappings/:id', requireAuth, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ message: 'Invalid mapping ID' });
    }

    const validation = createMappingSchema.partial().safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({ 
        message: 'Invalid mapping data',
        errors: validation.error.errors
      });
    }

    const mapping = await pipelineMappingService.updateMapping(id, validation.data);
    if (!mapping) {
      return res.status(404).json({ message: 'Pipeline mapping not found' });
    }

    res.json(mapping);
  } catch (error) {
    console.error('Error updating pipeline mapping:', error);
    res.status(500).json({ message: 'Failed to update pipeline mapping' });
  }
});

// Deactivate pipeline mapping
router.delete('/mappings/:id', requireAuth, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ message: 'Invalid mapping ID' });
    }

    const mapping = await pipelineMappingService.deactivateMapping(id);
    if (!mapping) {
      return res.status(404).json({ message: 'Pipeline mapping not found' });
    }

    res.json({ message: 'Pipeline mapping deactivated', mapping });
  } catch (error) {
    console.error('Error deactivating pipeline mapping:', error);
    res.status(500).json({ message: 'Failed to deactivate pipeline mapping' });
  }
});

// Process meetings for pipeline mapping
router.post('/process-meetings', requireAuth, async (req, res) => {
  try {
    const { limit = 50 } = req.body;
    const results = await pipelineMappingService.processMeetingsForPipelineMapping(limit);
    res.json(results);
  } catch (error) {
    console.error('Error processing meetings:', error);
    res.status(500).json({ message: 'Failed to process meetings' });
  }
});

// Test pipeline mapping for a specific meeting title
router.post('/test-mapping', requireAuth, async (req, res) => {
  try {
    const { meetingTitle } = req.body;
    if (!meetingTitle) {
      return res.status(400).json({ message: 'Meeting title is required' });
    }

    const mapping = await pipelineMappingService.findPipelineMapping(meetingTitle);
    res.json({ 
      meetingTitle,
      mapping: mapping || null,
      hasMapping: !!mapping
    });
  } catch (error) {
    console.error('Error testing pipeline mapping:', error);
    res.status(500).json({ message: 'Failed to test pipeline mapping' });
  }
});

export default router;