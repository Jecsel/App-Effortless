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

// Field-specific metadata that can be nested
interface FieldMetadata extends AnalysisTrace {
  confidence?: number;
  dataSource?: string;
  summary?: string;
}

// Extended details type that can contain nested field metadata
type ExtendedDetails = AnalysisTrace | { [fieldName: string]: FieldMetadata } | any;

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
  details?: ExtendedDetails; // Enhanced details field that can be nested or flat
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
  
  // Check if we have nested field-specific metadata
  // The parent component might pass the entire aiMetadata object with nested field data
  let fieldSpecificMetadata: any = null;
  
  // If details contains the fieldName as a key, it means we have nested field metadata
  if (details && fieldName && typeof details === 'object' && fieldName in details) {
    fieldSpecificMetadata = details[fieldName];
  } else if (details && typeof details === 'object') {
    // Check for common field patterns in the details (e.g., passions, personality, etc.)
    // Map question text to analysis field keys
    const fieldKeyMappings: { [key: string]: string[] } = {
      'What are you passionate about?': ['passionAnalysis', 'passions'],
      'Describe your personality': ['personalityAnalysis', 'personality'], 
      'Tech comfort level': ['techComfortAnalysis', 'techComfortLevel'],
      'Free time activities': ['freeTimeAnalysis', 'freeTimeActivities'],
      'Current reading': ['currentReadingAnalysis', 'currentReading']
    };
    
    // Check mapped keys first
    const mappedKeys = fieldKeyMappings[fieldName] || [];
    for (const key of mappedKeys) {
      if (key in details) {
        fieldSpecificMetadata = details[key];
        break;
      }
    }
    
    // Fallback: check for variations of fieldName
    if (!fieldSpecificMetadata) {
      const possibleFieldNames = [fieldName, fieldName?.toLowerCase()];
      for (const name of possibleFieldNames) {
        if (name && name in details) {
          fieldSpecificMetadata = details[name];
          break;
        }
      }
    }
  }
  
  // Extract data from field-specific metadata if available, otherwise use the passed props
  // Check both flat and nested structure for normalized AI metadata
  
  // Debug logging to understand what data is being received
  if (fieldName === "What are you passionate about?") {
    console.log('🔍 [AI Field Debug] Field name:', fieldName);
    console.log('🔍 [AI Field Debug] Received props:', { confidence, aiModel, aiProvider, analysisPrompt, sourceQuotes });
    console.log('🔍 [AI Field Debug] Details object:', details);
    console.log('🔍 [AI Field Debug] Field metadata:', fieldSpecificMetadata);
    if (fieldSpecificMetadata) {
      console.log('🔍 [AI Field Debug] Metadata keys:', Object.keys(fieldSpecificMetadata));
      console.log('🔍 [AI Field Debug] Metadata AI fields:', {
        confidence: fieldSpecificMetadata.confidence,
        aiModel: fieldSpecificMetadata.aiModel,
        aiProvider: fieldSpecificMetadata.aiProvider,
        analysisPrompt: fieldSpecificMetadata.analysisPrompt,
        sourceQuotes: fieldSpecificMetadata.sourceQuotes
      });
    }
  }
  
  const extractedConfidence = fieldSpecificMetadata?.confidence ?? confidence;
  const extractedAnalysisPrompt = fieldSpecificMetadata?.analysisPrompt || 
                                  fieldSpecificMetadata?.details?.analysisPrompt || 
                                  details?.analysisPrompt || 
                                  details?.details?.analysisPrompt || 
                                  analysisPrompt;
  const extractedAiModel = fieldSpecificMetadata?.aiModel || 
                          fieldSpecificMetadata?.details?.aiModel || 
                          details?.aiModel || 
                          details?.details?.aiModel || 
                          aiModel;
  const extractedAiProvider = fieldSpecificMetadata?.aiProvider || 
                             fieldSpecificMetadata?.details?.aiProvider || 
                             details?.aiProvider || 
                             details?.details?.aiProvider || 
                             aiProvider;
  const extractedAnalysisTimestamp = fieldSpecificMetadata?.analysisTimestamp || 
                                    fieldSpecificMetadata?.details?.analysisTimestamp || 
                                    details?.analysisTimestamp || 
                                    details?.details?.analysisTimestamp || 
                                    analysisTimestamp;
  const extractedSourceQuotes = fieldSpecificMetadata?.sourceQuotes || 
                               fieldSpecificMetadata?.details?.sourceQuotes || 
                               details?.sourceQuotes || 
                               details?.details?.sourceQuotes || 
                               evidence;
  const extractedSummary = fieldSpecificMetadata?.summary || 
                          fieldSpecificMetadata?.logicSummary || 
                          fieldSpecificMetadata?.details?.logicSummary || 
                          details?.logicSummary || 
                          details?.details?.logicSummary || 
                          summary;
  const extractedDataSource = fieldSpecificMetadata?.dataSource || dataSource;
  
  // Normalize confidence to 0-100 range if it's in 0-1 range
  const normalizedConfidence = extractedConfidence <= 1 && extractedConfidence > 0 ? extractedConfidence * 100 : extractedConfidence;
  
  // Use extracted values as effective values
  const effectiveAnalysisPrompt = extractedAnalysisPrompt;
  const effectiveAiModel = extractedAiModel;
  const effectiveAiProvider = extractedAiProvider;
  const effectiveAnalysisTimestamp = extractedAnalysisTimestamp;
  const effectiveSourceQuotes = extractedSourceQuotes;
  const effectiveLogicSummary = extractedSummary;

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