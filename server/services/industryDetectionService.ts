import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Industry categories available in the system
const AVAILABLE_INDUSTRIES = [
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

interface WebsiteAnalysisResult {
  industry: string;
  confidence: number;
  reasoning: string;
}

/**
 * Fetches website content and extracts key information for analysis
 */
async function fetchWebsiteContent(websiteUrl: string): Promise<string> {
  try {
    // Ensure URL has protocol
    if (!websiteUrl.startsWith('http://') && !websiteUrl.startsWith('https://')) {
      websiteUrl = 'https://' + websiteUrl;
    }

    const response = await fetch(websiteUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
      },
      signal: AbortSignal.timeout(10000) // 10 second timeout
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch website: ${response.status}`);
    }

    const html = await response.text();
    
    // Extract text content from HTML (basic extraction)
    const textContent = html
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '') // Remove scripts
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '') // Remove styles
      .replace(/<[^>]*>/g, ' ') // Remove HTML tags
      .replace(/\s+/g, ' ') // Normalize whitespace
      .trim();

    // Return first 2000 characters to stay within token limits
    return textContent.substring(0, 2000);
  } catch (error) {
    console.error('❌ Failed to fetch website content:', error);
    throw new Error(`Unable to analyze website: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Analyzes website content using OpenAI to determine industry
 */
export async function detectIndustryFromWebsite(websiteUrl: string): Promise<WebsiteAnalysisResult> {
  try {
    console.log('🔍 Analyzing website for industry detection:', websiteUrl);

    // Fetch website content
    const websiteContent = await fetchWebsiteContent(websiteUrl);
    
    if (!websiteContent || websiteContent.length < 50) {
      throw new Error('Insufficient website content for analysis');
    }

    // Use GPT-4o-mini for cost-effective analysis
    // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
    // However, for cost-effectiveness, we'll use gpt-4o-mini which is faster and cheaper
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini", // Most cost-effective model for this task
      messages: [
        {
          role: "system",
          content: `You are an expert business analyst. Analyze the website content and determine the most appropriate industry category.

Available industry categories:
${AVAILABLE_INDUSTRIES.join(', ')}

Respond with JSON in this exact format:
{
  "industry": "Most appropriate category from the list above",
  "confidence": 85,
  "reasoning": "Brief explanation of why this industry was selected"
}

Rules:
- Choose the MOST SPECIFIC category that matches (e.g., prefer "Electrical & Solar" over "General Contracting")
- Confidence should be 0-100 based on clarity of website content
- If unsure between categories, choose the more specific one
- Only use "Other" if none of the categories fit well
- Keep reasoning under 100 characters`
        },
        {
          role: "user", 
          content: `Analyze this website content and determine the industry:

Website URL: ${websiteUrl}
Content: ${websiteContent}`
        }
      ],
      response_format: { type: "json_object" },
      max_tokens: 200,
      temperature: 0.3 // Lower temperature for more consistent results
    });

    const result = JSON.parse(response.choices[0].message.content || '{}');
    
    // Validate the response
    if (!result.industry || !AVAILABLE_INDUSTRIES.includes(result.industry)) {
      console.warn('⚠️  AI returned invalid industry, defaulting to Other');
      return {
        industry: 'Other',
        confidence: 30,
        reasoning: 'Unable to determine specific industry from website content'
      };
    }

    console.log('✅ Industry detected:', result.industry, `(${result.confidence}% confidence)`);
    
    return {
      industry: result.industry,
      confidence: Math.min(100, Math.max(0, result.confidence || 50)),
      reasoning: result.reasoning || 'Industry determined from website analysis'
    };

  } catch (error) {
    console.error('❌ Industry detection error:', error);
    return {
      industry: 'Other',
      confidence: 0,
      reasoning: `Analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`
    };
  }
}

/**
 * Quick industry detection endpoint for API use
 */
export async function detectIndustryFromUrl(url: string): Promise<{ industry: string; confidence: number }> {
  const result = await detectIndustryFromWebsite(url);
  return {
    industry: result.industry,
    confidence: result.confidence
  };
}