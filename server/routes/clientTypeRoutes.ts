import { Router } from 'express';
import { storage } from '../storage';
import { getClientTypesForIndustry, CLIENT_TYPES } from '../../shared/constants/clientTypes.js';
import { aiProvider } from '../services/unifiedAIProvider.js';
import * as Sentry from '@sentry/node';

const requireAuth = (req: any, res: any, next: any) => {
  if (req.isAuthenticated && req.isAuthenticated()) {
    return next();
  }
  res.status(401).json({ message: 'Authentication required' });
};

const router = Router();

/**
 * POST /api/client-type/match
 * Matches a client type description with predefined client types using AI
 */
router.post('/match', requireAuth, async (req, res) => {
  try {
    const { description, industries, meetingId } = req.body;
    
    if (!description || typeof description !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Description is required',
        match: '',
        confidence: 0,
        reasoning: 'No description provided'
      });
    }

    if (description.trim().length < 3) {
      return res.status(400).json({
        success: false,
        message: 'Description must be at least 3 characters',
        match: '',
        confidence: 0,
        reasoning: 'Description too short'
      });
    }
    
    console.log(`🎯 AI Client Type Matching: "${description}" (Industries: ${industries?.join(', ') || 'N/A'})`);
    
    // Get relevant client types based on industries
    const relevantClientTypes = industries && industries.length > 0 
      ? getClientTypesForIndustry(industries)
      : CLIENT_TYPES;
    
    // If we have very few options, just do string matching
    if (relevantClientTypes.length <= 5) {
      const lowerDesc = description.toLowerCase();
      const bestMatch = relevantClientTypes.find(ct => 
        ct.label.toLowerCase().includes(lowerDesc) || 
        lowerDesc.includes(ct.label.toLowerCase()) ||
        (ct.description && ct.description.toLowerCase().includes(lowerDesc))
      );
      
      if (bestMatch) {
        return res.json({
          success: true,
          data: {
            match: bestMatch.label,
            confidence: 0.8,
            reasoning: `Direct match found for "${description}" in your industry's client types`
          }
        });
      }
    }
    
    // Get meeting context if available
    let meetingContext = '';
    if (meetingId) {
      try {
        const meeting = await storage.getMeetingById(meetingId);
        const transcript = await storage.getTranscriptByMeetingId(meetingId);
        
        if (transcript) {
          const text = transcript.rawText || transcript.content || '';
          let textString = '';
          
          if (Array.isArray(text)) {
            textString = text.map((item: any) => 
              typeof item === 'string' ? item : item.text || ''
            ).join(' ');
          } else {
            textString = String(text);
          }
          
          // Get a relevant snippet about clients
          const clientMentions = textString.match(/(?:client|customer|serve|work with|provide|business with).{0,200}/gi);
          if (clientMentions) {
            meetingContext = `Meeting context: ${clientMentions.slice(0, 3).join(' ... ')}`;
          }
        }
      } catch (error) {
        console.warn('Could not fetch meeting context:', error);
      }
    }
    
    // Build the AI prompt
    const clientTypeOptions = relevantClientTypes.map(ct => 
      `- ${ct.label}${ct.description ? `: ${ct.description}` : ''}`
    ).join('\n');
    
    const industryContext = industries && industries.length > 0 
      ? `The business operates in: ${industries.join(', ')}\n` 
      : '';
    
    const prompt = `Match the following client type description to the most appropriate option from the list below.

User's description: "${description}"
${industryContext}
${meetingContext}

Available client type options:
${clientTypeOptions}

Analyze the description and return a JSON response with:
1. "match": The exact label of the best matching client type from the list
2. "confidence": A score between 0 and 1 indicating match confidence
3. "reasoning": A brief explanation of why this match was chosen (max 100 chars)

If no good match exists (confidence < 0.6), return:
{
  "match": "",
  "confidence": 0,
  "reasoning": "No suitable match found"
}

Return ONLY the JSON object, no other text.`;
    
    // Call AI service
    const aiResponse = await aiProvider.getCompletion({
      prompt,
      maxTokens: 200,
      temperature: 0.3,
      responseFormat: 'json'
    });
    
    if (!aiResponse.content) {
      console.warn('AI client type matching failed');
      return res.json({
        success: false,
        data: {
          match: '',
          confidence: 0,
          reasoning: 'Unable to analyze client type'
        }
      });
    }
    
    // Parse the AI response
    let result: any;
    try {
      result = JSON.parse(aiResponse.content);
    } catch (parseError) {
      console.warn('Failed to parse AI response:', aiResponse.content);
      
      // Try to extract from text
      const matchRegex = /"match":\s*"([^"]+)"/;
      const confidenceRegex = /"confidence":\s*([\d.]+)/;
      const reasoningRegex = /"reasoning":\s*"([^"]+)"/;
      
      const matchMatch = aiResponse.content.match(matchRegex);
      const confidenceMatch = aiResponse.content.match(confidenceRegex);
      const reasoningMatch = aiResponse.content.match(reasoningRegex);
      
      if (matchMatch && confidenceMatch) {
        result = {
          match: matchMatch[1],
          confidence: parseFloat(confidenceMatch[1]),
          reasoning: reasoningMatch ? reasoningMatch[1] : 'AI analysis completed'
        };
      } else {
        return res.json({
          success: false,
          data: {
            match: '',
            confidence: 0,
            reasoning: 'Unable to parse AI response'
          }
        });
      }
    }
    
    // Validate the match is from our list
    const validMatch = relevantClientTypes.find(ct => 
      ct.label.toLowerCase() === result.match?.toLowerCase()
    );
    
    if (validMatch) {
      result.match = validMatch.label; // Use exact label
    } else if (result.confidence > 0.6) {
      // If AI suggested something not in our list with high confidence,
      // reduce confidence as it's not a predefined option
      result.confidence = Math.max(0.5, result.confidence - 0.2);
    }
    
    res.json({
      success: true,
      data: result
    });
    
  } catch (error) {
    console.error('Client type matching error:', error);
    Sentry.captureException(error, {
      tags: { component: 'client-type-matching' },
      extra: { 
        description: req.body.description,
        industries: req.body.industries 
      }
    });
    
    res.status(500).json({
      success: false,
      message: 'Failed to match client type',
      data: {
        match: '',
        confidence: 0,
        reasoning: 'Server error occurred'
      }
    });
  }
});

/**
 * GET /api/client-type/suggestions
 * Get client type suggestions based on industries
 */
router.get('/suggestions', async (req, res) => {
  try {
    const industries = req.query.industries 
      ? (Array.isArray(req.query.industries) 
          ? req.query.industries 
          : [req.query.industries])
      : [];
    
    const suggestions = getClientTypesForIndustry(industries as string[]);
    
    res.json({
      success: true,
      suggestions: suggestions.map(ct => ({
        value: ct.value,
        label: ct.label,
        description: ct.description
      }))
    });
    
  } catch (error) {
    console.error('Client type suggestions error:', error);
    Sentry.captureException(error, {
      tags: { component: 'client-type-suggestions' }
    });
    
    res.status(500).json({
      success: false,
      error: 'Failed to get client type suggestions',
      suggestions: []
    });
  }
});

export default router;