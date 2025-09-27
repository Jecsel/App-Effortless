// Centralized utilities for AI metadata structure consistency across the codebase

/**
 * Helper function to create properly structured AI metadata entries
 * Ensures all AI metadata follows the standardized structure with nested details object
 */
export function buildAiMetadataEntry(analysis: any, defaultSummary?: string): any {
  if (!analysis) return null;
  
  return {
    confidence: typeof analysis.confidence === 'number' ? Math.round(analysis.confidence * 100) : 0,
    dataSource: 'ai_analysis',
    summary: analysis.summary || defaultSummary || 'Data analyzed from meeting transcript using AI',
    details: {
      analysisPrompt: analysis.analysisPrompt || '',
      sourceQuotes: analysis.sourceQuotes || [],
      aiModel: analysis.aiModel || analysis.model || 'unknown',
      aiProvider: analysis.aiProvider || analysis.provider || 'unknown',
      logicSummary: analysis.logicSummary || analysis.summary || '',
      analysisTimestamp: analysis.analysisTimestamp || analysis.timestamp || new Date().toISOString()
    }
  };
}

/**
 * Helper function to normalize legacy AI metadata that might not have details structure
 * Ensures backward compatibility with older data formats
 */
export function normalizeAiMetadata(metadata: any): any {
  if (!metadata) return metadata;
  
  // If it already has a proper details structure, return as is
  if (metadata.details && typeof metadata.details === 'object') {
    return metadata;
  }
  
  // If it has flat AI metadata fields, restructure into proper format
  if (metadata.analysisPrompt || metadata.sourceQuotes || metadata.aiModel || metadata.aiProvider) {
    return {
      confidence: metadata.confidence || 0,
      dataSource: metadata.dataSource || 'ai_analysis',
      summary: metadata.summary || 'Data analyzed from meeting transcript using AI',
      details: {
        analysisPrompt: metadata.analysisPrompt || '',
        sourceQuotes: metadata.sourceQuotes || [],
        aiModel: metadata.aiModel || 'unknown',
        aiProvider: metadata.aiProvider || 'unknown',
        logicSummary: metadata.logicSummary || metadata.summary || '',
        analysisTimestamp: metadata.analysisTimestamp || metadata.timestamp || new Date().toISOString()
      }
    };
  }
  
  return metadata;
}

/**
 * Deep normalize all AI metadata in a nested object structure
 * Recursively applies normalization to all metadata entries
 */
export function normalizeAllAiMetadata(data: any): any {
  if (!data || typeof data !== 'object') return data;
  
  const normalized: any = {};
  
  for (const [key, value] of Object.entries(data)) {
    if (value && typeof value === 'object') {
      // Check if this looks like AI metadata (has confidence, dataSource, etc.)
      if ('confidence' in value || 'dataSource' in value || 'analysisPrompt' in value) {
        normalized[key] = normalizeAiMetadata(value);
      } else {
        // Recursively normalize nested objects
        normalized[key] = normalizeAllAiMetadata(value);
      }
    } else {
      normalized[key] = value;
    }
  }
  
  return normalized;
}