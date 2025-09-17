// Centralized industry mapping configuration

export const VALID_INDUSTRY_TYPES = [
  'Building - Residential',
  'Building - Commercial', 
  'Plumbing',
  'Roofer',
  'Solar',
  'Electrical',
  'Plastering',
  'Painting',
  'Tiling',
  'Concreting',
  'Allied Health',
  'NDIS',
  'HVAC',
  'Other'
] as const;

export type ValidIndustryType = typeof VALID_INDUSTRY_TYPES[number];

// Comprehensive keyword mapping for intelligent industry detection
export const INDUSTRY_KEYWORDS: Record<string, string[]> = {
  'Plumbing': [
    'plumb', 'pipe', 'drain', 'water', 'sewer', 'tap', 'sink', 'toilet', 
    'bathroom', 'kitchen sink', 'hot water', 'leak', 'backflow', 'gas fitting'
  ],
  'Electrical': [
    'electric', 'wiring', 'power', 'voltage', 'circuit', 'outlet', 'switch',
    'lighting', 'sparky', 'electrician', 'powerpoint', 'breaker', 'fuse'
  ],
  'Building - Residential': [
    'residential build', 'home construction', 'house build', 'new home',
    'residential construction', 'home builder', 'domestic construction',
    'renovation', 'extension', 'remodel'
  ],
  'Building - Commercial': [
    'commercial build', 'commercial construction', 'office build', 'warehouse',
    'retail construction', 'industrial build', 'commercial project',
    'shop fit', 'fitout'
  ],
  'Roofer': [
    'roof', 'gutter', 'downpipe', 'tile', 'metal roof', 'colorbond',
    'roof repair', 'roof restoration', 'roofing', 'flashing', 'ridge cap'
  ],
  'Solar': [
    'solar panel', 'solar power', 'pv system', 'solar installation',
    'renewable energy', 'solar battery', 'inverter', 'solar energy',
    'photovoltaic', 'green energy'
  ],
  'HVAC': [
    'hvac', 'air condition', 'heating', 'cooling', 'ducted', 'split system',
    'ventilation', 'climate control', 'air con', 'refrigeration', 'chiller'
  ],
  'Painting': [
    'paint', 'painter', 'interior paint', 'exterior paint', 'wall paint',
    'house paint', 'commercial paint', 'spray paint', 'brush', 'roller'
  ],
  'Plastering': [
    'plaster', 'gyprock', 'drywall', 'render', 'skim coat', 'cornice',
    'ceiling', 'wall finish', 'plasterer', 'sheeting'
  ],
  'Tiling': [
    'tile', 'tiler', 'floor tile', 'wall tile', 'bathroom tile', 'kitchen tile',
    'ceramic', 'porcelain', 'mosaic', 'grout', 'waterproof'
  ],
  'Concreting': [
    'concrete', 'slab', 'driveway', 'footpath', 'foundation', 'pour',
    'cement', 'formwork', 'reinforcement', 'aggregate', 'screed'
  ],
  'Allied Health': [
    'physiotherapy', 'occupational therapy', 'speech therapy', 'podiatry',
    'allied health', 'rehabilitation', 'therapy', 'health service',
    'medical', 'healthcare', 'clinical'
  ],
  'NDIS': [
    'ndis', 'disability', 'support worker', 'participant', 'plan management',
    'coordination', 'disability service', 'registered provider', 'support service'
  ]
};

// Map various industry inputs to valid types
export function mapToValidIndustryType(input: string | string[]): string[] {
  const inputs = Array.isArray(input) ? input : [input];
  const mappedIndustries = new Set<string>();
  
  inputs.forEach(industry => {
    const industryLower = industry.toLowerCase().trim();
    
    // Check if it's already a valid type
    if (VALID_INDUSTRY_TYPES.includes(industry as ValidIndustryType)) {
      mappedIndustries.add(industry);
      return;
    }
    
    // Check against keywords for each industry
    let matched = false;
    for (const [validIndustry, keywords] of Object.entries(INDUSTRY_KEYWORDS)) {
      if (keywords.some(keyword => industryLower.includes(keyword))) {
        mappedIndustries.add(validIndustry);
        matched = true;
        break; // Stop at first match for this input
      }
    }
    
    // Special handling for construction/building
    if (!matched) {
      if (industryLower.includes('construct') || industryLower.includes('build')) {
        if (industryLower.includes('commercial')) {
          mappedIndustries.add('Building - Commercial');
        } else {
          mappedIndustries.add('Building - Residential');
        }
        matched = true;
      }
    }
    
    // If no match found, add 'Other'
    if (!matched && mappedIndustries.size === 0) {
      mappedIndustries.add('Other');
    }
  });
  
  return Array.from(mappedIndustries);
}

// Get suggested industry based on company name
export function getIndustryFromCompanyName(companyName: string): string | null {
  const nameLower = companyName.toLowerCase();
  
  for (const [industry, keywords] of Object.entries(INDUSTRY_KEYWORDS)) {
    if (keywords.some(keyword => nameLower.includes(keyword))) {
      return industry;
    }
  }
  
  // Check for common suffixes
  if (nameLower.includes('plumbing')) return 'Plumbing';
  if (nameLower.includes('electrical')) return 'Electrical';
  if (nameLower.includes('roofing')) return 'Roofer';
  if (nameLower.includes('solar')) return 'Solar';
  if (nameLower.includes('painting')) return 'Painting';
  if (nameLower.includes('tiling')) return 'Tiling';
  if (nameLower.includes('concrete')) return 'Concreting';
  if (nameLower.includes('hvac') || nameLower.includes('air con')) return 'HVAC';
  
  return null;
}

// Industry templates for AI suggestions
export const INDUSTRY_TEMPLATES = {
  'Plumbing': {
    suggestedClientTypes: ['Residential homeowners', 'Commercial properties', 'Property managers', 'Real estate agents'],
    suggestedValues: ['Quality workmanship', 'Reliable service', '24/7 availability', 'Fair pricing'],
    suggestedTools: ['ServiceM8', 'Xero', 'QuickBooks', 'AroFlo', 'simPRO']
  },
  'Electrical': {
    suggestedClientTypes: ['Residential homeowners', 'Commercial businesses', 'Builders', 'Property managers'],
    suggestedValues: ['Safety first', 'Licensed and insured', 'Quality work', 'On-time service'],
    suggestedTools: ['simPRO', 'ServiceM8', 'Xero', 'QuickBooks', 'Fergus']
  },
  'Building - Residential': {
    suggestedClientTypes: ['Homeowners', 'First home buyers', 'Property investors', 'Developers'],
    suggestedValues: ['Quality construction', 'On-time delivery', 'Transparent communication', 'Value for money'],
    suggestedTools: ['Buildertrend', 'CoConstruct', 'Procore', 'MYOB', 'Xero']
  },
  'Building - Commercial': {
    suggestedClientTypes: ['Commercial developers', 'Business owners', 'Government', 'Property investors'],
    suggestedValues: ['Project management excellence', 'Safety compliance', 'Quality assurance', 'Timeline adherence'],
    suggestedTools: ['Procore', 'Buildertrend', 'PlanGrid', 'Autodesk', 'SAP']
  },
  'HVAC': {
    suggestedClientTypes: ['Residential customers', 'Commercial buildings', 'Property managers', 'Facilities managers'],
    suggestedValues: ['Energy efficiency', 'Reliable service', 'Expert technicians', 'Preventive maintenance'],
    suggestedTools: ['ServiceTitan', 'FieldEdge', 'ServiceM8', 'QuickBooks', 'Housecall Pro']
  },
  'Allied Health': {
    suggestedClientTypes: ['Private patients', 'NDIS participants', 'WorkCover clients', 'Medicare patients'],
    suggestedValues: ['Patient-centered care', 'Evidence-based practice', 'Professional excellence', 'Compassionate service'],
    suggestedTools: ['Cliniko', 'Halaxy', 'Power Diary', 'SimplePractice', 'Xero']
  },
  'NDIS': {
    suggestedClientTypes: ['NDIS participants', 'Plan managers', 'Support coordinators', 'Families and carers'],
    suggestedValues: ['Person-centered support', 'Choice and control', 'Quality service', 'Community inclusion'],
    suggestedTools: ['SupportAbility', 'Lumary', 'ShiftCare', 'CareMaster', 'MYOB']
  }
};

// Get industry template or default
export function getIndustryTemplate(industry: string) {
  return INDUSTRY_TEMPLATES[industry as keyof typeof INDUSTRY_TEMPLATES] || {
    suggestedClientTypes: ['Small businesses', 'Residential clients', 'Commercial clients'],
    suggestedValues: ['Quality service', 'Customer satisfaction', 'Professional excellence'],
    suggestedTools: ['Microsoft Office', 'QuickBooks', 'Google Workspace']
  };
}