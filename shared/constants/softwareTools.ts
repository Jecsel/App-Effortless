// Software Tools Constants - Organized by Category
// Used for smart software tool selection in shared analysis workflow

export interface SoftwareTool {
  value: string;
  label: string;
  category: string;
  description?: string;
  popular?: boolean;
}

export type SoftwareCategory = typeof SOFTWARE_CATEGORIES[keyof typeof SOFTWARE_CATEGORIES];

export const SOFTWARE_CATEGORIES = {
  ACCOUNTING: 'Accounting & Finance',
  CRM: 'CRM & Sales',
  PROJECT_MANAGEMENT: 'Project Management',
  COMMUNICATION: 'Communication & Collaboration',
  MARKETING: 'Marketing & Social Media',
  DESIGN: 'Design & Creative',
  DEVELOPMENT: 'Development & IT',
  HR: 'HR & Payroll',
  ECOMMERCE: 'E-commerce & Payments',
  PRODUCTIVITY: 'Productivity & Office',
  FIELD_SERVICE: 'Field Service & Operations',
  INVENTORY: 'Inventory & Supply Chain',
  ANALYTICS: 'Analytics & Reporting',
  CONSTRUCTION: 'Construction & Trade',
  ESTIMATING: 'Estimating & Takeoff',
  SAFETY: 'Safety & Compliance',
  HEALTHCARE: 'Healthcare & Medical',
  LEGAL: 'Legal & Compliance'
} as const;

export const SOFTWARE_TOOLS: SoftwareTool[] = [
  // Accounting & Finance
  { value: 'QuickBooks', label: 'QuickBooks', category: SOFTWARE_CATEGORIES.ACCOUNTING, popular: true },
  { value: 'QuickBooks Online', label: 'QuickBooks Online', category: SOFTWARE_CATEGORIES.ACCOUNTING, popular: true },
  { value: 'Xero', label: 'Xero', category: SOFTWARE_CATEGORIES.ACCOUNTING, popular: true },
  { value: 'MYOB', label: 'MYOB', category: SOFTWARE_CATEGORIES.ACCOUNTING, popular: true },
  { value: 'FreshBooks', label: 'FreshBooks', category: SOFTWARE_CATEGORIES.ACCOUNTING },
  { value: 'Wave', label: 'Wave Accounting', category: SOFTWARE_CATEGORIES.ACCOUNTING },
  { value: 'Sage', label: 'Sage', category: SOFTWARE_CATEGORIES.ACCOUNTING },
  { value: 'Sage 300 CRE', label: 'Sage 300 CRE', category: SOFTWARE_CATEGORIES.ACCOUNTING },
  { value: 'Zoho Books', label: 'Zoho Books', category: SOFTWARE_CATEGORIES.ACCOUNTING },
  { value: 'Square Invoices', label: 'Square Invoices', category: SOFTWARE_CATEGORIES.ACCOUNTING },
  { value: 'Invoice2go', label: 'Invoice2go', category: SOFTWARE_CATEGORIES.ACCOUNTING },
  { value: 'PayPal', label: 'PayPal', category: SOFTWARE_CATEGORIES.ACCOUNTING },
  { value: 'Reckon', label: 'Reckon', category: SOFTWARE_CATEGORIES.ACCOUNTING },
  { value: 'WorkGuru.io', label: 'WorkGuru.io', category: SOFTWARE_CATEGORIES.ACCOUNTING },
  
  // CRM & Sales
  { value: 'Salesforce', label: 'Salesforce', category: SOFTWARE_CATEGORIES.CRM, popular: true },
  { value: 'HubSpot', label: 'HubSpot', category: SOFTWARE_CATEGORIES.CRM, popular: true },
  { value: 'Pipedrive', label: 'Pipedrive', category: SOFTWARE_CATEGORIES.CRM },
  { value: 'Zoho CRM', label: 'Zoho CRM', category: SOFTWARE_CATEGORIES.CRM },
  { value: 'Monday.com', label: 'Monday.com', category: SOFTWARE_CATEGORIES.CRM },
  { value: 'ActiveCampaign', label: 'ActiveCampaign', category: SOFTWARE_CATEGORIES.CRM },
  { value: 'Copper', label: 'Copper', category: SOFTWARE_CATEGORIES.CRM },
  { value: 'Insightly', label: 'Insightly', category: SOFTWARE_CATEGORIES.CRM },
  { value: 'GoHighLevel', label: 'GoHighLevel', category: SOFTWARE_CATEGORIES.CRM, popular: true },
  { value: 'Keap', label: 'Keap (Infusionsoft)', category: SOFTWARE_CATEGORIES.CRM },
  
  // Project Management
  { value: 'Trello', label: 'Trello', category: SOFTWARE_CATEGORIES.PROJECT_MANAGEMENT, popular: true },
  { value: 'Asana', label: 'Asana', category: SOFTWARE_CATEGORIES.PROJECT_MANAGEMENT, popular: true },
  { value: 'Jira', label: 'Jira', category: SOFTWARE_CATEGORIES.PROJECT_MANAGEMENT },
  { value: 'Basecamp', label: 'Basecamp', category: SOFTWARE_CATEGORIES.PROJECT_MANAGEMENT },
  { value: 'ClickUp', label: 'ClickUp', category: SOFTWARE_CATEGORIES.PROJECT_MANAGEMENT },
  { value: 'Notion', label: 'Notion', category: SOFTWARE_CATEGORIES.PROJECT_MANAGEMENT },
  { value: 'Wrike', label: 'Wrike', category: SOFTWARE_CATEGORIES.PROJECT_MANAGEMENT },
  { value: 'TeamWork', label: 'TeamWork', category: SOFTWARE_CATEGORIES.PROJECT_MANAGEMENT },
  { value: 'Microsoft Project', label: 'Microsoft Project', category: SOFTWARE_CATEGORIES.PROJECT_MANAGEMENT },
  { value: 'Smartsheet', label: 'Smartsheet', category: SOFTWARE_CATEGORIES.PROJECT_MANAGEMENT },
  
  // Communication & Collaboration
  { value: 'Slack', label: 'Slack', category: SOFTWARE_CATEGORIES.COMMUNICATION, popular: true },
  { value: 'Microsoft Teams', label: 'Microsoft Teams', category: SOFTWARE_CATEGORIES.COMMUNICATION, popular: true },
  { value: 'Zoom', label: 'Zoom', category: SOFTWARE_CATEGORIES.COMMUNICATION, popular: true },
  { value: 'Google Workspace', label: 'Google Workspace', category: SOFTWARE_CATEGORIES.COMMUNICATION, popular: true },
  { value: 'Microsoft 365', label: 'Microsoft 365', category: SOFTWARE_CATEGORIES.COMMUNICATION, popular: true },
  { value: 'Discord', label: 'Discord', category: SOFTWARE_CATEGORIES.COMMUNICATION },
  { value: 'WhatsApp', label: 'WhatsApp', category: SOFTWARE_CATEGORIES.COMMUNICATION },
  { value: 'WhatsApp Business', label: 'WhatsApp Business', category: SOFTWARE_CATEGORIES.COMMUNICATION },
  { value: 'Voxer', label: 'Voxer', category: SOFTWARE_CATEGORIES.COMMUNICATION },
  { value: 'Skype', label: 'Skype', category: SOFTWARE_CATEGORIES.COMMUNICATION },
  { value: 'GoToMeeting', label: 'GoToMeeting', category: SOFTWARE_CATEGORIES.COMMUNICATION },
  { value: 'RingCentral', label: 'RingCentral', category: SOFTWARE_CATEGORIES.COMMUNICATION },
  
  // Marketing & Social Media
  { value: 'Mailchimp', label: 'Mailchimp', category: SOFTWARE_CATEGORIES.MARKETING, popular: true },
  { value: 'Hootsuite', label: 'Hootsuite', category: SOFTWARE_CATEGORIES.MARKETING },
  { value: 'Buffer', label: 'Buffer', category: SOFTWARE_CATEGORIES.MARKETING },
  { value: 'Canva', label: 'Canva', category: SOFTWARE_CATEGORIES.MARKETING, popular: true },
  { value: 'Facebook Business', label: 'Facebook Business', category: SOFTWARE_CATEGORIES.MARKETING },
  { value: 'Instagram Business', label: 'Instagram Business', category: SOFTWARE_CATEGORIES.MARKETING },
  { value: 'LinkedIn Sales Navigator', label: 'LinkedIn Sales Navigator', category: SOFTWARE_CATEGORIES.MARKETING },
  { value: 'Google Ads', label: 'Google Ads', category: SOFTWARE_CATEGORIES.MARKETING },
  { value: 'SEMrush', label: 'SEMrush', category: SOFTWARE_CATEGORIES.MARKETING },
  { value: 'Constant Contact', label: 'Constant Contact', category: SOFTWARE_CATEGORIES.MARKETING },
  
  // Design & Creative - Drafting, Design & 3D Modelling
  { value: 'Adobe Creative Cloud', label: 'Adobe Creative Cloud', category: SOFTWARE_CATEGORIES.DESIGN, popular: true },
  { value: 'Figma', label: 'Figma', category: SOFTWARE_CATEGORIES.DESIGN },
  { value: 'Sketch', label: 'Sketch', category: SOFTWARE_CATEGORIES.DESIGN },
  { value: 'AutoCAD', label: 'AutoCAD', category: SOFTWARE_CATEGORIES.DESIGN, popular: true },
  { value: 'SketchUp', label: 'SketchUp', category: SOFTWARE_CATEGORIES.DESIGN, popular: true },
  { value: 'Revit', label: 'Revit', category: SOFTWARE_CATEGORIES.DESIGN },
  { value: 'Chief Architect', label: 'Chief Architect', category: SOFTWARE_CATEGORIES.DESIGN },
  { value: 'Archicad', label: 'Archicad', category: SOFTWARE_CATEGORIES.DESIGN },
  { value: 'SoftPlan', label: 'SoftPlan', category: SOFTWARE_CATEGORIES.DESIGN },
  { value: 'Cedreo', label: 'Cedreo', category: SOFTWARE_CATEGORIES.DESIGN },
  { value: 'Fusion 360', label: 'Fusion 360', category: SOFTWARE_CATEGORIES.DESIGN },
  { value: 'Rhino 3D', label: 'Rhino 3D', category: SOFTWARE_CATEGORIES.DESIGN },
  { value: 'Enscape', label: 'Enscape', category: SOFTWARE_CATEGORIES.DESIGN },
  { value: 'Lumion', label: 'Lumion', category: SOFTWARE_CATEGORIES.DESIGN },
  { value: 'Photoshop', label: 'Photoshop', category: SOFTWARE_CATEGORIES.DESIGN },
  { value: 'Illustrator', label: 'Illustrator', category: SOFTWARE_CATEGORIES.DESIGN },
  { value: 'InDesign', label: 'InDesign', category: SOFTWARE_CATEGORIES.DESIGN },
  { value: 'CorelDRAW', label: 'CorelDRAW', category: SOFTWARE_CATEGORIES.DESIGN },
  { value: 'Blender', label: 'Blender', category: SOFTWARE_CATEGORIES.DESIGN },
  
  // Field Service & Operations (Trade-specific)
  { value: 'ServiceTitan', label: 'ServiceTitan', category: SOFTWARE_CATEGORIES.FIELD_SERVICE, popular: true },
  { value: 'Jobber', label: 'Jobber', category: SOFTWARE_CATEGORIES.FIELD_SERVICE, popular: true },
  { value: 'Housecall Pro', label: 'Housecall Pro', category: SOFTWARE_CATEGORIES.FIELD_SERVICE },
  { value: 'ServiceM8', label: 'ServiceM8', category: SOFTWARE_CATEGORIES.FIELD_SERVICE },
  { value: 'Tradify', label: 'Tradify', category: SOFTWARE_CATEGORIES.FIELD_SERVICE },
  { value: 'simPRO', label: 'simPRO', category: SOFTWARE_CATEGORIES.FIELD_SERVICE },
  { value: 'AroFlo', label: 'AroFlo', category: SOFTWARE_CATEGORIES.FIELD_SERVICE },
  { value: 'Fergus', label: 'Fergus', category: SOFTWARE_CATEGORIES.FIELD_SERVICE },
  { value: 'mHelpDesk', label: 'mHelpDesk', category: SOFTWARE_CATEGORIES.FIELD_SERVICE },
  { value: 'FieldEdge', label: 'FieldEdge', category: SOFTWARE_CATEGORIES.FIELD_SERVICE },
  
  // Construction & Trade - Job Management & Project Management
  { value: 'Buildertrend', label: 'Buildertrend', category: SOFTWARE_CATEGORIES.CONSTRUCTION, popular: true },
  { value: 'Procore', label: 'Procore', category: SOFTWARE_CATEGORIES.CONSTRUCTION, popular: true },
  { value: 'CoConstruct', label: 'CoConstruct', category: SOFTWARE_CATEGORIES.CONSTRUCTION, popular: true },
  { value: 'Buildxact', label: 'Buildxact', category: SOFTWARE_CATEGORIES.CONSTRUCTION, popular: true },
  { value: 'BuildTools', label: 'BuildTools', category: SOFTWARE_CATEGORIES.CONSTRUCTION },
  { value: 'Knowify', label: 'Knowify', category: SOFTWARE_CATEGORIES.CONSTRUCTION },
  { value: 'UDA ConstructionOnline', label: 'UDA ConstructionOnline', category: SOFTWARE_CATEGORIES.CONSTRUCTION },
  { value: 'PlanGrid', label: 'PlanGrid', category: SOFTWARE_CATEGORIES.CONSTRUCTION },
  { value: 'Bluebeam', label: 'Bluebeam', category: SOFTWARE_CATEGORIES.CONSTRUCTION },
  { value: 'Bluebeam Revu', label: 'Bluebeam Revu', category: SOFTWARE_CATEGORIES.CONSTRUCTION },
  { value: 'Contractor Foreman', label: 'Contractor Foreman', category: SOFTWARE_CATEGORIES.CONSTRUCTION },
  { value: 'RedTeam', label: 'RedTeam', category: SOFTWARE_CATEGORIES.CONSTRUCTION },
  { value: 'Jonas Premier', label: 'Jonas Premier', category: SOFTWARE_CATEGORIES.CONSTRUCTION },
  { value: 'Jonas Construction', label: 'Jonas Construction', category: SOFTWARE_CATEGORIES.CONSTRUCTION },
  { value: 'ConstructEX', label: 'ConstructEX (Autodesk)', category: SOFTWARE_CATEGORIES.CONSTRUCTION },
  { value: 'Wunderbuild', label: 'Wunderbuild', category: SOFTWARE_CATEGORIES.CONSTRUCTION },
  { value: 'Buildern', label: 'Buildern', category: SOFTWARE_CATEGORIES.CONSTRUCTION },
  { value: 'Ascora', label: 'Ascora', category: SOFTWARE_CATEGORIES.CONSTRUCTION },
  { value: 'Jobman', label: 'Jobman', category: SOFTWARE_CATEGORIES.CONSTRUCTION },
  { value: 'Trabr', label: 'Trabr', category: SOFTWARE_CATEGORIES.CONSTRUCTION },
  { value: 'CMiC', label: 'CMiC', category: SOFTWARE_CATEGORIES.CONSTRUCTION },
  { value: 'Projectmates', label: 'Projectmates', category: SOFTWARE_CATEGORIES.CONSTRUCTION },
  { value: 'Planyard', label: 'Planyard', category: SOFTWARE_CATEGORIES.CONSTRUCTION },
  { value: 'BuildPass', label: 'BuildPass', category: SOFTWARE_CATEGORIES.CONSTRUCTION },
  { value: 'Dashpivot', label: 'Dashpivot by Sitemate', category: SOFTWARE_CATEGORIES.CONSTRUCTION },
  { value: 'STACK', label: 'STACK', category: SOFTWARE_CATEGORIES.CONSTRUCTION },
  
  // Estimating & Takeoff Tools
  { value: 'Cubit', label: 'Cubit', category: SOFTWARE_CATEGORIES.ESTIMATING },
  { value: 'ProEst', label: 'ProEst', category: SOFTWARE_CATEGORIES.ESTIMATING },
  { value: 'PlanSwift', label: 'PlanSwift', category: SOFTWARE_CATEGORIES.ESTIMATING },
  { value: 'MeasureSquare', label: 'MeasureSquare', category: SOFTWARE_CATEGORIES.ESTIMATING },
  { value: 'EstimatorXpress', label: 'EstimatorXpress', category: SOFTWARE_CATEGORIES.ESTIMATING },
  { value: 'CostX', label: 'CostX', category: SOFTWARE_CATEGORIES.ESTIMATING },
  { value: 'Clearedge3D', label: 'Clearedge3D', category: SOFTWARE_CATEGORIES.ESTIMATING },
  
  // E-commerce & Payments
  { value: 'Shopify', label: 'Shopify', category: SOFTWARE_CATEGORIES.ECOMMERCE, popular: true },
  { value: 'WooCommerce', label: 'WooCommerce', category: SOFTWARE_CATEGORIES.ECOMMERCE },
  { value: 'Square', label: 'Square', category: SOFTWARE_CATEGORIES.ECOMMERCE, popular: true },
  { value: 'Stripe', label: 'Stripe', category: SOFTWARE_CATEGORIES.ECOMMERCE },
  { value: 'BigCommerce', label: 'BigCommerce', category: SOFTWARE_CATEGORIES.ECOMMERCE },
  { value: 'Magento', label: 'Magento', category: SOFTWARE_CATEGORIES.ECOMMERCE },
  { value: 'Etsy', label: 'Etsy', category: SOFTWARE_CATEGORIES.ECOMMERCE },
  { value: 'Amazon Seller', label: 'Amazon Seller', category: SOFTWARE_CATEGORIES.ECOMMERCE },
  { value: 'eBay Seller', label: 'eBay Seller', category: SOFTWARE_CATEGORIES.ECOMMERCE },
  { value: 'Wix', label: 'Wix', category: SOFTWARE_CATEGORIES.ECOMMERCE },
  
  // HR & Payroll
  { value: 'Gusto', label: 'Gusto', category: SOFTWARE_CATEGORIES.HR },
  { value: 'ADP', label: 'ADP', category: SOFTWARE_CATEGORIES.HR },
  { value: 'BambooHR', label: 'BambooHR', category: SOFTWARE_CATEGORIES.HR },
  { value: 'Workday', label: 'Workday', category: SOFTWARE_CATEGORIES.HR },
  { value: 'Paychex', label: 'Paychex', category: SOFTWARE_CATEGORIES.HR },
  { value: 'Deputy', label: 'Deputy', category: SOFTWARE_CATEGORIES.HR },
  { value: 'When I Work', label: 'When I Work', category: SOFTWARE_CATEGORIES.HR },
  { value: 'Homebase', label: 'Homebase', category: SOFTWARE_CATEGORIES.HR },
  { value: 'Rippling', label: 'Rippling', category: SOFTWARE_CATEGORIES.HR },
  { value: 'Zenefits', label: 'Zenefits', category: SOFTWARE_CATEGORIES.HR },
  
  // Inventory, Procurement & Asset Tracking
  { value: 'TradeGecko', label: 'TradeGecko', category: SOFTWARE_CATEGORIES.INVENTORY },
  { value: 'Cin7', label: 'Cin7', category: SOFTWARE_CATEGORIES.INVENTORY },
  { value: 'Fishbowl', label: 'Fishbowl', category: SOFTWARE_CATEGORIES.INVENTORY },
  { value: 'inFlow', label: 'inFlow', category: SOFTWARE_CATEGORIES.INVENTORY },
  { value: 'Zoho Inventory', label: 'Zoho Inventory', category: SOFTWARE_CATEGORIES.INVENTORY },
  { value: 'Ordoro', label: 'Ordoro', category: SOFTWARE_CATEGORIES.INVENTORY },
  { value: 'Unleashed', label: 'Unleashed', category: SOFTWARE_CATEGORIES.INVENTORY },
  { value: 'DEAR Systems', label: 'DEAR Systems', category: SOFTWARE_CATEGORIES.INVENTORY },
  { value: 'Vend', label: 'Vend', category: SOFTWARE_CATEGORIES.INVENTORY },
  { value: 'Lightspeed', label: 'Lightspeed', category: SOFTWARE_CATEGORIES.INVENTORY },
  { value: 'Katana', label: 'Katana', category: SOFTWARE_CATEGORIES.INVENTORY },
  { value: 'ToolWatch', label: 'ToolWatch', category: SOFTWARE_CATEGORIES.INVENTORY },
  { value: 'Sortly', label: 'Sortly', category: SOFTWARE_CATEGORIES.INVENTORY },
  { value: 'UpKeep', label: 'UpKeep', category: SOFTWARE_CATEGORIES.INVENTORY },
  
  // Analytics & Reporting
  { value: 'Google Analytics', label: 'Google Analytics', category: SOFTWARE_CATEGORIES.ANALYTICS, popular: true },
  { value: 'Tableau', label: 'Tableau', category: SOFTWARE_CATEGORIES.ANALYTICS },
  { value: 'Power BI', label: 'Power BI', category: SOFTWARE_CATEGORIES.ANALYTICS },
  { value: 'Looker', label: 'Looker', category: SOFTWARE_CATEGORIES.ANALYTICS },
  { value: 'Mixpanel', label: 'Mixpanel', category: SOFTWARE_CATEGORIES.ANALYTICS },
  { value: 'Google Data Studio', label: 'Google Data Studio', category: SOFTWARE_CATEGORIES.ANALYTICS },
  { value: 'Klipfolio', label: 'Klipfolio', category: SOFTWARE_CATEGORIES.ANALYTICS },
  { value: 'Datadog', label: 'Datadog', category: SOFTWARE_CATEGORIES.ANALYTICS },
  { value: 'New Relic', label: 'New Relic', category: SOFTWARE_CATEGORIES.ANALYTICS },
  { value: 'Segment', label: 'Segment', category: SOFTWARE_CATEGORIES.ANALYTICS },
  
  // Development & IT
  { value: 'GitHub', label: 'GitHub', category: SOFTWARE_CATEGORIES.DEVELOPMENT },
  { value: 'GitLab', label: 'GitLab', category: SOFTWARE_CATEGORIES.DEVELOPMENT },
  { value: 'Bitbucket', label: 'Bitbucket', category: SOFTWARE_CATEGORIES.DEVELOPMENT },
  { value: 'AWS', label: 'AWS', category: SOFTWARE_CATEGORIES.DEVELOPMENT },
  { value: 'Google Cloud', label: 'Google Cloud', category: SOFTWARE_CATEGORIES.DEVELOPMENT },
  { value: 'Microsoft Azure', label: 'Microsoft Azure', category: SOFTWARE_CATEGORIES.DEVELOPMENT },
  { value: 'Docker', label: 'Docker', category: SOFTWARE_CATEGORIES.DEVELOPMENT },
  { value: 'Kubernetes', label: 'Kubernetes', category: SOFTWARE_CATEGORIES.DEVELOPMENT },
  { value: 'Jenkins', label: 'Jenkins', category: SOFTWARE_CATEGORIES.DEVELOPMENT },
  { value: 'VS Code', label: 'VS Code', category: SOFTWARE_CATEGORIES.DEVELOPMENT },
  
  // Productivity & Office
  { value: 'Microsoft Excel', label: 'Microsoft Excel', category: SOFTWARE_CATEGORIES.PRODUCTIVITY, popular: true },
  { value: 'Google Sheets', label: 'Google Sheets', category: SOFTWARE_CATEGORIES.PRODUCTIVITY },
  { value: 'Evernote', label: 'Evernote', category: SOFTWARE_CATEGORIES.PRODUCTIVITY },
  { value: 'OneNote', label: 'OneNote', category: SOFTWARE_CATEGORIES.PRODUCTIVITY },
  { value: 'Todoist', label: 'Todoist', category: SOFTWARE_CATEGORIES.PRODUCTIVITY },
  { value: 'Calendly', label: 'Calendly', category: SOFTWARE_CATEGORIES.PRODUCTIVITY },
  { value: 'Dropbox', label: 'Dropbox', category: SOFTWARE_CATEGORIES.PRODUCTIVITY },
  { value: 'Google Drive', label: 'Google Drive', category: SOFTWARE_CATEGORIES.PRODUCTIVITY },
  { value: 'OneDrive', label: 'OneDrive', category: SOFTWARE_CATEGORIES.PRODUCTIVITY },
  { value: 'LastPass', label: 'LastPass', category: SOFTWARE_CATEGORIES.PRODUCTIVITY },
  
  // Safety & Compliance - Site Management
  { value: 'HammerTech', label: 'HammerTech', category: SOFTWARE_CATEGORIES.SAFETY },
  { value: 'iAuditor', label: 'iAuditor', category: SOFTWARE_CATEGORIES.SAFETY },
  { value: 'Sine', label: 'Sine', category: SOFTWARE_CATEGORIES.SAFETY },
  { value: 'LinkSafe', label: 'LinkSafe', category: SOFTWARE_CATEGORIES.SAFETY },
  { value: 'HazardCo', label: 'HazardCo', category: SOFTWARE_CATEGORIES.SAFETY },
  { value: 'SiteDocs', label: 'SiteDocs', category: SOFTWARE_CATEGORIES.SAFETY },
  { value: 'SWMS Generators', label: 'SWMS Generators', category: SOFTWARE_CATEGORIES.SAFETY },
  { value: 'WorkSafe Tools', label: 'WorkSafe Tools', category: SOFTWARE_CATEGORIES.SAFETY },
  
  // Legal & Compliance
  { value: 'DocuSign', label: 'DocuSign', category: SOFTWARE_CATEGORIES.LEGAL, popular: true },
  { value: 'HelloSign', label: 'HelloSign', category: SOFTWARE_CATEGORIES.LEGAL },
  { value: 'PandaDoc', label: 'PandaDoc', category: SOFTWARE_CATEGORIES.LEGAL },
  { value: 'Clio', label: 'Clio', category: SOFTWARE_CATEGORIES.LEGAL },
  { value: 'LegalZoom', label: 'LegalZoom', category: SOFTWARE_CATEGORIES.LEGAL },
  { value: 'ContractWorks', label: 'ContractWorks', category: SOFTWARE_CATEGORIES.LEGAL },
  { value: 'Lexis Advance', label: 'Lexis Advance', category: SOFTWARE_CATEGORIES.LEGAL },
  { value: 'Thomson Reuters', label: 'Thomson Reuters', category: SOFTWARE_CATEGORIES.LEGAL },
  { value: 'Adobe Sign', label: 'Adobe Sign', category: SOFTWARE_CATEGORIES.LEGAL },
  { value: 'SignNow', label: 'SignNow', category: SOFTWARE_CATEGORIES.LEGAL }
];

// Helper function to get software tools by category
export function getSoftwareToolsByCategory(category: string): SoftwareTool[] {
  return SOFTWARE_TOOLS.filter(tool => tool.category === category);
}

// Helper function to get popular software tools
export function getPopularSoftwareTools(): SoftwareTool[] {
  return SOFTWARE_TOOLS.filter(tool => tool.popular);
}

// Helper function to search software tools
export function searchSoftwareTools(query: string): SoftwareTool[] {
  const lowerQuery = query.toLowerCase();
  return SOFTWARE_TOOLS.filter(tool => 
    tool.label.toLowerCase().includes(lowerQuery) ||
    tool.value.toLowerCase().includes(lowerQuery) ||
    tool.category.toLowerCase().includes(lowerQuery)
  );
}

// Helper function to get software tools for a specific industry
export function getSoftwareToolsForIndustry(industry: string): string[] {
  const industryLower = industry.toLowerCase();
  
  // Industry-specific tool recommendations
  const industryTools: Record<string, string[]> = {
    'construction': ['ServiceTitan', 'Buildertrend', 'Procore', 'QuickBooks', 'AutoCAD', 'Bluebeam'],
    'plumbing': ['ServiceTitan', 'Jobber', 'Housecall Pro', 'QuickBooks', 'Square'],
    'electrical': ['ServiceTitan', 'simPRO', 'Tradify', 'QuickBooks', 'AutoCAD'],
    'hvac': ['ServiceTitan', 'FieldEdge', 'ServiceM8', 'QuickBooks', 'Housecall Pro'],
    'landscaping': ['Jobber', 'Yardbook', 'LMN', 'QuickBooks', 'Square'],
    'cleaning': ['Jobber', 'ServiceM8', 'ZenMaid', 'QuickBooks', 'Square'],
    'roofing': ['JobNimbus', 'AccuLynx', 'Buildertrend', 'QuickBooks', 'EagleView'],
    'painting': ['Jobber', 'PaintScout', 'ServiceM8', 'QuickBooks', 'Square'],
    'retail': ['Shopify', 'Square', 'Lightspeed', 'QuickBooks', 'Mailchimp'],
    'restaurant': ['Square', 'Toast', 'Clover', 'QuickBooks', 'OpenTable'],
    'healthcare': ['SimplePractice', 'Kareo', 'DrChrono', 'QuickBooks', 'DocuSign'],
    'legal': ['Clio', 'MyCase', 'PracticePanther', 'QuickBooks', 'DocuSign'],
    'real estate': ['Salesforce', 'Follow Up Boss', 'BoomTown', 'QuickBooks', 'DocuSign'],
    'consulting': ['HubSpot', 'Asana', 'Slack', 'QuickBooks', 'Calendly'],
    'marketing': ['HubSpot', 'Mailchimp', 'Hootsuite', 'Canva', 'Google Analytics'],
    'it services': ['Jira', 'ServiceNow', 'Freshdesk', 'QuickBooks', 'TeamViewer'],
    'fitness': ['Mindbody', 'Zen Planner', 'Glofox', 'QuickBooks', 'Square']
  };
  
  // Find matching industry
  for (const [key, tools] of Object.entries(industryTools)) {
    if (industryLower.includes(key)) {
      return tools;
    }
  }
  
  // Default tools for any business
  return ['QuickBooks', 'Google Workspace', 'Slack', 'Square', 'Canva'];
}