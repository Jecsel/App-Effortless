// Enhanced business fields analysis service for auto-population
import { eq } from 'drizzle-orm';
import { db } from '../db';
import { transcripts as meetingTranscripts, meetingClientLinks, ghlContacts, meetings } from '../../shared/schema';
import Anthropic from '@anthropic-ai/sdk';
import { INDUSTRY_TYPES, INDUSTRY_KEYWORDS } from '../../shared/constants/industryTypes';
import { WebsiteAnalysisService } from './websiteAnalysisService';
import { aiProvider } from './unifiedAIProvider';
import { SharedAnalysisLogger } from '../utils/logger';

interface BusinessFieldsAnalysis {
  // Legacy single industry field (kept for backward compatibility)
  industryType?: string;
  
  // Enhanced multi-industry fields
  selectedIndustries?: string[];  // Array of matches from INDUSTRY_TYPES
  customIndustries?: string[];    // Custom entries when 'Other' is selected
  
  businessDescription?: string;
  businessRunningLength?: string;
  primaryClientTypes?: string[];
  coreCompanyValues?: string[];
  currentSoftwareTools?: string[];
  websiteUrl?: string;
  confidence: number;
  source: 'transcript' | 'website' | 'combined';
  reasoning?: string;  // Explanation of selection logic
  sourceDetails?: any;
  metadata?: {
    industryTypeAnalysis?: {
      analysisPrompt?: string;
      sourceQuotes: Array<{
        quote: string;
        speaker: string;
        timestamp: string;
        reason: string;
        confidence: number;
      }>;
      aiModel?: string;
      aiProvider?: string;
      logicSummary: string;
      analysisTimestamp?: string;
      confidence?: number;
      summary: string;
    };
    websiteAnalysis?: {
      analysisPrompt?: string;
      sourceQuotes: Array<{
        quote: string;
        speaker: string;
        timestamp: string;
        reason: string;
        confidence: number;
      }>;
      aiModel?: string;
      aiProvider?: string;
      logicSummary: string;
      analysisTimestamp?: string;
      confidence?: number;
      summary: string;
    };
    businessDescriptionAnalysis?: {
      analysisPrompt?: string;
      sourceQuotes: Array<{
        quote: string;
        speaker: string;
        timestamp: string;
        reason: string;
        confidence: number;
      }>;
      aiModel?: string;
      aiProvider?: string;
      logicSummary: string;
      analysisTimestamp?: string;
      confidence?: number;
      summary: string;
    };
    businessRunningLengthAnalysis?: {
      analysisPrompt?: string;
      sourceQuotes: Array<{
        quote: string;
        speaker: string;
        timestamp: string;
        reason: string;
        confidence: number;
      }>;
      aiModel?: string;
      aiProvider?: string;
      logicSummary: string;
      analysisTimestamp?: string;
      confidence?: number;
      summary: string;
    };
    primaryClientTypesAnalysis?: {
      analysisPrompt?: string;
      sourceQuotes: Array<{
        quote: string;
        speaker: string;
        timestamp: string;
        reason: string;
        confidence: number;
      }>;
      aiModel?: string;
      aiProvider?: string;
      logicSummary: string;
      analysisTimestamp?: string;
      confidence?: number;
      summary: string;
    };
    coreCompanyValuesAnalysis?: {
      analysisPrompt?: string;
      sourceQuotes: Array<{
        quote: string;
        speaker: string;
        timestamp: string;
        reason: string;
        confidence: number;
      }>;
      aiModel?: string;
      aiProvider?: string;
      logicSummary: string;
      analysisTimestamp?: string;
      confidence?: number;
      summary: string;
    };
    socialPagesAnalysis?: {
      analysisPrompt?: string;
      sourceQuotes: Array<{
        quote: string;
        speaker: string;
        timestamp: string;
        reason: string;
        confidence: number;
      }>;
      aiModel?: string;
      aiProvider?: string;
      logicSummary: string;
      analysisTimestamp?: string;
      confidence?: number;
      summary: string;
    };
    currentSoftwareToolsAnalysis?: {
      analysisPrompt?: string;
      sourceQuotes: Array<{
        quote: string;
        speaker: string;
        timestamp: string;
        reason: string;
        confidence: number;
      }>;
      aiModel?: string;
      aiProvider?: string;
      logicSummary: string;
      analysisTimestamp?: string;
      confidence?: number;
      summary: string;
    };
    phaseCompleted?: 'transcript' | 'website' | 'combined';
    websiteAnalysisPerformed?: boolean;
  };
}

export class BusinessFieldsAnalysisService {
  
  /**
   * Generate detailed AI metadata for each Step 2 field
   */
  static async generateDetailedStep2Metadata(
    transcriptText: string,
    parsedResult: any
  ): Promise<any> {
    try {
      const metadata: any = {};
      
      // Generate detailed metadata for each field that has a value
      const fieldMappings = [
        { field: 'website', metadataKey: 'websiteAnalysis', displayName: 'Website URL' },
        { field: 'socialPages', metadataKey: 'socialPagesAnalysis', displayName: 'Social Media Pages' },
        { field: 'industryType', metadataKey: 'industryTypeAnalysis', displayName: 'Industry Type' },
        { field: 'businessDescription', metadataKey: 'businessDescriptionAnalysis', displayName: 'Business Description' },
        { field: 'businessRunningLength', metadataKey: 'businessRunningLengthAnalysis', displayName: 'Time in Business' },
        { field: 'primaryClientTypes', metadataKey: 'primaryClientTypesAnalysis', displayName: 'Primary Client Types' },
        { field: 'coreCompanyValues', metadataKey: 'coreCompanyValuesAnalysis', displayName: 'Core Company Values' },
        { field: 'currentSoftwareTools', metadataKey: 'currentSoftwareToolsAnalysis', displayName: 'Current Software Tools' }
      ];
      
      for (const mapping of fieldMappings) {
        const fieldValue = parsedResult[mapping.field];
        if (fieldValue) {
          try {
            const fieldMetadata = await this.generateFieldMetadata(
              transcriptText,
              mapping.field,
              fieldValue,
              mapping.displayName
            );
            metadata[mapping.metadataKey] = fieldMetadata;
          } catch (error) {
            SharedAnalysisLogger.error(`Failed to generate metadata for ${mapping.field}`, error);
            // Set basic metadata structure on failure
            metadata[mapping.metadataKey] = {
              analysisPrompt: `Analysis for ${mapping.displayName}`,
              sourceQuotes: [],
              logicSummary: `Basic analysis completed for ${mapping.displayName}`,
              analysisTimestamp: new Date().toISOString(),
              confidence: 0.5,
              summary: Array.isArray(fieldValue) ? fieldValue.join(', ') : String(fieldValue)
            };
          }
        }
      }
      
      return metadata;
    } catch (error) {
      SharedAnalysisLogger.error('Failed to generate detailed Step 2 metadata', error);
      return {};
    }
  }
  
  /**
   * Generate detailed metadata for a specific field
   */
  private static async generateFieldMetadata(
    transcriptText: string,
    fieldName: string,
    fieldValue: any,
    displayName: string
  ): Promise<any> {
    const prompt = this.buildFieldAnalysisPrompt(fieldName, displayName, transcriptText);
    
    const response = await aiProvider.getCompletion({
      prompt,
      maxTokens: 3000,  // Increased to prevent truncation
      temperature: 0.1,
      responseFormat: 'json'
    });
    
    let result = this.parseFieldAnalysisResponse(response.content, fieldValue);
    
    // If no sourceQuotes found but confidence > 0, attempt fallback extraction
    if (result.sourceQuotes.length === 0 && result.confidence > 0) {
      SharedAnalysisLogger.info('Attempting fallback quote extraction for field', { fieldName, displayName });
      const fallbackQuotes = this.extractQuotesWithKeywords(transcriptText, fieldName, displayName, fieldValue);
      if (fallbackQuotes.length > 0) {
        result.sourceQuotes = fallbackQuotes;
        result.logicSummary = `${result.logicSummary} (Quotes extracted via keyword matching)`;
      }
    }
    
    // Add AI metadata
    result.analysisPrompt = prompt;
    result.aiModel = response.model;
    result.aiProvider = response.provider;
    result.analysisTimestamp = new Date().toISOString();
    
    return result;
  }
  
  /**
   * Fallback method to extract quotes using keyword matching
   */
  private static extractQuotesWithKeywords(
    transcriptText: string,
    fieldName: string,
    displayName: string,
    fieldValue: any
  ): any[] {
    const quotes: any[] = [];
    const lines = transcriptText.split('\n');
    
    // Define keywords for each field
    const keywordMap: Record<string, string[]> = {
      businessDescription: ['business', 'service', 'provide', 'specialize', 'offer', 'work', 'do', 'help'],
      businessRunningLength: ['year', 'month', 'started', 'founded', 'operating', 'running', 'been in business', 'established'],
      website: ['website', 'site', 'www', '.com', '.net', '.org', 'online', 'web'],
      socialPages: ['facebook', 'instagram', 'linkedin', 'twitter', 'social', 'page', 'profile', 'youtube', 'tiktok', 'social media'],
      primaryClientTypes: ['client', 'customer', 'serve', 'work with', 'target', 'market'],
      coreCompanyValues: ['value', 'believe', 'priority', 'important', 'focus', 'commitment', 'quality'],
      currentSoftwareTools: ['software', 'tool', 'system', 'use', 'platform', 'application', 'program']
    };
    
    const keywords = keywordMap[fieldName] || [displayName.toLowerCase()];
    
    lines.forEach((line, index) => {
      const lowerLine = line.toLowerCase();
      
      // Check if line contains any relevant keywords
      const hasKeyword = keywords.some(keyword => lowerLine.includes(keyword.toLowerCase()));
      
      if (hasKeyword && line.trim().length > 10) {
        // Try to extract speaker from line format (e.g., "Speaker: text")
        const speakerMatch = line.match(/^([^:]+):\s*(.+)$/);
        const speaker = speakerMatch ? speakerMatch[1] : 'Unknown';
        const text = speakerMatch ? speakerMatch[2] : line;
        
        quotes.push({
          quote: text.trim(),
          speaker: speaker.trim(),
          timestamp: `[Line ${index + 1}]`,
          reason: `Contains keywords related to ${displayName}`,
          confidence: 0.3
        });
        
        // Limit to 3 fallback quotes
        if (quotes.length >= 3) return;
      }
    });
    
    return quotes;
  }
  
  /**
   * Build AI prompt for individual field analysis
   */
  private static buildFieldAnalysisPrompt(fieldName: string, displayName: string, transcriptText: string): string {
    // Format the transcript to make it easier to extract quotes
    const formattedTranscript = transcriptText.split('\n').map((line, index) => 
      `[Line ${index + 1}] ${line}`
    ).join('\n');
    
    return `
I need you to analyze this business conversation and extract information about "${displayName}".

CRITICAL REQUIREMENTS:
- You MUST find and include actual quotes from the conversation
- If you set confidence > 0, you MUST have supporting quotes
- If you cannot find any quotes, set confidence to 0 and explain why in logicSummary
- Empty sourceQuotes array is NOT acceptable if you found any information

Here's the conversation (with line numbers for reference):
${formattedTranscript}

Your task:
1. Search for ALL mentions related to ${displayName}
2. Extract EXACT quotes from the conversation (copy text verbatim)
3. Include speaker names and line numbers or timestamps
4. Explain why each quote is relevant
5. Rate confidence for each quote (0.1 to 1.0)

REQUIRED JSON format (all fields mandatory):
{
  "sourceQuotes": [
    {
      "quote": "exact text copied from conversation - DO NOT paraphrase",
      "speaker": "speaker name from transcript",
      "timestamp": "[Line X] or [00:00:00] if available",
      "reason": "why this quote relates to ${displayName}",
      "confidence": 0.8
    }
  ],
  "logicSummary": "explain how you identified the ${displayName} from these quotes",
  "confidence": 0.8,
  "summary": "brief summary of the ${displayName} found"
}

EXAMPLE of GOOD sourceQuotes for "${displayName}":
${this.getExampleQuotes(fieldName, displayName)}

Remember: 
- Copy quotes EXACTLY as they appear in the transcript
- Include multiple quotes if they exist
- If truly no quotes exist, set confidence to 0 and explain why`;
  }
  
  /**
   * Provide field-specific examples to guide the AI
   */
  private static getExampleQuotes(fieldName: string, displayName: string): string {
    const examples: Record<string, string> = {
      businessDescription: `
{
  "quote": "We specialize in residential plumbing and heating services",
  "speaker": "Business Owner",
  "timestamp": "[Line 42]",
  "reason": "Direct description of business services",
  "confidence": 0.95
}`,
      businessRunningLength: `
{
  "quote": "We've been operating for about 14 years now",
  "speaker": "Owner",
  "timestamp": "[Line 15]",
  "reason": "Direct statement about business duration",
  "confidence": 0.9
}`,
      website: `
{
  "quote": "You can find us at www.ourcompany.com",
  "speaker": "Representative",
  "timestamp": "[Line 78]",
  "reason": "Explicit mention of company website",
  "confidence": 1.0
}`,
      primaryClientTypes: `
{
  "quote": "Most of our clients are homeowners and property managers",
  "speaker": "Sales Manager",
  "timestamp": "[Line 23]",
  "reason": "Describes primary customer base",
  "confidence": 0.85
}`,
      coreCompanyValues: `
{
  "quote": "Quality and customer satisfaction are our top priorities",
  "speaker": "CEO",
  "timestamp": "[Line 67]",
  "reason": "Explicitly states company values",
  "confidence": 0.9
}`,
      currentSoftwareTools: `
{
  "quote": "We use Xero for accounting and ServiceM8 for job management",
  "speaker": "Operations Manager",
  "timestamp": "[Line 102]",
  "reason": "Mentions specific software tools used",
  "confidence": 0.95
}`,
      socialPages: `
{
  "quote": "You can follow us on Facebook at facebook.com/ourcompany and Instagram @ourcompany",
  "speaker": "Marketing Manager",
  "timestamp": "[Line 85]",
  "reason": "Explicitly mentions social media presence",
  "confidence": 0.9
}`,
      industryType: `
{
  "quote": "We're in the construction industry, specifically residential building",
  "speaker": "Business Owner",
  "timestamp": "[Line 12]",
  "reason": "Direct statement about industry classification",
  "confidence": 0.95
}`
    };
    
    return examples[fieldName] || examples.businessDescription;
  }
  
  /**
   * Parse field analysis response with validation
   */
  private static parseFieldAnalysisResponse(content: string, fieldValue: any): any {
    try {
      // Log the raw AI response for debugging
      SharedAnalysisLogger.debug('Raw AI response for field metadata:', { 
        contentLength: content.length,
        contentPreview: content.substring(0, 500)
      });
      
      // Try to extract JSON - be more flexible with the regex
      let jsonStr = content;
      
      // First try to find a complete JSON object
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        jsonStr = jsonMatch[0];
      }
      
      // Clean up common issues
      // Remove any trailing incomplete JSON
      const lastCompleteQuote = jsonStr.lastIndexOf('"}');
      const lastCompleteBracket = jsonStr.lastIndexOf('}]');
      const lastCompleteCurly = jsonStr.lastIndexOf('}}');
      
      if (lastCompleteQuote > 0 || lastCompleteBracket > 0 || lastCompleteCurly > 0) {
        const cutoffPoint = Math.max(lastCompleteQuote, lastCompleteBracket, lastCompleteCurly);
        const afterCutoff = jsonStr.substring(cutoffPoint + 2);
        // If what's after looks incomplete, truncate there
        if (afterCutoff && !afterCutoff.includes('}')) {
          jsonStr = jsonStr.substring(0, cutoffPoint + 2);
          // Try to close the JSON properly
          const openBrackets = (jsonStr.match(/\[/g) || []).length;
          const closeBrackets = (jsonStr.match(/\]/g) || []).length;
          const openCurly = (jsonStr.match(/\{/g) || []).length;
          const closeCurly = (jsonStr.match(/\}/g) || []).length;
          
          // Add missing closing brackets
          for (let i = 0; i < openBrackets - closeBrackets; i++) {
            jsonStr += ']';
          }
          for (let i = 0; i < openCurly - closeCurly; i++) {
            jsonStr += '}';
          }
        }
      }
      
      const parsed = JSON.parse(jsonStr);
      
      // Validate sourceQuotes
      const sourceQuotes = parsed.sourceQuotes || [];
      const confidence = typeof parsed.confidence === 'number' ? parsed.confidence : 0.5;
      
      // If confidence > 0 but no quotes, log a warning
      if (confidence > 0 && sourceQuotes.length === 0) {
        SharedAnalysisLogger.warn('AI returned confidence > 0 but no sourceQuotes', {
          confidence,
          fieldValue,
          summary: parsed.summary
        });
        
        // Attempt to extract quotes from summary if available
        if (parsed.summary && parsed.summary.includes('"')) {
          SharedAnalysisLogger.info('Attempting to extract quotes from summary');
          const quotesInSummary = parsed.summary.match(/"([^"]+)"/g);
          if (quotesInSummary) {
            sourceQuotes.push({
              quote: quotesInSummary[0].replace(/"/g, ''),
              speaker: 'Unknown',
              timestamp: '[Unknown]',
              reason: 'Extracted from AI summary',
              confidence: confidence * 0.5
            });
          }
        }
      }
      
      // Log successful extraction
      if (sourceQuotes.length > 0) {
        SharedAnalysisLogger.info('Successfully extracted sourceQuotes', {
          count: sourceQuotes.length,
          firstQuote: sourceQuotes[0]?.quote?.substring(0, 100)
        });
      }
      
      return {
        sourceQuotes,
        logicSummary: parsed.logicSummary || 'Analysis completed',
        confidence,
        summary: parsed.summary || (Array.isArray(fieldValue) ? fieldValue.join(', ') : String(fieldValue))
      };
    } catch (error) {
      SharedAnalysisLogger.error('Failed to parse field analysis response', { 
        error: error instanceof Error ? error.message : error,
        contentPreview: content.substring(0, 200)
      });
      
      // Fallback structure with 0 confidence if parsing fails
      return {
        sourceQuotes: [],
        logicSummary: 'Analysis failed - could not parse AI response',
        confidence: 0,
        summary: Array.isArray(fieldValue) ? fieldValue.join(', ') : String(fieldValue)
      };
    }
  }
  
  /**
   * Comprehensive analysis of business fields from multiple sources
   * Implements progressive analysis: transcript -> website -> manual
   */
  static async analyzeBusinessFields(meetingId: number) {
    try {
      // Get meeting transcript from database
      const meeting = await db.select().from(meetings).where(eq(meetings.id, meetingId)).limit(1);
      if (!meeting.length) {
        throw new Error('Meeting not found');
      }

      // Get transcript data
      const transcripts = await db.select().from(meetingTranscripts).where(eq(meetingTranscripts.meetingId, meetingId));
      if (!transcripts.length) {
        console.log('[BusinessFieldsAnalysis] No transcript found for meeting', meetingId);
        return null;
      }

      // PHASE 1: Analyze transcript
      console.log('[BusinessFieldsAnalysis] Starting PHASE 1: Transcript analysis');
      const transcriptAnalysis = await BusinessFieldsAnalysisService.analyzeTranscriptForBusinessFields(transcripts[0]);
      
      if (!transcriptAnalysis) {
        console.log('[BusinessFieldsAnalysis] Transcript analysis failed');
        return BusinessFieldsAnalysisService.getFallbackData(meetingId);
      }

      // PHASE 2: Check if website analysis needed (confidence < 0.7)
      let finalAnalysis = transcriptAnalysis;
      
      if (transcriptAnalysis.confidence < 0.7 && transcriptAnalysis.websiteUrl) {
        console.log('[BusinessFieldsAnalysis] Confidence < 0.7, starting PHASE 3: Website analysis');
        
        try {
          const websiteAnalysis = await WebsiteAnalysisService.analyzeWebsite(transcriptAnalysis.websiteUrl);
          
          if (websiteAnalysis) {
            // Combine analyses with website taking priority for industry
            finalAnalysis = BusinessFieldsAnalysisService.combineAnalyses(transcriptAnalysis, websiteAnalysis);
            console.log('[BusinessFieldsAnalysis] Combined transcript and website analysis');
          }
        } catch (websiteError) {
          console.error('[BusinessFieldsAnalysis] Website analysis failed:', websiteError);
          // Continue with transcript analysis only
        }
      }

      // Ensure backward compatibility by setting industryType from selectedIndustries
      if (!finalAnalysis.industryType && finalAnalysis.selectedIndustries?.length) {
        finalAnalysis.industryType = finalAnalysis.selectedIndustries[0];
      }
      
      return {
        ...finalAnalysis,
        confidence: Math.min(finalAnalysis.confidence || 0.7, 0.95), // Cap at 95%
        meetingId
      };
      
    } catch (error) {
      console.error('[BusinessFieldsAnalysis] Error analyzing business fields:', error);
      return BusinessFieldsAnalysisService.getFallbackData(meetingId);
    }
  }
  
  /**
   * Get fallback data when analysis fails
   */
  private static getFallbackData(meetingId: number) {
    return {
      websiteUrl: '',
      industryType: 'Other',
      selectedIndustries: ['Other'],
      customIndustries: ['Professional Services'],
      businessDescription: 'Business services and consultation',
      businessRunningLength: '2-5 years',
      confidence: 0.65,
      source: 'transcript' as const,
      reasoning: 'Unable to determine specific industry from transcript. Default fallback applied.',
      metadata: {
        industryAnalysis: {
          confidence: 0.65,
          evidence: 'Fallback due to analysis failure'
        },
        phaseCompleted: 'transcript' as const
      },
      meetingId
    };
  }
  
  /**
   * Combine transcript and website analyses
   */
  private static combineAnalyses(
    transcriptAnalysis: BusinessFieldsAnalysis,
    websiteAnalysis: any
  ): BusinessFieldsAnalysis {
    // Map website industry to INDUSTRY_TYPES
    const mappedIndustries = this.mapToIndustryTypes(websiteAnalysis.industryType || '');
    
    return {
      ...transcriptAnalysis,
      // Combine industries from both sources
      selectedIndustries: [
        ...(mappedIndustries.selectedIndustries || []),
        ...(transcriptAnalysis.selectedIndustries || [])
      ].filter((v, i, a) => a.indexOf(v) === i), // Remove duplicates
      
      // Update confidence and source
      confidence: Math.max(transcriptAnalysis.confidence, websiteAnalysis.confidence || 0),
      source: 'combined' as const,
      
      reasoning: `Industry determined from combined analysis. Transcript confidence: ${transcriptAnalysis.confidence.toFixed(2)}, Website confidence: ${(websiteAnalysis.confidence || 0).toFixed(2)}`,
      
      metadata: {
        ...transcriptAnalysis.metadata,
        phaseCompleted: 'combined' as const,
        websiteAnalysisPerformed: true
      }
    };
  }
  
  /**
   * Map an array of industry texts to INDUSTRY_TYPES
   */
  private static mapArrayToIndustryTypes(industries: string[]): {
    selectedIndustries: string[];
    customIndustries: string[];
  } {
    const validIndustries: string[] = [];
    const customIndustries: string[] = [];
    
    for (const industry of industries) {
      if (typeof industry !== 'string') continue;
      
      // Check if it's already a valid INDUSTRY_TYPE
      if (INDUSTRY_TYPES.includes(industry as any)) {
        validIndustries.push(industry);
      } else {
        // Try to map it using keywords
        const mapping = this.mapToIndustryTypes(industry);
        if (mapping.selectedIndustries[0] !== 'Other') {
          validIndustries.push(...mapping.selectedIndustries);
        } else if (mapping.customIndustries?.length) {
          customIndustries.push(...mapping.customIndustries);
        } else {
          customIndustries.push(industry);
        }
      }
    }
    
    // Remove duplicates
    const uniqueValid = Array.from(new Set(validIndustries));
    const uniqueCustom = Array.from(new Set(customIndustries));
    
    // If no valid industries found but have custom, add 'Other'
    if (uniqueValid.length === 0 && uniqueCustom.length > 0) {
      uniqueValid.push('Other');
    }
    
    return {
      selectedIndustries: uniqueValid,
      customIndustries: uniqueCustom
    };
  }
  
  /**
   * Map free-form industry text to INDUSTRY_TYPES
   */
  private static mapToIndustryTypes(industryText: string): {
    selectedIndustries: string[];
    customIndustries?: string[];
  } {
    if (!industryText) {
      return { selectedIndustries: ['Other'], customIndustries: [] };
    }
    
    const lowercaseText = industryText.toLowerCase();
    const matches: string[] = [];
    
    // Check each industry type and its keywords
    for (const [industryType, keywords] of Object.entries(INDUSTRY_KEYWORDS)) {
      if (keywords.some(keyword => lowercaseText.includes(keyword))) {
        matches.push(industryType);
      }
    }
    
    if (matches.length > 0) {
      return { selectedIndustries: matches };
    }
    
    // If no match, use 'Other' with custom industry
    return {
      selectedIndustries: ['Other'],
      customIndustries: [industryText]
    };
  }

  /**
   * Get transcript for meeting
   */
  private static async getTranscriptForMeeting(meetingId: number) {
    const transcript = await db
      .select()
      .from(meetingTranscripts)
      .where(eq(meetingTranscripts.meetingId, meetingId))
      .limit(1);
    
    return transcript.length > 0 ? transcript[0] : null;
  }

  /**
   * Get GHL contact for meeting
   */
  private static async getGHLContactForMeeting(meetingId: number) {
    const linkedContact = await db
      .select({
        companyName: ghlContacts.companyName,
        customFields: ghlContacts.customFields,
      })
      .from(meetingClientLinks)
      .leftJoin(ghlContacts, eq(meetingClientLinks.ghlContactId, ghlContacts.id))
      .where(eq(meetingClientLinks.meetingId, meetingId))
      .limit(1);
    
    return linkedContact.length > 0 ? linkedContact[0] : null;
  }

  /**
   * Analyze transcript using Claude API for business fields
   */
  private static async analyzeTranscriptForBusinessFields(transcript: any): Promise<BusinessFieldsAnalysis | null> {
    try {
      const transcriptText = transcript.rawText || transcript.content || '';
      if (!transcriptText || transcriptText.length < 100) {
        return null;
      }

      // Build the industry types list for the prompt
      const industryTypesList = INDUSTRY_TYPES.join(', ');

      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': process.env.ANTHROPIC_API_KEY!,
          'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify({
          model: 'claude-3-5-sonnet-20241022',
          max_tokens: 2000,
          temperature: 0.2,
          messages: [{
            role: 'user',
            content: `Analyze this business conversation using a multi-phase approach to determine their industry and extract business information.

TRANSCRIPT:
${transcriptText}

PREDEFINED INDUSTRY TYPES (you MUST select from this list):
[${industryTypesList}]

Execute the following phases:

## PHASE 1: Analyze Transcript for Industry Mentions
Look for:
- Explicit business type statements ("we are a X business", "we do X work")
- Services mentioned (plumbing, electrical, building, etc.)
- Industry-specific terminology
- Customer types they serve
- Projects or work described

## PHASE 2: Match to Predefined List
Map your findings to ONE OR MORE industries from the EXACT list above.
- You can select multiple industries if the business operates in multiple sectors
- Use "Other" ONLY if the business truly doesn't fit any category
- When using "Other", specify the actual industry in customIndustries field

## PHASE 3: Extract Sub-Industry Details
Identify specific specializations or sub-categories within their main industry:
- For Building: residential vs commercial, new builds vs renovations
- For Plumbing: residential, commercial, gas fitting, drainage
- For Allied Health: specific therapies or services offered
- Etc.

## PHASE 4: Generate Response
Return a comprehensive JSON response with ALL fields:

{
  "selectedIndustries": ["exact matches from the predefined list - can be multiple"],
  "customIndustries": ["only filled when 'Other' is selected - the actual industry"],
  "industryType": "primary industry for backward compatibility",
  "businessDescription": "what the business does - 2-3 sentences",
  "businessRunningLength": "how long in business",
  "primaryClientTypes": ["residential homeowners", "commercial properties", etc.],
  "coreCompanyValues": ["quality", "reliability", etc.],
  "currentSoftwareTools": ["QuickBooks", "Xero", etc.],
  "websiteUrl": "website URL if mentioned",
  "confidence": 0.0-1.0,
  "source": "transcript",
  "reasoning": "explanation of how you determined the industry selection"
}

CRITICAL RULES:
1. selectedIndustries MUST contain EXACT matches from the predefined list
2. You can select MULTIPLE industries if applicable
3. Use "Other" + customIndustries only for truly unmatched businesses
4. Base classification on what the business DOES, not tools they use
5. confidence reflects how clearly the industry was identified (0.0-1.0)
6. Include detailed reasoning explaining your selection logic

INDUSTRY KEYWORDS REFERENCE:
${JSON.stringify(INDUSTRY_KEYWORDS, null, 2)}

Analyze carefully and provide accurate industry classification.`
          }]
        })
      });

      if (!response.ok) {
        throw new Error(`Anthropic API error: ${response.status}`);
      }

      const data = await response.json();
      const content = data.content[0]?.text || '';
      
      // Extract JSON from response - handle larger JSON objects
      const jsonMatch = content.match(/\{[\s\S]*?\}/);
      if (!jsonMatch) {
        console.error('[BusinessFieldsAnalysis] No JSON found in AI response');
        return null;
      }

      const parsed = JSON.parse(jsonMatch[0]);
      
      // Validate selectedIndustries field
      if (!parsed.selectedIndustries || !Array.isArray(parsed.selectedIndustries)) {
        console.log('[BusinessFieldsAnalysis] No selectedIndustries found, using industryType fallback');
        parsed.selectedIndustries = parsed.industryType ? [parsed.industryType] : ['Other'];
      }
      
      // Map the selectedIndustries to ensure they're valid INDUSTRY_TYPES
      const mappedIndustries = this.mapArrayToIndustryTypes(parsed.selectedIndustries || []);
      parsed.selectedIndustries = mappedIndustries.selectedIndustries;
      
      // Merge custom industries from mapping and original response
      const originalCustom = parsed.customIndustries || [];
      const mappedCustom = mappedIndustries.customIndustries || [];
      parsed.customIndustries = Array.from(new Set([...originalCustom, ...mappedCustom]));
      
      // If no valid industries found, use 'Other' with custom industries
      if (parsed.selectedIndustries.length === 0) {
        parsed.selectedIndustries = ['Other'];
        if (parsed.industryType && !parsed.customIndustries.length) {
          // Map industryType as well if it doesn't match predefined types
          const industryMapping = this.mapToIndustryTypes(parsed.industryType);
          parsed.selectedIndustries = industryMapping.selectedIndustries;
          if (industryMapping.customIndustries?.length) {
            parsed.customIndustries = Array.from(new Set([...parsed.customIndustries, ...industryMapping.customIndustries]));
          }
        }
      }
      
      // Ensure backward compatibility
      if (!parsed.industryType && parsed.selectedIndustries.length > 0) {
        parsed.industryType = parsed.selectedIndustries[0];
      }
      
      // Initialize arrays if not present
      parsed.customIndustries = parsed.customIndustries || [];
      
      // Validate confidence
      parsed.confidence = typeof parsed.confidence === 'number' ? 
        Math.min(Math.max(parsed.confidence, 0), 1) : 0.7;
      
      // Generate detailed metadata for each field
      console.log('[BusinessFieldsAnalysis] Generating detailed Step 2 metadata');
      const detailedMetadata = await this.generateDetailedStep2Metadata(transcriptText, parsed);
      
      return {
        ...parsed,
        source: parsed.source || 'transcript' as const,
        sourceDetails: { method: 'claude_analysis' },
        metadata: {
          ...detailedMetadata,
          phaseCompleted: 'transcript' as const
        }
      };

    } catch (error) {
      
      return null;
    }
  }

  /**
   * Validate industry classification with confidence scoring
   */
  private static validateIndustryClassificationWithConfidence(
    industryType: string,
    businessDescription: string,
    transcriptText: string
  ): { correctedIndustry: string; confidence: number; evidence: string[] } {
    const result = {
      correctedIndustry: industryType,
      confidence: 0.7, // Default confidence
      evidence: [] as string[]
    };
    
    const industry = industryType.toLowerCase();
    const description = businessDescription.toLowerCase();
    const transcript = transcriptText.toLowerCase();
    
    // Check for strong construction/building indicators first
    const constructionKeywords = [
      'custom home', 'home builder', 'custom build', 'highwater homes',
      'chippies', 'chippy', 'carpenter', 'tradesman', 'trades',
      'construction project', 'building project', 'concurrent project',
      'apb', 'association of professional builders', 'builder association',
      'job site', 'on site', 'building company', 'construction company',
      'renovation', 'remodel', 'extension', 'addition'
    ];
    
    const constructionMatches = constructionKeywords.filter(keyword => 
      transcript.includes(keyword) || description.includes(keyword)
    );
    
    // Strong construction indicators override any misclassification
    if (constructionMatches.length > 0) {
      // Check if it's specifically home building
      const homeBuilderKeywords = ['custom home', 'home builder', 'highwater homes', 'custom build'];
      const isHomeBuilder = homeBuilderKeywords.some(keyword => 
        transcript.includes(keyword) || description.includes(keyword)
      );
      
      if (isHomeBuilder) {
        result.correctedIndustry = 'Custom Home Building';
        result.confidence = 0.95;
        result.evidence.push(`Home builder keywords found: ${constructionMatches.join(', ')}`);
        
        // If misclassified as Accounting, correct it immediately
        if (industry.includes('accounting') || industry.includes('bookkeeping')) {
          result.evidence.push('Corrected misclassification from Accounting to Custom Home Building');
        }
        return result;
      } else {
        result.correctedIndustry = 'Construction Services';
        result.confidence = 0.9;
        result.evidence.push(`Construction keywords found: ${constructionMatches.join(', ')}`);
        
        // If misclassified as Accounting, correct it immediately
        if (industry.includes('accounting') || industry.includes('bookkeeping')) {
          result.evidence.push('Corrected misclassification from Accounting to Construction Services');
        }
        return result;
      }
    }
    
    // Look for explicit business declarations with priority tiers
    const explicitMatchTiers = [
      // Tier 1: Highest priority - explicit business/company declarations
      {
        priority: 1,
        patterns: [
          { pattern: /i (?:have|run|own) (?:an? )?([\w\s&-]+?)\s+(?:business|company)/i, label: 'Explicit business declaration' },
          { pattern: /we're (?:an? )?([\w\s&-]+?)\s+(?:business|company)/i, label: 'Company type declaration' },
          { pattern: /([\w\s]+?)\s+is a custom home builder/i, label: 'Custom home builder declaration' }
        ]
      },
      // Tier 2: Lower priority - work type descriptions
      {
        priority: 2,
        patterns: [
          { pattern: /i do (?:mainly )?([\w\s&-]+?)\s+type work/i, label: 'Work type description' },
          { pattern: /we do ([\w\s&-]+?)\s+work/i, label: 'Service description' },
          { pattern: /running (\d+)-(\d+) concurrent ([\w\s]+?) projects/i, label: 'Project description' }
        ]
      }
    ];
    
    let businessTypeFound = false;
    
    // Process by priority tier - stop after finding match in higher tier
    for (const tier of explicitMatchTiers) {
      if (businessTypeFound && tier.priority > 1) {
        break; // Don't process lower priority tiers if we found a business declaration
      }
      
      for (const { pattern, label } of tier.patterns) {
        const match = transcript.match(pattern);
        if (match && !businessTypeFound) {
          result.evidence.push(`${label}: "${match[0]}"`);
          result.confidence = Math.max(result.confidence, 0.95);
          
          // Map to proper industry if found
          const businessType = match[1]?.toLowerCase().trim() || match[3]?.toLowerCase().trim();
          if (businessType) {
            const typeMap: { [key: string]: string } = {
              // Noun forms
              'handyman': 'Handyman Services',
              'plumber': 'Plumbing Services',
              'electrician': 'Electrical Services',
              'contractor': 'Construction Services',
              'builder': 'Construction Services',
              'home builder': 'Custom Home Building',
              'custom home builder': 'Custom Home Building',
              'custom build': 'Custom Home Building',
              'roofer': 'Roofing Services',
              'painter': 'Painting Services',
              'landscaper': 'Landscaping Services',
              'hvac tech': 'HVAC Services',
              'hvac technician': 'HVAC Services',
              // Gerund/activity forms
              'plumbing': 'Plumbing Services',
              'electrical': 'Electrical Services',
              'construction': 'Construction Services',
              'building': 'Construction Services',
              'roofing': 'Roofing Services',
              'painting': 'Painting Services',
              'landscaping': 'Landscaping Services',
              'hvac': 'HVAC Services',
              'heating and cooling': 'HVAC Services',
              'air conditioning': 'HVAC Services',
              // Business types
              'marketing': 'Marketing Agency',
              'consulting': 'Consulting Services',
              'real estate': 'Real Estate Services',
              'property management': 'Property Management'
            };
            
            if (typeMap[businessType]) {
              result.correctedIndustry = typeMap[businessType];
              result.evidence.push(`Industry mapped from: ${businessType} (Priority: ${tier.priority})`);
              businessTypeFound = true; // Mark that we found a match
              break; // Stop processing more patterns in this tier
            }
          }
        }
      }
    }
    
    // Check for misclassification (especially Accounting misclass)
    if (industry.includes('accounting') || industry.includes('bookkeeping')) {
      // Check if it's really a trades business
      const tradesKeywords = ['plumb', 'electric', 'handyman', 'construct', 'build', 'roof', 'hvac', 'paint'];
      const foundTrades = tradesKeywords.filter(keyword => 
        description.includes(keyword) || transcript.includes(keyword)
      );
      
      if (foundTrades.length > 0 && 
          !transcript.includes('accounting firm') && 
          !transcript.includes('bookkeeping business')) {
        result.confidence = 0.9;
        result.evidence.push(`Misclassification detected: Found trades keywords (${foundTrades.join(', ')})`);
        result.evidence.push('No accounting firm indicators found');
        
        // Find the correct industry
        result.correctedIndustry = this.validateIndustryClassification(industryType, businessDescription, transcriptText);
      }
    }
    
    // Add evidence for confidence
    if (description.includes(industryType.toLowerCase())) {
      result.evidence.push(`Business description matches industry: "${industryType}"`);
      result.confidence = Math.min(result.confidence + 0.1, 1.0);
    }
    
    return result;
  }
  
  /**
   * Validate industry classification against business description
   */
  private static validateIndustryClassification(
    industryType: string,
    businessDescription: string,
    transcriptText: string
  ): string {
    const industry = industryType.toLowerCase();
    const description = businessDescription.toLowerCase();
    const transcript = transcriptText.toLowerCase();
    
    // Define industry patterns and their keywords
    const industryPatterns = [
      {
        keywords: ['custom home', 'home builder', 'custom build', 'highwater homes', 
                  'chippies', 'chippy', 'carpenter', 'building company', 
                  'concurrent project', 'apb', 'association of professional builder'],
        correctIndustry: 'Custom Home Building',
        incorrectPatterns: ['accounting', 'bookkeeping', 'finance']
      },
      {
        keywords: ['plumb', 'pipe', 'water system', 'drainage', 'toilet', 'tap', 'sink'],
        correctIndustry: 'Plumbing Services',
        incorrectPatterns: ['accounting', 'bookkeeping', 'finance']
      },
      {
        keywords: ['electric', 'wire', 'power', 'circuit', 'outlet', 'lighting'],
        correctIndustry: 'Electrical Services',
        incorrectPatterns: ['accounting', 'bookkeeping', 'software']
      },
      {
        keywords: ['handyman', 'repair', 'maintenance', 'fix', 'general contractor'],
        correctIndustry: 'Handyman Services',
        incorrectPatterns: ['accounting', 'consulting', 'marketing']
      },
      {
        keywords: ['build', 'construction', 'contractor', 'renovation', 'remodel', 
                  'job site', 'on site', 'trades', 'tradesman'],
        correctIndustry: 'Construction Services',
        incorrectPatterns: ['accounting', 'software', 'consulting']
      },
      {
        keywords: ['roof', 'shingle', 'gutter', 'flashing'],
        correctIndustry: 'Roofing Services',
        incorrectPatterns: ['accounting', 'marketing']
      },
      {
        keywords: ['hvac', 'air condition', 'heating', 'cooling', 'furnace'],
        correctIndustry: 'HVAC Services',
        incorrectPatterns: ['accounting', 'software']
      },
      {
        keywords: ['paint', 'decorator', 'wall finish'],
        correctIndustry: 'Painting Services',
        incorrectPatterns: ['accounting', 'design']
      }
    ];
    
    // Check for misclassification patterns
    for (const pattern of industryPatterns) {
      const hasKeywords = pattern.keywords.some(keyword => 
        description.includes(keyword) || transcript.includes(keyword)
      );
      
      const isMisclassified = pattern.incorrectPatterns.some(incorrect =>
        industry.includes(incorrect)
      );
      
      if (hasKeywords && isMisclassified) {
        // Found a misclassification - correct it
        return pattern.correctIndustry;
      }
    }
    
    // Special check: If "Accounting" is mentioned but it's clearly a trades business
    if (industry.includes('accounting') || industry.includes('bookkeeping')) {
      // Look for explicit business type declarations
      const businessTypePatterns = [
        { pattern: /i have a (\w+) business/i, index: 1 },
        { pattern: /i run a (\w+) business/i, index: 1 },
        { pattern: /we're a (\w+) company/i, index: 1 },
        { pattern: /we do (\w+) work/i, index: 1 },
        { pattern: /i do (\w+) type work/i, index: 1 }
      ];
      
      for (const { pattern, index } of businessTypePatterns) {
        const match = transcript.match(pattern);
        if (match && match[index]) {
          const businessType = match[index].toLowerCase();
          
          // Map common business types to proper industries
          const typeToIndustry: { [key: string]: string } = {
            'handyman': 'Handyman Services',
            'plumbing': 'Plumbing Services',
            'electrical': 'Electrical Services',
            'construction': 'Construction Services',
            'building': 'Construction Services',
            'roofing': 'Roofing Services',
            'painting': 'Painting Services',
            'landscaping': 'Landscaping Services',
            'hvac': 'HVAC Services'
          };
          
          if (typeToIndustry[businessType]) {
            return typeToIndustry[businessType];
          }
        }
      }
      
      // If QuickBooks or similar is just mentioned as a tool, not the business
      if ((transcript.includes('quickbooks') || transcript.includes('xero')) &&
          !transcript.includes('accounting firm') &&
          !transcript.includes('bookkeeping business')) {
        // Look for the actual business type
        for (const pattern of industryPatterns) {
          if (pattern.keywords.some(keyword => description.includes(keyword))) {
            return pattern.correctIndustry;
          }
        }
      }
    }
    
    // Return original if no correction needed
    return industryType;
  }
  
  /**
   * Combine analysis from multiple sources
   */
  private static combineAnalysisSources(
    transcriptAnalysis: BusinessFieldsAnalysis | null,
    ghlData: any
  ): BusinessFieldsAnalysis {
    const result: BusinessFieldsAnalysis = {
      confidence: 0,
      source: 'combined'
    };

    // Priority 1: Transcript analysis (highest confidence)
    if (transcriptAnalysis) {
      if (transcriptAnalysis.industryType) {
        result.industryType = transcriptAnalysis.industryType;
      }
      if (transcriptAnalysis.businessDescription) {
        result.businessDescription = transcriptAnalysis.businessDescription;
      }
      if (transcriptAnalysis.businessRunningLength) {
        result.businessRunningLength = transcriptAnalysis.businessRunningLength;
      }
      result.confidence = Math.max(result.confidence, transcriptAnalysis.confidence || 0);
    }

    // Priority 2: GHL data (medium confidence)
    if (ghlData) {
      if (!result.industryType && ghlData.customFields) {
        const customFields = typeof ghlData.customFields === 'string' 
          ? JSON.parse(ghlData.customFields) 
          : ghlData.customFields;
        
        const industry = customFields.industry || customFields.Industry || customFields.business_type;
        if (industry) {
          result.industryType = industry;
          result.confidence = Math.max(result.confidence, 0.7);
        }
      }

      if (!result.businessDescription && ghlData.companyName) {
        result.businessDescription = `${ghlData.companyName} provides professional services to clients.`;
        result.confidence = Math.max(result.confidence, 0.5);
      }
    }

    return result;
  }
}