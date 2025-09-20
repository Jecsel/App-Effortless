// Enhanced Business Analysis Service - specifically for array fields extraction
import Anthropic from '@anthropic-ai/sdk';
import { eq } from 'drizzle-orm';
import { db } from '../db';
import { transcripts as meetingTranscripts, meetings } from '../../shared/schema';

export interface EnhancedBusinessAnalysis {
  primaryClientTypes: string[];
  coreCompanyValues: string[];
  currentSoftwareTools: string[];
  businessRunningLength?: string;
  metadata: {
    clientTypesAnalysis: {
      confidence: number;
      evidenceQuotes: Array<{
        quote: string;
        speaker: string;
        reason: string;
        confidence: number;
      }>;
      extractedTypes: string[];
      analysisPrompt?: string;
      aiModel?: string;
      aiProvider?: string;
      analysisTimestamp?: string;
    };
    companyValuesAnalysis: {
      confidence: number;
      evidenceQuotes: Array<{
        quote: string;
        speaker: string;
        reason: string;
        confidence: number;
      }>;
      extractedValues: string[];
      analysisPrompt?: string;
      aiModel?: string;
      aiProvider?: string;
      analysisTimestamp?: string;
    };
    softwareToolsAnalysis: {
      confidence: number;
      evidenceQuotes: Array<{
        quote: string;
        speaker: string;
        reason: string;
        confidence: number;
      }>;
      extractedTools: string[];
      analysisPrompt?: string;
      aiModel?: string;
      aiProvider?: string;
      analysisTimestamp?: string;
    };
    industryTemplate?: {
      industryType: string;
      suggestedClientTypes: string[];
      suggestedValues: string[];
      suggestedTools: string[];
    };
  };
}

export class EnhancedBusinessAnalysisService {
  
  /**
   * Comprehensive analysis for array business fields with industry-specific intelligence
   */
  static async analyzeBusinessArrayFields(meetingId: number, industryType?: string): Promise<EnhancedBusinessAnalysis> {
    try {
      // Get transcript
      const transcripts = await db.select().from(meetingTranscripts).where(eq(meetingTranscripts.meetingId, meetingId));
      if (!transcripts.length) {
        throw new Error('No transcript available');
      }

      const transcriptText = transcripts.map(t => {
        if (t.content && Array.isArray(t.content)) {
          return t.content.map(segment => `${segment.speaker}: ${segment.text}`).join('\n');
        }
        return t.rawText || '';
      }).join('\n');

      // Get industry template for smart defaults
      const industryTemplate = this.getIndustryTemplate(industryType);

      // Optimized sequential analysis with higher rate limits (450k tokens/min)
      
      const clientTypesAnalysis = await this.analyzeClientTypes(transcriptText, industryTemplate);
      
      // Log if no client types were extracted for debugging
      if (!clientTypesAnalysis.extractedTypes || clientTypesAnalysis.extractedTypes.length === 0) {
        console.log('[EnhancedBusinessAnalysisService] No client types extracted from transcript');
      }
      
      // Minimal delay between analyses with increased rate limits
      await new Promise(resolve => setTimeout(resolve, 800));
      
      
      const companyValuesAnalysis = await this.analyzeCompanyValues(transcriptText, industryTemplate);
      
      // Log if no company values were extracted for debugging
      if (!companyValuesAnalysis.extractedValues || companyValuesAnalysis.extractedValues.length === 0) {
        console.log('[EnhancedBusinessAnalysisService] No company values extracted from transcript');
      }
      
      // Minimal delay between analyses with increased rate limits
      await new Promise(resolve => setTimeout(resolve, 800));
      
      
      const softwareToolsAnalysis = await this.analyzeSoftwareTools(transcriptText, industryTemplate);

      // Log if no software tools were extracted for debugging
      if (!softwareToolsAnalysis.extractedTools || softwareToolsAnalysis.extractedTools.length === 0) {
        console.log('[EnhancedBusinessAnalysisService] No software tools extracted from transcript');
      }

      // Minimal delay for business running length analysis
      await new Promise(resolve => setTimeout(resolve, 800));
      
      
      const businessRunningLength = await this.analyzeBusinessRunningLength(transcriptText);

      // Apply fallbacks if AI extraction returned empty arrays
      let finalClientTypes = clientTypesAnalysis.extractedTypes || [];
      let finalCompanyValues = companyValuesAnalysis.extractedValues || [];
      let finalSoftwareTools = softwareToolsAnalysis.extractedTools || [];
      
      // Additional fallback check at the main level
      if (finalClientTypes.length === 0 && industryTemplate?.suggestedClientTypes) {
        console.log('[EnhancedBusinessAnalysisService] Main level fallback for client types');
        finalClientTypes = industryTemplate.suggestedClientTypes.slice(0, 3);
      }
      
      if (finalCompanyValues.length === 0 && industryTemplate?.suggestedValues) {
        console.log('[EnhancedBusinessAnalysisService] Main level fallback for company values');
        finalCompanyValues = industryTemplate.suggestedValues.slice(0, 5);
      }
      
      if (finalSoftwareTools.length === 0 && industryTemplate?.suggestedTools) {
        console.log('[EnhancedBusinessAnalysisService] Main level fallback for software tools');
        finalSoftwareTools = industryTemplate.suggestedTools.slice(0, 5);
      }
      
      console.log('[EnhancedBusinessAnalysisService] Final analysis results:', {
        clientTypes: finalClientTypes.length,
        values: finalCompanyValues.length,
        tools: finalSoftwareTools.length,
        hasIndustryTemplate: !!industryTemplate
      });

      return {
        primaryClientTypes: finalClientTypes,
        coreCompanyValues: finalCompanyValues,
        currentSoftwareTools: finalSoftwareTools,
        businessRunningLength,
        metadata: {
          clientTypesAnalysis: {
            ...clientTypesAnalysis,
            analysisPrompt: (clientTypesAnalysis as any).analysisPrompt,
            aiModel: (clientTypesAnalysis as any).aiModel,
            aiProvider: (clientTypesAnalysis as any).aiProvider,
            analysisTimestamp: (clientTypesAnalysis as any).analysisTimestamp
          },
          companyValuesAnalysis: {
            ...companyValuesAnalysis,
            analysisPrompt: (companyValuesAnalysis as any).analysisPrompt,
            aiModel: (companyValuesAnalysis as any).aiModel,
            aiProvider: (companyValuesAnalysis as any).aiProvider,
            analysisTimestamp: (companyValuesAnalysis as any).analysisTimestamp
          },
          softwareToolsAnalysis: {
            ...softwareToolsAnalysis,
            analysisPrompt: (softwareToolsAnalysis as any).analysisPrompt,
            aiModel: (softwareToolsAnalysis as any).aiModel,
            aiProvider: (softwareToolsAnalysis as any).aiProvider,
            analysisTimestamp: (softwareToolsAnalysis as any).analysisTimestamp
          },
          industryTemplate
        }
      };

    } catch (error) {
      console.error('[EnhancedBusinessAnalysisService] Error in analyzeBusinessArrayFields:', error);
      
      // Return industry-based fallbacks
      const industryTemplate = this.getIndustryTemplate(industryType);
      
      // Use industry template fallbacks when available
      const fallbackClientTypes = industryTemplate?.suggestedClientTypes?.slice(0, 3) || [];
      const fallbackCompanyValues = industryTemplate?.suggestedValues?.slice(0, 5) || [];
      const fallbackSoftwareTools = industryTemplate?.suggestedTools?.slice(0, 5) || [];
      
      console.log('[EnhancedBusinessAnalysisService] Using error fallback with industry template:', {
        clientTypes: fallbackClientTypes.length,
        values: fallbackCompanyValues.length,
        tools: fallbackSoftwareTools.length,
        industryType: industryTemplate?.industryType
      });
      
      return {
        primaryClientTypes: fallbackClientTypes,
        coreCompanyValues: fallbackCompanyValues,
        currentSoftwareTools: fallbackSoftwareTools,
        metadata: {
          clientTypesAnalysis: {
            confidence: 0.4, // Low confidence for error fallback
            evidenceQuotes: [],
            extractedTypes: fallbackClientTypes,
            analysisPrompt: 'Fallback - no analysis performed',
            aiModel: 'none',
            aiProvider: 'fallback',
            analysisTimestamp: new Date().toISOString()
          },
          companyValuesAnalysis: {
            confidence: 0.4, // Low confidence for error fallback
            evidenceQuotes: [],
            extractedValues: fallbackCompanyValues,
            analysisPrompt: 'Fallback - no analysis performed',
            aiModel: 'none',
            aiProvider: 'fallback',
            analysisTimestamp: new Date().toISOString()
          },
          softwareToolsAnalysis: {
            confidence: 0.4, // Low confidence for error fallback
            evidenceQuotes: [],
            extractedTools: fallbackSoftwareTools,
            analysisPrompt: 'Fallback - no analysis performed',
            aiModel: 'none',
            aiProvider: 'fallback',
            analysisTimestamp: new Date().toISOString()
          },
          industryTemplate,
          error: error instanceof Error ? error.message : 'Unknown error',
          fallbackUsed: true
        }
      };
    }
  }

  /**
   * Quick pattern-based extraction of company values from transcript
   */
  private static quickExtractCompanyValues(transcriptText: string, industryTemplate: any) {
    const extractedValues: string[] = [];
    const evidenceQuotes: any[] = [];
    const lowerText = transcriptText.toLowerCase();
    
    // Common value indicators with improved descriptions
    const valuePatterns = [
      { pattern: /quality\s*(work|service|craftsmanship|job)/i, value: 'Quality workmanship with attention to detail and pride in every project', confidence: 0.7 },
      { pattern: /customer\s*(service|satisfaction|first|focus)/i, value: 'Customer-focused approach with responsive communication and service', confidence: 0.7 },
      { pattern: /safety\s*(first|standards|compliance|culture)/i, value: 'Safety-first culture with comprehensive training and compliance', confidence: 0.8 },
      { pattern: /honest|integrity|transparent|transparency/i, value: 'Transparency and integrity in all business dealings and pricing', confidence: 0.7 },
      { pattern: /reliable|reliability|dependable|on\s*time/i, value: 'Reliable service delivery with on-time completion and consistency', confidence: 0.6 },
      { pattern: /team\s*(work|collaboration|culture)|family\s*business/i, value: 'Collaborative team culture with strong internal relationships', confidence: 0.6 },
      { pattern: /professional|professionalism/i, value: 'Professional standards in communication and project execution', confidence: 0.6 },
      { pattern: /innovation|innovative|cutting\s*edge/i, value: 'Innovative solutions using modern techniques and technology', confidence: 0.7 },
      { pattern: /environmental|sustainable|green/i, value: 'Environmental responsibility with sustainable business practices', confidence: 0.7 },
      { pattern: /community|local/i, value: 'Community engagement and support for local businesses', confidence: 0.6 }
    ];
    
    // Search for value patterns
    valuePatterns.forEach(({ pattern, value, confidence }) => {
      if (pattern.test(transcriptText) && extractedValues.length < 5) {
        extractedValues.push(value);
        
        // Find evidence
        const lines = transcriptText.split('\n');
        for (const line of lines) {
          if (pattern.test(line)) {
            const colonIndex = line.indexOf(':');
            const speaker = colonIndex > -1 ? line.substring(0, colonIndex).trim() : 'Unknown';
            const text = colonIndex > -1 ? line.substring(colonIndex + 1).trim() : line.trim();
            
            evidenceQuotes.push({
              quote: text.substring(0, 150),
              speaker: speaker,
              reason: 'Indicates company value',
              confidence: confidence
            });
            break;
          }
        }
      }
    });
    
    console.log('[EnhancedBusinessAnalysisService] Quick extraction found:', extractedValues.length, 'company values');
    
    if (extractedValues.length === 0) {
      return {
        extractedValues: [],
        confidence: 0,
        evidenceQuotes: []
      };
    }
    
    return {
      extractedValues: extractedValues.slice(0, 5),
      confidence: 0.6,
      evidenceQuotes: evidenceQuotes.slice(0, 3)
    };
  }

  /**
   * Quick pattern-based extraction of software tools from transcript
   */
  private static quickExtractSoftwareTools(transcriptText: string, industryTemplate: any) {
    const extractedTools: string[] = [];
    const evidenceQuotes: any[] = [];
    
    // Common software tools and platforms
    const toolPatterns = [
      { pattern: /quickbooks?/i, tool: 'QuickBooks', confidence: 0.9 },
      { pattern: /xero/i, tool: 'Xero', confidence: 0.9 },
      { pattern: /myob/i, tool: 'MYOB', confidence: 0.9 },
      { pattern: /microsoft\s*(office|365|teams|outlook)/i, tool: 'Microsoft Office', confidence: 0.8 },
      { pattern: /google\s*(workspace|docs|sheets|drive)/i, tool: 'Google Workspace', confidence: 0.8 },
      { pattern: /slack/i, tool: 'Slack', confidence: 0.9 },
      { pattern: /zoom/i, tool: 'Zoom', confidence: 0.9 },
      { pattern: /salesforce/i, tool: 'Salesforce', confidence: 0.9 },
      { pattern: /hubspot/i, tool: 'HubSpot', confidence: 0.9 },
      { pattern: /mailchimp/i, tool: 'Mailchimp', confidence: 0.9 },
      { pattern: /service\s*titan/i, tool: 'ServiceTitan', confidence: 0.9 },
      { pattern: /safety\s*culture/i, tool: 'SafetyCulture', confidence: 0.9 },
      { pattern: /procore/i, tool: 'Procore', confidence: 0.9 },
      { pattern: /buildkite/i, tool: 'BuildKite', confidence: 0.9 },
      { pattern: /autocad/i, tool: 'AutoCAD', confidence: 0.9 },
      { pattern: /excel|spreadsheet/i, tool: 'Microsoft Excel', confidence: 0.7 },
      { pattern: /crm\s*system/i, tool: 'CRM Software', confidence: 0.6 },
      { pattern: /project\s*management\s*(software|tool|system)/i, tool: 'Project Management Software', confidence: 0.6 },
      { pattern: /accounting\s*(software|system)/i, tool: 'Accounting Software', confidence: 0.6 },
      { pattern: /scheduling\s*(software|tool|system)/i, tool: 'Scheduling Software', confidence: 0.6 }
    ];
    
    // Search for tool mentions
    toolPatterns.forEach(({ pattern, tool, confidence }) => {
      if (pattern.test(transcriptText) && !extractedTools.includes(tool)) {
        extractedTools.push(tool);
        
        // Find evidence
        const lines = transcriptText.split('\n');
        for (const line of lines) {
          if (pattern.test(line)) {
            const colonIndex = line.indexOf(':');
            const speaker = colonIndex > -1 ? line.substring(0, colonIndex).trim() : 'Unknown';
            const text = colonIndex > -1 ? line.substring(colonIndex + 1).trim() : line.trim();
            
            evidenceQuotes.push({
              quote: text.substring(0, 150),
              speaker: speaker,
              reason: `Mentions ${tool}`,
              confidence: confidence
            });
            break;
          }
        }
      }
    });
    
    console.log('[EnhancedBusinessAnalysisService] Quick extraction found:', extractedTools.length, 'software tools:', extractedTools);
    
    if (extractedTools.length === 0) {
      return {
        extractedTools: [],
        confidence: 0,
        evidenceQuotes: []
      };
    }
    
    return {
      extractedTools: extractedTools.slice(0, 5),
      confidence: 0.7,
      evidenceQuotes: evidenceQuotes.slice(0, 3)
    };
  }

  /**
   * Quick pattern-based extraction of client types from transcript
   */
  private static quickExtractClientTypes(transcriptText: string, industryTemplate: any) {
    const extractedTypes: string[] = [];
    const evidenceQuotes: any[] = [];
    const lowerText = transcriptText.toLowerCase();
    
    // Define patterns and their corresponding client types - more comprehensive patterns
    const patterns = [
      { pattern: /residential|homeowner|home owner|house owner|property owner/i, type: 'Residential Homeowners', confidence: 0.9 },
      { pattern: /commercial|business|businesses|corporate|company|companies/i, type: 'Commercial Properties', confidence: 0.85 },
      { pattern: /government|council|municipal|federal|state|public sector/i, type: 'Government Authorities', confidence: 0.9 },
      { pattern: /contractor|builder|construction company|tradies?|subcontractor/i, type: 'Construction Contractors', confidence: 0.85 },
      { pattern: /industrial|factory|manufacturing|warehouse/i, type: 'Industrial Facilities', confidence: 0.85 },
      { pattern: /retail|shop|store|restaurant|hospitality/i, type: 'Retail Businesses', confidence: 0.8 },
      { pattern: /developer|development|real estate/i, type: 'Property Developers', confidence: 0.8 },
      { pattern: /school|education|university|college/i, type: 'Educational Institutions', confidence: 0.85 },
      { pattern: /hospital|medical|healthcare|clinic/i, type: 'Healthcare Facilities', confidence: 0.85 },
      { pattern: /strata|body corporate|apartment|unit/i, type: 'Strata Management', confidence: 0.85 }
    ];
    
    // Also check for contextual patterns like "we work with..." or "our clients are..."
    const contextPatterns = [
      /we work with\s+(\w+)/gi,
      /our clients are\s+(\w+)/gi,
      /we serve\s+(\w+)/gi,
      /our customers are\s+(\w+)/gi,
      /we do\s+(\w+)/gi,
      /mainly\s+(\w+)/gi,
      /mostly\s+(\w+)/gi
    ];
    
    // Search for each pattern
    patterns.forEach(({ pattern, type, confidence }) => {
      if (pattern.test(transcriptText) && !extractedTypes.includes(type)) {
        extractedTypes.push(type);
        
        // Try to find the actual quote
        const lines = transcriptText.split('\n');
        for (const line of lines) {
          if (pattern.test(line)) {
            const colonIndex = line.indexOf(':');
            const speaker = colonIndex > -1 ? line.substring(0, colonIndex).trim() : 'Unknown';
            const text = colonIndex > -1 ? line.substring(colonIndex + 1).trim() : line.trim();
            
            evidenceQuotes.push({
              quote: text.substring(0, 200),
              speaker: speaker,
              reason: `Mentions ${type.toLowerCase()} as client type`,
              confidence: confidence
            });
            break;
          }
        }
      }
    });
    
    // Log what we found for debugging
    console.log('[EnhancedBusinessAnalysisService] Quick extraction found:', extractedTypes.length, 'client types:', extractedTypes);
    
    // If no client types found, return empty (will use AI analysis)
    if (extractedTypes.length === 0) {
      return {
        extractedTypes: [],
        confidence: 0,
        evidenceQuotes: []
      };
    }
    
    return {
      extractedTypes: extractedTypes.slice(0, 4), // Limit to 4 client types
      confidence: 0.75,
      evidenceQuotes: evidenceQuotes.slice(0, 3)
    };
  }

  /**
   * Analyze primary client types with enhanced prompts
   */
  private static async analyzeClientTypes(transcriptText: string, industryTemplate: any) {
    // First try to extract client types from the transcript directly
    const quickExtraction = this.quickExtractClientTypes(transcriptText, industryTemplate);
    
    // If we found client types via quick extraction, return those with high confidence
    if (quickExtraction.extractedTypes.length > 0) {
      console.log('[EnhancedBusinessAnalysisService] Quick extraction found client types:', quickExtraction.extractedTypes);
      return quickExtraction;
    }

    const prompt = `Let's figure out who this business actually works with - their main clients and customers.

Here's what I need you to listen for:

WHAT THEY ACTUALLY SAY:
- When they mention specific client types
- "We work with..." or "Our clients are..." or "We serve..."
- Different customer groups they talk about
- Types of projects that show who they work for
- Where their clients are located or what industries
- Mentions of "residential", "commercial", "government", "contractors", "homeowners"
- Any percentages like "80% residential" or "mostly commercial"
- Pre-quote work vs quoted jobs discussions
- B2B vs B2C mentions
- Industry segments served
- Target markets discussed
- Customer demographics

FOR ${industryTemplate.industryType} BUSINESSES:
- They might work with: ${industryTemplate.suggestedClientTypes.join(', ')}
- Could be government, commercial, residential, or industrial
- Are they B2B (business to business) or B2C (direct to consumers)?

TRANSCRIPT:
${transcriptText}

Return ONLY valid JSON:
{
  "extractedTypes": ["Residential Homeowners", "Commercial Properties"],
  "confidence": 0.85,
  "evidenceQuotes": [
    {
      "quote": "actual quote from the transcript about who they work with",
      "speaker": "Speaker Name",
      "reason": "why this shows their client type",
      "confidence": 0.95
    }
  ]
}

Important: Look for ANY mention of client types including:
- "residential" or "residential clients" or "homeowners" = "Residential Homeowners"
- "commercial" or "commercial side" or "businesses" = "Commercial Properties"  
- "government" or "councils" or "municipal" = "Government Authorities"
- "contractors" or "builders" = "Construction Contractors"
- "industrial" or "factories" = "Industrial Facilities"
- Pre-quote work vs quoted jobs indicates different client segments
- Client percentages or breakdowns
- Project types that indicate client types

Keep it real:
- Extract 1-4 client types that they actually mention or strongly imply
- Include what you find even if it's brief mentions
- Use proper business terms from the industry template
- Medium confidence (0.4+) if it's implied or mentioned briefly
- Higher confidence (0.6+) if they say it directly
- If NO client types are mentioned at all, return empty array`;

    console.log('[EnhancedBusinessAnalysisService] Analyzing client types for industry:', industryTemplate.industryType);
    const result = await this.callClaudeAnalysis(prompt, 'primaryClientTypes');
    
    // If AI extraction failed but we have industry templates, use them as fallback
    if ((!result.extractedTypes || result.extractedTypes.length === 0) && industryTemplate.suggestedClientTypes) {
      console.log('[EnhancedBusinessAnalysisService] Using industry template fallback for client types');
      result.extractedTypes = industryTemplate.suggestedClientTypes.slice(0, 3);
      result.confidence = 0.4;
      result.evidenceQuotes = [{
        quote: "Based on industry standards",
        speaker: "System",
        reason: "Industry template fallback",
        confidence: 0.4
      }];
    }
    
    console.log('[EnhancedBusinessAnalysisService] Client types analysis result:', JSON.stringify(result, null, 2));
    return result;
  }

  /**
   * Analyze core company values with enhanced prompts matching AI Sales Analysis format
   */
  private static async analyzeCompanyValues(transcriptText: string, industryTemplate: any) {
    // First try quick extraction
    const quickExtraction = this.quickExtractCompanyValues(transcriptText, industryTemplate);
    
    if (quickExtraction.extractedValues.length > 0) {
      console.log('[EnhancedBusinessAnalysisService] Quick extraction found company values:', quickExtraction.extractedValues);
      return quickExtraction;
    }

    const prompt = `I need you to figure out what this company is really about - their values, culture, and how they like to work.

Listen for:
- How they lead and manage their team
- What quality means to them and their work ethic  
- How they treat their customers
- What principles and beliefs drive them
- How they communicate and work together
- How they solve problems
- Their approach to building relationships

INDUSTRY CONTEXT (${industryTemplate.industryType}):
Consider industry-specific values like safety, compliance, quality, reliability, customer service standards.

TRANSCRIPT:
${transcriptText}

Extract company culture indicators, work style preferences, and business philosophy as descriptive phrases that capture the essence of how this business operates.

Return ONLY valid JSON:
{
  "extractedValues": [
    "Hands-on leadership style with direct field involvement",
    "Family business approach with wife as business partner", 
    "Quality workmanship with owner oversight",
    "Direct communication style",
    "Practical problem-solving approach"
  ],
  "confidence": 0.85,
  "evidenceQuotes": [
    {
      "quote": "I'm out there with the crew every day, leading by example",
      "speaker": "Nathan",
      "reason": "demonstrates hands-on leadership style",
      "confidence": 0.90
    }
  ]
}

REQUIREMENTS:
- Extract 3-6 company culture indicators as descriptive phrases
- Focus on work style, leadership approach, business philosophy
- Use natural descriptive language that captures company culture
- Each value should be a complete descriptive phrase (not just keywords)
- Confidence: 0.4+ for demonstrated behaviors, 0.5+ for explicit mentions
- Return empty array if no clear values found`;

    const result = await this.callClaudeAnalysis(prompt, 'coreCompanyValues');
    
    // If AI extraction failed but we have industry templates, use them as fallback
    if ((!result.extractedValues || result.extractedValues.length === 0) && industryTemplate.suggestedValues) {
      console.log('[EnhancedBusinessAnalysisService] Using industry template fallback for company values');
      result.extractedValues = industryTemplate.suggestedValues.slice(0, 3);
      result.confidence = 0.4;
      result.evidenceQuotes = [{
        quote: "Based on industry standards",
        speaker: "System",
        reason: "Industry template fallback",
        confidence: 0.4
      }];
    }
    
    return result;
  }

  /**
   * Analyze current software tools with enhanced prompts
   */
  private static async analyzeSoftwareTools(transcriptText: string, industryTemplate: any) {
    // First try quick extraction
    const quickExtraction = this.quickExtractSoftwareTools(transcriptText, industryTemplate);
    
    if (quickExtraction.extractedTools.length > 0) {
      console.log('[EnhancedBusinessAnalysisService] Quick extraction found software tools:', quickExtraction.extractedTools);
      return quickExtraction;
    }

    const prompt = `Analyze this sales call transcript to identify CURRENT SOFTWARE TOOLS & SYSTEMS. Look for:

DIRECT MENTIONS:
- Software names: "QuickBooks", "Xero", "SafetyCulture"
- System references: "our CRM", "project management system"
- Tool usage: "we use...", "we track with...", "our system..."
- Platform mentions: "Microsoft", "Google", specific apps

WORKFLOW INDICATORS:
- How they manage projects suggests tools
- Communication methods indicate platforms
- Documentation processes reveal systems
- Client management approach suggests CRM usage

INDUSTRY CONTEXT (${industryTemplate.industryType}):
- Consider these relevant tools: ${industryTemplate.suggestedTools.join(', ')}
- Infrastructure companies often use project management, safety compliance, accounting tools
- Look for mentions of compliance, documentation, scheduling software

TRANSCRIPT:
${transcriptText}

Return ONLY valid JSON:
{
  "extractedTools": ["SafetyCulture", "QuickBooks"],
  "confidence": 0.85,
  "evidenceQuotes": [
    {
      "quote": "we're learning to use SafetyCulture software for project tracking",
      "speaker": "Nathan",
      "reason": "explicitly mentions current software implementation",
      "confidence": 0.95
    }
  ]
}

REQUIREMENTS:
- Extract 1-5 specific software tools mentioned or implied
- Include both explicitly named tools and system types
- Use proper software names when mentioned specifically
- Confidence: 0.5+ for named tools, 0.4+ for system types
- Return empty array if no clear tools found`;

    const result = await this.callClaudeAnalysis(prompt, 'currentSoftwareTools');
    
    // If AI extraction failed but we have industry templates, use them as fallback
    if ((!result.extractedTools || result.extractedTools.length === 0) && industryTemplate.suggestedTools) {
      console.log('[EnhancedBusinessAnalysisService] Using industry template fallback for software tools');
      result.extractedTools = industryTemplate.suggestedTools.slice(0, 3);
      result.confidence = 0.4;
      result.evidenceQuotes = [{
        quote: "Based on industry standards",
        speaker: "System",
        reason: "Industry template fallback",
        confidence: 0.4
      }];
    }
    
    return result;
  }

  /**
   * Analyze business running length
   */
  private static async analyzeBusinessRunningLength(transcriptText: string): Promise<string> {
    const prompt = `Analyze this sales call transcript to determine how long the business has been operating. Look for:

TIME INDICATORS:
- "Been in business for X years"
- "Started the company in..."
- "We've been doing this for..."
- "X years of experience"
- Company founding dates
- Historical milestones mentioned

TRANSCRIPT:
${transcriptText}

Return ONLY the time period as a simple string (e.g., "5 years", "10+ years", "Since 2019", "2-3 years") or empty string if not found.`;

    try {
      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': process.env.ANTHROPIC_API_KEY!,
          'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify({
          model: 'claude-sonnet-4-20250514',
          max_tokens: 500,
          temperature: 0.2,
          messages: [{ role: 'user', content: prompt }]
        })
      });

      if (!response.ok) {
        throw new Error(`Anthropic API error: ${response.status}`);
      }

      const data = await response.json();
      const content = data.content[0]?.text?.trim() || '';
      
      // Return the extracted time period or empty string
      return content.replace(/['"]/g, '').trim();
    } catch (error) {
      
      return '';
    }
  }

  /**
   * Call Claude API for analysis with improved error handling
   */
  private static async callClaudeAnalysis(prompt: string, analysisType: string) {
    console.log(`[EnhancedBusinessAnalysisService] Starting AI analysis for: ${analysisType}`);
    
    const analysisTimestamp = new Date().toISOString();
    const aiModel = 'claude-sonnet-4-20250514';
    const aiProvider = 'claude';
    
    try {
      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': process.env.ANTHROPIC_API_KEY!,
          'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify({
          model: aiModel,
          max_tokens: 1500,
          temperature: 0.2,
          messages: [{ role: 'user', content: prompt }]
        })
      });

      if (!response.ok) {
        console.error(`[EnhancedBusinessAnalysisService] Claude API error: ${response.status}`);
        const errorText = await response.text();
        console.error(`[EnhancedBusinessAnalysisService] Error details:`, errorText);
        throw new Error(`Anthropic API error: ${response.status} - ${errorText}`);
      }

      const data = await response.json();
      const content = data.content[0]?.text || '';
      
      // Log the raw response for debugging
      console.log(`[EnhancedBusinessAnalysisService] Raw AI response for ${analysisType}:`, content.substring(0, 500));
      
      // Improved JSON extraction with multiple patterns
      let parsed: any = null;
      
      // Try to find JSON in the response (handles various formats)
      const jsonPatterns = [
        /\{[\s\S]*\}/,  // Standard JSON object
        /```json\s*(\{[\s\S]*?\})\s*```/,  // JSON in code block
        /```\s*(\{[\s\S]*?\})\s*```/,  // JSON in generic code block
      ];
      
      for (const pattern of jsonPatterns) {
        const match = content.match(pattern);
        if (match) {
          try {
            const jsonStr = match[1] || match[0];
            parsed = JSON.parse(jsonStr);
            console.log(`[EnhancedBusinessAnalysisService] Successfully parsed JSON for ${analysisType}`);
            break;
          } catch (parseError) {
            console.warn(`[EnhancedBusinessAnalysisService] Failed to parse with pattern:`, pattern);
          }
        }
      }
      
      if (!parsed) {
        // Try direct parsing as last resort
        try {
          parsed = JSON.parse(content);
          console.log(`[EnhancedBusinessAnalysisService] Direct JSON parsing successful for ${analysisType}`);
        } catch (error) {
          console.error(`[EnhancedBusinessAnalysisService] All JSON parsing attempts failed for ${analysisType}`);
          console.error(`[EnhancedBusinessAnalysisService] Content that failed to parse:`, content);
          throw new Error(`Failed to parse JSON from AI response for ${analysisType}`);
        }
      }
      
      // Extract and validate the relevant fields based on analysis type
      const result = {
        extractedTypes: parsed.extractedTypes || [],
        extractedValues: parsed.extractedValues || [],
        extractedTools: parsed.extractedTools || [],
        confidence: parsed.confidence || 0.5, // Lower default confidence
        evidenceQuotes: parsed.evidenceQuotes || []
      };
      
      // Log what we extracted
      console.log(`[EnhancedBusinessAnalysisService] Extracted for ${analysisType}:`, {
        typesCount: result.extractedTypes.length,
        valuesCount: result.extractedValues.length,
        toolsCount: result.extractedTools.length,
        confidence: result.confidence,
        hasEvidence: result.evidenceQuotes.length > 0
      });
      
      // Add AI metadata to result
      const enrichedResult = {
        ...result,
        analysisPrompt: prompt,
        aiModel,
        aiProvider,
        analysisTimestamp
      };
      
      return enrichedResult;

    } catch (error: any) {
      console.error(`[EnhancedBusinessAnalysisService] Error in ${analysisType} analysis:`, error.message);
      console.error(`[EnhancedBusinessAnalysisService] Full error:`, error);
      
      // Return empty arrays but log that we're doing so
      console.warn(`[EnhancedBusinessAnalysisService] Returning empty results for ${analysisType} due to error`);
      return {
        extractedTypes: [],
        extractedValues: [],
        extractedTools: [],
        confidence: 0.3, // Very low confidence for error cases
        evidenceQuotes: [],
        analysisPrompt: prompt,
        aiModel,
        aiProvider,
        analysisTimestamp
      };
    }
  }

  /**
   * Get industry-specific templates for smart defaults
   */
  private static getIndustryTemplate(industryType?: string) {
    const normalized = industryType?.toLowerCase() || '';
    
    if (normalized.includes('water') || normalized.includes('infrastructure') || normalized.includes('plumbing')) {
      return {
        industryType: 'Infrastructure & Water Treatment',
        suggestedClientTypes: ['Government Authorities', 'Municipal Councils', 'Water Utilities', 'Commercial Developers', 'Industrial Facilities'],
        suggestedValues: [
          'Safety-first approach with comprehensive training programs and zero-tolerance policy for shortcuts or unsafe practices',
          'Quality workmanship commitment where every project meets or exceeds industry standards with rigorous quality control processes',
          'Environmental responsibility through sustainable practices and compliance with all environmental regulations',
          'Regulatory compliance expertise ensuring all work adheres to local, state, and federal requirements'
        ],
        suggestedTools: ['SafetyCulture', 'QuickBooks', 'Microsoft Project', 'AutoCAD', 'Compliance Management Software']
      };
    } else if (normalized.includes('electrical')) {
      return {
        industryType: 'Electrical Services',
        suggestedClientTypes: ['Residential Homeowners', 'Commercial Properties', 'Industrial Facilities', 'Government Buildings'],
        suggestedValues: [
          'Safety excellence culture with continuous training and certification to ensure every installation protects people and property',
          'Code compliance mastery staying current with NEC updates and local regulations to deliver fully compliant electrical systems',
          'Quality installation standards using premium materials and proven techniques for long-lasting electrical solutions',
          'Customer service dedication with clear communication, timely responses, and standing behind all work performed'
        ],
        suggestedTools: ['ServiceTitan', 'QuickBooks', 'Electrical Design Software', 'Safety Management Apps', 'Scheduling Software']
      };
    } else if (normalized.includes('construction')) {
      return {
        industryType: 'Construction',
        suggestedClientTypes: ['Residential Developers', 'Commercial Clients', 'Government Projects', 'Renovation Clients'],
        suggestedValues: [
          'Quality construction philosophy building structures that stand the test of time through meticulous attention to detail',
          'Safety standards leadership creating injury-free jobsites through comprehensive safety programs and daily toolbox talks',
          'Timely delivery commitment with realistic scheduling and proactive communication to meet or exceed project deadlines',
          'Budget management transparency providing accurate estimates and cost control throughout the project lifecycle'
        ],
        suggestedTools: ['Procore', 'QuickBooks', 'Microsoft Project', 'AutoCAD', 'Safety Compliance Apps']
      };
    } else if (normalized.includes('marketing')) {
      return {
        industryType: 'Marketing Agency',
        suggestedClientTypes: ['Small Businesses', 'E-commerce Companies', 'Professional Services', 'Local Businesses'],
        suggestedValues: [
          'Data-driven results orientation where every campaign decision is backed by analytics and measurable outcomes',
          'Creative excellence pushing boundaries while maintaining brand consistency to capture audience attention',
          'Client partnership approach treating each client\'s success as our own with collaborative strategy development',
          'Transparent reporting commitment providing clear insights into campaign performance and ROI metrics'
        ],
        suggestedTools: ['Google Analytics', 'HubSpot', 'Facebook Ads Manager', 'Mailchimp', 'Slack']
      };
    } else {
      return {
        industryType: 'Professional Services',
        suggestedClientTypes: ['Small Businesses', 'Professional Services', 'Commercial Clients', 'Local Community'],
        suggestedValues: [
          'Professional excellence standard delivering expert solutions that exceed client expectations consistently',
          'Customer service commitment building lasting relationships through responsive communication and personalized attention',
          'Quality delivery focus ensuring every project meets the highest standards of accuracy and completeness',
          'Integrity foundation conducting all business with transparency, honesty, and ethical practices'
        ],
        suggestedTools: ['Microsoft Office', 'QuickBooks', 'Google Workspace', 'CRM Software', 'Project Management Tools']
      };
    }
  }
}