// Enhanced business fields analysis service for auto-population
import { eq } from 'drizzle-orm';
import { db } from '../db';
import { transcripts, meetingClientLinks, ghlContacts } from '../../shared/schema';

interface BusinessFieldsAnalysis {
  industryType?: string;
  businessDescription?: string;
  businessRunningLength?: string;
  confidence: number;
  source: 'transcript' | 'website' | 'ghl' | 'combined';
  sourceDetails?: any;
}

export class BusinessFieldsAnalysisService {
  
  /**
   * Comprehensive analysis of business fields from multiple sources
   */
  static async analyzeBusinessFields(meetingId: number): Promise<BusinessFieldsAnalysis> {
    try {
      // Get transcript data
      const transcriptData = await this.getTranscriptForMeeting(meetingId);
      
      // Get GHL contact data  
      const ghlData = await this.getGHLContactForMeeting(meetingId);
      
      // Analyze transcript for business information
      const transcriptAnalysis = transcriptData 
        ? await this.analyzeTranscriptForBusinessFields(transcriptData)
        : null;
      
      // Combine sources with priority: transcript > GHL > default
      const combined = this.combineAnalysisSources(transcriptAnalysis, ghlData);
      
      return combined;
      
    } catch (error) {
      console.error('Error analyzing business fields:', error);
      return {
        confidence: 0,
        source: 'transcript'
      };
    }
  }

  /**
   * Get transcript for meeting
   */
  private static async getTranscriptForMeeting(meetingId: number) {
    const transcript = await db
      .select()
      .from(transcripts)
      .where(eq(transcripts.meetingId, meetingId))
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
            content: `Analyze this sales call transcript and extract the following business information:

TRANSCRIPT:
${transcriptText}

Extract and return ONLY a JSON object with these fields (leave empty string if not found):
{
  "industryType": "Specific industry (e.g., 'Plumbing Services', 'Electrical Services', 'Construction', 'Marketing Agency')",
  "businessDescription": "Brief description of what the business does (2-3 sentences max)",
  "businessRunningLength": "How long the business has been operating (e.g., '5 years', '10+ years', 'Started in 2019')",
  "confidence": 0.8
}

Focus on explicit mentions in the conversation. For businessRunningLength, look for phrases like:
- "been in business for X years"
- "started the company in"
- "we've been doing this for"
- "X years of experience"

Be conservative with confidence scoring (0.0-1.0). Only use high confidence (>0.7) if explicitly mentioned.`
          }]
        })
      });

      if (!response.ok) {
        throw new Error(`Anthropic API error: ${response.status}`);
      }

      const data = await response.json();
      const content = data.content[0]?.text || '';
      
      // Extract JSON from response
      const jsonMatch = content.match(/\{[^}]*\}/);
      if (!jsonMatch) {
        return null;
      }

      const parsed = JSON.parse(jsonMatch[0]);
      return {
        ...parsed,
        source: 'transcript' as const,
        sourceDetails: { method: 'claude_analysis' }
      };

    } catch (error) {
      console.error('Error analyzing transcript for business fields:', error);
      return null;
    }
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