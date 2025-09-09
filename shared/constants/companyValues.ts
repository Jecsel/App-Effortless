// Company Values Constants - Common business values organized by category
export interface CompanyValueDefinition {
  value: string;
  label: string;
  description?: string;
  category: string;
  industries?: string[];
}

export const VALUE_CATEGORIES = {
  CUSTOMER: 'Customer Focus',
  QUALITY: 'Quality & Excellence',
  PEOPLE: 'People & Culture',
  INTEGRITY: 'Ethics & Integrity',
  INNOVATION: 'Innovation & Growth',
  COMMUNITY: 'Community & Environment',
  OPERATIONAL: 'Operational Excellence'
} as const;

export const COMPANY_VALUES: CompanyValueDefinition[] = [
  // Customer Focus
  {
    value: 'customer-satisfaction',
    label: 'Customer Satisfaction',
    description: 'Putting customer needs first',
    category: VALUE_CATEGORIES.CUSTOMER
  },
  {
    value: 'customer-service-excellence',
    label: 'Service Excellence',
    description: 'Delivering exceptional service every time',
    category: VALUE_CATEGORIES.CUSTOMER
  },
  {
    value: 'responsiveness',
    label: 'Responsiveness',
    description: 'Quick response to customer needs',
    category: VALUE_CATEGORIES.CUSTOMER
  },
  {
    value: 'reliability',
    label: 'Reliability',
    description: 'Consistent and dependable service',
    category: VALUE_CATEGORIES.CUSTOMER
  },
  {
    value: 'communication',
    label: 'Clear Communication',
    description: 'Open and transparent communication',
    category: VALUE_CATEGORIES.CUSTOMER
  },
  
  // Quality & Excellence
  {
    value: 'quality-workmanship',
    label: 'Quality Workmanship',
    description: 'High standards in all work',
    category: VALUE_CATEGORIES.QUALITY
  },
  {
    value: 'attention-to-detail',
    label: 'Attention to Detail',
    description: 'Precision and thoroughness',
    category: VALUE_CATEGORIES.QUALITY
  },
  {
    value: 'continuous-improvement',
    label: 'Continuous Improvement',
    description: 'Always seeking to improve',
    category: VALUE_CATEGORIES.QUALITY
  },
  {
    value: 'professionalism',
    label: 'Professionalism',
    description: 'Professional conduct and appearance',
    category: VALUE_CATEGORIES.QUALITY
  },
  {
    value: 'expertise',
    label: 'Technical Expertise',
    description: 'Deep knowledge and skill',
    category: VALUE_CATEGORIES.QUALITY
  },
  
  // People & Culture
  {
    value: 'teamwork',
    label: 'Teamwork',
    description: 'Working together effectively',
    category: VALUE_CATEGORIES.PEOPLE
  },
  {
    value: 'respect',
    label: 'Respect',
    description: 'Treating everyone with dignity',
    category: VALUE_CATEGORIES.PEOPLE
  },
  {
    value: 'safety-first',
    label: 'Safety First',
    description: 'Prioritizing safety above all',
    category: VALUE_CATEGORIES.PEOPLE
  },
  {
    value: 'work-life-balance',
    label: 'Work-Life Balance',
    description: 'Supporting employee wellbeing',
    category: VALUE_CATEGORIES.PEOPLE
  },
  {
    value: 'diversity-inclusion',
    label: 'Diversity & Inclusion',
    description: 'Embracing diverse perspectives',
    category: VALUE_CATEGORIES.PEOPLE
  },
  {
    value: 'employee-development',
    label: 'Employee Development',
    description: 'Investing in team growth',
    category: VALUE_CATEGORIES.PEOPLE
  },
  
  // Ethics & Integrity
  {
    value: 'integrity',
    label: 'Integrity',
    description: 'Doing the right thing always',
    category: VALUE_CATEGORIES.INTEGRITY
  },
  {
    value: 'honesty',
    label: 'Honesty',
    description: 'Truthful and transparent',
    category: VALUE_CATEGORIES.INTEGRITY
  },
  {
    value: 'accountability',
    label: 'Accountability',
    description: 'Taking responsibility for actions',
    category: VALUE_CATEGORIES.INTEGRITY
  },
  {
    value: 'transparency',
    label: 'Transparency',
    description: 'Open and clear in all dealings',
    category: VALUE_CATEGORIES.INTEGRITY
  },
  {
    value: 'trust',
    label: 'Trust',
    description: 'Building lasting trust',
    category: VALUE_CATEGORIES.INTEGRITY
  },
  {
    value: 'fairness',
    label: 'Fairness',
    description: 'Fair treatment for all',
    category: VALUE_CATEGORIES.INTEGRITY
  },
  
  // Innovation & Growth
  {
    value: 'innovation',
    label: 'Innovation',
    description: 'Embracing new ideas and methods',
    category: VALUE_CATEGORIES.INNOVATION
  },
  {
    value: 'adaptability',
    label: 'Adaptability',
    description: 'Flexible and responsive to change',
    category: VALUE_CATEGORIES.INNOVATION
  },
  {
    value: 'learning-culture',
    label: 'Learning Culture',
    description: 'Commitment to continuous learning',
    category: VALUE_CATEGORIES.INNOVATION
  },
  {
    value: 'growth-mindset',
    label: 'Growth Mindset',
    description: 'Always seeking to grow',
    category: VALUE_CATEGORIES.INNOVATION
  },
  {
    value: 'problem-solving',
    label: 'Problem Solving',
    description: 'Creative solutions to challenges',
    category: VALUE_CATEGORIES.INNOVATION
  },
  
  // Community & Environment
  {
    value: 'community-involvement',
    label: 'Community Involvement',
    description: 'Active in local community',
    category: VALUE_CATEGORIES.COMMUNITY
  },
  {
    value: 'environmental-responsibility',
    label: 'Environmental Responsibility',
    description: 'Protecting the environment',
    category: VALUE_CATEGORIES.COMMUNITY
  },
  {
    value: 'sustainability',
    label: 'Sustainability',
    description: 'Sustainable business practices',
    category: VALUE_CATEGORIES.COMMUNITY
  },
  {
    value: 'local-business-support',
    label: 'Local Business Support',
    description: 'Supporting other local businesses',
    category: VALUE_CATEGORIES.COMMUNITY
  },
  {
    value: 'giving-back',
    label: 'Giving Back',
    description: 'Contributing to community causes',
    category: VALUE_CATEGORIES.COMMUNITY
  },
  
  // Operational Excellence
  {
    value: 'efficiency',
    label: 'Efficiency',
    description: 'Maximizing productivity',
    category: VALUE_CATEGORIES.OPERATIONAL
  },
  {
    value: 'punctuality',
    label: 'Punctuality',
    description: 'Always on time',
    category: VALUE_CATEGORIES.OPERATIONAL
  },
  {
    value: 'organization',
    label: 'Organization',
    description: 'Well-organized operations',
    category: VALUE_CATEGORIES.OPERATIONAL
  },
  {
    value: 'cleanliness',
    label: 'Cleanliness',
    description: 'Clean and tidy work practices',
    category: VALUE_CATEGORIES.OPERATIONAL
  },
  {
    value: 'value-for-money',
    label: 'Value for Money',
    description: 'Fair pricing and great value',
    category: VALUE_CATEGORIES.OPERATIONAL
  }
];

// Helper functions
export function getValuesByCategory(category: string): CompanyValueDefinition[] {
  return COMPANY_VALUES.filter(value => value.category === category);
}

export function getValuesForIndustry(industry: string): CompanyValueDefinition[] {
  // For HVAC and trades, emphasize certain values
  const tradeValues = [
    'safety-first',
    'quality-workmanship',
    'reliability',
    'customer-satisfaction',
    'professionalism',
    'punctuality',
    'cleanliness',
    'honesty',
    'value-for-money'
  ];
  
  if (industry.toLowerCase().includes('hvac') || 
      industry.toLowerCase().includes('air conditioning') ||
      industry.toLowerCase().includes('plumb') ||
      industry.toLowerCase().includes('electric')) {
    return COMPANY_VALUES.filter(v => tradeValues.includes(v.value));
  }
  
  // Return all values for other industries
  return COMPANY_VALUES;
}