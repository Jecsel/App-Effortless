import { useMemo } from 'react';

interface AIFieldData {
  hasAnalysis?: boolean;
  confidence?: number;
  evidence?: any[];
  summary?: string;
  sourceQuotes?: any[];
}

interface UseAIFieldStylingOptions {
  analysisType?: 'passion' | 'personality' | 'sales' | 'business' | 'techComfort' | 'freeTime' | 'currentReading' | 'businessCore' | 'operational' | 'roleObjectives';
  showBadge?: boolean;
  showIcon?: boolean;
}

export function useAIFieldStyling(
  fieldData: AIFieldData, 
  options: UseAIFieldStylingOptions = {}
) {
  const {
    analysisType = 'sales',
    showBadge = true,
    showIcon = true
  } = options;

  const fieldProps = useMemo(() => {
    const hasAnalysis = fieldData.hasAnalysis || 
                       !!fieldData.evidence?.length || 
                       !!fieldData.sourceQuotes?.length;

    return {
      hasAnalysis,
      confidence: fieldData.confidence,
      evidence: fieldData.evidence || fieldData.sourceQuotes,
      analysisType,
      summary: fieldData.summary,
      showBadge,
      showIcon
    };
  }, [fieldData, analysisType, showBadge, showIcon]);

  const containerClasses = useMemo(() => {
    return 'flex items-center justify-between mb-2';
  }, []);

  const labelClasses = useMemo(() => {
    return fieldProps.hasAnalysis 
      ? 'font-medium text-gray-900' 
      : 'font-medium text-gray-700';
  }, [fieldProps.hasAnalysis]);

  return {
    fieldProps,
    containerClasses,
    labelClasses,
    hasAIAnalysis: fieldProps.hasAnalysis
  };
}