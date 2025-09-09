// Industry-specific client type definitions
export interface ClientTypeDefinition {
  value: string;
  label: string;
  description?: string;
  industries: string[];
}

// Define all available client types with their associated industries
export const CLIENT_TYPES: ClientTypeDefinition[] = [
  // Government & Public Sector
  {
    value: 'government-authorities',
    label: 'Government Authorities',
    description: 'Federal, state, or local government agencies',
    industries: ['Electrical Services', 'Plumbing Services', 'Construction', 'Engineering', 'IT Services']
  },
  {
    value: 'municipal-councils',
    label: 'Municipal Councils',
    description: 'City councils and local government bodies',
    industries: ['Electrical Services', 'Plumbing Services', 'Construction', 'Landscaping', 'Engineering']
  },
  {
    value: 'government-projects',
    label: 'Government Projects',
    description: 'Public infrastructure and government contracts',
    industries: ['Construction', 'Engineering', 'Electrical Services', 'Plumbing Services']
  },
  
  // Residential
  {
    value: 'residential-homeowners',
    label: 'Residential Homeowners',
    description: 'Individual homeowners and residential properties',
    industries: ['Electrical Services', 'Plumbing Services', 'HVAC', 'Air Conditioning & Heating', 'Landscaping', 'Cleaning Services', 'Pest Control']
  },
  {
    value: 'residential-customers',
    label: 'Residential Customers',
    description: 'Residential clients and households',
    industries: ['Plumbing Services', 'Electrical Services', 'HVAC', 'Air Conditioning & Heating', 'Cleaning Services']
  },
  {
    value: 'residential-developers',
    label: 'Residential Developers',
    description: 'Housing developers and residential builders',
    industries: ['Construction', 'Plumbing Services', 'Electrical Services', 'Architecture']
  },
  
  // Commercial
  {
    value: 'commercial-properties',
    label: 'Commercial Properties',
    description: 'Office buildings, retail spaces, commercial real estate',
    industries: ['Plumbing Services', 'Electrical Services', 'HVAC', 'Air Conditioning & Heating', 'Cleaning Services', 'Property Management']
  },
  {
    value: 'commercial-developers',
    label: 'Commercial Developers',
    description: 'Commercial real estate developers',
    industries: ['Construction', 'Architecture', 'Electrical Services', 'Engineering']
  },
  {
    value: 'commercial-clients',
    label: 'Commercial Clients',
    description: 'Business clients and commercial establishments',
    industries: ['Construction', 'IT Services', 'Marketing', 'Consulting']
  },
  {
    value: 'small-businesses',
    label: 'Small Businesses',
    description: 'Local businesses and SMEs',
    industries: ['IT Services', 'Marketing', 'Accounting', 'Consulting', 'Web Design']
  },
  {
    value: 'enterprise-clients',
    label: 'Enterprise Clients',
    description: 'Large corporations and enterprise organizations',
    industries: ['IT Services', 'Consulting', 'Software Development', 'Marketing']
  },
  
  // Industrial
  {
    value: 'industrial-facilities',
    label: 'Industrial Facilities',
    description: 'Factories, warehouses, manufacturing plants',
    industries: ['Electrical Services', 'Plumbing Services', 'HVAC', 'Air Conditioning & Heating', 'Engineering', 'Construction']
  },
  {
    value: 'manufacturing-companies',
    label: 'Manufacturing Companies',
    description: 'Manufacturing and production facilities',
    industries: ['Engineering', 'Electrical Services', 'Automation', 'Consulting']
  },
  
  // Real Estate
  {
    value: 'real-estate-developers',
    label: 'Real Estate Developers',
    description: 'Property developers and real estate companies',
    industries: ['Construction', 'Architecture', 'Plumbing Services', 'Electrical Services', 'Landscaping']
  },
  {
    value: 'property-managers',
    label: 'Property Managers',
    description: 'Property management companies and landlords',
    industries: ['Plumbing Services', 'Electrical Services', 'HVAC', 'Air Conditioning & Heating', 'Cleaning Services', 'Landscaping']
  },
  {
    value: 'real-estate-agents',
    label: 'Real Estate Agents',
    description: 'Realtors and real estate agencies',
    industries: ['Photography', 'Marketing', 'Home Staging', 'Inspection Services']
  },
  
  // HVAC & Air Conditioning
  {
    value: 'restaurants',
    label: 'Restaurants & Food Service',
    description: 'Restaurants, cafes, commercial kitchens',
    industries: ['HVAC', 'Air Conditioning & Heating', 'Refrigeration']
  },
  {
    value: 'retail-stores',
    label: 'Retail Stores',
    description: 'Shops, boutiques, shopping centers',
    industries: ['HVAC', 'Air Conditioning & Heating', 'Electrical Services']
  },
  {
    value: 'hotels-hospitality',
    label: 'Hotels & Hospitality',
    description: 'Hotels, motels, resorts, accommodation',
    industries: ['HVAC', 'Air Conditioning & Heating', 'Plumbing Services', 'Electrical Services']
  },
  {
    value: 'office-buildings',
    label: 'Office Buildings',
    description: 'Corporate offices, business centers',
    industries: ['HVAC', 'Air Conditioning & Heating', 'Property Management', 'Cleaning Services']
  },
  {
    value: 'data-centers',
    label: 'Data Centers',
    description: 'Server rooms, IT facilities requiring precise climate control',
    industries: ['HVAC', 'Air Conditioning & Heating', 'IT Services']
  },
  {
    value: 'warehouses',
    label: 'Warehouses & Storage',
    description: 'Storage facilities, distribution centers',
    industries: ['HVAC', 'Air Conditioning & Heating', 'Industrial Services']
  },
  {
    value: 'builders-contractors',
    label: 'Builders & General Contractors',
    description: 'Construction companies needing HVAC subcontractors',
    industries: ['HVAC', 'Air Conditioning & Heating', 'Construction', 'Electrical Services', 'Plumbing Services']
  },
  {
    value: 'schools-education',
    label: 'Schools & Education',
    description: 'Schools, universities, training facilities',
    industries: ['HVAC', 'Air Conditioning & Heating', 'Electrical Services', 'Maintenance Services']
  },
  {
    value: 'aged-care',
    label: 'Aged Care Facilities',
    description: 'Nursing homes, retirement villages',
    industries: ['HVAC', 'Air Conditioning & Heating', 'Healthcare', 'Maintenance Services']
  },
  
  // Healthcare
  {
    value: 'healthcare-facilities',
    label: 'Healthcare Facilities',
    description: 'Hospitals, clinics, medical centers',
    industries: ['IT Services', 'Electrical Services', 'HVAC', 'Air Conditioning & Heating', 'Cleaning Services', 'Construction']
  },
  {
    value: 'medical-practices',
    label: 'Medical Practices',
    description: 'Doctors, dentists, private practices',
    industries: ['IT Services', 'Marketing', 'Accounting', 'Cleaning Services']
  },
  
  // Education
  {
    value: 'educational-institutions',
    label: 'Educational Institutions',
    description: 'Schools, universities, training centers',
    industries: ['IT Services', 'Construction', 'Electrical Services', 'Landscaping', 'Cleaning Services']
  },
  
  // Hospitality
  {
    value: 'hotels-resorts',
    label: 'Hotels & Resorts',
    description: 'Hotels, resorts, hospitality venues',
    industries: ['Plumbing Services', 'Electrical Services', 'HVAC', 'Landscaping', 'Cleaning Services']
  },
  {
    value: 'restaurants-cafes',
    label: 'Restaurants & Cafes',
    description: 'Food service establishments',
    industries: ['Plumbing Services', 'Electrical Services', 'HVAC', 'Pest Control', 'Marketing']
  },
  
  // Retail
  {
    value: 'retail-stores',
    label: 'Retail Stores',
    description: 'Shops, boutiques, retail establishments',
    industries: ['Electrical Services', 'HVAC', 'Marketing', 'Web Design', 'Security Services']
  },
  {
    value: 'ecommerce-businesses',
    label: 'E-commerce Businesses',
    description: 'Online retailers and e-commerce companies',
    industries: ['Web Design', 'Marketing', 'IT Services', 'Photography']
  },
  
  // Construction Specific
  {
    value: 'general-contractors',
    label: 'General Contractors',
    description: 'Main contractors for construction projects',
    industries: ['Construction', 'Electrical Services', 'Plumbing Services', 'HVAC']
  },
  {
    value: 'subcontractors',
    label: 'Subcontractors',
    description: 'Specialized trade contractors',
    industries: ['Electrical Services', 'Plumbing Services', 'HVAC', 'Painting', 'Flooring']
  },
  {
    value: 'renovation-clients',
    label: 'Renovation Clients',
    description: 'Clients seeking renovation and remodeling',
    industries: ['Construction', 'Architecture', 'Interior Design', 'Electrical Services', 'Plumbing Services']
  },
  
  // Service Industry
  {
    value: 'insurance-companies',
    label: 'Insurance Companies',
    description: 'Insurance providers and adjusters',
    industries: ['Roofing', 'Construction', 'Restoration Services', 'Auto Repair']
  },
  {
    value: 'fleet-operators',
    label: 'Fleet Operators',
    description: 'Companies with vehicle fleets',
    industries: ['Auto Repair', 'Maintenance Services', 'Fuel Services']
  },
  
  // B2B Specific
  {
    value: 'startups',
    label: 'Startups',
    description: 'New and emerging businesses',
    industries: ['IT Services', 'Marketing', 'Consulting', 'Web Design', 'Software Development']
  },
  {
    value: 'nonprofits',
    label: 'Non-Profit Organizations',
    description: 'Charitable and non-profit organizations',
    industries: ['IT Services', 'Marketing', 'Accounting', 'Consulting', 'Event Planning']
  }
];

// Helper function to get client types for a specific industry
export function getClientTypesForIndustry(industryType: string | string[]): ClientTypeDefinition[] {
  const industries = Array.isArray(industryType) ? industryType : [industryType];
  
  if (industries.length === 0 || (industries.length === 1 && industries[0] === '')) {
    // Return common client types if no industry is selected
    return CLIENT_TYPES.filter(ct => 
      ct.industries.length > 3 // Types that apply to many industries
    );
  }
  
  // Filter client types that match any of the selected industries
  return CLIENT_TYPES.filter(clientType =>
    industries.some(industry =>
      clientType.industries.some(ctIndustry =>
        ctIndustry.toLowerCase().includes(industry.toLowerCase()) ||
        industry.toLowerCase().includes(ctIndustry.toLowerCase())
      )
    )
  );
}

// Get unique client type labels for validation
export function getAllClientTypeLabels(): string[] {
  return CLIENT_TYPES.map(ct => ct.label);
}

// Industry-specific default client types
export const INDUSTRY_DEFAULT_CLIENT_TYPES: Record<string, string[]> = {
  'Electrical Services': [
    'Government Authorities',
    'Municipal Councils',
    'Commercial Properties',
    'Residential Homeowners',
    'Industrial Facilities'
  ],
  'Plumbing Services': [
    'Residential Customers',
    'Commercial Properties',
    'Property Managers',
    'Real Estate Developers'
  ],
  'Construction': [
    'Residential Developers',
    'Commercial Developers',
    'Government Projects',
    'Renovation Clients'
  ],
  'HVAC': [
    'Residential Homeowners',
    'Commercial Properties',
    'Industrial Facilities',
    'Property Managers'
  ],
  'IT Services': [
    'Small Businesses',
    'Enterprise Clients',
    'Healthcare Facilities',
    'Educational Institutions'
  ],
  'Marketing': [
    'Small Businesses',
    'Startups',
    'E-commerce Businesses',
    'Medical Practices'
  ],
  'Landscaping': [
    'Residential Homeowners',
    'Commercial Properties',
    'Municipal Councils',
    'Property Managers'
  ],
  'Cleaning Services': [
    'Commercial Properties',
    'Healthcare Facilities',
    'Educational Institutions',
    'Property Managers'
  ]
};