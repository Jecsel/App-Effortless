import React, { useState } from 'react';
import { Brain } from 'lucide-react';
import { FieldSpecificAIDetailsModal } from './field-specific-ai-details-modal';

// Enhanced evidence structure to match backend data
interface EvidenceQuote {
  quote: string;
  text?: string;
  speaker?: string;
  timestamp?: string;
  reasoning?: string;
  reason?: string;
  confidence?: number;
  relevance?: number;
  // Legacy support for simple string evidence
  [key: string]: any;
}

// Analysis trace details structure
interface AnalysisTrace {
  analysisPrompt?: string;
  transcript?: string; // Full transcript or relevant portion
  sourceQuotes?: Array<{
    quote: string;
    speaker?: string;
    timestamp?: string;
    reasoning?: string;
    confidence?: number;
  }>;
  aiModel?: string;
  aiProvider?: string;
  analysisTimestamp?: string;
  logicSummary?: string;
}

interface AIFieldIndicatorProps {
  confidence?: number;
  evidence?: (string | EvidenceQuote)[];
  analysisType?: 'sales' | 'passion' | 'personality' | 'techComfort' | 'operational' | 'businessCore' | 'freeTime' | 'currentReading';
  summary?: string;
  className?: string;
  fieldName: string;
  fieldLabel?: string;
  fieldValue?: string | string[];
  analysisPrompt?: string;
  analysisTimestamp?: string;
  aiProvider?: string;
  aiModel?: string;
  hasAnalysis?: boolean; // Optional override for analysis detection
  shareToken?: string; // For version control functionality
  fieldPath?: string; // Path to the field for version control
  currentValue?: string; // Current field value for version control
  onVersionRestored?: () => void; // Callback when version is restored
  notAnalyzedReason?: string; // Reason why field wasn't analyzed
  dataSource?: 'ai_transcript' | 'ai_analysis' | 'ghl_crm' | 'manual_entry' | 'unknown'; // Data source
  details?: AnalysisTrace; // New enhanced details field
}

export function AIFieldIndicator({ 
  confidence = 0, 
  evidence = [], 
  analysisType = 'sales',
  summary,
  className = '',
  fieldName,
  fieldLabel,
  fieldValue,
  analysisPrompt,
  analysisTimestamp,
  aiProvider,
  aiModel,
  hasAnalysis: hasAnalysisOverride,
  shareToken,
  fieldPath,
  currentValue,
  onVersionRestored,
  notAnalyzedReason,
  dataSource = 'unknown',
  details
}: AIFieldIndicatorProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  // Normalize confidence to 0-100 range if it's in 0-1 range
  const normalizedConfidence = confidence <= 1 && confidence > 0 ? confidence * 100 : confidence;
  
  // Merge legacy props with new details structure
  const effectiveAnalysisPrompt = details?.analysisPrompt || analysisPrompt;
  const effectiveAiModel = details?.aiModel || aiModel;
  const effectiveAiProvider = details?.aiProvider || aiProvider;
  const effectiveAnalysisTimestamp = details?.analysisTimestamp || analysisTimestamp;
  const effectiveSourceQuotes = details?.sourceQuotes || evidence;
  const effectiveLogicSummary = details?.logicSummary || summary;

  // Check for real source quotes - must have actual content
  const hasRealSourceQuotes = effectiveSourceQuotes && effectiveSourceQuotes.length > 0 && 
    effectiveSourceQuotes.some((q: any) => {
      if (typeof q === 'string') return q.trim().length > 0;
      return q.quote || q.text || q.reason || q.reasoning;
    });

  // Determine if AI analysis exists and confidence level
  // Only consider it analyzed if confidence > 30% AND real sourceQuotes exist
  const hasAnalysis = hasAnalysisOverride !== undefined ? 
    hasAnalysisOverride : 
    (normalizedConfidence > 30 && hasRealSourceQuotes);
  const isHighConfidence = normalizedConfidence > 70;
  
  // Determine icon color based on analysis status and confidence
  const getIconColor = () => {
    if (!hasAnalysis) return 'text-gray-400'; // No analysis
    if (!isHighConfidence) return 'text-amber-500'; // Low confidence  
    return 'text-blue-500'; // High confidence (71% or more)
  };

  return (
    <>
      {/* Brain Icon Button - Always Visible */}
      <button
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsModalOpen(true);
        }}
        className={`inline-flex items-center justify-center p-1 rounded hover:bg-gray-100 transition-colors ${className}`}
        title={hasAnalysis ? `AI Analysis: ${Math.round(normalizedConfidence)}% confidence` : 'AI analysis details'}
        data-testid={`ai-indicator-${fieldName}`}
      >
        <Brain className={`w-4 h-4 ${getIconColor()}`} />
      </button>

      {/* Field Specific AI Details Modal */}
      <FieldSpecificAIDetailsModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        fieldName={fieldName}
        fieldLabel={fieldLabel || fieldName}
        fieldValue={fieldValue}
        confidence={normalizedConfidence}
        evidence={effectiveSourceQuotes}
        analysisPrompt={effectiveAnalysisPrompt}
        aiModel={effectiveAiModel}
        aiProvider={effectiveAiProvider}
        analysisTimestamp={effectiveAnalysisTimestamp}
        logicSummary={effectiveLogicSummary}
        dataSource={dataSource}
      />
    </>
  );
}