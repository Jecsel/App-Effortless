// Predefined industry types for TradieVA shared analysis workflow
export const INDUSTRY_TYPES = [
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
  'Landscaping',
  'Carpentry',
  'Flooring',
  'Glazing',
  'Insulation',
  'Scaffolding',
  'Demolition',
  'Pest Control',
  'Pool Construction',
  'Fencing',
  'Security Systems',
  'Fire Protection',
  'Other'
] as const;

export type IndustryType = typeof INDUSTRY_TYPES[number];

// Industry hierarchy for better categorization
export const INDUSTRY_CATEGORIES = {
  'Construction & Building': [
    'Building - Residential',
    'Building - Commercial',
    'Carpentry',
    'Scaffolding',
    'Demolition'
  ],
  'Trade Services': [
    'Plumbing',
    'Electrical',
    'HVAC',
    'Roofer',
    'Solar'
  ],
  'Finishing Trades': [
    'Plastering',
    'Painting',
    'Tiling',
    'Flooring',
    'Glazing',
    'Insulation'
  ],
  'External Works': [
    'Concreting',
    'Landscaping',
    'Pool Construction',
    'Fencing'
  ],
  'Specialized Services': [
    'Security Systems',
    'Fire Protection',
    'Pest Control'
  ],
  'Health Services': [
    'Allied Health',
    'NDIS'
  ]
} as const;

// Industry matching keywords for AI analysis
export const INDUSTRY_KEYWORDS = {
  'Building - Residential': [
    'home builder', 'house construction', 'residential building', 'home renovation',
    'house extension', 'new home', 'custom home', 'residential construction'
  ],
  'Building - Commercial': [
    'commercial building', 'office construction', 'retail building', 'warehouse construction',
    'commercial renovation', 'shopfit', 'commercial property'
  ],
  'Plumbing': [
    'plumber', 'pipes', 'water systems', 'drainage', 'gas fitting', 'bathroom renovation',
    'hot water', 'blocked drains', 'leak repair'
  ],
  'Roofer': [
    'roofing', 'roof repair', 'roof replacement', 'gutters', 'roof restoration',
    'metal roofing', 'tile roof', 'roof maintenance'
  ],
  'Solar': [
    'solar panels', 'solar power', 'solar installation', 'renewable energy',
    'solar system', 'photovoltaic', 'solar battery'
  ],
  'Electrical': [
    'electrician', 'electrical work', 'wiring', 'power points', 'electrical installation',
    'lighting', 'electrical repair', 'electrical safety'
  ],
  'Plastering': [
    'plasterer', 'wall plastering', 'ceiling repair', 'rendering', 'drywall',
    'plaster repair', 'internal plastering'
  ],
  'Painting': [
    'painter', 'house painting', 'commercial painting', 'interior painting',
    'exterior painting', 'spray painting', 'decorating'
  ],
  'Tiling': [
    'tiler', 'bathroom tiling', 'kitchen tiling', 'floor tiles', 'wall tiles',
    'tile installation', 'tile repair'
  ],
  'Concreting': [
    'concretor', 'concrete slabs', 'driveways', 'concrete pumping', 'exposed aggregate',
    'concrete repair', 'footings', 'concrete cutting'
  ],
  'Allied Health': [
    'physiotherapy', 'occupational therapy', 'speech therapy', 'psychology',
    'dietitian', 'podiatry', 'exercise physiology', 'health services'
  ],
  'NDIS': [
    'disability services', 'NDIS provider', 'support coordination', 'disability support',
    'plan management', 'community participation', 'personal care'
  ],
  'HVAC': [
    'air conditioning', 'heating', 'ventilation', 'ducted heating', 'split system',
    'evaporative cooling', 'refrigeration', 'climate control'
  ],
  'Landscaping': [
    'landscaper', 'garden design', 'lawn maintenance', 'irrigation', 'retaining walls',
    'outdoor areas', 'garden maintenance', 'turf laying'
  ],
  'Carpentry': [
    'carpenter', 'timber work', 'framing', 'decking', 'pergolas', 'cabinet making',
    'joinery', 'wood construction'
  ],
  'Flooring': [
    'flooring specialist', 'timber flooring', 'carpet installation', 'vinyl flooring',
    'floor polishing', 'floor sanding', 'laminate flooring'
  ],
  'Glazing': [
    'glazier', 'glass installation', 'window replacement', 'glass repair',
    'shower screens', 'mirrors', 'splashbacks'
  ],
  'Insulation': [
    'insulation installer', 'thermal insulation', 'acoustic insulation', 'ceiling batts',
    'wall insulation', 'underfloor insulation'
  ],
  'Scaffolding': [
    'scaffolder', 'scaffold hire', 'access equipment', 'temporary structures',
    'scaffold erection', 'mobile scaffolding'
  ],
  'Demolition': [
    'demolition contractor', 'site clearing', 'asbestos removal', 'excavation',
    'structural demolition', 'strip out'
  ],
  'Pest Control': [
    'pest controller', 'termite treatment', 'rodent control', 'insect control',
    'pest inspection', 'fumigation'
  ],
  'Pool Construction': [
    'pool builder', 'swimming pool', 'spa installation', 'pool renovation',
    'pool maintenance', 'pool equipment'
  ],
  'Fencing': [
    'fencing contractor', 'fence installation', 'colorbond fencing', 'timber fencing',
    'pool fencing', 'security fencing'
  ],
  'Security Systems': [
    'security installer', 'alarm systems', 'CCTV installation', 'access control',
    'security cameras', 'monitoring systems'
  ],
  'Fire Protection': [
    'fire protection', 'fire sprinklers', 'fire alarms', 'fire extinguishers',
    'fire safety', 'smoke detectors'
  ]
} as const;

// Industry detection confidence levels
export const CONFIDENCE_LEVELS = {
  HIGH: 0.8,      // 80%+ confidence
  MEDIUM: 0.6,    // 60-79% confidence
  LOW: 0.4,       // 40-59% confidence
  UNCERTAIN: 0.2  // Below 40% confidence
} as const;

// Structure for industry analysis metadata
export interface IndustryAnalysisMetadata {
  detectedIndustry: IndustryType;
  confidence: number;
  sources: Array<{
    type: 'transcript' | 'website' | 'business_description' | 'custom_input';
    evidence: string[];
    weight: number;
  }>;
  fallbackAnalysis?: {
    websiteIndustry?: string;
    suggestedCategory?: string;
  };
  customIndustry?: {
    value: string;
    mappedTo: IndustryType;
    reason: string;
  };
  timestamp: string;
  aiModel?: string;
  analysisPrompt?: string;
}