// Enhanced business fields analysis service for auto-population
import { eq } from 'drizzle-orm';
import { db } from '../db';
import { transcripts as meetingTranscripts, meetingClientLinks, ghlContacts, meetings } from '../../shared/schema';
import { INDUSTRY_TYPES, INDUSTRY_KEYWORDS } from '../../shared/constants/industryTypes';
import { WebsiteAnalysisService } from './websiteAnalysisService';
import { UnifiedMetadataGenerator } from '../utils/unifiedMetadataGenerator';
import { aiProvider } from '../services/unifiedAIProvider';

interface BusinessFieldsAnalysis {
  // Legacy single industry field (kept for backward compatibility)
  industryType?: string;
  
  // Enhanced multi-industry fields
  selectedIndustries?: string[];  // Array of matches from INDUSTRY_TYPES
  subIndustryDetails?: string[];  // Sub-categories or specializations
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
    industryAnalysis?: any;
    clientTypesAnalysis?: any;
    companyValuesAnalysis?: any;
    softwareToolsAnalysis?: any;
    phaseCompleted?: 'transcript' | 'website' | 'combined';
    websiteAnalysisPerformed?: boolean;
  };
}

export class BusinessFieldsAnalysisService {
  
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
        const transcript = await this.getTranscriptByMeetingId(meetingId);
        return this.createFallbackBusinessAnalysis(transcript?.rawText || '', 'Transcript analysis failed');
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
      const transcript = await this.getTranscriptByMeetingId(meetingId);
      return this.createFallbackBusinessAnalysis(transcript?.rawText || '', `Analysis error: ${error instanceof Error ? error.message : String(error)}`);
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
      
      // Combine sub-industries
      subIndustryDetails: [
        ...(websiteAnalysis.services || []),
        ...(transcriptAnalysis.subIndustryDetails || [])
      ].filter((v, i, a) => a.indexOf(v) === i),
      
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
    const uniqueValid = [...new Set(validIndustries)];
    const uniqueCustom = [...new Set(customIndustries)];
    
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
   * Analyze transcript using unified AI provider for business fields with comprehensive metadata
   */
  private static async analyzeTranscriptForBusinessFields(transcript: any): Promise<BusinessFieldsAnalysis | null> {
    const transcriptText = transcript.rawText || transcript.content || '';
    if (!transcriptText || transcriptText.length < 100) {
      return this.createFallbackBusinessAnalysis(transcriptText, 'Transcript too short for analysis');
    }

    try {
      // Build the industry types list for the prompt
      const industryTypesList = INDUSTRY_TYPES.join(', ');

      const prompt = `Analyze this business conversation using a multi-phase approach to determine their industry and extract business information.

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
  "subIndustryDetails": ["specific specializations or sub-categories"],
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

Analyze carefully and provide accurate industry classification.`;

      // Call unified AI provider (will use Claude first, fallback to OpenAI if needed)
      const response = await aiProvider.getCompletion({
        prompt,
        maxTokens: 2000,
        temperature: 0.2,
        responseFormat: 'json'
      });

      const content = response.content;
      
      // Use aiProvider's JSON parsing if available, otherwise fallback to regex
      let parsed;
      try {
        // First try to parse the entire response as JSON
        parsed = JSON.parse(content);
      } catch {
        // Fallback to extracting JSON from response text
        const jsonMatch = content.match(/\{[\s\S]*?\}/);
        if (!jsonMatch) {
          console.error('[BusinessFieldsAnalysis] No JSON found in AI response');
          return this.createFallbackBusinessAnalysis(transcriptText, 'No JSON found in AI response');
        }
        try {
          parsed = JSON.parse(jsonMatch[0]);
        } catch (error) {
          console.error('[BusinessFieldsAnalysis] Failed to parse JSON:', error);
          return this.createFallbackBusinessAnalysis(transcriptText, 'Invalid JSON in AI response');
        }
      }
      
      // Generate comprehensive metadata for all business fields using UnifiedMetadataGenerator
      const businessFieldsMetadata = await this.generateBusinessFieldsMetadata(
        transcriptText, 
        parsed, 
        prompt,
        response
      );
      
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
      parsed.customIndustries = [...new Set([...originalCustom, ...mappedCustom])];
      
      // If no valid industries found, use 'Other' with custom industries
      if (parsed.selectedIndustries.length === 0) {
        parsed.selectedIndustries = ['Other'];
        if (parsed.industryType && !parsed.customIndustries.length) {
          // Map industryType as well if it doesn't match predefined types
          const industryMapping = this.mapToIndustryTypes(parsed.industryType);
          parsed.selectedIndustries = industryMapping.selectedIndustries;
          if (industryMapping.customIndustries?.length) {
            parsed.customIndustries = [...new Set([...parsed.customIndustries, ...industryMapping.customIndustries])];
          }
        }
      }
      
      // Ensure backward compatibility
      if (!parsed.industryType && parsed.selectedIndustries.length > 0) {
        parsed.industryType = parsed.selectedIndustries[0];
      }
      
      // Initialize arrays if not present
      parsed.subIndustryDetails = parsed.subIndustryDetails || [];
      parsed.customIndustries = parsed.customIndustries || [];
      
      // Validate confidence
      parsed.confidence = typeof parsed.confidence === 'number' ? 
        Math.min(Math.max(parsed.confidence, 0), 1) : 0.7;
      
      return {
        ...parsed,
        source: parsed.source || 'transcript' as const,
        sourceDetails: { method: 'unified_ai_analysis' },
        metadata: {
          ...parsed.metadata,
          industryAnalysis: {
            confidence: parsed.confidence,
            evidence: parsed.reasoning ? [parsed.reasoning] : [],
            validationPerformed: true
          },
          phaseCompleted: 'transcript' as const,
          // Merge comprehensive metadata for all business fields
          ...businessFieldsMetadata
        }
      };

    } catch (error) {
      console.error('[BusinessFieldsAnalysis] Analysis failed:', error);
      return this.createFallbackBusinessAnalysis(transcriptText, `AI analysis failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Generate comprehensive metadata for all business fields using UnifiedMetadataGenerator
   */
  private static async generateBusinessFieldsMetadata(
    transcriptText: string,
    parsed: any,
    analysisPrompt: string,
    response: any
  ) {
    const metadata: any = {};

    // Generate metadata for businessDescription
    if (parsed.businessDescription) {
      metadata.businessDescriptionAnalysis = UnifiedMetadataGenerator.generateMetadata({
        transcript: transcriptText,
        analysisValue: parsed.businessDescription,
        confidence: parsed.confidence || 0.7,
        fieldName: 'businessDescription',
        analysisPrompt,
        extractSourceQuotes: true,
        aiModel: response.model,
        aiProvider: response.provider
      });
    }

    // Generate metadata for businessRunningLength  
    if (parsed.businessRunningLength) {
      metadata.businessRunningLengthAnalysis = UnifiedMetadataGenerator.generateMetadata({
        transcript: transcriptText,
        analysisValue: parsed.businessRunningLength,
        confidence: parsed.confidence || 0.7,
        fieldName: 'businessRunningLength',
        analysisPrompt,
        extractSourceQuotes: true,
        aiModel: response.model,
        aiProvider: response.provider
      });
    }

    // Generate metadata for primaryClientTypes
    if (parsed.primaryClientTypes) {
      metadata.primaryClientTypesAnalysis = UnifiedMetadataGenerator.generateMetadata({
        transcript: transcriptText,
        analysisValue: Array.isArray(parsed.primaryClientTypes) ? parsed.primaryClientTypes.join(', ') : parsed.primaryClientTypes,
        confidence: parsed.confidence || 0.7,
        fieldName: 'primaryClientTypes',
        analysisPrompt,
        extractSourceQuotes: true,
        aiModel: response.model,
        aiProvider: response.provider
      });
    }

    // Generate metadata for coreCompanyValues
    if (parsed.coreCompanyValues) {
      metadata.coreCompanyValuesAnalysis = UnifiedMetadataGenerator.generateMetadata({
        transcript: transcriptText,
        analysisValue: Array.isArray(parsed.coreCompanyValues) ? parsed.coreCompanyValues.join(', ') : parsed.coreCompanyValues,
        confidence: parsed.confidence || 0.7,
        fieldName: 'coreCompanyValues',
        analysisPrompt,
        extractSourceQuotes: true,
        aiModel: response.model,
        aiProvider: response.provider
      });
    }

    // Generate metadata for currentSoftwareTools
    if (parsed.currentSoftwareTools) {
      metadata.currentSoftwareToolsAnalysis = UnifiedMetadataGenerator.generateMetadata({
        transcript: transcriptText,
        analysisValue: Array.isArray(parsed.currentSoftwareTools) ? parsed.currentSoftwareTools.join(', ') : parsed.currentSoftwareTools,
        confidence: parsed.confidence || 0.7,
        fieldName: 'currentSoftwareTools',
        analysisPrompt,
        extractSourceQuotes: true,
        aiModel: response.model,
        aiProvider: response.provider
      });
    }

    return metadata;
  }

  /**
   * Create fallback business analysis with comprehensive metadata
   */
  private static createFallbackBusinessAnalysis(transcriptText: string, reason: string): BusinessFieldsAnalysis {
    // Generate comprehensive metadata for fallback analysis
    const fallbackPrompt = `Fallback business analysis (${reason})`;
    
    const metadata: any = {
      businessDescriptionAnalysis: UnifiedMetadataGenerator.generateMetadata({
        transcript: transcriptText,
        analysisValue: 'Professional business services',
        confidence: 0.3,
        fieldName: 'businessDescription',
        analysisPrompt: fallbackPrompt,
        customSummary: `Fallback analysis: ${reason}`,
        extractSourceQuotes: false,
        aiModel: 'fallback-keyword-analysis',
        aiProvider: 'system'
      }),
      businessRunningLengthAnalysis: UnifiedMetadataGenerator.generateMetadata({
        transcript: transcriptText,
        analysisValue: '2-5 years',
        confidence: 0.3,
        fieldName: 'businessRunningLength',
        analysisPrompt: fallbackPrompt,
        customSummary: `Fallback analysis: ${reason}`,
        extractSourceQuotes: false,
        aiModel: 'fallback-keyword-analysis',
        aiProvider: 'system'
      }),
      primaryClientTypesAnalysis: UnifiedMetadataGenerator.generateMetadata({
        transcript: transcriptText,
        analysisValue: 'General clients',
        confidence: 0.3,
        fieldName: 'primaryClientTypes',
        analysisPrompt: fallbackPrompt,
        customSummary: `Fallback analysis: ${reason}`,
        extractSourceQuotes: false,
        aiModel: 'fallback-keyword-analysis',
        aiProvider: 'system'
      }),
      coreCompanyValuesAnalysis: UnifiedMetadataGenerator.generateMetadata({
        transcript: transcriptText,
        analysisValue: 'Quality, reliability',
        confidence: 0.3,
        fieldName: 'coreCompanyValues',
        analysisPrompt: fallbackPrompt,
        customSummary: `Fallback analysis: ${reason}`,
        extractSourceQuotes: false,
        aiModel: 'fallback-keyword-analysis',
        aiProvider: 'system'
      }),
      currentSoftwareToolsAnalysis: UnifiedMetadataGenerator.generateMetadata({
        transcript: transcriptText,
        analysisValue: 'Basic business tools',
        confidence: 0.3,
        fieldName: 'currentSoftwareTools',
        analysisPrompt: fallbackPrompt,
        customSummary: `Fallback analysis: ${reason}`,
        extractSourceQuotes: false,
        aiModel: 'fallback-keyword-analysis',
        aiProvider: 'system'
      })
    };

    return {
      websiteUrl: '',
      industryType: 'Other',
      selectedIndustries: ['Other'],
      customIndustries: ['Professional Services'],
      businessDescription: 'Professional business services',
      businessRunningLength: '2-5 years',
      primaryClientTypes: ['General clients'],
      coreCompanyValues: ['Quality', 'reliability'],
      currentSoftwareTools: ['Basic business tools'],
      confidence: 0.3,
      source: 'transcript' as const,
      reasoning: `Fallback analysis: ${reason}`,
      metadata: {
        industryAnalysis: {
          confidence: 0.3,
          evidence: [`Fallback due to analysis failure: ${reason}`]
        },
        phaseCompleted: 'transcript' as const,
        ...metadata
      }
    };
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