import OpenAI from 'openai';
import Anthropic from '@anthropic-ai/sdk';
import { SharedAnalysisLogger } from '../utils/logger';

// the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
const OPENAI_MODEL = 'gpt-4o';
const CLAUDE_MODEL = 'claude-3-5-sonnet-20241022';

export type AIProvider = 'claude' | 'openai';

export interface AIResponse {
  content: string;
  provider: AIProvider;
  model: string;
  processingTime: number;
  tokenCount?: {
    input?: number;
    output?: number;
  };
}

export interface AIRequest {
  prompt: string;
  maxTokens?: number;
  temperature?: number;
  systemPrompt?: string;
  responseFormat?: 'text' | 'json';
}

class UnifiedAIProvider {
  private anthropic: Anthropic | null = null;
  private openai: OpenAI | null = null;
  private claudeAvailable: boolean = false;
  private openaiAvailable: boolean = false;
  private lastClaudeError: string | null = null;
  private claudeErrorTimestamp: number = 0;
  private readonly CLAUDE_ERROR_COOLDOWN = 5 * 60 * 1000; // 5 minutes cooldown after Claude error

  constructor() {
    this.initializeProviders();
  }

  private initializeProviders() {
    // Initialize Claude if API key is available
    if (process.env.ANTHROPIC_API_KEY) {
      try {
        this.anthropic = new Anthropic({
          apiKey: process.env.ANTHROPIC_API_KEY,
        });
        this.claudeAvailable = true;
        SharedAnalysisLogger.info('Claude AI provider initialized successfully');
      } catch (error) {
        SharedAnalysisLogger.error('Failed to initialize Claude provider', error);
        this.claudeAvailable = false;
      }
    } else {
      SharedAnalysisLogger.warn('ANTHROPIC_API_KEY not found, Claude provider disabled');
    }

    // Initialize OpenAI if API key is available
    if (process.env.OPENAI_API_KEY) {
      try {
        this.openai = new OpenAI({
          apiKey: process.env.OPENAI_API_KEY,
        });
        this.openaiAvailable = true;
        SharedAnalysisLogger.info('OpenAI provider initialized successfully');
      } catch (error) {
        SharedAnalysisLogger.error('Failed to initialize OpenAI provider', error);
        this.openaiAvailable = false;
      }
    } else {
      SharedAnalysisLogger.warn('OPENAI_API_KEY not found, OpenAI provider disabled');
    }

    if (!this.claudeAvailable && !this.openaiAvailable) {
      throw new Error('No AI providers available. Please configure either ANTHROPIC_API_KEY or OPENAI_API_KEY');
    }
  }

  /**
   * Check if Claude is currently available (not in cooldown after error)
   */
  private isClaudeInCooldown(): boolean {
    if (!this.lastClaudeError) return false;
    const timeSinceError = Date.now() - this.claudeErrorTimestamp;
    return timeSinceError < this.CLAUDE_ERROR_COOLDOWN;
  }

  /**
   * Main method to get AI completion with automatic fallback
   */
  async getCompletion(request: AIRequest): Promise<AIResponse> {
    const startTime = Date.now();
    
    SharedAnalysisLogger.info('Starting AI completion request', {
      preferredProvider: this.claudeAvailable && !this.isClaudeInCooldown() ? 'claude' : 'openai',
      claudeAvailable: this.claudeAvailable,
      openaiAvailable: this.openaiAvailable,
      claudeInCooldown: this.isClaudeInCooldown(),
      promptLength: request.prompt.length
    });

    // Try Claude first if available and not in cooldown
    if (this.claudeAvailable && !this.isClaudeInCooldown()) {
      try {
        const response = await this.getClaudeCompletion(request);
        SharedAnalysisLogger.info('Successfully got Claude completion', {
          processingTime: response.processingTime,
          model: response.model
        });
        // Clear error state on success
        this.lastClaudeError = null;
        this.claudeErrorTimestamp = 0;
        return response;
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        SharedAnalysisLogger.warn('Claude completion failed, attempting OpenAI fallback', {
          error: errorMessage,
          willFallback: this.openaiAvailable
        });
        
        // Track Claude error for cooldown
        this.lastClaudeError = errorMessage;
        this.claudeErrorTimestamp = Date.now();
        
        // Check if it's a credit/quota error that should trigger immediate fallback
        if (errorMessage.includes('credit balance') || 
            errorMessage.includes('rate limit') || 
            errorMessage.includes('quota')) {
          SharedAnalysisLogger.info('Claude credit/quota issue detected, using fallback');
        }
      }
    }

    // Fallback to OpenAI
    if (this.openaiAvailable) {
      try {
        const response = await this.getOpenAICompletion(request);
        SharedAnalysisLogger.info('Successfully got OpenAI completion (fallback)', {
          processingTime: response.processingTime,
          model: response.model,
          reason: this.lastClaudeError ? 'claude_error' : 'claude_unavailable'
        });
        return response;
      } catch (error) {
        SharedAnalysisLogger.error('OpenAI completion also failed', error);
        throw new Error(`All AI providers failed. Last error: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    // No providers available
    throw new Error('No AI providers available or all failed');
  }

  /**
   * Get completion from Claude
   */
  private async getClaudeCompletion(request: AIRequest): Promise<AIResponse> {
    if (!this.anthropic) {
      throw new Error('Claude provider not initialized');
    }

    const startTime = Date.now();
    
    try {
      const messages: Anthropic.MessageParam[] = [{
        role: 'user',
        content: request.prompt
      }];

      // Add system prompt if provided
      const systemPrompt = request.systemPrompt || (request.responseFormat === 'json' 
        ? 'You are a helpful assistant that always responds with valid JSON.' 
        : undefined);

      const response = await this.anthropic.messages.create({
        model: CLAUDE_MODEL,
        max_tokens: request.maxTokens || 4000,
        temperature: request.temperature ?? 0.3,
        messages,
        ...(systemPrompt && { system: systemPrompt })
      });

      const content = response.content[0];
      if (content.type !== 'text') {
        throw new Error('Unexpected response type from Claude');
      }

      return {
        content: content.text,
        provider: 'claude',
        model: CLAUDE_MODEL,
        processingTime: Date.now() - startTime,
        tokenCount: {
          input: response.usage?.input_tokens,
          output: response.usage?.output_tokens
        }
      };
    } catch (error) {
      // Re-throw with more context
      if (error instanceof Error) {
        if (error.message.includes('credit balance')) {
          throw new Error(`Claude API credit balance too low: ${error.message}`);
        } else if (error.message.includes('rate limit')) {
          throw new Error(`Claude API rate limit exceeded: ${error.message}`);
        }
      }
      throw error;
    }
  }

  /**
   * Get completion from OpenAI
   */
  private async getOpenAICompletion(request: AIRequest): Promise<AIResponse> {
    if (!this.openai) {
      throw new Error('OpenAI provider not initialized');
    }

    const startTime = Date.now();
    
    try {
      const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [];
      
      // Add system prompt if provided
      if (request.systemPrompt) {
        messages.push({
          role: 'system',
          content: request.systemPrompt
        });
      } else if (request.responseFormat === 'json') {
        messages.push({
          role: 'system',
          content: 'You are a helpful assistant that always responds with valid JSON.'
        });
      }

      messages.push({
        role: 'user',
        content: request.prompt
      });

      const completionParams: OpenAI.Chat.ChatCompletionCreateParams = {
        model: OPENAI_MODEL,
        messages,
        max_tokens: request.maxTokens || 4000,
        temperature: request.temperature ?? 0.3,
      };

      // Add JSON response format if requested
      if (request.responseFormat === 'json') {
        completionParams.response_format = { type: 'json_object' };
      }

      const response = await this.openai.chat.completions.create(completionParams);

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error('No content in OpenAI response');
      }

      return {
        content,
        provider: 'openai',
        model: OPENAI_MODEL,
        processingTime: Date.now() - startTime,
        tokenCount: {
          input: response.usage?.prompt_tokens,
          output: response.usage?.completion_tokens
        }
      };
    } catch (error) {
      // Re-throw with more context
      if (error instanceof Error) {
        if (error.message.includes('insufficient_quota')) {
          throw new Error(`OpenAI API quota exceeded: ${error.message}`);
        } else if (error.message.includes('rate_limit')) {
          throw new Error(`OpenAI API rate limit exceeded: ${error.message}`);
        }
      }
      throw error;
    }
  }

  /**
   * Get current provider status
   */
  getProviderStatus(): {
    preferred: AIProvider | null;
    available: AIProvider[];
    claudeStatus: 'available' | 'cooldown' | 'unavailable';
    openaiStatus: 'available' | 'unavailable';
    lastError: string | null;
  } {
    const available: AIProvider[] = [];
    if (this.claudeAvailable && !this.isClaudeInCooldown()) available.push('claude');
    if (this.openaiAvailable) available.push('openai');

    return {
      preferred: this.claudeAvailable && !this.isClaudeInCooldown() ? 'claude' : 
                 this.openaiAvailable ? 'openai' : null,
      available,
      claudeStatus: !this.claudeAvailable ? 'unavailable' : 
                    this.isClaudeInCooldown() ? 'cooldown' : 'available',
      openaiStatus: this.openaiAvailable ? 'available' : 'unavailable',
      lastError: this.lastClaudeError
    };
  }

  /**
   * Force reset Claude cooldown (useful for testing or manual intervention)
   */
  resetClaudeCooldown() {
    this.lastClaudeError = null;
    this.claudeErrorTimestamp = 0;
    SharedAnalysisLogger.info('Claude cooldown manually reset');
  }
}

// Export singleton instance
export const aiProvider = new UnifiedAIProvider();

// Export helper function for backward compatibility
export async function getAICompletion(
  prompt: string,
  options?: {
    maxTokens?: number;
    temperature?: number;
    systemPrompt?: string;
    responseFormat?: 'text' | 'json';
  }
): Promise<AIResponse> {
  return aiProvider.getCompletion({
    prompt,
    maxTokens: options?.maxTokens,
    temperature: options?.temperature,
    systemPrompt: options?.systemPrompt,
    responseFormat: options?.responseFormat
  });
}