/**
 * Step Version Service
 * 
 * Manages step analysis timestamps and upstream change detection.
 * Integrates with StepDependencyService to handle inter-step dependencies.
 */

import { eq } from "drizzle-orm";
import { db } from "../db";
import { sharedAnalysisWorkflowSubmissions } from "../../shared/schema";
import { StepDependencyService } from "./stepDependencyService";
import { SharedAnalysisLogger } from "../utils/logger";

export interface StepVersionInfo {
  step: number;
  lastAnalyzedAt?: string;
  needsReanalysis: boolean;
  upstreamChanges: {
    changedStep: number;
    changedAt: string;
  }[];
}

export class StepVersionService {
  
  /**
   * Update the analysis timestamp for a step when content changes or analysis completes
   */
  static async updateStepTimestamp(shareToken: string, step: number, timestamp?: string): Promise<void> {
    try {
      const now = timestamp || new Date().toISOString();
      
      // Get current submission
      const [submission] = await db
        .select()
        .from(sharedAnalysisWorkflowSubmissions)
        .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken))
        .limit(1);
      
      if (!submission) {
        throw new Error('Workflow submission not found');
      }
      
      // Update step timestamp
      const currentTimestamps = submission.stepAnalysisTimestamps || {};
      const updatedTimestamps = {
        ...currentTimestamps,
        [`step${step}`]: now
      };
      
      await db
        .update(sharedAnalysisWorkflowSubmissions)
        .set({ 
          stepAnalysisTimestamps: updatedTimestamps,
          lastModifiedAt: new Date()
        })
        .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken));
      
      SharedAnalysisLogger.info(`Updated timestamp for step ${step}`, {
        shareToken,
        step,
        timestamp: now
      });
      
      // Check for downstream dependencies that need invalidation
      const stepsToInvalidate = StepDependencyService.getStepsToInvalidate(step);
      
      if (stepsToInvalidate.length > 0) {
        SharedAnalysisLogger.info(`Step ${step} change affects downstream steps: ${stepsToInvalidate.join(', ')}`, {
          shareToken,
          changedStep: step,
          affectedSteps: stepsToInvalidate
        });
      }
      
    } catch (error) {
      SharedAnalysisLogger.error('Failed to update step timestamp', error, {
        shareToken,
        step
      });
      throw error;
    }
  }
  
  /**
   * Check if a step needs re-analysis due to upstream changes
   */
  static async checkStepReanalysisNeeded(shareToken: string, step: number): Promise<StepVersionInfo> {
    try {
      const [submission] = await db
        .select()
        .from(sharedAnalysisWorkflowSubmissions)
        .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken))
        .limit(1);
      
      if (!submission) {
        throw new Error('Workflow submission not found');
      }
      
      const timestamps = submission.stepAnalysisTimestamps || {};
      const stepTimestamp = timestamps[`step${step}` as keyof typeof timestamps];
      const dependencies = StepDependencyService.getDependencies(step);
      
      const upstreamChanges: { changedStep: number; changedAt: string }[] = [];
      let needsReanalysis = false;
      
      // Check if this step has never been analyzed
      if (!stepTimestamp && step > 1) {
        needsReanalysis = true;
      }
      
      // Check for upstream changes
      for (const depStep of dependencies) {
        const depTimestamp = timestamps[`step${depStep}` as keyof typeof timestamps];
        
        if (depTimestamp) {
          // If upstream step was analyzed after current step, need re-analysis
          if (!stepTimestamp || new Date(depTimestamp) > new Date(stepTimestamp)) {
            needsReanalysis = true;
            upstreamChanges.push({
              changedStep: depStep,
              changedAt: depTimestamp
            });
          }
        }
      }
      
      return {
        step,
        lastAnalyzedAt: stepTimestamp,
        needsReanalysis,
        upstreamChanges
      };
      
    } catch (error) {
      SharedAnalysisLogger.error('Failed to check step reanalysis status', error, {
        shareToken,
        step
      });
      throw error;
    }
  }
  
  /**
   * Get version information for all steps
   */
  static async getAllStepVersions(shareToken: string): Promise<StepVersionInfo[]> {
    const versions: StepVersionInfo[] = [];
    
    for (let step = 1; step <= 6; step++) {
      const versionInfo = await this.checkStepReanalysisNeeded(shareToken, step);
      versions.push(versionInfo);
    }
    
    return versions;
  }
  
  /**
   * Invalidate a step and all its downstream dependencies
   * (clears their analysis timestamps to force re-analysis)
   */
  static async invalidateStep(shareToken: string, step: number): Promise<number[]> {
    try {
      const stepsToInvalidate = [step, ...StepDependencyService.getStepsToInvalidate(step)];
      
      // Get current submission
      const [submission] = await db
        .select()
        .from(sharedAnalysisWorkflowSubmissions)
        .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken))
        .limit(1);
      
      if (!submission) {
        throw new Error('Workflow submission not found');
      }
      
      // Clear timestamps for invalidated steps
      const currentTimestamps = submission.stepAnalysisTimestamps || {};
      const updatedTimestamps = { ...currentTimestamps };
      
      for (const stepToInvalidate of stepsToInvalidate) {
        delete updatedTimestamps[`step${stepToInvalidate}` as keyof typeof updatedTimestamps];
      }
      
      await db
        .update(sharedAnalysisWorkflowSubmissions)
        .set({ 
          stepAnalysisTimestamps: updatedTimestamps,
          lastModifiedAt: new Date()
        })
        .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken));
      
      SharedAnalysisLogger.info(`Invalidated steps: ${stepsToInvalidate.join(', ')}`, {
        shareToken,
        sourceStep: step,
        invalidatedSteps: stepsToInvalidate
      });
      
      return stepsToInvalidate;
      
    } catch (error) {
      SharedAnalysisLogger.error('Failed to invalidate step', error, {
        shareToken,
        step
      });
      throw error;
    }
  }
  
  /**
   * Mark a step as requiring re-analysis without changing its timestamp
   * Used when we want to force re-analysis due to external factors
   */
  static async markStepForReanalysis(shareToken: string, step: number): Promise<void> {
    try {
      // Simply clear the timestamp for this step
      const [submission] = await db
        .select()
        .from(sharedAnalysisWorkflowSubmissions)
        .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken))
        .limit(1);
      
      if (!submission) {
        throw new Error('Workflow submission not found');
      }
      
      const currentTimestamps = submission.stepAnalysisTimestamps || {};
      const updatedTimestamps = { ...currentTimestamps };
      delete updatedTimestamps[`step${step}` as keyof typeof updatedTimestamps];
      
      await db
        .update(sharedAnalysisWorkflowSubmissions)
        .set({ 
          stepAnalysisTimestamps: updatedTimestamps,
          lastModifiedAt: new Date()
        })
        .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken));
      
      SharedAnalysisLogger.info(`Marked step ${step} for re-analysis`, {
        shareToken,
        step
      });
      
    } catch (error) {
      SharedAnalysisLogger.error('Failed to mark step for re-analysis', error, {
        shareToken,
        step
      });
      throw error;
    }
  }
}