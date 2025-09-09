// Business Challenges Constants - Common business challenges organized by category
export interface ChallengeDefinition {
  value: string;
  label: string;
  description?: string;
  category: string;
  industries?: string[];
  severity?: 'low' | 'medium' | 'high';
}

export const CHALLENGE_CATEGORIES = {
  OPERATIONAL: 'Operational Challenges',
  FINANCIAL: 'Financial Challenges',
  CUSTOMER: 'Customer & Sales',
  STAFFING: 'Staffing & Team',
  TECHNOLOGY: 'Technology & Systems',
  COMPLIANCE: 'Compliance & Regulation',
  GROWTH: 'Growth & Scaling',
  SEASONAL: 'Seasonal & Market'
} as const;

export const BUSINESS_CHALLENGES: ChallengeDefinition[] = [
  // Operational Challenges
  {
    value: 'scheduling-conflicts',
    label: 'Scheduling Conflicts',
    description: 'Managing multiple job schedules and appointments',
    category: CHALLENGE_CATEGORIES.OPERATIONAL,
    severity: 'medium'
  },
  {
    value: 'job-tracking',
    label: 'Job Tracking',
    description: 'Keeping track of job status and progress',
    category: CHALLENGE_CATEGORIES.OPERATIONAL,
    severity: 'medium'
  },
  {
    value: 'inventory-management',
    label: 'Inventory Management',
    description: 'Managing parts and supplies efficiently',
    category: CHALLENGE_CATEGORIES.OPERATIONAL,
    severity: 'medium'
  },
  {
    value: 'emergency-calls',
    label: 'Emergency Call Management',
    description: 'Handling after-hours and emergency service calls',
    category: CHALLENGE_CATEGORIES.OPERATIONAL,
    industries: ['HVAC', 'Air Conditioning & Heating', 'Plumbing', 'Electrical'],
    severity: 'high'
  },
  {
    value: 'route-optimization',
    label: 'Route Optimization',
    description: 'Inefficient travel between job sites',
    category: CHALLENGE_CATEGORIES.OPERATIONAL,
    severity: 'low'
  },
  {
    value: 'quality-control',
    label: 'Quality Control',
    description: 'Maintaining consistent service quality',
    category: CHALLENGE_CATEGORIES.OPERATIONAL,
    severity: 'high'
  },
  {
    value: 'time-management',
    label: 'Time Management',
    description: 'Managing time effectively across tasks',
    category: CHALLENGE_CATEGORIES.OPERATIONAL,
    severity: 'medium'
  },
  
  // Financial Challenges
  {
    value: 'cash-flow',
    label: 'Cash Flow Management',
    description: 'Managing irregular payment cycles',
    category: CHALLENGE_CATEGORIES.FINANCIAL,
    severity: 'high'
  },
  {
    value: 'pricing-strategy',
    label: 'Pricing Strategy',
    description: 'Setting competitive yet profitable prices',
    category: CHALLENGE_CATEGORIES.FINANCIAL,
    severity: 'medium'
  },
  {
    value: 'late-payments',
    label: 'Late Payments',
    description: 'Collecting payments from customers',
    category: CHALLENGE_CATEGORIES.FINANCIAL,
    severity: 'high'
  },
  {
    value: 'quoting-accuracy',
    label: 'Quoting Accuracy',
    description: 'Providing accurate quotes quickly',
    category: CHALLENGE_CATEGORIES.FINANCIAL,
    severity: 'medium'
  },
  {
    value: 'invoice-management',
    label: 'Invoice Management',
    description: 'Creating and tracking invoices',
    category: CHALLENGE_CATEGORIES.FINANCIAL,
    severity: 'low'
  },
  {
    value: 'expense-tracking',
    label: 'Expense Tracking',
    description: 'Tracking business expenses accurately',
    category: CHALLENGE_CATEGORIES.FINANCIAL,
    severity: 'medium'
  },
  {
    value: 'profit-margins',
    label: 'Profit Margins',
    description: 'Maintaining healthy profit margins',
    category: CHALLENGE_CATEGORIES.FINANCIAL,
    severity: 'high'
  },
  
  // Customer & Sales
  {
    value: 'lead-generation',
    label: 'Lead Generation',
    description: 'Finding new customers consistently',
    category: CHALLENGE_CATEGORIES.CUSTOMER,
    severity: 'high'
  },
  {
    value: 'customer-retention',
    label: 'Customer Retention',
    description: 'Keeping existing customers happy',
    category: CHALLENGE_CATEGORIES.CUSTOMER,
    severity: 'medium'
  },
  {
    value: 'online-reviews',
    label: 'Online Reviews',
    description: 'Managing online reputation',
    category: CHALLENGE_CATEGORIES.CUSTOMER,
    severity: 'medium'
  },
  {
    value: 'customer-communication',
    label: 'Customer Communication',
    description: 'Keeping customers informed',
    category: CHALLENGE_CATEGORIES.CUSTOMER,
    severity: 'medium'
  },
  {
    value: 'competition',
    label: 'Competition',
    description: 'Standing out from competitors',
    category: CHALLENGE_CATEGORIES.CUSTOMER,
    severity: 'high'
  },
  {
    value: 'marketing-effectiveness',
    label: 'Marketing Effectiveness',
    description: 'Getting results from marketing efforts',
    category: CHALLENGE_CATEGORIES.CUSTOMER,
    severity: 'medium'
  },
  {
    value: 'sales-conversion',
    label: 'Sales Conversion',
    description: 'Converting quotes to jobs',
    category: CHALLENGE_CATEGORIES.CUSTOMER,
    severity: 'high'
  },
  
  // Staffing & Team
  {
    value: 'finding-skilled-workers',
    label: 'Finding Skilled Workers',
    description: 'Recruiting qualified technicians',
    category: CHALLENGE_CATEGORIES.STAFFING,
    severity: 'high'
  },
  {
    value: 'employee-retention',
    label: 'Employee Retention',
    description: 'Keeping good employees',
    category: CHALLENGE_CATEGORIES.STAFFING,
    severity: 'high'
  },
  {
    value: 'training-development',
    label: 'Training & Development',
    description: 'Training new staff effectively',
    category: CHALLENGE_CATEGORIES.STAFFING,
    severity: 'medium'
  },
  {
    value: 'team-communication',
    label: 'Team Communication',
    description: 'Coordinating between office and field',
    category: CHALLENGE_CATEGORIES.STAFFING,
    severity: 'medium'
  },
  {
    value: 'workload-distribution',
    label: 'Workload Distribution',
    description: 'Balancing work across team members',
    category: CHALLENGE_CATEGORIES.STAFFING,
    severity: 'medium'
  },
  {
    value: 'performance-management',
    label: 'Performance Management',
    description: 'Managing team performance',
    category: CHALLENGE_CATEGORIES.STAFFING,
    severity: 'medium'
  },
  
  // Technology & Systems
  {
    value: 'outdated-systems',
    label: 'Outdated Systems',
    description: 'Using paper or spreadsheets',
    category: CHALLENGE_CATEGORIES.TECHNOLOGY,
    severity: 'medium'
  },
  {
    value: 'software-integration',
    label: 'Software Integration',
    description: 'Getting different systems to work together',
    category: CHALLENGE_CATEGORIES.TECHNOLOGY,
    severity: 'medium'
  },
  {
    value: 'data-management',
    label: 'Data Management',
    description: 'Managing customer and job data',
    category: CHALLENGE_CATEGORIES.TECHNOLOGY,
    severity: 'low'
  },
  {
    value: 'digital-adoption',
    label: 'Digital Adoption',
    description: 'Getting team to use new technology',
    category: CHALLENGE_CATEGORIES.TECHNOLOGY,
    severity: 'medium'
  },
  {
    value: 'automation-gaps',
    label: 'Automation Gaps',
    description: 'Manual processes that could be automated',
    category: CHALLENGE_CATEGORIES.TECHNOLOGY,
    severity: 'low'
  },
  
  // Compliance & Regulation
  {
    value: 'licensing-compliance',
    label: 'Licensing & Compliance',
    description: 'Maintaining licenses and certifications',
    category: CHALLENGE_CATEGORIES.COMPLIANCE,
    severity: 'high'
  },
  {
    value: 'safety-regulations',
    label: 'Safety Regulations',
    description: 'Meeting safety requirements',
    category: CHALLENGE_CATEGORIES.COMPLIANCE,
    severity: 'high'
  },
  {
    value: 'insurance-requirements',
    label: 'Insurance Requirements',
    description: 'Managing insurance and liability',
    category: CHALLENGE_CATEGORIES.COMPLIANCE,
    severity: 'medium'
  },
  {
    value: 'warranty-management',
    label: 'Warranty Management',
    description: 'Tracking and managing warranties',
    category: CHALLENGE_CATEGORIES.COMPLIANCE,
    severity: 'low'
  },
  {
    value: 'environmental-compliance',
    label: 'Environmental Compliance',
    description: 'Meeting environmental regulations',
    category: CHALLENGE_CATEGORIES.COMPLIANCE,
    industries: ['HVAC', 'Air Conditioning & Heating'],
    severity: 'medium'
  },
  
  // Growth & Scaling
  {
    value: 'business-growth',
    label: 'Business Growth',
    description: 'Growing the business sustainably',
    category: CHALLENGE_CATEGORIES.GROWTH,
    severity: 'high'
  },
  {
    value: 'service-expansion',
    label: 'Service Expansion',
    description: 'Adding new service offerings',
    category: CHALLENGE_CATEGORIES.GROWTH,
    severity: 'medium'
  },
  {
    value: 'geographic-expansion',
    label: 'Geographic Expansion',
    description: 'Expanding to new areas',
    category: CHALLENGE_CATEGORIES.GROWTH,
    severity: 'medium'
  },
  {
    value: 'capacity-constraints',
    label: 'Capacity Constraints',
    description: 'Limited capacity for growth',
    category: CHALLENGE_CATEGORIES.GROWTH,
    severity: 'high'
  },
  {
    value: 'delegation-difficulty',
    label: 'Delegation Difficulty',
    description: 'Struggling to delegate tasks',
    category: CHALLENGE_CATEGORIES.GROWTH,
    severity: 'medium'
  },
  
  // Seasonal & Market
  {
    value: 'seasonal-demand',
    label: 'Seasonal Demand Fluctuations',
    description: 'Managing busy and slow seasons',
    category: CHALLENGE_CATEGORIES.SEASONAL,
    industries: ['HVAC', 'Air Conditioning & Heating', 'Landscaping'],
    severity: 'high'
  },
  {
    value: 'supply-chain',
    label: 'Supply Chain Issues',
    description: 'Parts availability and pricing',
    category: CHALLENGE_CATEGORIES.SEASONAL,
    severity: 'medium'
  },
  {
    value: 'economic-uncertainty',
    label: 'Economic Uncertainty',
    description: 'Dealing with economic changes',
    category: CHALLENGE_CATEGORIES.SEASONAL,
    severity: 'medium'
  },
  {
    value: 'weather-dependency',
    label: 'Weather Dependency',
    description: 'Work affected by weather conditions',
    category: CHALLENGE_CATEGORIES.SEASONAL,
    industries: ['Construction', 'Roofing', 'Landscaping'],
    severity: 'medium'
  }
];

// Helper functions
export function getChallengesByCategory(category: string): ChallengeDefinition[] {
  return BUSINESS_CHALLENGES.filter(challenge => challenge.category === category);
}

export function getChallengesForIndustry(industry: string): ChallengeDefinition[] {
  // Filter challenges relevant to the industry
  const industryLower = industry.toLowerCase();
  
  return BUSINESS_CHALLENGES.filter(challenge => {
    // If challenge has specific industries, check if it matches
    if (challenge.industries && challenge.industries.length > 0) {
      return challenge.industries.some(ind => 
        industryLower.includes(ind.toLowerCase()) || 
        ind.toLowerCase().includes(industryLower)
      );
    }
    // If no specific industries, it's available for all
    return true;
  });
}

export function getChallengesBySeverity(severity: 'low' | 'medium' | 'high'): ChallengeDefinition[] {
  return BUSINESS_CHALLENGES.filter(challenge => challenge.severity === severity);
}