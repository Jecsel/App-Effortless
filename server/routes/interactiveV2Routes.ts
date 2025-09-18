/**
 * Interactive V2 API Routes
 * 
 * Complete API routes for Interactive V2 workflows.
 * This file is completely independent from V1 and contains no imports from V1 files.
 * 
 * ⚠️  PRODUCTION WARNING ⚠️
 * This V2 API uses IN-MEMORY STORAGE and is designed for DEVELOPMENT ONLY.
 * All workflow data will be LOST when the server restarts.
 * 
 * Production Limitations:
 * - Data stored in memory only (no persistence)
 * - Server restart = all workflows lost
 * - No backup or recovery capabilities
 * - Not suitable for production environments
 * - Authentication required for all endpoints
 * 
 * For production deployment:
 * - Implement persistent storage backend
 * - Add proper session management
 * - Include data backup strategies
 * - Consider rate limiting and scaling
 * 
 * Endpoints (All require authentication):
 * - POST /api/v2/interactive/workflow (create new workflow)
 * - GET /api/v2/interactive/workflow/:id (get workflow by token) 
 * - PATCH /api/v2/interactive/workflow/:id/step (autosave step data)
 * - POST /api/v2/interactive/workflow/:id/complete (mark workflow complete)
 * - POST /api/v2/interactive/workflow/:id/auto-save (auto-save current state)
 * - GET /api/v2/interactive/stats (get storage statistics)
 */

import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { requireAuthOrApiKey, HybridAuthRequest } from '../hybridAuth';
import { requireAuth } from '../auth';
import crypto from 'crypto';
import { interactiveV2Storage } from '../storage/interactiveV2Mem';
import {
  // Types
  InteractiveV2WorkflowV2,
  WorkflowStepV2,
  PersonalProfileV2,
  BusinessCoreV2,
  OperationalInsightsV2,
  WorkflowStateV2,
  WorkflowProgressV2,
  
  // Schemas for validation
  PersonalProfileSchemaV2,
  BusinessCoreSchemaV2,
  OperationalInsightsSchemaV2,
  InteractiveV2WorkflowSchemaV2,
  
  // API Request/Response Types
  ApiResponseV2,
  CreateWorkflowRequestV2,
  CreateWorkflowResponseV2,
  UpdateWorkflowStepRequestV2,
  UpdateWorkflowStepResponseV2,
  GetWorkflowRequestV2,
  GetWorkflowResponseV2,
  CompleteWorkflowRequestV2,
  CompleteWorkflowResponseV2,
  AutoSaveRequestV2,
  AutoSaveResponseV2,
  
  // Validation helpers
  validateStepV2,
  
  // Default values
  DEFAULT_WORKFLOW_V2
} from '../../shared/types/interactiveV2';

const router = Router();

// Request validation schemas
const CreateWorkflowSchema = z.object({
  userId: z.number().optional(),
  initialData: z.object({
    step1: PersonalProfileSchemaV2.partial().optional(),
    step2: BusinessCoreSchemaV2.partial().optional(),
    step3: OperationalInsightsSchemaV2.partial().optional()
  }).partial().optional()
});

const UpdateStepSchema = z.object({
  step: z.enum(['step1', 'step2', 'step3']),
  data: z.union([PersonalProfileSchemaV2, BusinessCoreSchemaV2, OperationalInsightsSchemaV2]),
  validate: z.boolean().default(true)
});

const AutoSaveSchema = z.object({
  step: z.enum(['step1', 'step2', 'step3']),
  data: z.record(z.any()), // Partial data can be anything
  debounceMs: z.number().optional()
});

/**
 * Helper function to create standardized API responses
 */
function createApiResponse<T = any>(
  success: boolean,
  data?: T,
  error?: string,
  message?: string
): ApiResponseV2<T> {
  return {
    success,
    data,
    error,
    message,
    timestamp: new Date().toISOString(),
    requestId: generateRequestId()
  };
}

/**
 * Generate unique request ID using crypto.randomUUID()
 */
function generateRequestId(): string {
  return crypto.randomUUID();
}

/**
 * Calculate workflow progress
 */
function calculateProgress(workflow: InteractiveV2WorkflowV2, state: WorkflowStateV2): WorkflowProgressV2 {
  const stepLabels: Record<WorkflowStepV2, string> = {
    step1: 'Personal Profile',
    step2: 'Business Core',
    step3: 'Operational Insights',
    review: 'Review & Confirm',
    complete: 'Complete'
  };
  
  const totalSteps = 3; // step1, step2, step3
  const currentStepNumber = state.currentStep === 'step1' ? 1 : 
                           state.currentStep === 'step2' ? 2 : 
                           state.currentStep === 'step3' ? 3 : 
                           state.currentStep === 'review' ? 4 : 5;
  
  const completionPercentage = Math.min(100, Math.round((state.completedSteps.length / totalSteps) * 100));
  
  // Estimate remaining time based on steps completed
  const avgTimePerStep = 5; // 5 minutes per step
  const remainingSteps = Math.max(0, totalSteps - state.completedSteps.length);
  const estimatedTimeRemaining = remainingSteps * avgTimePerStep;

  return {
    totalSteps,
    currentStepNumber,
    completionPercentage,
    estimatedTimeRemaining,
    stepLabels
  };
}

/**
 * POST /api/v2/interactive/workflow
 * Create new workflow
 */
router.post('/workflow', requireAuth, async (req: HybridAuthRequest, res: Response) => {
  try {
    console.log('[V2API] Creating new workflow:', req.body);
    
    // Validate request body
    const validation = CreateWorkflowSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json(createApiResponse(
        false,
        null,
        'Invalid request data',
        'Please provide valid workflow creation data'
      ));
    }

    const { userId, initialData } = validation.data;
    
    // Generate unique session ID using crypto.randomUUID()
    const sessionId = `session_${crypto.randomUUID()}`;
    
    // Create workflow in storage (ensure initialData is properly typed)
    const entry = await interactiveV2Storage.createWorkflow(sessionId, initialData || {}, userId);
    
    // Prepare response
    const response: CreateWorkflowResponseV2 = {
      workflowId: sessionId,
      workflow: entry.workflow,
      state: entry.state
    };

    res.json(createApiResponse(true, response, undefined, 'Workflow created successfully'));
    
  } catch (error) {
    console.error('[V2API] Error creating workflow:', error);
    res.status(500).json(createApiResponse(
      false,
      null,
      'Internal server error',
      'Failed to create workflow'
    ));
  }
});

/**
 * GET /api/v2/interactive/workflow/:id
 * Get workflow by token
 */
router.get('/workflow/:id', requireAuthOrApiKey('interactive-v2:workflow:read'), async (req: HybridAuthRequest, res: Response) => {
  try {
    const workflowId = req.params.id;
    console.log('[V2API] Getting workflow:', workflowId);
    
    // Get workflow from storage
    const entry = await interactiveV2Storage.getWorkflow(workflowId);
    
    if (!entry) {
      return res.status(404).json(createApiResponse(
        false,
        null,
        'Workflow not found',
        'The requested workflow does not exist or has expired'
      ));
    }

    // Calculate progress
    const progress = calculateProgress(entry.workflow, entry.state);
    
    // Prepare response
    const response: GetWorkflowResponseV2 = {
      workflow: entry.workflow,
      state: entry.state,
      progress,
      lastModified: entry.metadata.updatedAt
    };

    res.json(createApiResponse(true, response, undefined, 'Workflow retrieved successfully'));
    
  } catch (error) {
    console.error('[V2API] Error getting workflow:', error);
    res.status(500).json(createApiResponse(
      false,
      null,
      'Internal server error',
      'Failed to retrieve workflow'
    ));
  }
});

/**
 * PATCH /api/v2/interactive/workflow/:id/step
 * Update workflow step data
 */
router.patch('/workflow/:id/step', requireAuthOrApiKey('interactive-v2:workflow:write'), async (req: HybridAuthRequest, res: Response) => {
  try {
    const workflowId = req.params.id;
    console.log('[V2API] Updating workflow step:', workflowId, req.body);
    
    // Validate request body
    const validation = UpdateStepSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json(createApiResponse(
        false,
        null,
        'Invalid request data',
        `Validation errors: ${validation.error.errors.map(e => e.message).join(', ')}`
      ));
    }

    const { step, data, validate } = validation.data;
    
    // Update workflow in storage
    const entry = await interactiveV2Storage.updateWorkflowStep(workflowId, step, data, validate);
    
    if (!entry) {
      return res.status(404).json(createApiResponse(
        false,
        null,
        'Workflow not found',
        'The requested workflow does not exist or has expired'
      ));
    }

    // Validate step data for response
    const stepValidation = validateStepV2(step, data);
    
    // Prepare response
    const response: UpdateWorkflowStepResponseV2 = {
      workflow: entry.workflow,
      state: entry.state,
      validation: stepValidation
    };

    res.json(createApiResponse(true, response, undefined, 'Workflow step updated successfully'));
    
  } catch (error) {
    console.error('[V2API] Error updating workflow step:', error);
    res.status(500).json(createApiResponse(
      false,
      null,
      'Internal server error',
      'Failed to update workflow step'
    ));
  }
});

/**
 * POST /api/v2/interactive/workflow/:id/auto-save
 * Auto-save workflow data
 */
router.post('/workflow/:id/auto-save', requireAuthOrApiKey('interactive-v2:workflow:write'), async (req: HybridAuthRequest, res: Response) => {
  try {
    const workflowId = req.params.id;
    console.log('[V2API] Auto-saving workflow:', workflowId, req.body);
    
    // Validate request body
    const validation = AutoSaveSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json(createApiResponse(
        false,
        null,
        'Invalid request data',
        `Validation errors: ${validation.error.errors.map(e => e.message).join(', ')}`
      ));
    }

    const { step, data } = validation.data;
    
    // Auto-save workflow in storage
    const entry = await interactiveV2Storage.autoSaveWorkflow(workflowId, step, data);
    
    if (!entry) {
      return res.status(404).json(createApiResponse(
        false,
        null,
        'Workflow not found',
        'The requested workflow does not exist or has expired'
      ));
    }

    // Prepare response
    const response: AutoSaveResponseV2 = {
      saved: true,
      timestamp: entry.metadata.lastSavedAt || new Date().toISOString(),
      conflicts: [] // No conflicts in in-memory storage
    };

    res.json(createApiResponse(true, response, undefined, 'Workflow auto-saved successfully'));
    
  } catch (error) {
    console.error('[V2API] Error auto-saving workflow:', error);
    res.status(500).json(createApiResponse(
      false,
      null,
      'Internal server error',
      'Failed to auto-save workflow'
    ));
  }
});

/**
 * POST /api/v2/interactive/workflow/:id/complete
 * Mark workflow as complete
 */
router.post('/workflow/:id/complete', requireAuthOrApiKey('interactive-v2:workflow:write'), async (req: HybridAuthRequest, res: Response) => {
  try {
    const workflowId = req.params.id;
    console.log('[V2API] Completing workflow:', workflowId);
    
    // Complete workflow in storage
    const entry = await interactiveV2Storage.completeWorkflow(workflowId);
    
    if (!entry) {
      return res.status(404).json(createApiResponse(
        false,
        null,
        'Workflow not found',
        'The requested workflow does not exist or has expired'
      ));
    }

    // Prepare response
    const response: CompleteWorkflowResponseV2 = {
      workflow: entry.workflow,
      state: entry.state,
      analysisId: undefined, // No analysis integration in V2 yet
      completedAt: entry.metadata.completedAt || new Date().toISOString()
    };

    res.json(createApiResponse(true, response, undefined, 'Workflow completed successfully'));
    
  } catch (error) {
    console.error('[V2API] Error completing workflow:', error);
    res.status(500).json(createApiResponse(
      false,
      null,
      'Internal server error',
      'Failed to complete workflow'
    ));
  }
});

/**
 * POST /api/v2/interactive/workflow/:id/share
 * Create share token for workflow
 */
router.post('/workflow/:id/share', requireAuthOrApiKey('interactive-v2:workflow:share'), async (req: HybridAuthRequest, res: Response) => {
  try {
    const workflowId = req.params.id;
    console.log('[V2API] Creating share token for workflow:', workflowId);
    
    // Create share token
    const shareToken = await interactiveV2Storage.createShareToken(workflowId);
    
    if (!shareToken) {
      return res.status(404).json(createApiResponse(
        false,
        null,
        'Workflow not found',
        'The requested workflow does not exist or has expired'
      ));
    }

    res.json(createApiResponse(true, { shareToken }, undefined, 'Share token created successfully'));
    
  } catch (error) {
    console.error('[V2API] Error creating share token:', error);
    res.status(500).json(createApiResponse(
      false,
      null,
      'Internal server error',
      'Failed to create share token'
    ));
  }
});

/**
 * DELETE /api/v2/interactive/workflow/:id
 * Delete workflow
 */
router.delete('/workflow/:id', requireAuthOrApiKey('interactive-v2:workflow:delete'), async (req: HybridAuthRequest, res: Response) => {
  try {
    const workflowId = req.params.id;
    console.log('[V2API] Deleting workflow:', workflowId);
    
    // Delete workflow from storage
    const deleted = await interactiveV2Storage.deleteWorkflow(workflowId);
    
    if (!deleted) {
      return res.status(404).json(createApiResponse(
        false,
        null,
        'Workflow not found',
        'The requested workflow does not exist or has expired'
      ));
    }

    res.json(createApiResponse(true, { deleted: true }, undefined, 'Workflow deleted successfully'));
    
  } catch (error) {
    console.error('[V2API] Error deleting workflow:', error);
    res.status(500).json(createApiResponse(
      false,
      null,
      'Internal server error',
      'Failed to delete workflow'
    ));
  }
});

/**
 * GET /api/v2/interactive/user/:userId/completed
 * Get completed workflows for a specific user
 */
router.get('/user/:userId/completed', requireAuthOrApiKey('interactive-v2:workflow:read'), async (req: HybridAuthRequest, res: Response) => {
  try {
    const requestedUserId = req.params.userId;
    const authenticatedUserId = req.user?.id?.toString();
    
    console.log('[V2API] Getting completed workflows - Requested:', requestedUserId, 'Authenticated:', authenticatedUserId);
    
    // SECURITY: Prevent IDOR - regular users can only access their own data  
    // Note: We'll verify user access based on authenticated user ID
    if (authenticatedUserId) {
      // Regular user authentication - must match their own ID
      if (requestedUserId !== authenticatedUserId) {
        return res.status(403).json(createApiResponse(
          false,
          null,
          'Access denied',
          'You can only access your own workflows'
        ));
      }
    }
    // API key authentication allows access to any user's data (admin/system access)
    
    // Get completed workflows for the user (using string userId)
    const completedWorkflows = await interactiveV2Storage.getCompletedWorkflowsForUser(requestedUserId);
    
    res.json(createApiResponse(
      true, 
      { 
        workflows: completedWorkflows,
        count: completedWorkflows.length
      }, 
      undefined, 
      'Completed workflows retrieved successfully'
    ));
    
  } catch (error) {
    console.error('[V2API] Error getting completed workflows:', error);
    res.status(500).json(createApiResponse(
      false,
      null,
      'Internal server error',
      'Failed to retrieve completed workflows'
    ));
  }
});

/**
 * GET /api/v2/interactive/stats
 * Get storage statistics
 */
router.get('/stats', requireAuthOrApiKey('interactive-v2:workflow:read'), async (req: HybridAuthRequest, res: Response) => {
  try {
    console.log('[V2API] Getting storage stats');
    
    // Get storage statistics
    const stats = await interactiveV2Storage.getStats();
    
    // Add production warnings to stats response
    const statsWithWarning = {
      ...stats,
      productionWarning: {
        message: "⚠️ DEVELOPMENT ONLY - IN-MEMORY STORAGE",
        limitations: [
          "All data will be lost when server restarts",
          "No persistence to disk or database",
          "Not suitable for production environments",
          "No backup or recovery mechanisms"
        ],
        recommendation: "Implement persistent storage for production use"
      }
    };
    
    res.json(createApiResponse(true, statsWithWarning, undefined, 'Statistics retrieved successfully (Development Mode)'));
    
  } catch (error) {
    console.error('[V2API] Error getting stats:', error);
    res.status(500).json(createApiResponse(
      false,
      null,
      'Internal server error',
      'Failed to retrieve statistics'
    ));
  }
});

/**
 * POST /api/v2/interactive/validate
 * Validate workflow data
 */
router.post('/validate', requireAuthOrApiKey('interactive-v2:workflow:read'), async (req: HybridAuthRequest, res: Response) => {
  try {
    console.log('[V2API] Validating workflow data:', req.body);
    
    const { workflowId, data, step } = req.body;
    
    if (!data) {
      return res.status(400).json(createApiResponse(
        false,
        null,
        'Invalid request data',
        'Workflow data is required for validation'
      ));
    }

    let validation;
    
    if (step) {
      // Validate specific step
      validation = validateStepV2(step, data);
    } else {
      // Validate entire workflow
      const workflowValidation = InteractiveV2WorkflowSchemaV2.safeParse(data);
      validation = {
        isValid: workflowValidation.success,
        step: 'complete' as WorkflowStepV2,
        errors: workflowValidation.success ? {} : 
          workflowValidation.error.errors.reduce((acc, err) => {
            const path = err.path.join('.');
            if (!acc[path]) acc[path] = [];
            acc[path].push(err.message);
            return acc;
          }, {} as Record<string, string[]>),
        warnings: {}
      };
    }

    res.json(createApiResponse(true, { validation }, undefined, 'Validation completed'));
    
  } catch (error) {
    console.error('[V2API] Error validating workflow:', error);
    res.status(500).json(createApiResponse(
      false,
      null,
      'Internal server error',
      'Failed to validate workflow data'
    ));
  }
});

// Health check for V2 routes
router.get('/health', (req: Request, res: Response) => {
  res.json(createApiResponse(true, { 
    status: 'healthy',
    version: 'v2',
    timestamp: new Date().toISOString()
  }, undefined, 'V2 Interactive API is healthy'));
});

export default router;