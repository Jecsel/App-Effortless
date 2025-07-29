// Feature flag system for safe rollout of new shared analysis workflow
export interface FeatureFlags {
  enableSixStepWorkflow: boolean;
  enableAdvancedAutosave: boolean;
  enableAIPrecomputation: boolean;
  enableProgressiveAnalysis: boolean;
  enableMobileOptimizations: boolean;
  debugMode: boolean;
}

export class FeatureFlagManager {
  private static flags: FeatureFlags = {
    enableSixStepWorkflow: process.env.ENABLE_SIX_STEP_WORKFLOW === 'true',
    enableAdvancedAutosave: process.env.ENABLE_ADVANCED_AUTOSAVE === 'true',
    enableAIPrecomputation: process.env.ENABLE_AI_PRECOMPUTATION === 'true',
    enableProgressiveAnalysis: process.env.ENABLE_PROGRESSIVE_ANALYSIS === 'true',
    enableMobileOptimizations: process.env.ENABLE_MOBILE_OPTIMIZATIONS === 'true',
    debugMode: process.env.NODE_ENV === 'development' || process.env.DEBUG_SHARED_ANALYSIS === 'true'
  };

  static getFlags(): FeatureFlags {
    return { ...this.flags };
  }

  static isEnabled(flag: keyof FeatureFlags): boolean {
    return this.flags[flag];
  }

  static override(flag: keyof FeatureFlags, value: boolean): void {
    this.flags[flag] = value;
  }

  static logCurrentFlags(): void {
    console.log('[SharedAnalysis] [FEATURE_FLAGS]', JSON.stringify(this.flags, null, 2));
  }
}

// Rate limiting for AI analysis calls
export class RateLimiter {
  private static tokenCallCounts: Map<string, { count: number; resetTime: number }> = new Map();
  private static readonly MAX_CALLS_PER_HOUR = 50;
  private static readonly HOUR_MS = 60 * 60 * 1000;

  static canMakeCall(token: string): boolean {
    const now = Date.now();
    const tokenData = this.tokenCallCounts.get(token);

    if (!tokenData || now > tokenData.resetTime) {
      // Reset or initialize
      this.tokenCallCounts.set(token, {
        count: 1,
        resetTime: now + this.HOUR_MS
      });
      return true;
    }

    if (tokenData.count >= this.MAX_CALLS_PER_HOUR) {
      return false;
    }

    tokenData.count++;
    return true;
  }

  static getRemainingCalls(token: string): number {
    const tokenData = this.tokenCallCounts.get(token);
    if (!tokenData || Date.now() > tokenData.resetTime) {
      return this.MAX_CALLS_PER_HOUR;
    }
    return Math.max(0, this.MAX_CALLS_PER_HOUR - tokenData.count);
  }

  static cleanup(): void {
    const now = Date.now();
    Array.from(this.tokenCallCounts.entries()).forEach(([token, data]) => {
      if (now > data.resetTime) {
        this.tokenCallCounts.delete(token);
      }
    });
  }
}