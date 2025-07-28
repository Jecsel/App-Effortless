import Anthropic from '@anthropic-ai/sdk';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export interface IndustryFieldTemplate {
  field: string;
  label: string;
  type: 'text' | 'textarea' | 'select' | 'number' | 'boolean';
  required: boolean;
  priority: 'high' | 'medium' | 'low';
  industrySpecific: boolean;
  placeholder?: string;
  options?: string[];
  validationPattern?: string;
  helpText?: string;
}

export interface IndustryAdaptation {
  industryType: string;
  displayName: string;
  primaryColor: string;
  accentColor: string;
  fieldTemplates: IndustryFieldTemplate[];
  specificPrompts: {
    businessOverview: string;
    challengeAnalysis: string;
    opportunityIdentification: string;
    solutionRecommendation: string;
  };
  commonTerminology: Record<string, string>;
  priorityFields: string[];
  validationRules: Record<string, any>;
  industryInsights: {
    commonChallenges: string[];
    growthOpportunities: string[];
    keyMetrics: string[];
    bestPractices: string[];
  };
}

const INDUSTRY_TEMPLATES: Record<string, IndustryAdaptation> = {
  'Electrical Services': {
    industryType: 'Electrical Services',
    displayName: 'Electrical & Electrical Contractors',
    primaryColor: '#F59E0B', // Amber
    accentColor: '#FCD34D',
    fieldTemplates: [
      {
        field: 'licensingDetails',
        label: 'Electrical Licensing & Certifications',
        type: 'textarea',
        required: true,
        priority: 'high',
        industrySpecific: true,
        placeholder: 'List your electrical licenses, certifications, and trade qualifications',
        helpText: 'Include Master Electrician, Journeyman, specialty certifications'
      },
      {
        field: 'serviceTypes',
        label: 'Electrical Services Offered',
        type: 'select',
        required: true,
        priority: 'high',
        industrySpecific: true,
        options: ['Residential Wiring', 'Commercial Electrical', 'Industrial Systems', 'Solar Installation', 'Emergency Repairs', 'Electrical Inspections', 'Panel Upgrades', 'Smart Home Systems']
      },
      {
        field: 'safetyProtocols',
        label: 'Safety Protocols & Standards',
        type: 'textarea',
        required: true,
        priority: 'high',
        industrySpecific: true,
        placeholder: 'Describe your safety procedures, insurance coverage, and compliance standards'
      },
      {
        field: 'equipmentInvestment',
        label: 'Equipment & Tools Investment',
        type: 'textarea',
        required: false,
        priority: 'medium',
        industrySpecific: true,
        placeholder: 'Describe your electrical tools, testing equipment, and technology investments'
      },
      {
        field: 'emergencyAvailability',
        label: 'Emergency Service Availability',
        type: 'select',
        required: false,
        priority: 'medium',
        industrySpecific: true,
        options: ['24/7 Emergency', 'After Hours (Weekends)', 'Business Hours Only', 'On-Call Basis']
      }
    ],
    specificPrompts: {
      businessOverview: 'Analyze this electrical contractor business, focusing on service specialization, licensing requirements, safety standards, and market positioning within the electrical trades industry.',
      challengeAnalysis: 'Identify electrical industry challenges such as licensing compliance, safety regulations, equipment costs, skilled labor shortage, seasonal demand, and competition from larger contractors.',
      opportunityIdentification: 'Find growth opportunities in electrical services like smart home technology, solar installations, commercial upgrades, energy efficiency solutions, and emergency service expansion.',
      solutionRecommendation: 'Recommend solutions specific to electrical contractors including safety protocol optimization, equipment financing, technician training programs, and digital marketing for electrical services.'
    },
    commonTerminology: {
      'clients': 'customers',
      'projects': 'electrical jobs',
      'team': 'electricians',
      'services': 'electrical services',
      'business': 'electrical contracting business'
    },
    priorityFields: ['licensingDetails', 'serviceTypes', 'safetyProtocols', 'teamDetails', 'businessChallenges'],
    validationRules: {
      licensingDetails: { minLength: 50, required: true },
      safetyProtocols: { minLength: 30, required: true }
    },
    industryInsights: {
      commonChallenges: [
        'Finding qualified licensed electricians',
        'Keeping up with electrical code changes',
        'Managing expensive equipment and tools',
        'Seasonal demand fluctuations',
        'Safety compliance and insurance costs',
        'Competition from large electrical contractors'
      ],
      growthOpportunities: [
        'Smart home and automation systems',
        'Solar panel installations and EV charging',
        'Commercial electrical upgrades',
        'Energy efficiency consulting',
        'Emergency electrical services',
        'Electrical maintenance contracts'
      ],
      keyMetrics: [
        'Jobs completed per month',
        'Average job value',
        'Safety incident rate',
        'Customer satisfaction scores',
        'Equipment utilization rate',
        'Licensed electrician retention'
      ],
      bestPractices: [
        'Maintain comprehensive licensing and insurance',
        'Invest in modern electrical testing equipment',
        'Develop emergency response capabilities',
        'Build relationships with electrical suppliers',
        'Focus on safety training and protocols',
        'Specialize in high-value electrical services'
      ]
    }
  },

  'Plumbing Services': {
    industryType: 'Plumbing Services',
    displayName: 'Plumbing & Water Systems',
    primaryColor: '#0EA5E9', // Sky blue
    accentColor: '#7DD3FC',
    fieldTemplates: [
      {
        field: 'plumbingLicenses',
        label: 'Plumbing Licenses & Certifications',
        type: 'textarea',
        required: true,
        priority: 'high',
        industrySpecific: true,
        placeholder: 'List your plumbing licenses, backflow certifications, and trade qualifications'
      },
      {
        field: 'plumbingServices',
        label: 'Plumbing Services Specialization',
        type: 'select',
        required: true,
        priority: 'high',
        industrySpecific: true,
        options: ['Residential Plumbing', 'Commercial Plumbing', 'Emergency Repairs', 'Drain Cleaning', 'Water Heater Service', 'Pipe Installation', 'Bathroom Renovations', 'Backflow Testing']
      },
      {
        field: 'emergencyResponse',
        label: 'Emergency Response Capability',
        type: 'select',
        required: false,
        priority: 'high',
        industrySpecific: true,
        options: ['24/7 Emergency Service', 'After Hours Available', 'Business Hours Only', 'Weekend Service']
      },
      {
        field: 'equipmentCapabilities',
        label: 'Equipment & Technology',
        type: 'textarea',
        required: false,
        priority: 'medium',
        industrySpecific: true,
        placeholder: 'Describe your plumbing equipment, drain cleaning tools, and diagnostic technology'
      }
    ],
    specificPrompts: {
      businessOverview: 'Analyze this plumbing business, focusing on service specialization, licensing requirements, emergency capabilities, and positioning in the plumbing and water systems market.',
      challengeAnalysis: 'Identify plumbing industry challenges including emergency service demands, equipment maintenance, skilled plumber shortage, seasonal variations, and competition dynamics.',
      opportunityIdentification: 'Find plumbing growth opportunities like water efficiency services, smart plumbing systems, preventive maintenance contracts, and specialty plumbing installations.',
      solutionRecommendation: 'Recommend plumbing-specific solutions including emergency response optimization, equipment upgrading, technician development, and customer retention strategies.'
    },
    commonTerminology: {
      'clients': 'customers',
      'projects': 'plumbing jobs',
      'team': 'plumbers',
      'services': 'plumbing services',
      'business': 'plumbing company'
    },
    priorityFields: ['plumbingLicenses', 'plumbingServices', 'emergencyResponse', 'teamDetails', 'businessChallenges'],
    validationRules: {
      plumbingLicenses: { minLength: 30, required: true }
    },
    industryInsights: {
      commonChallenges: [
        'Finding skilled licensed plumbers',
        'Managing emergency service calls',
        'Equipment maintenance and replacement costs',
        'Seasonal demand fluctuations',
        'Competition from large plumbing companies',
        'Managing inventory of plumbing supplies'
      ],
      growthOpportunities: [
        'Smart plumbing and leak detection systems',
        'Water efficiency and conservation services',
        'Preventive maintenance contracts',
        'Bathroom and kitchen renovation services',
        'Commercial plumbing maintenance',
        'Hydrojetting and advanced drain services'
      ],
      keyMetrics: [
        'Emergency response time',
        'Service calls per day',
        'Customer callback rate',
        'Average job value',
        'Equipment downtime',
        'Plumber utilization rate'
      ],
      bestPractices: [
        'Maintain comprehensive plumbing licensing',
        'Invest in modern drain cleaning equipment',
        'Develop 24/7 emergency response capability',
        'Build supplier relationships for parts',
        'Focus on preventive maintenance services',
        'Specialize in high-value plumbing installations'
      ]
    }
  },

  'Construction': {
    industryType: 'Construction',
    displayName: 'Construction & Building Services',
    primaryColor: '#EA580C', // Orange
    accentColor: '#FB923C',
    fieldTemplates: [
      {
        field: 'constructionLicenses',
        label: 'Construction Licenses & Bonding',
        type: 'textarea',
        required: true,
        priority: 'high',
        industrySpecific: true,
        placeholder: 'List your construction licenses, bonding, insurance, and certifications'
      },
      {
        field: 'constructionTypes',
        label: 'Construction Specialization',
        type: 'select',
        required: true,
        priority: 'high',
        industrySpecific: true,
        options: ['Residential Construction', 'Commercial Building', 'Renovations & Remodeling', 'Custom Homes', 'Multi-Family Projects', 'Infrastructure', 'Specialty Construction']
      },
      {
        field: 'projectScale',
        label: 'Typical Project Scale',
        type: 'select',
        required: false,
        priority: 'medium',
        industrySpecific: true,
        options: ['Small Projects (<$50K)', 'Medium Projects ($50K-$500K)', 'Large Projects ($500K+)', 'Mixed Scale Projects']
      },
      {
        field: 'safetyPrograms',
        label: 'Safety Programs & Compliance',
        type: 'textarea',
        required: true,
        priority: 'high',
        industrySpecific: true,
        placeholder: 'Describe your safety programs, OSHA compliance, and risk management procedures'
      },
      {
        field: 'subcontractorNetwork',
        label: 'Subcontractor & Supplier Network',
        type: 'textarea',
        required: false,
        priority: 'medium',
        industrySpecific: true,
        placeholder: 'Describe your network of subcontractors, suppliers, and trade partners'
      }
    ],
    specificPrompts: {
      businessOverview: 'Analyze this construction business, focusing on project types, licensing requirements, safety compliance, and market positioning within the construction industry.',
      challengeAnalysis: 'Identify construction industry challenges including project management complexity, safety regulations, material cost fluctuations, skilled labor shortage, and project timeline pressures.',
      opportunityIdentification: 'Find construction growth opportunities like sustainable building practices, technology adoption, specialty construction services, and market expansion possibilities.',
      solutionRecommendation: 'Recommend construction-specific solutions including project management systems, safety program enhancement, crew development, and business expansion strategies.'
    },
    commonTerminology: {
      'clients': 'clients',
      'projects': 'construction projects',
      'team': 'construction crew',
      'services': 'construction services',
      'business': 'construction company'
    },
    priorityFields: ['constructionLicenses', 'constructionTypes', 'safetyPrograms', 'teamDetails', 'businessChallenges'],
    validationRules: {
      constructionLicenses: { minLength: 50, required: true },
      safetyPrograms: { minLength: 40, required: true }
    },
    industryInsights: {
      commonChallenges: [
        'Finding skilled construction workers',
        'Managing complex project timelines',
        'Material cost fluctuations and supply chain',
        'Safety compliance and risk management',
        'Weather and seasonal impacts',
        'Competition for large projects'
      ],
      growthOpportunities: [
        'Sustainable and green building practices',
        'Technology integration in construction',
        'Specialty construction services',
        'Renovation and remodeling expansion',
        'Commercial construction contracts',
        'Construction project management services'
      ],
      keyMetrics: [
        'Projects completed on time',
        'Safety incident rate',
        'Profit margin per project',
        'Customer satisfaction scores',
        'Crew productivity rate',
        'Project cost accuracy'
      ],
      bestPractices: [
        'Maintain comprehensive licensing and bonding',
        'Implement robust safety programs',
        'Develop reliable subcontractor network',
        'Invest in construction project management tools',
        'Focus on quality and customer satisfaction',
        'Specialize in profitable construction niches'
      ]
    }
  },

  'Marketing Agency': {
    industryType: 'Marketing Agency',
    displayName: 'Marketing & Digital Services',
    primaryColor: '#8B5CF6', // Purple
    accentColor: '#C4B5FD',
    fieldTemplates: [
      {
        field: 'marketingServices',
        label: 'Marketing Services Offered',
        type: 'select',
        required: true,
        priority: 'high',
        industrySpecific: true,
        options: ['Digital Marketing', 'Social Media Management', 'SEO/SEM', 'Content Creation', 'Brand Strategy', 'Web Design', 'Advertising Campaigns', 'Marketing Automation']
      },
      {
        field: 'clientIndustries',
        label: 'Target Client Industries',
        type: 'textarea',
        required: true,
        priority: 'high',
        industrySpecific: true,
        placeholder: 'Describe the industries and types of businesses you typically serve'
      },
      {
        field: 'marketingTools',
        label: 'Marketing Tools & Platforms',
        type: 'textarea',
        required: false,
        priority: 'medium',
        industrySpecific: true,
        placeholder: 'List your marketing software tools, analytics platforms, and technology stack'
      },
      {
        field: 'campaignResults',
        label: 'Campaign Performance & Results',
        type: 'textarea',
        required: false,
        priority: 'medium',
        industrySpecific: true,
        placeholder: 'Describe typical campaign results, ROI, and success metrics you achieve for clients'
      },
      {
        field: 'teamExpertise',
        label: 'Team Expertise & Specializations',
        type: 'textarea',
        required: false,
        priority: 'medium',
        industrySpecific: true,
        placeholder: 'Describe your team\'s marketing expertise, certifications, and specialized skills'
      }
    ],
    specificPrompts: {
      businessOverview: 'Analyze this marketing agency, focusing on service offerings, client specialization, team expertise, and positioning within the competitive marketing services landscape.',
      challengeAnalysis: 'Identify marketing agency challenges including client acquisition, campaign performance measurement, staying current with digital trends, team skill development, and competitive differentiation.',
      opportunityIdentification: 'Find marketing agency growth opportunities like new service offerings, technology adoption, niche specialization, client expansion, and partnership development.',
      solutionRecommendation: 'Recommend marketing agency solutions including service optimization, client success processes, team development, and business growth strategies.'
    },
    commonTerminology: {
      'clients': 'clients',
      'projects': 'campaigns',
      'team': 'marketing team',
      'services': 'marketing services',
      'business': 'marketing agency'
    },
    priorityFields: ['marketingServices', 'clientIndustries', 'teamDetails', 'businessChallenges', 'companyValues'],
    validationRules: {
      marketingServices: { required: true },
      clientIndustries: { minLength: 30, required: true }
    },
    industryInsights: {
      commonChallenges: [
        'Acquiring and retaining clients',
        'Proving marketing ROI and campaign effectiveness',
        'Keeping up with rapidly changing digital trends',
        'Building and maintaining skilled marketing team',
        'Managing multiple client campaigns simultaneously',
        'Differentiating from other marketing agencies'
      ],
      growthOpportunities: [
        'Specialized industry niche marketing',
        'Marketing automation and AI integration',
        'Performance-based marketing services',
        'Content marketing and storytelling',
        'Omnichannel marketing strategies',
        'Marketing consulting and strategy services'
      ],
      keyMetrics: [
        'Client retention rate',
        'Campaign performance and ROI',
        'Client acquisition cost',
        'Team utilization rate',
        'Revenue per client',
        'Project profitability'
      ],
      bestPractices: [
        'Focus on measurable marketing results',
        'Develop expertise in specific industries',
        'Invest in marketing technology and tools',
        'Build strong client communication processes',
        'Continuously update team skills and knowledge',
        'Create case studies and success stories'
      ]
    }
  },

  'Other': {
    industryType: 'Other',
    displayName: 'General Business Services',
    primaryColor: '#6B7280', // Gray
    accentColor: '#9CA3AF',
    fieldTemplates: [
      {
        field: 'businessType',
        label: 'Business Type & Industry',
        type: 'text',
        required: true,
        priority: 'high',
        industrySpecific: false,
        placeholder: 'Describe your business type and industry'
      },
      {
        field: 'coreServices',
        label: 'Core Services or Products',
        type: 'textarea',
        required: true,
        priority: 'high',
        industrySpecific: false,
        placeholder: 'Describe your main services or products offered'
      },
      {
        field: 'targetMarket',
        label: 'Target Market & Customers',
        type: 'textarea',
        required: true,
        priority: 'high',
        industrySpecific: false,
        placeholder: 'Describe your ideal customers and target market'
      },
      {
        field: 'competitiveAdvantage',
        label: 'Competitive Advantage',
        type: 'textarea',
        required: false,
        priority: 'medium',
        industrySpecific: false,
        placeholder: 'What makes your business unique compared to competitors?'
      }
    ],
    specificPrompts: {
      businessOverview: 'Analyze this business comprehensively, focusing on industry context, service offerings, market positioning, and unique business characteristics.',
      challengeAnalysis: 'Identify general business challenges including market competition, operational efficiency, customer acquisition, team management, and growth constraints.',
      opportunityIdentification: 'Find business growth opportunities including market expansion, service enhancement, operational improvements, and competitive positioning.',
      solutionRecommendation: 'Recommend general business solutions including operational optimization, market development, team enhancement, and strategic growth initiatives.'
    },
    commonTerminology: {
      'clients': 'customers',
      'projects': 'projects',
      'team': 'team',
      'services': 'services',
      'business': 'business'
    },
    priorityFields: ['businessType', 'coreServices', 'targetMarket', 'teamDetails', 'businessChallenges'],
    validationRules: {
      businessType: { minLength: 10, required: true },
      coreServices: { minLength: 30, required: true }
    },
    industryInsights: {
      commonChallenges: [
        'Market competition and differentiation',
        'Customer acquisition and retention',
        'Operational efficiency and cost management',
        'Team hiring and development',
        'Technology adoption and integration',
        'Business growth and scaling'
      ],
      growthOpportunities: [
        'Digital transformation and online presence',
        'Customer experience enhancement',
        'Operational process improvement',
        'Market expansion and new services',
        'Strategic partnerships and alliances',
        'Innovation and competitive differentiation'
      ],
      keyMetrics: [
        'Customer satisfaction scores',
        'Revenue growth rate',
        'Customer acquisition cost',
        'Team productivity metrics',
        'Market share and positioning',
        'Profitability and margins'
      ],
      bestPractices: [
        'Focus on customer needs and satisfaction',
        'Continuously improve operational efficiency',
        'Invest in team development and training',
        'Embrace technology and innovation',
        'Build strong customer relationships',
        'Monitor key performance indicators'
      ]
    }
  }
};

export class IndustryAdaptationService {
  getIndustryAdaptation(industryType: string): IndustryAdaptation {
    return INDUSTRY_TEMPLATES[industryType] || INDUSTRY_TEMPLATES['Other'];
  }

  getAdaptedFieldTemplates(industryType: string, priorityLevel: 'all' | 'high' | 'medium' = 'all'): IndustryFieldTemplate[] {
    const adaptation = this.getIndustryAdaptation(industryType);
    
    if (priorityLevel === 'all') {
      return adaptation.fieldTemplates;
    }
    
    return adaptation.fieldTemplates.filter(template => {
      if (priorityLevel === 'high') {
        return template.priority === 'high';
      } else if (priorityLevel === 'medium') {
        return template.priority === 'high' || template.priority === 'medium';
      }
      return true;
    });
  }

  async generateIndustrySpecificAnalysis(
    industryType: string,
    transcriptContent: string,
    analysisType: 'businessOverview' | 'challengeAnalysis' | 'opportunityIdentification' | 'solutionRecommendation'
  ): Promise<any> {
    const adaptation = this.getIndustryAdaptation(industryType);
    const prompt = adaptation.specificPrompts[analysisType];

    try {
      const response = await anthropic.messages.create({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 2000,
        temperature: 0.3,
        messages: [{
          role: 'user',
          content: `${prompt}

TRANSCRIPT CONTENT:
${transcriptContent.substring(0, 3000)}...

Provide JSON response with relevant industry-specific insights:
{
  "analysis": "Detailed industry-specific analysis",
  "keyInsights": ["List of 3-5 key insights"],
  "recommendations": ["List of 3-5 specific recommendations"],
  "industryContext": "How this relates to the ${industryType} industry"
}`
        }]
      });

      const responseText = response.content[0]?.type === 'text' ? response.content[0].text : '{}';
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      return JSON.parse(jsonMatch ? jsonMatch[0] : '{}');

    } catch (error) {
      console.error('Error generating industry-specific analysis:', error);
      return {
        analysis: `Industry-specific analysis for ${industryType}`,
        keyInsights: [`General insights for ${industryType} businesses`],
        recommendations: [`Standard recommendations for ${industryType}`],
        industryContext: `Analysis tailored for ${industryType} industry characteristics`
      };
    }
  }

  getIndustryTerminology(industryType: string): Record<string, string> {
    const adaptation = this.getIndustryAdaptation(industryType);
    return adaptation.commonTerminology;
  }

  getIndustryInsights(industryType: string) {
    const adaptation = this.getIndustryAdaptation(industryType);
    return adaptation.industryInsights;
  }

  validateIndustrySpecificField(industryType: string, fieldName: string, value: any): boolean {
    const adaptation = this.getIndustryAdaptation(industryType);
    const validationRule = adaptation.validationRules[fieldName];
    
    if (!validationRule) return true;
    
    if (validationRule.required && (!value || value.toString().trim().length === 0)) {
      return false;
    }
    
    if (validationRule.minLength && value.toString().length < validationRule.minLength) {
      return false;
    }
    
    return true;
  }

  getAvailableIndustries(): string[] {
    return Object.keys(INDUSTRY_TEMPLATES);
  }

  getIndustryDisplayInfo(industryType: string) {
    const adaptation = this.getIndustryAdaptation(industryType);
    return {
      displayName: adaptation.displayName,
      primaryColor: adaptation.primaryColor,
      accentColor: adaptation.accentColor,
      industryType: adaptation.industryType
    };
  }
}

export const industryAdaptationService = new IndustryAdaptationService();