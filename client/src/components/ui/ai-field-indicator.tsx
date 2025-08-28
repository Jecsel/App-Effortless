import { useState } from 'react';
import { Brain, Sparkles, ChevronDown, ChevronUp, Code2, Calendar, Cpu } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { getAIFieldConfig, formatConfidence, formatEvidence, AI_FIELD_CLASSES } from '@/utils/aiFieldUtils';
import { FieldVersionButton } from '@/components/ui/field-version-button';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface AIFieldIndicatorProps {
  hasAnalysis: boolean;
  confidence?: number;
  evidence?: any[];
  analysisType?: 'passion' | 'personality' | 'sales' | 'business' | 'techComfort' | 'freeTime' | 'currentReading' | 'businessCore' | 'operational' | 'roleObjectives';
  summary?: string;
  className?: string;
  // Version control props
  shareToken?: string;
  fieldPath?: string;
  fieldName?: string;
  currentValue?: string;
  onVersionRestored?: () => void;
  // Analysis metadata props
  analysisPrompt?: string;
  analysisTimestamp?: string;
  aiProvider?: string;
  aiModel?: string;
}

export function AIFieldIndicator({ 
  hasAnalysis, 
  confidence, 
  evidence, 
  analysisType = 'sales',
  summary,
  className = '',
  shareToken,
  fieldPath,
  fieldName,
  currentValue,
  onVersionRestored,
  analysisPrompt,
  analysisTimestamp,
  aiProvider,
  aiModel
}: AIFieldIndicatorProps) {
  const [isDetailsExpanded, setIsDetailsExpanded] = useState(false);
  
  // Debug logging
  console.log('🔍 [AIFieldIndicator] Component called with props:', {
    hasAnalysis,
    confidence,
    evidence: evidence?.length || 0,
    analysisType,
    fieldPath,
    fieldName,
    summary: summary?.substring(0, 50),
    hasPrompt: !!analysisPrompt,
    aiProvider,
    aiModel
  });
  
  if (!hasAnalysis) {
    console.log('❌ [AIFieldIndicator] Not rendering - hasAnalysis is false');
    return null;
  }

  const config = getAIFieldConfig(analysisType);
  const formattedEvidence = evidence ? formatEvidence(evidence) : [];
  
  // Determine if analysis is unclear/weak (confidence < 60% or no clear evidence)
  const isUnclearAnalysis = (confidence && confidence < 0.6) || 
                           (formattedEvidence.length === 0 && summary && summary.toLowerCase().includes('no clear'));
  
  // Choose icon color based on analysis clarity
  const iconClass = isUnclearAnalysis 
    ? "w-4 h-4 text-yellow-500"
    : "w-4 h-4 text-blue-500";
  
  const getButtonClasses = () => {
    if (isUnclearAnalysis) {
      return "inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium text-yellow-700 bg-yellow-50 border border-yellow-200 rounded-md hover:bg-yellow-100 transition-colors cursor-help";
    }
    return "inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 transition-colors cursor-help";
  };
  
  const getAnalysisLabel = (type?: string) => {
    switch (type) {
      case 'passion':
        return 'AI Analyzed';
      case 'personality':
        return 'AI Analyzed';
      case 'techComfort':
        return 'AI Analyzed';
      case 'operational':
        return 'AI Analyzed';
      case 'businessCore':
        return 'AI Analyzed';
      default:
        return confidence && confidence >= 0.8 ? 'AI Analyzed' : 'AI Suggested';
    }
  };

  return (
    <>
      <div className={`flex items-center gap-2 ${className}`}>
        {/* AI Analysis Badge/Button with Tooltip */}
        <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              className={getButtonClasses()}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
            >
              <Brain className={iconClass} />
              <span>{getAnalysisLabel(analysisType)}</span>
            </button>
          </TooltipTrigger>
          {(formattedEvidence.length > 0 || summary) && (
            <TooltipContent className={AI_FIELD_CLASSES.tooltip.container}>
              <div className="space-y-3">
                <div className={AI_FIELD_CLASSES.tooltip.header}>
                  <div className={`w-5 h-5 ${isUnclearAnalysis ? 'bg-yellow-500' : 'bg-blue-500'} rounded-full flex items-center justify-center`}>
                    <span className="text-white text-xs font-bold">AI</span>
                  </div>
                  <span className={AI_FIELD_CLASSES.tooltip.title}>
                    {isUnclearAnalysis ? 'Unclear Analysis' : 'Supporting Evidence'}
                  </span>
                  {confidence && (
                    <Badge variant="outline" className={AI_FIELD_CLASSES.tooltip.confidence}>
                      {formatConfidence(confidence)}% confidence
                    </Badge>
                  )}
                </div>
                
                {summary && (
                  <div className="mb-3">
                    <p className="text-sm text-gray-700">
                      <strong>Analysis:</strong> {summary}
                    </p>
                  </div>
                )}
                
                {formattedEvidence.length > 0 && (
                  <div className="space-y-3">
                    {formattedEvidence.slice(0, 3).map((quote: any, index: number) => (
                      <div key={index} className="space-y-1">
                        <div className={AI_FIELD_CLASSES.tooltip.quote}>
                          "{quote.quote}"
                        </div>
                        <div className="flex items-center justify-between text-xs text-gray-500">
                          <span className={AI_FIELD_CLASSES.tooltip.speaker}>{quote.speaker}</span>
                          {quote.timestamp && (
                            <span className={AI_FIELD_CLASSES.tooltip.timestamp}>{quote.timestamp}</span>
                          )}
                        </div>
                        {quote.reason && (
                          <div className={AI_FIELD_CLASSES.tooltip.reason}>
                            {quote.reason}
                          </div>
                        )}
                        {quote.confidence && (
                          <div className="text-xs text-right">
                            <Badge variant="secondary" className="bg-green-50 text-green-700 border-green-200">
                              {formatConfidence(quote.confidence)}% confidence
                            </Badge>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                
                {/* Show explanation for unclear analysis */}
                {isUnclearAnalysis && formattedEvidence.length === 0 && (
                  <div className="text-sm text-yellow-700 bg-yellow-50 p-3 rounded-md border border-yellow-200">
                    <p className="font-medium mb-1">Why is this unclear?</p>
                    <p>{summary || "The transcript doesn't contain clear discussion about this topic. This field has been pre-filled based on limited information or industry patterns."}</p>
                  </div>
                )}
                
                {/* Show basic AI analysis info for clear analysis without detailed evidence */}
                {!isUnclearAnalysis && formattedEvidence.length === 0 && summary && (
                  <div className="text-sm text-gray-600">
                    AI analysis applied to this field
                  </div>
                )}
              </div>
            </TooltipContent>
          )}
        </Tooltip>
      </TooltipProvider>
      
      {/* Version Control Button - only show if we have the required props */}
      {shareToken && fieldPath && fieldName && (
        <FieldVersionButton
          shareToken={shareToken}
          fieldPath={fieldPath}
          fieldName={fieldName}
          currentValue={currentValue || ''}
          onVersionRestored={onVersionRestored}
          size="sm"
          showVersionNumber={false}
        />
      )}
      
      {/* Analysis Details Button - only show if we have prompt or metadata */}
      {(analysisPrompt || aiProvider || aiModel) && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setIsDetailsExpanded(!isDetailsExpanded)}
          className="h-6 px-2 py-1 text-xs text-gray-600 hover:text-gray-900"
        >
          <Code2 className="w-3 h-3 mr-1" />
          Analysis Details
          {isDetailsExpanded ? (
            <ChevronUp className="w-3 h-3 ml-1" />
          ) : (
            <ChevronDown className="w-3 h-3 ml-1" />
          )}
        </Button>
      )}
      </div>
      
      {/* Collapsible Analysis Details Section */}
      {isDetailsExpanded && (analysisPrompt || aiProvider || aiModel) && (
        <div className="mt-2 p-3 bg-gray-50 rounded-md border border-gray-200 animate-in fade-in slide-in-from-top-1 duration-200">
        <div className="space-y-3 text-xs">
          {/* Analysis Metadata */}
          <div className="flex flex-wrap gap-3 text-gray-600">
            {aiProvider && (
              <div className="flex items-center gap-1">
                <Cpu className="w-3 h-3" />
                <span className="font-medium">Provider:</span>
                <span className="capitalize">{aiProvider}</span>
              </div>
            )}
            {aiModel && (
              <div className="flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                <span className="font-medium">Model:</span>
                <span>{aiModel}</span>
              </div>
            )}
            {analysisTimestamp && (
              <div className="flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                <span className="font-medium">Analyzed:</span>
                <span>{analysisTimestamp ? new Date(analysisTimestamp).toLocaleString() : ''}</span>
              </div>
            )}
          </div>
          
          {/* Analysis Prompt */}
          {analysisPrompt && (
            <div className="space-y-1">
              <div className="flex items-center gap-1 text-gray-700 font-medium">
                <Code2 className="w-3 h-3" />
                <span>Prompt Used:</span>
              </div>
              <div className="bg-white p-2 rounded border border-gray-200 max-h-48 overflow-y-auto">
                <pre className="whitespace-pre-wrap text-gray-600 font-mono text-xs leading-relaxed">
                  {analysisPrompt}
                </pre>
              </div>
              <div className="text-gray-500 italic">
                This prompt was used to analyze the transcript and extract information for this field.
              </div>
            </div>
          )}
        </div>
      </div>
    )}
    </>
  );
}