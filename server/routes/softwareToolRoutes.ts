import { Router } from 'express';
import { aiProvider } from '../services/unifiedAIProvider.js';
import * as Sentry from '@sentry/node';

const requireAuth = (req: any, res: any, next: any) => {
  if (req.isAuthenticated && req.isAuthenticated()) {
    return next();
  }
  res.status(401).json({ error: 'Authentication required' });
};

const router = Router();

// AI-powered software tool matching endpoint
router.post('/match', requireAuth, async (req, res) => {
  try {
    const { query, industries = [], existingTools = [], meetingId } = req.body;
    
    console.log('[Software Tool Matching] Request:', { 
      query, 
      industries: industries.length,
      existingTools: existingTools.length,
      meetingId 
    });

    // First check if there's an exact or close match in our database
    const exactMatches = findSoftwareByQuery(query);
    if (exactMatches.length > 0) {
      // Return exact matches with high confidence
      const suggestions = exactMatches.slice(0, 5).map(tool => ({
        tool: tool.value,
        confidence: 0.95,
        reason: 'Exact match found in software database'
      }));
      
      return res.json({ suggestions });
    }

    // Build context for AI matching
    const industryContext = industries.length > 0 
      ? `The business operates in the following industries: ${industries.join(', ')}.`
      : '';
    
    const existingContext = existingTools.length > 0
      ? `They already use: ${existingTools.join(', ')}.`
      : '';

    // Create AI prompt for intelligent matching
    const prompt = `You are a business software expert. A user is looking for software tools similar to or matching: "${query}"

${industryContext}
${existingContext}

Based on this query, suggest up to 5 relevant software tools that might match what they're looking for. Consider:
1. Common misspellings or variations of popular software names
2. Software that serves similar purposes
3. Industry-specific alternatives
4. Modern replacements for legacy systems

Return a JSON array with this structure:
[
  {
    "tool": "Software Name",
    "confidence": 0.85,
    "reason": "Brief reason for suggestion"
  }
]

Focus on real, existing software products. Return only the JSON array, no other text.`;

    // Call AI service
    const aiResponse = await aiProvider.getCompletion({
      prompt,
      maxTokens: 300,
      temperature: 0.3,
      responseFormat: 'json'
    });
    
    if (!aiResponse.content) {
      console.warn('AI software tool matching failed');
      return res.json({
        suggestions: []
      });
    }

    // Parse AI response
    let suggestions = [];
    try {
      const content = typeof aiResponse.content === 'string' 
        ? aiResponse.content 
        : JSON.stringify(aiResponse.content);
      
      // Clean up the response if needed
      const cleanedContent = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      suggestions = JSON.parse(cleanedContent);
      
      // Validate and sanitize suggestions
      if (Array.isArray(suggestions)) {
        suggestions = suggestions
          .filter(s => s.tool && typeof s.tool === 'string')
          .map(s => ({
            tool: s.tool,
            confidence: typeof s.confidence === 'number' ? s.confidence : 0.7,
            reason: s.reason || 'AI-suggested match'
          }))
          .slice(0, 5);
      } else {
        suggestions = [];
      }
    } catch (parseError) {
      console.error('Error parsing AI response:', parseError);
      Sentry.captureException(parseError, {
        tags: { component: 'softwareToolMatching' },
        extra: { aiResponse: aiResponse.content }
      });
      suggestions = [];
    }

    console.log(`[Software Tool Matching] Found ${suggestions.length} AI suggestions`);
    
    res.json({ suggestions });
    
  } catch (error) {
    console.error('Software tool matching error:', error);
    Sentry.captureException(error, {
      tags: { component: 'softwareToolMatching' },
      extra: { body: req.body }
    });
    
    res.status(500).json({
      error: 'Failed to match software tools',
      suggestions: []
    });
  }
});

// Get software tools for specific industries
router.get('/industry/:industry', requireAuth, (req, res) => {
  try {
    const { industry } = req.params;
    
    // Map industry to relevant software categories and tools
    const industryTools = getIndustrySpecificTools(industry);
    
    res.json({
      industry,
      tools: industryTools
    });
  } catch (error) {
    console.error('Error fetching industry tools:', error);
    res.status(500).json({
      error: 'Failed to fetch industry-specific tools'
    });
  }
});

// Helper function to search software by query
function findSoftwareByQuery(query: string): any[] {
  const lowerQuery = query.toLowerCase();
  // Simple search implementation - would ideally import from constants
  const commonTools = [
    { value: 'QuickBooks', label: 'QuickBooks' },
    { value: 'Xero', label: 'Xero' },
    { value: 'Salesforce', label: 'Salesforce' },
    { value: 'HubSpot', label: 'HubSpot' },
    { value: 'Slack', label: 'Slack' },
    { value: 'Zoom', label: 'Zoom' },
    { value: 'ServiceTitan', label: 'ServiceTitan' },
    { value: 'Jobber', label: 'Jobber' }
  ];
  
  return commonTools.filter(tool => 
    tool.label.toLowerCase().includes(lowerQuery)
  );
}

// Helper function to get industry-specific tools
function getIndustrySpecificTools(industry: string): string[] {
  const industryLower = industry.toLowerCase();
  
  // Industry-specific tool recommendations (matching the frontend)
  const industryTools: Record<string, string[]> = {
    'construction': ['ServiceTitan', 'Buildertrend', 'Procore', 'QuickBooks', 'AutoCAD', 'Bluebeam', 'PlanGrid', 'CoConstruct'],
    'plumbing': ['ServiceTitan', 'Jobber', 'Housecall Pro', 'QuickBooks', 'Square', 'ServiceM8', 'Tradify'],
    'electrical': ['ServiceTitan', 'simPRO', 'Tradify', 'QuickBooks', 'AutoCAD', 'FieldEdge', 'ServiceM8'],
    'hvac': ['ServiceTitan', 'FieldEdge', 'ServiceM8', 'QuickBooks', 'Housecall Pro', 'Jobber'],
    'landscaping': ['Jobber', 'QuickBooks', 'Square', 'ServiceM8', 'Yardbook'],
    'cleaning': ['Jobber', 'ServiceM8', 'QuickBooks', 'Square', 'ZenMaid', 'Housecall Pro'],
    'roofing': ['JobNimbus', 'AccuLynx', 'Buildertrend', 'QuickBooks', 'EagleView', 'ServiceTitan'],
    'painting': ['Jobber', 'ServiceM8', 'QuickBooks', 'Square', 'Housecall Pro'],
    'plastering': ['Buildertrend', 'ServiceM8', 'QuickBooks', 'Jobber', 'simPRO'],
    'insurance': ['Salesforce', 'HubSpot', 'QuickBooks', 'DocuSign', 'Applied Epic'],
    'building works': ['Buildertrend', 'Procore', 'CoConstruct', 'QuickBooks', 'PlanGrid'],
    'retail': ['Shopify', 'Square', 'Lightspeed', 'QuickBooks', 'Mailchimp', 'Vend'],
    'restaurant': ['Square', 'Toast', 'Clover', 'QuickBooks', 'OpenTable', 'Lightspeed'],
    'healthcare': ['SimplePractice', 'Kareo', 'DrChrono', 'QuickBooks', 'DocuSign'],
    'legal': ['Clio', 'MyCase', 'PracticePanther', 'QuickBooks', 'DocuSign', 'LexisNexis'],
    'real estate': ['Salesforce', 'Follow Up Boss', 'BoomTown', 'QuickBooks', 'DocuSign', 'Zillow Premier'],
    'consulting': ['HubSpot', 'Asana', 'Slack', 'QuickBooks', 'Calendly', 'Monday.com'],
    'marketing': ['HubSpot', 'Mailchimp', 'Hootsuite', 'Canva', 'Google Analytics', 'SEMrush'],
    'it services': ['Jira', 'ServiceNow', 'Freshdesk', 'QuickBooks', 'TeamViewer', 'ConnectWise'],
    'fitness': ['Mindbody', 'Zen Planner', 'Glofox', 'QuickBooks', 'Square', 'ClassPass']
  };
  
  // Find matching industry
  for (const [key, tools] of Object.entries(industryTools)) {
    if (industryLower.includes(key)) {
      return tools;
    }
  }
  
  // Default tools for any business
  return ['QuickBooks', 'Google Workspace', 'Slack', 'Square', 'Canva', 'Zoom'];
}

export default router;