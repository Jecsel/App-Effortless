/**
 * Utility functions for working with standardized field structure
 * Handles both legacy and standardized formats for backward compatibility
 */

export interface StandardizedField {
  value: any;
  confidence?: number;
  evidence?: Array<{
    text: string;
    source?: string;
    timestamp?: string;
  }>;
  source?: string;
  dataSource?: 'ai_analysis' | 'user_input' | 'ghl_crm' | 'manual' | 'inferred';
  analysisTimestamp?: string;
  aiProvider?: string;
  aiModel?: string;
}

export interface StandardizedData {
  fields: Record<string, StandardizedField>;
  metadata?: {
    analysisStatus?: string;
    analysisTimestamp?: string;
    format: 'standardized';
  };
}

/**
 * Check if data is in standardized format
 */
export function isStandardizedFormat(data: any): data is StandardizedData {
  return data?.metadata?.format === 'standardized' && data?.fields !== undefined;
}

/**
 * Get field value from standardized or legacy format
 */
export function getFieldValue(
  data: any,
  fieldName: string,
  defaultValue: any = ''
): any {
  if (isStandardizedFormat(data)) {
    return data.fields[fieldName]?.value ?? defaultValue;
  }
  // Legacy format - direct property access
  return data?.[fieldName] ?? defaultValue;
}

/**
 * Get field confidence score
 */
export function getFieldConfidence(
  data: any,
  fieldName: string
): number | undefined {
  if (isStandardizedFormat(data)) {
    return data.fields[fieldName]?.confidence;
  }
  // Legacy format might have confidence in aiConfidenceScores
  return data?.aiConfidenceScores?.[fieldName]?.confidence;
}

/**
 * Get field evidence/quotes
 */
export function getFieldEvidence(
  data: any,
  fieldName: string
): Array<{ text: string; source?: string; timestamp?: string }> {
  if (isStandardizedFormat(data)) {
    return data.fields[fieldName]?.evidence ?? [];
  }
  // Legacy format might have evidence in different structures
  const fieldAnalysis = data?.aiConfidenceScores?.[fieldName];
  if (fieldAnalysis?.evidence) {
    return fieldAnalysis.evidence;
  }
  if (fieldAnalysis?.sourceQuotes) {
    return fieldAnalysis.sourceQuotes.map((quote: any) => ({
      text: quote.quote || quote.text,
      source: quote.speaker || quote.source,
      timestamp: quote.timestamp
    }));
  }
  return [];
}

/**
 * Get field source information
 */
export function getFieldSource(
  data: any,
  fieldName: string
): string | undefined {
  if (isStandardizedFormat(data)) {
    const field = data.fields[fieldName];
    if (field?.dataSource === 'ghl_crm') {
      return 'GoHighLevel CRM';
    }
    if (field?.dataSource === 'ai_analysis') {
      return `AI Analysis${field.aiProvider ? ` (${field.aiProvider})` : ''}`;
    }
    return field?.source || field?.dataSource;
  }
  // Legacy format
  const fieldData = data?.aiConfidenceScores?.[fieldName];
  if (fieldData?.dataSource === 'ghl_crm') {
    return 'GoHighLevel CRM';
  }
  if (fieldData?.aiProvider) {
    return `AI Analysis (${fieldData.aiProvider})`;
  }
  return fieldData?.source;
}

/**
 * Get field data source type
 */
export function getFieldDataSource(
  data: any,
  fieldName: string
): StandardizedField['dataSource'] | undefined {
  if (isStandardizedFormat(data)) {
    return data.fields[fieldName]?.dataSource;
  }
  // Legacy format
  return data?.aiConfidenceScores?.[fieldName]?.dataSource;
}

/**
 * Convert standardized data to form default values
 */
export function standardizedToFormValues(
  data: any,
  fieldMapping: Record<string, string> = {}
): Record<string, any> {
  const values: Record<string, any> = {};
  
  if (isStandardizedFormat(data)) {
    Object.entries(data.fields).forEach(([fieldName, field]) => {
      const targetField = fieldMapping[fieldName] || fieldName;
      values[targetField] = field.value;
    });
  } else {
    // Legacy format - return as is (excluding metadata)
    const { aiConfidenceScores, ...legacyValues } = data || {};
    return legacyValues;
  }
  
  return values;
}

/**
 * Get all field metadata for a specific field
 */
export function getFieldMetadata(
  data: any,
  fieldName: string
): StandardizedField | null {
  if (isStandardizedFormat(data)) {
    return data.fields[fieldName] || null;
  }
  
  // Legacy format - construct standardized field from various sources
  const value = data?.[fieldName];
  if (value === undefined) return null;
  
  const aiData = data?.aiConfidenceScores?.[fieldName];
  return {
    value,
    confidence: aiData?.confidence,
    evidence: getFieldEvidence(data, fieldName),
    source: aiData?.source,
    dataSource: aiData?.dataSource,
    analysisTimestamp: aiData?.analysisTimestamp,
    aiProvider: aiData?.aiProvider,
    aiModel: aiData?.aiModel
  };
}

/**
 * Check if a field has AI analysis
 */
export function hasAIAnalysis(
  data: any,
  fieldName: string
): boolean {
  if (isStandardizedFormat(data)) {
    const field = data.fields[fieldName];
    return field?.dataSource === 'ai_analysis' && field?.confidence !== undefined;
  }
  // Legacy format
  const aiData = data?.aiConfidenceScores?.[fieldName];
  return aiData?.confidence !== undefined && aiData?.dataSource === 'ai_analysis';
}

/**
 * Check if a field is from GHL CRM
 */
export function isFromGHL(
  data: any,
  fieldName: string
): boolean {
  if (isStandardizedFormat(data)) {
    return data.fields[fieldName]?.dataSource === 'ghl_crm';
  }
  // Legacy format
  return data?.aiConfidenceScores?.[fieldName]?.dataSource === 'ghl_crm';
}

/**
 * Get confidence level category
 */
export function getConfidenceLevel(confidence: number | undefined): 'high' | 'medium' | 'low' | 'none' {
  if (confidence === undefined) return 'none';
  if (confidence >= 80) return 'high';
  if (confidence >= 60) return 'medium';
  return 'low';
}

/**
 * Get confidence color class for styling
 */
export function getConfidenceColorClass(confidence: number | undefined): string {
  const level = getConfidenceLevel(confidence);
  switch (level) {
    case 'high':
      return 'text-green-600 bg-green-50 border-green-200';
    case 'medium':
      return 'text-yellow-600 bg-yellow-50 border-yellow-200';
    case 'low':
      return 'text-red-600 bg-red-50 border-red-200';
    default:
      return 'text-gray-600 bg-gray-50 border-gray-200';
  }
}

/**
 * Format confidence percentage for display
 */
export function formatConfidence(confidence: number | undefined): string {
  if (confidence === undefined) return '';
  return `${Math.round(confidence)}%`;
}

/**
 * Get tooltip text for field source/evidence
 */
export function getFieldTooltip(
  data: any,
  fieldName: string
): string {
  const source = getFieldSource(data, fieldName);
  const confidence = getFieldConfidence(data, fieldName);
  const evidence = getFieldEvidence(data, fieldName);
  
  const parts = [];
  
  if (source) {
    parts.push(`Source: ${source}`);
  }
  
  if (confidence !== undefined) {
    parts.push(`Confidence: ${formatConfidence(confidence)}`);
  }
  
  if (evidence.length > 0) {
    parts.push(`Evidence: ${evidence.length} supporting quote(s)`);
  }
  
  return parts.join(' | ');
}

/**
 * Merge legacy and standardized data
 * Prefers standardized format when available
 */
export function mergeWithStandardized(
  legacyData: any,
  standardizedData: any
): any {
  if (isStandardizedFormat(standardizedData)) {
    // Convert standardized to legacy format for backward compatibility
    const merged = { ...legacyData };
    Object.entries(standardizedData.fields).forEach(([fieldName, field]) => {
      merged[fieldName] = field.value;
    });
    // Preserve AI confidence scores in legacy format
    if (!merged.aiConfidenceScores) {
      merged.aiConfidenceScores = {};
    }
    Object.entries(standardizedData.fields).forEach(([fieldName, field]) => {
      if (field.confidence !== undefined || field.dataSource) {
        merged.aiConfidenceScores[fieldName] = {
          confidence: field.confidence,
          evidence: field.evidence,
          source: field.source,
          dataSource: field.dataSource,
          aiProvider: field.aiProvider,
          aiModel: field.aiModel,
          analysisTimestamp: field.analysisTimestamp
        };
      }
    });
    return merged;
  }
  return legacyData;
}