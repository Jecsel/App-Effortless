// Work Hours Analysis Service - extracts work hours from meeting transcripts using AI
import Anthropic from '@anthropic-ai/sdk';
import { SharedAnalysisLogger } from '../utils/logger';

const DEFAULT_MODEL_STR = "claude-sonnet-4-20250514"; // Latest Anthropic model

interface WorkHoursAnalysisResult {
  workHours?: string;
  workTimezone?: string;
  confidence: number;
  sourceQuotes: Array<{
    quote: string;
    speaker: string;
    timestamp?: string;
    reason: string;
    confidence: number;
  }>;
  summary: string;
}

export class WorkHoursAnalysisService {
  private anthropic: Anthropic | null = null;

  constructor() {
    if (process.env.ANTHROPIC_API_KEY) {
      this.anthropic = new Anthropic({
        apiKey: process.env.ANTHROPIC_API_KEY
      });
    }
  }

  async analyzeWorkHours(transcript: string): Promise<WorkHoursAnalysisResult> {
    if (!transcript || transcript.length < 100) {
      return {
        confidence: 0,
        sourceQuotes: [],
        summary: 'Transcript too short for work hours analysis'
      };
    }

    if (!this.anthropic) {
      SharedAnalysisLogger.warn('Anthropic API key not configured for work hours analysis');
      return {
        confidence: 0,
        sourceQuotes: [],
        summary: 'AI analysis not available'
      };
    }

    try {
      const response = await this.anthropic.messages.create({
        model: DEFAULT_MODEL_STR,
        max_tokens: 2000,
        temperature: 0.3,
        messages: [{
          role: 'user',
          content: this.buildWorkHoursPrompt(transcript)
        }]
      });

      const content = (response.content[0] as any)?.text || '';
      return this.parseWorkHoursResponse(content);
    } catch (error) {
      SharedAnalysisLogger.error('Work hours analysis failed', error);
      return {
        confidence: 0,
        sourceQuotes: [],
        summary: 'Analysis failed'
      };
    }
  }

  private buildWorkHoursPrompt(transcript: string): string {
    return `# Work Hours Analysis Task

Analyze the following meeting transcript and extract information about the person's work hours, schedule, and timezone.

## Instructions:
1. Look for any mentions of:
   - Working hours (e.g., "I work from 9 to 5", "my office hours are", "I'm available from")
   - Days of work (e.g., "Monday through Friday", "weekdays", "I work weekends")
   - Time zones (e.g., "EST", "Pacific time", "Sydney time", "Melbourne time")
   - Schedule patterns (e.g., "part-time", "full-time", "flexible hours")
   - Availability windows (e.g., "best to reach me in the morning", "I'm usually free after 3pm")

2. For each relevant quote found:
   - Extract the exact quote
   - Identify the speaker (Sales Rep or Customer/Talent)
   - Note the timestamp if available
   - Explain why this quote indicates work hours
   - Rate confidence (0-1)

3. If no explicit work hours are mentioned, look for indirect clues:
   - Meeting times that suggest availability
   - References to time constraints
   - Business operating hours mentioned
   - Any scheduling discussions

## Output Format:
Return a JSON object with this structure:
{
  "workHours": "extracted work hours in human-readable format, e.g., '9 AM - 5 PM, Monday - Friday'",
  "workTimezone": "timezone identifier, e.g., 'America/New_York', 'Australia/Sydney', or null if not mentioned",
  "confidence": 0.0-1.0,
  "sourceQuotes": [
    {
      "quote": "exact quote from transcript",
      "speaker": "Sales Rep or Customer",
      "timestamp": "timestamp if available",
      "reason": "why this indicates work hours",
      "confidence": 0.0-1.0
    }
  ],
  "summary": "brief summary of findings"
}

## Transcript:
${transcript}

Remember:
- Focus on the customer/talent's work hours, not the sales rep's
- Be specific about the format of work hours
- Use standard timezone identifiers when possible
- If unsure, indicate lower confidence rather than guessing`;
  }

  private parseWorkHoursResponse(response: string): WorkHoursAnalysisResult {
    try {
      // Try to parse as JSON first
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          workHours: parsed.workHours || undefined,
          workTimezone: parsed.workTimezone || undefined,
          confidence: parsed.confidence || 0,
          sourceQuotes: parsed.sourceQuotes || [],
          summary: parsed.summary || 'No work hours information found'
        };
      }
    } catch (error) {
      SharedAnalysisLogger.warn('Failed to parse work hours response as JSON', { error });
    }

    // Fallback parsing if JSON fails
    return {
      confidence: 0,
      sourceQuotes: [],
      summary: 'Failed to parse work hours analysis'
    };
  }
}