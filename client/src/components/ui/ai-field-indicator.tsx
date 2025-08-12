import { Brain, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { getAIFieldConfig, formatConfidence, formatEvidence, AI_FIELD_CLASSES } from '@/utils/aiFieldUtils';
import { FieldVersionButton } from '@/components/ui/field-version-button';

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
  onVersionRestored
}: AIFieldIndicatorProps) {
  if (!hasAnalysis) return null;

  const config = getAIFieldConfig(analysisType);
  const formattedEvidence = evidence ? formatEvidence(evidence) : [];
  
  // Determine if analysis is unclear/weak (confidence < 60% or no clear evidence)
  const isUnclearAnalysis = (confidence && confidence < 0.6) || 
                           (formattedEvidence.length === 0 && summary && summary.toLowerCase().includes('no clear'));
  
  // Choose icon color based on analysis clarity
  const iconClass = isUnclearAnalysis 
    ? "w-4 h-4 text-yellow-500 cursor-help hover:text-yellow-600 transition-colors"
    : "w-4 h-4 text-blue-500 cursor-help hover:text-blue-600 transition-colors";

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {/* Brain Icon with Tooltip - Blue for clear analysis, Yellow for unclear */}
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Brain className={iconClass} />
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

    </div>
  );
}