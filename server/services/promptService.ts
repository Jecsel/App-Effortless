import { storage } from '../storage';
import { SharedAnalysisLogger } from '../utils/logger';
import type { AnalysisPrompt } from '../../shared/schema';

export class PromptService {
  private static instance: PromptService;
  private promptCache: Map<string, AnalysisPrompt> = new Map();
  private cacheTimestamp: number = 0;
  private readonly CACHE_DURATION = 5 * 60 * 1000; // 5 minutes cache

  private constructor() {}

  static getInstance(): PromptService {
    if (!PromptService.instance) {
      PromptService.instance = new PromptService();
    }
    return PromptService.instance;
  }

  /**
   * Get a prompt template by key with caching
   */
  async getPrompt(promptKey: string): Promise<string | null> {
    try {
      // Check if cache is valid
      if (Date.now() - this.cacheTimestamp > this.CACHE_DURATION) {
        await this.refreshCache();
      }

      const prompt = this.promptCache.get(promptKey);
      if (!prompt) {
        SharedAnalysisLogger.warn(`Prompt not found: ${promptKey}`);
        return null;
      }

      return prompt.promptTemplate;
    } catch (error) {
      SharedAnalysisLogger.error(`Error fetching prompt ${promptKey}:`, error);
      return null;
    }
  }

  /**
   * Get a prompt with variable substitution
   */
  async getPromptWithVariables(
    promptKey: string, 
    variables: Record<string, any>
  ): Promise<string | null> {
    SharedAnalysisLogger.info('📋 [PROMPT SERVICE] getPromptWithVariables called', {
      promptKey,
      variableKeys: Object.keys(variables),
      timestamp: new Date().toISOString()
    });
    
    const template = await this.getPrompt(promptKey);
    
    if (!template) {
      SharedAnalysisLogger.warn('❌ [PROMPT SERVICE] Template not found', {
        promptKey,
        cacheSize: this.promptCache.size,
        cacheKeys: Array.from(this.promptCache.keys())
      });
      return null;
    }

    SharedAnalysisLogger.info('✅ [PROMPT SERVICE] Template found', {
      promptKey,
      templateLength: template.length,
      templatePreview: template.substring(0, 100) + '...'
    });

    // Replace variables in the template
    let result = template;
    for (const [key, value] of Object.entries(variables)) {
      const placeholder = `{{${key}}}`;
      // Escape special regex characters in the placeholder
      const escapedPlaceholder = placeholder.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      result = result.replace(new RegExp(escapedPlaceholder, 'g'), String(value));
    }

    SharedAnalysisLogger.info('🔄 [PROMPT SERVICE] Variables replaced', {
      promptKey,
      originalLength: template.length,
      resultLength: result.length,
      replacedVariables: Object.keys(variables)
    });

    return result;
  }

  /**
   * Get all prompts for a category
   */
  async getPromptsByCategory(category: string): Promise<AnalysisPrompt[]> {
    try {
      if (Date.now() - this.cacheTimestamp > this.CACHE_DURATION) {
        await this.refreshCache();
      }

      return Array.from(this.promptCache.values())
        .filter(p => p.category === category);
    } catch (error) {
      SharedAnalysisLogger.error(`Error fetching prompts for category ${category}:`, error);
      return [];
    }
  }

  /**
   * Build a combined prompt for multiple fields
   */
  async buildCombinedPrompt(
    fieldKeys: string[],
    baseContext?: string
  ): Promise<string> {
    const prompts: string[] = [];
    
    if (baseContext) {
      prompts.push(baseContext);
    }

    for (const key of fieldKeys) {
      const prompt = await this.getPrompt(key);
      if (prompt) {
        prompts.push(`\n### ${key}:\n${prompt}`);
      }
    }

    return prompts.join('\n\n');
  }

  /**
   * Refresh the prompt cache
   */
  private async refreshCache(): Promise<void> {
    try {
      SharedAnalysisLogger.info('🔄 [PROMPT SERVICE] Starting cache refresh', {
        previousCacheSize: this.promptCache.size,
        timestamp: new Date().toISOString()
      });
      
      const prompts = await storage.getAnalysisPrompts();
      
      SharedAnalysisLogger.info('📊 [PROMPT SERVICE] Prompts fetched from database', {
        count: prompts.length,
        promptKeys: prompts.map(p => p.promptKey)
      });
      
      this.promptCache.clear();
      
      for (const prompt of prompts) {
        this.promptCache.set(prompt.promptKey, prompt);
        SharedAnalysisLogger.debug(`[PROMPT SERVICE] Cached prompt: ${prompt.promptKey}`, {
          category: prompt.category,
          templateLength: prompt.promptTemplate?.length || 0
        });
      }
      
      this.cacheTimestamp = Date.now();
      SharedAnalysisLogger.info(`✅ [PROMPT SERVICE] Cache refreshed successfully`, {
        promptCount: prompts.length,
        cacheKeys: Array.from(this.promptCache.keys()),
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      SharedAnalysisLogger.error('❌ [PROMPT SERVICE] Failed to refresh prompt cache:', error);
    }
  }

  /**
   * Get fallback prompt if database prompt not available
   */
  getFallbackPrompt(promptKey: string): string | null {
    // Define fallback prompts for critical fields
    const fallbacks: Record<string, string> = {
      'passions': `Identify the person's passions and interests from the transcript.
Look for mentions of hobbies, activities they enjoy, and what excites them.
Return a description of their passions.`,
      
      'personality': `Analyze the person's personality traits from the conversation.
Consider their communication style, values, and behavioral patterns.
Provide a personality description.`,
      
      'business_overview': `Extract a comprehensive overview of the business.
Include what the business does, products/services, target market, and unique aspects.`,
      
      'current_challenges': `Identify the main challenges and pain points the business is facing.
Look for problems, bottlenecks, resource constraints, and growth obstacles.`,
      
      'core_role_objectives': `Generate 6-10 SMART objectives based on the business context.
Each should be specific, measurable, and aligned with business goals.`
    };

    return fallbacks[promptKey] || null;
  }

  /**
   * Clear the cache (useful for testing or when prompts are updated)
   */
  clearCache(): void {
    this.promptCache.clear();
    this.cacheTimestamp = 0;
    SharedAnalysisLogger.info('Prompt cache cleared');
  }

  /**
   * Invalidate the cache to force refresh on next access
   * This should be called whenever prompts are updated/rolled back
   */
  invalidateCache(): void {
    this.promptCache.clear();
    this.cacheTimestamp = 0;
    SharedAnalysisLogger.info('Prompt cache invalidated - will refresh on next access');
  }
}

// Export singleton instance
export const promptService = PromptService.getInstance();