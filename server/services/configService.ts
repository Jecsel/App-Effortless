import { storage } from '../storage';
import { SharedAnalysisLogger as Logger } from '../utils/logger';

const CONFIG_KEYS = {
  USE_HARDCODED_PROMPTS: 'use_hardcoded_prompts',
  PROMPT_MODE: 'prompt_mode', // Alternative key if you want to be more specific
  SHOW_INTERACTIVE_BUTTON: 'show_interactive_button', // Toggle for showing/hiding interactive button in meetings table
  SHOW_ANALYSIS_BUTTON: 'show_analysis_button' // Toggle for showing/hiding analysis button in meetings table
} as const;

export class ConfigService {
  private static instance: ConfigService;
  private configCache: Map<string, string> = new Map();
  private cacheTimestamp: number = 0;
  private readonly CACHE_DURATION = 60 * 1000; // 1 minute cache

  private constructor() {}

  static getInstance(): ConfigService {
    if (!ConfigService.instance) {
      ConfigService.instance = new ConfigService();
    }
    return ConfigService.instance;
  }

  /**
   * Check if hardcoded prompts should be used
   * Priority: Environment variable > Database config > Default (false)
   */
  async useHardcodedPrompts(): Promise<boolean> {
    // First check environment variable
    if (process.env.USE_HARDCODED_PROMPTS !== undefined) {
      return process.env.USE_HARDCODED_PROMPTS === 'true';
    }

    // Then check database config
    try {
      const config = await this.getConfig(CONFIG_KEYS.USE_HARDCODED_PROMPTS);
      if (config) {
        return config === 'true';
      }
    } catch (error) {
      Logger.error('Error fetching prompt mode config:', error);
    }

    // Default to using database prompts (false)
    return false;
  }

  /**
   * Set whether to use hardcoded prompts
   */
  async setUseHardcodedPrompts(value: boolean, userId?: number): Promise<void> {
    try {
      const stringValue = value.toString();
      
      // Check if config exists
      const existing = await storage.getAppConfig(CONFIG_KEYS.USE_HARDCODED_PROMPTS);
      
      if (existing) {
        await storage.updateAppConfig(CONFIG_KEYS.USE_HARDCODED_PROMPTS, stringValue, userId);
      } else {
        await storage.createAppConfig({
          key: CONFIG_KEYS.USE_HARDCODED_PROMPTS,
          value: stringValue,
          description: 'Toggle between hardcoded and database-configured AI analysis prompts',
          dataType: 'boolean',
          category: 'analysis',
          isEditable: true,
          lastModifiedBy: userId
        });
      }
      
      // Clear cache to reflect the change immediately
      this.clearCache();
      
      Logger.info(`Prompt mode updated to: ${value ? 'hardcoded' : 'database'} by user ${userId}`);
    } catch (error) {
      Logger.error('Error setting prompt mode config:', error);
      throw error;
    }
  }

  /**
   * Get a configuration value with caching
   */
  private async getConfig(key: string): Promise<string | null> {
    // Check cache
    if (Date.now() - this.cacheTimestamp < this.CACHE_DURATION) {
      const cached = this.configCache.get(key);
      if (cached !== undefined) {
        return cached;
      }
    }

    // Fetch from database
    const config = await storage.getAppConfig(key);
    if (config) {
      this.configCache.set(key, config.value);
      this.cacheTimestamp = Date.now();
      return config.value;
    }

    return null;
  }

  /**
   * Clear the config cache
   */
  clearCache(): void {
    this.configCache.clear();
    this.cacheTimestamp = 0;
  }

  /**
   * Check if interactive button should be shown in meetings table
   */
  async showInteractiveButton(): Promise<boolean> {
    try {
      const config = await this.getConfig(CONFIG_KEYS.SHOW_INTERACTIVE_BUTTON);
      if (config) {
        return config === 'true';
      }
    } catch (error) {
      Logger.error('Error fetching interactive button config:', error);
    }
    
    // Default to showing the button (true)
    return true;
  }

  /**
   * Set whether to show interactive button in meetings table
   */
  async setShowInteractiveButton(value: boolean, userId?: number): Promise<void> {
    try {
      const stringValue = value.toString();
      
      // Check if config exists
      const existing = await storage.getAppConfig(CONFIG_KEYS.SHOW_INTERACTIVE_BUTTON);
      
      if (existing) {
        await storage.updateAppConfig(CONFIG_KEYS.SHOW_INTERACTIVE_BUTTON, stringValue, userId);
      } else {
        await storage.createAppConfig({
          key: CONFIG_KEYS.SHOW_INTERACTIVE_BUTTON,
          value: stringValue,
          description: 'Show or hide Interactive button in meetings table',
          dataType: 'boolean',
          category: 'ui',
          isEditable: true,
          lastModifiedBy: userId
        });
      }
      
      // Clear cache to reflect the change immediately
      this.clearCache();
      
      Logger.info(`Interactive button visibility updated to: ${value} by user ${userId}`);
    } catch (error) {
      Logger.error('Error setting interactive button config:', error);
      throw error;
    }
  }

  /**
   * Check if analysis button should be shown in meetings table
   */
  async showAnalysisButton(): Promise<boolean> {
    try {
      const config = await this.getConfig(CONFIG_KEYS.SHOW_ANALYSIS_BUTTON);
      if (config) {
        return config === 'true';
      }
    } catch (error) {
      Logger.error('Error fetching analysis button config:', error);
    }
    
    // Default to showing the button (true)
    return true;
  }

  /**
   * Set whether to show analysis button in meetings table
   */
  async setShowAnalysisButton(value: boolean, userId?: number): Promise<void> {
    try {
      const stringValue = value.toString();
      
      // Check if config exists
      const existing = await storage.getAppConfig(CONFIG_KEYS.SHOW_ANALYSIS_BUTTON);
      
      if (existing) {
        await storage.updateAppConfig(CONFIG_KEYS.SHOW_ANALYSIS_BUTTON, stringValue, userId);
      } else {
        await storage.createAppConfig({
          key: CONFIG_KEYS.SHOW_ANALYSIS_BUTTON,
          value: stringValue,
          description: 'Show or hide Analysis button in meetings table',
          dataType: 'boolean',
          category: 'ui',
          isEditable: true,
          lastModifiedBy: userId
        });
      }
      
      // Clear cache to reflect the change immediately
      this.clearCache();
      
      Logger.info(`Analysis button visibility updated to: ${value} by user ${userId}`);
    } catch (error) {
      Logger.error('Error setting analysis button config:', error);
      throw error;
    }
  }

  /**
   * Initialize default configs if they don't exist
   */
  async initializeDefaults(): Promise<void> {
    try {
      // Initialize prompt mode config
      const existingPromptMode = await storage.getAppConfig(CONFIG_KEYS.USE_HARDCODED_PROMPTS);
      
      if (!existingPromptMode) {
        await storage.createAppConfig({
          key: CONFIG_KEYS.USE_HARDCODED_PROMPTS,
          value: 'false', // Default to database prompts
          description: 'Toggle between hardcoded and database-configured AI analysis prompts',
          dataType: 'boolean',
          category: 'analysis',
          isEditable: true
        });
        
        Logger.info('Initialized default prompt mode config');
      }

      // Initialize interactive button config
      const existingButtonConfig = await storage.getAppConfig(CONFIG_KEYS.SHOW_INTERACTIVE_BUTTON);
      
      if (!existingButtonConfig) {
        await storage.createAppConfig({
          key: CONFIG_KEYS.SHOW_INTERACTIVE_BUTTON,
          value: 'true', // Default to showing the button
          description: 'Show or hide Interactive button in meetings table',
          dataType: 'boolean',
          category: 'ui',
          isEditable: true
        });
        
        Logger.info('Initialized default interactive button config');
      }

      // Initialize analysis button config
      const existingAnalysisButtonConfig = await storage.getAppConfig(CONFIG_KEYS.SHOW_ANALYSIS_BUTTON);
      
      if (!existingAnalysisButtonConfig) {
        await storage.createAppConfig({
          key: CONFIG_KEYS.SHOW_ANALYSIS_BUTTON,
          value: 'true', // Default to showing the button
          description: 'Show or hide Analysis button in meetings table',
          dataType: 'boolean',
          category: 'ui',
          isEditable: true
        });
        
        Logger.info('Initialized default analysis button config');
      }
    } catch (error) {
      Logger.error('Error initializing default configs:', error);
    }
  }
}

export const configService = ConfigService.getInstance();