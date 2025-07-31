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
      console.log('🎯 Analyzing primary client types...');
      const clientTypesAnalysis = await this.analyzeClientTypes(transcriptText, industryTemplate);
      
      // Minimal delay between analyses with increased rate limits
      await new Promise(resolve => setTimeout(resolve, 800));
      
      console.log('💎 Analyzing core company values...');
      const companyValuesAnalysis = await this.analyzeCompanyValues(transcriptText, industryTemplate);
      
      // Minimal delay between analyses with increased rate limits
      await new Promise(resolve => setTimeout(resolve, 800));
      
      console.log('🛠️ Analyzing software tools...');
      const softwareToolsAnalysis = await this.analyzeSoftwareTools(transcriptText, industryTemplate);

      // Minimal delay for business running length analysis
      await new Promise(resolve => setTimeout(resolve, 800));
      
      console.log('📅 Analyzing business timeline...');
      const businessRunningLength = await this.analyzeBusinessRunningLength(transcriptText);

      return {
        primaryClientTypes: clientTypesAnalysis.extractedTypes,
        coreCompanyValues: companyValuesAnalysis.extractedValues,
        currentSoftwareTools: softwareToolsAnalysis.extractedTools,
        businessRunningLength,
        metadata: {
          clientTypesAnalysis,
          companyValuesAnalysis,
          softwareToolsAnalysis,
          industryTemplate
        }
      };

    } catch (error) {
      console.error('Error in enhanced business analysis:', error);
      // Return industry-based fallbacks
      const industryTemplate = this.getIndustryTemplate(industryType);
      return {
        primaryClientTypes: industryTemplate.suggestedClientTypes.slice(0, 2),
        coreCompanyValues: industryTemplate.suggestedValues.slice(0, 2),
        currentSoftwareTools: industryTemplate.suggestedTools.slice(0, 2),
        metadata: {
          clientTypesAnalysis: {
            confidence: 0.6,
            evidenceQuotes: [],
            extractedTypes: industryTemplate.suggestedClientTypes.slice(0, 2)
          },
          companyValuesAnalysis: {
            confidence: 0.6,
            evidenceQuotes: [],
            extractedValues: industryTemplate.suggestedValues.slice(0, 2)
          },
          softwareToolsAnalysis: {
            confidence: 0.6,
            evidenceQuotes: [],
            extractedTools: industryTemplate.suggestedTools.slice(0, 2)
          },
          industryTemplate
        }
      };
    }
  }

  /**
   * Analyze primary client types with enhanced prompts
   */
  private static async analyzeClientTypes(transcriptText: string, industryTemplate: any) {
    const prompt = `Analyze this sales call transcript to identify PRIMARY CLIENT TYPES and target market segments. Look for:

EXPLICIT MENTIONS:
- Direct client names or types mentioned
- "We work with...", "Our clients are...", "We serve..."
- Market segments or customer categories
- Project types that indicate client base
- Geographic or industry-specific clientele

INDUSTRY CONTEXT (${industryTemplate.industryType}):
- Consider these potential client types: ${industryTemplate.suggestedClientTypes.join(', ')}
- Look for mentions of government, commercial, residential, or industrial clients
- Identify if they serve B2B or B2C markets

TRANSCRIPT:
${transcriptText}

Return ONLY valid JSON:
{
  "extractedTypes": ["Government Authorities", "Municipal Councils"],
  "confidence": 0.85,
  "evidenceQuotes": [
    {
      "quote": "we primarily work with government water authorities",
      "speaker": "Nathan",
      "reason": "explicitly states primary client type",
      "confidence": 0.95
    }
  ]
}

REQUIREMENTS:
- Extract 1-4 specific client types mentioned in conversation
- Only include types with clear evidence from transcript
- Use business-appropriate terminology
- Confidence: 0.7+ for explicit mentions, 0.5+ for implied
- Return empty array if no clear client types found`;

    return await this.callClaudeAnalysis(prompt, 'primaryClientTypes');
  }

  /**
   * Analyze core company values with enhanced prompts
   */
  private static async analyzeCompanyValues(transcriptText: string, industryTemplate: any) {
    const prompt = `Analyze this sales call transcript to identify CORE COMPANY VALUES and principles. Look for:

EXPLICIT VALUES:
- Quality standards: "We always...", "Quality is important"
- Customer service philosophy: "Customer first", "We care about..."
- Work ethics: "Safety first", "Professional standards"
- Business principles: "Reliability", "Transparency", "Innovation"

IMPLICIT VALUES (from behavior/approach):
- Communication style indicates values (direct, caring, professional)
- Problem-solving approach shows methodology values
- How they describe their work reveals priorities
- Relationship with customers shows service values

INDUSTRY CONTEXT (${industryTemplate.industryType}):
- Consider these relevant values: ${industryTemplate.suggestedValues.join(', ')}
- Safety and compliance often important in infrastructure
- Quality and reliability critical for technical services

TRANSCRIPT:
${transcriptText}

Return ONLY valid JSON:
{
  "extractedValues": ["Safety First", "Quality Workmanship"],
  "confidence": 0.80,
  "evidenceQuotes": [
    {
      "quote": "safety is our number one priority on every job",
      "speaker": "Nathan",
      "reason": "explicitly states safety as core value",
      "confidence": 0.90
    }
  ]
}

REQUIREMENTS:
- Extract 2-5 core values that represent company culture
- Focus on fundamental principles, not just services
- Use professional value statements (2-4 words each)
- Confidence: 0.7+ for stated values, 0.6+ for demonstrated values
- Return empty array if no clear values found`;

    return await this.callClaudeAnalysis(prompt, 'coreCompanyValues');
  }

  /**
   * Analyze current software tools with enhanced prompts
   */
  private static async analyzeSoftwareTools(transcriptText: string, industryTemplate: any) {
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
- Confidence: 0.8+ for named tools, 0.6+ for system types
- Return empty array if no clear tools found`;

    return await this.callClaudeAnalysis(prompt, 'currentSoftwareTools');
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
      console.error('Error analyzing business running length:', error);
      return '';
    }
  }

  /**
   * Call Claude API for analysis
   */
  private static async callClaudeAnalysis(prompt: string, analysisType: string) {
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
          max_tokens: 1500,
          temperature: 0.2,
          messages: [{ role: 'user', content: prompt }]
        })
      });

      if (!response.ok) {
        throw new Error(`Anthropic API error: ${response.status}`);
      }

      const data = await response.json();
      const content = data.content[0]?.text || '';
      
      // Parse JSON response with error handling
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No JSON found in response');
      }

      const parsed = JSON.parse(jsonMatch[0]);
      
      return {
        extractedTypes: parsed.extractedTypes || [],
        extractedValues: parsed.extractedValues || [],
        extractedTools: parsed.extractedTools || [],
        confidence: parsed.confidence || 0.6,
        evidenceQuotes: parsed.evidenceQuotes || []
      };

    } catch (error) {
      console.error(`Error in ${analysisType} analysis:`, error);
      return {
        extractedTypes: [],
        extractedValues: [],
        extractedTools: [],
        confidence: 0.5,
        evidenceQuotes: []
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
        suggestedValues: ['Safety First', 'Quality Workmanship', 'Environmental Responsibility', 'Regulatory Compliance', 'Reliability'],
        suggestedTools: ['SafetyCulture', 'QuickBooks', 'Microsoft Project', 'AutoCAD', 'Compliance Management Software']
      };
    } else if (normalized.includes('electrical')) {
      return {
        industryType: 'Electrical Services',
        suggestedClientTypes: ['Residential Homeowners', 'Commercial Properties', 'Industrial Facilities', 'Government Buildings'],
        suggestedValues: ['Safety Excellence', 'Code Compliance', 'Quality Installation', 'Customer Service', 'Continuous Training'],
        suggestedTools: ['ServiceTitan', 'QuickBooks', 'Electrical Design Software', 'Safety Management Apps', 'Scheduling Software']
      };
    } else if (normalized.includes('construction')) {
      return {
        industryType: 'Construction',
        suggestedClientTypes: ['Residential Developers', 'Commercial Clients', 'Government Projects', 'Renovation Clients'],
        suggestedValues: ['Quality Construction', 'Safety Standards', 'Timely Delivery', 'Budget Management', 'Customer Satisfaction'],
        suggestedTools: ['Procore', 'QuickBooks', 'Microsoft Project', 'AutoCAD', 'Safety Compliance Apps']
      };
    } else if (normalized.includes('marketing')) {
      return {
        industryType: 'Marketing Agency',
        suggestedClientTypes: ['Small Businesses', 'E-commerce Companies', 'Professional Services', 'Local Businesses'],
        suggestedValues: ['Data-Driven Results', 'Creative Excellence', 'Client Partnership', 'Transparent Reporting', 'ROI Focus'],
        suggestedTools: ['Google Analytics', 'HubSpot', 'Facebook Ads Manager', 'Mailchimp', 'Slack']
      };
    } else {
      return {
        industryType: 'Professional Services',
        suggestedClientTypes: ['Small Businesses', 'Professional Services', 'Commercial Clients', 'Local Community'],
        suggestedValues: ['Professional Excellence', 'Customer Service', 'Quality Delivery', 'Integrity', 'Innovation'],
        suggestedTools: ['Microsoft Office', 'QuickBooks', 'Google Workspace', 'CRM Software', 'Project Management Tools']
      };
    }
  }
}