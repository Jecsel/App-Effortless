import { Brain, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { getAIFieldConfig, formatConfidence, formatEvidence, AI_FIELD_CLASSES } from '@/utils/aiFieldUtils';

interface AIFieldIndicatorProps {
  hasAnalysis: boolean;
  confidence?: number;
  evidence?: any[];
  analysisType?: 'passion' | 'personality' | 'sales' | 'business' | 'techComfort' | 'freeTime' | 'currentReading' | 'businessCore' | 'operational' | 'roleObjectives';
  summary?: string;
  className?: string;
}

export function AIFieldIndicator({ 
  hasAnalysis, 
  confidence, 
  evidence, 
  analysisType = 'sales',
  summary,
  className = '' 
}: AIFieldIndicatorProps) {
  if (!hasAnalysis) return null;

  const config = getAIFieldConfig(analysisType);
  const formattedEvidence = evidence ? formatEvidence(evidence) : [];

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {/* Blue Brain Icon with Optional Tooltip */}
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Brain className="w-4 h-4 text-blue-500 cursor-help hover:text-blue-600 transition-colors" />
          </TooltipTrigger>
          {(formattedEvidence.length > 0 || summary) && (
            <TooltipContent className={AI_FIELD_CLASSES.tooltip.container}>
              <div className="space-y-3">
                <div className={AI_FIELD_CLASSES.tooltip.header}>
                  <div className="w-5 h-5 bg-blue-500 rounded-full flex items-center justify-center">
                    <span className="text-white text-xs font-bold">AI</span>
                  </div>
                  <span className={AI_FIELD_CLASSES.tooltip.title}>Supporting Evidence</span>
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
                
                {/* Show basic AI analysis info even without detailed evidence */}
                {formattedEvidence.length === 0 && summary && (
                  <div className="text-sm text-gray-600">
                    AI analysis applied to this field
                  </div>
                )}
              </div>
            </TooltipContent>
          )}
        </Tooltip>
      </TooltipProvider>
      
      {/* AI Analyzed Badge */}
      <Badge variant="secondary" className="text-xs bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100">
        <Brain className="w-3 h-3 mr-1" />
        AI Analyzed
      </Badge>
      
      {/* Display confidence percentage prominently */}
      {confidence && (
        <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-300">
          {formatConfidence(confidence)}% confidence
        </Badge>
      )}
    </div>
  );
}