import express from 'express';
import { detectIndustryFromWebsite } from '../services/industryDetectionService.js';

const router = express.Router();

/**
 * POST /api/industry-detection/analyze
 * Analyzes a website URL to detect the business industry
 */
router.post('/analyze', async (req, res) => {
  try {
    const { websiteUrl } = req.body;

    if (!websiteUrl) {
      return res.status(400).json({
        error: 'Website URL is required',
        details: 'Please provide a valid website URL for analysis'
      });
    }

    // Validate URL format
    const urlPattern = /^(https?:\/\/)?([\da-z\.-]+)\.([a-z\.]{2,6})([\/\w \.-]*)*\/?$/;
    if (!urlPattern.test(websiteUrl)) {
      return res.status(400).json({
        error: 'Invalid URL format',
        details: 'Please provide a valid website URL'
      });
    }

    console.log('🔍 Industry detection request for:', websiteUrl);

    // Perform industry detection
    const result = await detectIndustryFromWebsite(websiteUrl);

    res.json({
      success: true,
      industry: result.industry,
      confidence: result.confidence,
      reasoning: result.reasoning,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('❌ Industry detection error:', error);
    res.status(500).json({
      error: 'Industry detection failed',
      details: error instanceof Error ? error.message : 'Unknown error occurred',
      fallback: {
        industry: 'Other',
        confidence: 0,
        reasoning: 'Analysis failed - manual selection required'
      }
    });
  }
});

/**
 * GET /api/industry-detection/categories
 * Returns available industry categories
 */
router.get('/categories', (req, res) => {
  const categories = [
    'Accounting & Bookkeeping',
    'Air Conditioning & Heating',
    'Cleaning Services',
    'Concreting',
    'Electrical & Solar',
    'Fencing',
    'Flooring',
    'Gardening & Landscaping',
    'Handyman Services',
    'Home Security',
    'Insulation',
    'Painting',
    'Pest Control',
    'Plumbing',
    'Pool Services',
    'Roofing & Guttering',
    'Solar & Renewable Energy',
    'Tiling',
    'Tree Services',
    'Waterproofing',
    'General Contracting',
    'Real Estate',
    'Marketing & Digital Services',
    'Healthcare',
    'Professional Services',
    'Technology',
    'Manufacturing',
    'Retail',
    'Hospitality',
    'Other'
  ];

  res.json({
    success: true,
    categories,
    count: categories.length
  });
});

export default router;