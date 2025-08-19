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
  'Other'
] as const;

export type IndustryType = typeof INDUSTRY_TYPES[number];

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
  ]
} as const;