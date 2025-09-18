/**
 * Interactive V2 In-Memory Storage
 * 
 * Complete in-memory storage system for Interactive V2 workflows.
 * This file is completely independent from V1 and contains no imports from V1 files.
 * 
 * ⚠️  PRODUCTION WARNING ⚠️
 * This is an IN-MEMORY STORAGE SYSTEM designed for DEVELOPMENT ONLY.
 * All data will be LOST when the server restarts or crashes.
 * 
 * Production Limitations:
 * - Data is NOT persisted to disk or database
 * - Server restart = complete data loss
 * - No backup or recovery mechanisms
 * - Not suitable for production workloads
 * - Memory usage grows with workflow count
 * 
 * For production use, implement persistent storage with:
 * - Database backend (PostgreSQL, MongoDB, etc.)
 * - Redis for caching and session management
 * - File-based storage with backups
 * - Proper data migration strategies
 * 
 * Features:
 * - Store workflows by sessionId/shareToken
 * - Support all CRUD operations for InteractiveV2WorkflowV2 type
 * - Store workflow state, step data, and metadata
 * - Auto-cleanup for old sessions
 * - Complete independence from V1 storage systems
 */

import { 
  InteractiveV2WorkflowV2, 
  WorkflowStateV2, 
  WorkflowStepV2,
  PersonalProfileV2,
  BusinessCoreV2,
  OperationalInsightsV2,
  DEFAULT_WORKFLOW_V2,
  DEFAULT_WORKFLOW_STATE_V2,
  validateStepV2,
  WorkflowValidationResultV2
} from '../../shared/types/interactiveV2';

// Storage entry for complete workflow data
export interface WorkflowStorageEntryV2 {
  id: string; // Session ID or Share Token
  workflow: InteractiveV2WorkflowV2;
  state: WorkflowStateV2;
  metadata: {
    userId?: string;
    sessionId?: string;
    shareToken?: string | null;
    createdAt: string;
    updatedAt: string;
    lastSavedAt: string | null;
    version: number;
    isShared: boolean;
    completedAt: string | null;
  };
}

// Auto-cleanup configuration
interface CleanupConfig {
  maxAgeHours: number;
  cleanupIntervalMs: number;
  maxEntries: number;
}

/**
 * V2 In-Memory Storage for Interactive Workflows
 * Complete independence from V1 storage systems
 */
export class InteractiveV2MemStorage {
  private workflows: Map<string, WorkflowStorageEntryV2> = new Map();
  private cleanupTimer: NodeJS.Timeout | null = null;
  
  private readonly config: CleanupConfig = {
    maxAgeHours: 24, // Clean up workflows older than 24 hours
    cleanupIntervalMs: 60 * 60 * 1000, // Run cleanup every hour
    maxEntries: 10000 // Maximum number of workflows to store
  };

  constructor() {
    this.startAutoCleanup();
  }

  /**
   * Create a new workflow
   */
  async createWorkflow(
    sessionId: string, 
    initialData?: Partial<InteractiveV2WorkflowV2>,
    userId?: number | string
  ): Promise<WorkflowStorageEntryV2> {
    const now = new Date().toISOString();
    
    // Merge initial data with defaults
    const workflow: InteractiveV2WorkflowV2 = {
      ...DEFAULT_WORKFLOW_V2,
      ...initialData,
      // Ensure each step has proper defaults
      step1: {
        ...DEFAULT_WORKFLOW_V2.step1,
        ...(initialData?.step1 || {})
      },
      step2: {
        ...DEFAULT_WORKFLOW_V2.step2,
        ...(initialData?.step2 || {})
      },
      step3: {
        ...DEFAULT_WORKFLOW_V2.step3,
        ...(initialData?.step3 || {})
      }
    };

    const entry: WorkflowStorageEntryV2 = {
      id: sessionId,
      workflow,
      state: {
        ...DEFAULT_WORKFLOW_STATE_V2,
        currentStep: 'step1',
        completedSteps: [],
        isLoading: false,
        hasErrors: false,
        lastSaved: null,
        isDirty: false
      },
      metadata: {
        userId: userId?.toString(),
        sessionId,
        shareToken: null,
        createdAt: now,
        updatedAt: now,
        lastSavedAt: null,
        version: 1,
        isShared: false,
        completedAt: null
      }
    };

    this.workflows.set(sessionId, entry);
    
    console.log(`[V2Storage] Created workflow for session: ${sessionId}`);
    return entry;
  }

  /**
   * Get workflow by ID (sessionId or shareToken)
   */
  async getWorkflow(id: string): Promise<WorkflowStorageEntryV2 | null> {
    const entry = this.workflows.get(id);
    
    if (!entry) {
      console.log(`[V2Storage] Workflow not found for ID: ${id}`);
      return null;
    }

    // Update last accessed time
    entry.metadata.updatedAt = new Date().toISOString();
    
    return entry;
  }

  /**
   * Update workflow step data
   */
  async updateWorkflowStep(
    id: string,
    step: WorkflowStepV2,
    data: PersonalProfileV2 | BusinessCoreV2 | OperationalInsightsV2,
    validate: boolean = true
  ): Promise<WorkflowStorageEntryV2 | null> {
    const entry = this.workflows.get(id);
    
    if (!entry) {
      console.log(`[V2Storage] Workflow not found for update: ${id}`);
      return null;
    }

    const now = new Date().toISOString();
    
    // Validate step data if requested
    let validation: WorkflowValidationResultV2 | null = null;
    if (validate) {
      validation = validateStepV2(step, data);
      entry.state.hasErrors = !validation.isValid;
    }

    // Update workflow data
    switch (step) {
      case 'step1':
        entry.workflow.step1 = data as PersonalProfileV2;
        break;
      case 'step2':
        entry.workflow.step2 = data as BusinessCoreV2;
        break;
      case 'step3':
        entry.workflow.step3 = data as OperationalInsightsV2;
        break;
      default:
        console.error(`[V2Storage] Invalid step: ${step}`);
        return null;
    }

    // Update state
    entry.state.currentStep = step;
    entry.state.isDirty = true;
    entry.state.lastSaved = now;

    // Add to completed steps if valid and not already there
    if (!validation || validation.isValid) {
      if (!entry.state.completedSteps.includes(step)) {
        entry.state.completedSteps.push(step);
      }
    }

    // Update metadata
    entry.metadata.updatedAt = now;
    entry.metadata.lastSavedAt = now;
    entry.metadata.version += 1;

    console.log(`[V2Storage] Updated workflow ${id} step ${step}`);
    return entry;
  }

  /**
   * Auto-save workflow data (partial update)
   */
  async autoSaveWorkflow(
    id: string,
    step: WorkflowStepV2,
    partialData: Partial<PersonalProfileV2 | BusinessCoreV2 | OperationalInsightsV2>
  ): Promise<WorkflowStorageEntryV2 | null> {
    const entry = this.workflows.get(id);
    
    if (!entry) {
      console.log(`[V2Storage] Workflow not found for auto-save: ${id}`);
      return null;
    }

    const now = new Date().toISOString();

    // Merge partial data with existing step data
    switch (step) {
      case 'step1':
        entry.workflow.step1 = {
          ...entry.workflow.step1,
          ...partialData as Partial<PersonalProfileV2>
        };
        break;
      case 'step2':
        entry.workflow.step2 = {
          ...entry.workflow.step2,
          ...partialData as Partial<BusinessCoreV2>
        };
        break;
      case 'step3':
        entry.workflow.step3 = {
          ...entry.workflow.step3,
          ...partialData as Partial<OperationalInsightsV2>
        };
        break;
      default:
        console.error(`[V2Storage] Invalid step for auto-save: ${step}`);
        return null;
    }

    // Update state (auto-save doesn't change current step or validation)
    entry.state.lastSaved = now;
    entry.state.isDirty = false; // Auto-save clears dirty flag

    // Update metadata
    entry.metadata.updatedAt = now;
    entry.metadata.lastSavedAt = now;
    entry.metadata.version += 1;

    console.log(`[V2Storage] Auto-saved workflow ${id} step ${step}`);
    return entry;
  }

  /**
   * Complete workflow
   */
  async completeWorkflow(id: string): Promise<WorkflowStorageEntryV2 | null> {
    const entry = this.workflows.get(id);
    
    if (!entry) {
      console.log(`[V2Storage] Workflow not found for completion: ${id}`);
      return null;
    }

    const now = new Date().toISOString();

    // Update state to completed
    entry.state.currentStep = 'complete';
    entry.state.completedSteps = ['step1', 'step2', 'step3'];
    entry.state.isDirty = false;
    entry.state.hasErrors = false;
    entry.state.lastSaved = now;

    // Update metadata
    entry.metadata.updatedAt = now;
    entry.metadata.lastSavedAt = now;
    entry.metadata.completedAt = now;
    entry.metadata.version += 1;

    console.log(`[V2Storage] Completed workflow: ${id}`);
    return entry;
  }

  /**
   * Generate and set share token for workflow
   */
  async createShareToken(id: string): Promise<string | null> {
    const entry = this.workflows.get(id);
    
    if (!entry) {
      console.log(`[V2Storage] Workflow not found for sharing: ${id}`);
      return null;
    }

    // Generate unique share token
    const shareToken = this.generateShareToken();
    
    // Create a copy of the workflow for sharing
    const sharedEntry: WorkflowStorageEntryV2 = {
      ...entry,
      id: shareToken,
      metadata: {
        ...entry.metadata,
        shareToken,
        isShared: true,
        updatedAt: new Date().toISOString()
      }
    };

    // Store under share token
    this.workflows.set(shareToken, sharedEntry);
    
    // Update original entry
    entry.metadata.shareToken = shareToken;
    entry.metadata.isShared = true;
    entry.metadata.updatedAt = new Date().toISOString();

    console.log(`[V2Storage] Created share token for workflow ${id}: ${shareToken}`);
    return shareToken;
  }

  /**
   * Delete workflow
   */
  async deleteWorkflow(id: string): Promise<boolean> {
    const entry = this.workflows.get(id);
    
    if (!entry) {
      console.log(`[V2Storage] Workflow not found for deletion: ${id}`);
      return false;
    }

    // If workflow has share token, also delete the shared copy
    if (entry.metadata.shareToken) {
      this.workflows.delete(entry.metadata.shareToken);
    }

    // Delete the main workflow
    const deleted = this.workflows.delete(id);
    
    if (deleted) {
      console.log(`[V2Storage] Deleted workflow: ${id}`);
    }
    
    return deleted;
  }

  /**
   * Get completed workflows for a specific user
   */
  async getCompletedWorkflowsForUser(userId: string): Promise<WorkflowStorageEntryV2[]> {
    const workflows = Array.from(this.workflows.values());
    
    // Filter for completed workflows belonging to the user
    // Convert both to strings for comparison to handle type mismatches
    const userCompletedWorkflows = workflows.filter(workflow => 
      workflow.metadata.userId?.toString() === userId.toString() && 
      workflow.state.currentStep === 'complete' &&
      workflow.metadata.completedAt !== null
    );
    
    // Sort by completion date (most recent first)
    userCompletedWorkflows.sort((a, b) => {
      const dateA = new Date(a.metadata.completedAt || '').getTime();
      const dateB = new Date(b.metadata.completedAt || '').getTime();
      return dateB - dateA;
    });
    
    console.log(`[V2Storage] Found ${userCompletedWorkflows.length} completed workflows for user ${userId}`);
    return userCompletedWorkflows;
  }

  /**
   * Get workflow statistics
   */
  async getStats(): Promise<{
    totalWorkflows: number;
    activeWorkflows: number;
    completedWorkflows: number;
    sharedWorkflows: number;
    oldestWorkflow: string | null;
    newestWorkflow: string | null;
  }> {
    const workflows = Array.from(this.workflows.values());
    
    const active = workflows.filter(w => w.state.currentStep !== 'complete');
    const completed = workflows.filter(w => w.state.currentStep === 'complete');
    const shared = workflows.filter(w => w.metadata.isShared);
    
    const sorted = workflows.sort((a, b) => 
      new Date(a.metadata.createdAt).getTime() - new Date(b.metadata.createdAt).getTime()
    );

    return {
      totalWorkflows: workflows.length,
      activeWorkflows: active.length,
      completedWorkflows: completed.length,
      sharedWorkflows: shared.length,
      oldestWorkflow: sorted[0]?.metadata.createdAt || null,
      newestWorkflow: sorted[sorted.length - 1]?.metadata.createdAt || null
    };
  }

  /**
   * Generate a cryptographically secure unique share token
   * Uses crypto.randomBytes with base64url encoding for security
   */
  private generateShareToken(): string {
    const crypto = require('crypto');
    // Generate 32 random bytes and encode as base64url (URL-safe, no padding)
    return crypto.randomBytes(32).toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=/g, '');
  }

  /**
   * Start automatic cleanup of old workflows
   */
  private startAutoCleanup(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }

    this.cleanupTimer = setInterval(() => {
      this.runCleanup();
    }, this.config.cleanupIntervalMs);

    // Run initial cleanup
    this.runCleanup();
  }

  /**
   * Run cleanup of old workflows
   */
  private runCleanup(): void {
    const now = new Date();
    const cutoffTime = now.getTime() - (this.config.maxAgeHours * 60 * 60 * 1000);
    
    let cleaned = 0;
    const workflows = Array.from(this.workflows.entries());

    // Clean up old workflows
    for (const [id, workflow] of workflows) {
      const createdTime = new Date(workflow.metadata.createdAt).getTime();
      
      if (createdTime < cutoffTime) {
        this.workflows.delete(id);
        cleaned++;
      }
    }

    // If still too many workflows, remove oldest non-completed ones
    if (this.workflows.size > this.config.maxEntries) {
      const remainingWorkflows = Array.from(this.workflows.entries())
        .filter(([, w]) => w.state.currentStep !== 'complete')
        .sort(([, a], [, b]) => 
          new Date(a.metadata.updatedAt).getTime() - new Date(b.metadata.updatedAt).getTime()
        );

      const toRemove = remainingWorkflows.slice(0, remainingWorkflows.length - this.config.maxEntries + cleaned);
      
      for (const [id] of toRemove) {
        this.workflows.delete(id);
        cleaned++;
      }
    }

    if (cleaned > 0) {
      console.log(`[V2Storage] Cleaned up ${cleaned} old workflows`);
    }
  }

  /**
   * Shutdown storage and clear timers
   */
  shutdown(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    
    console.log(`[V2Storage] Shutdown complete. Total workflows: ${this.workflows.size}`);
  }
}

// Export singleton instance
export const interactiveV2Storage = new InteractiveV2MemStorage();

// Graceful shutdown handling
process.on('SIGTERM', () => {
  interactiveV2Storage.shutdown();
});

process.on('SIGINT', () => {
  interactiveV2Storage.shutdown();
});