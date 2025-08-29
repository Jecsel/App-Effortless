import React, { useState } from 'react';
import { Brain, X, Clock, Cpu, FileText, AlertCircle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { format } from 'date-fns';
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';

interface AIFieldIndicatorProps {
  confidence?: number;
  evidence?: string[];
  analysisType?: 'sales' | 'passion' | 'personality' | 'techComfort' | 'operational' | 'businessCore';
  summary?: string;
  className?: string;
  fieldName: string;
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
}

export function AIFieldIndicator({ 
  confidence = 0, 
  evidence = [], 
  analysisType = 'sales',
  summary,
  className = '',
  fieldName,
  fieldValue,
  analysisPrompt,
  analysisTimestamp,
  aiProvider,
  aiModel,
  hasAnalysis: hasAnalysisOverride,
  shareToken,
  fieldPath,
  currentValue,
  onVersionRestored
}: AIFieldIndicatorProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Determine if AI analysis exists and confidence level
  const hasAnalysis = hasAnalysisOverride !== undefined ? hasAnalysisOverride : (confidence > 0 || evidence.length > 0 || !!summary);
  const isHighConfidence = confidence > 70;
  
  // Determine icon color based on analysis status and confidence
  const getIconColor = () => {
    if (!hasAnalysis) return 'text-gray-400'; // No analysis
    if (!isHighConfidence) return 'text-gray-500'; // Low confidence  
    return 'text-blue-500'; // High confidence (71% or more)
  };
  
  const getStatusBadge = () => {
    if (!hasAnalysis) return { text: 'Not Analyzed', variant: 'secondary' as const };
    if (confidence >= 90) return { text: 'High Confidence', variant: 'default' as const };
    if (confidence > 70) return { text: 'Good Confidence', variant: 'default' as const };
    if (confidence >= 50) return { text: 'Medium Confidence', variant: 'secondary' as const };
    return { text: 'Low Confidence', variant: 'outline' as const };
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
        title={hasAnalysis ? `AI Analysis: ${Math.round(confidence)}% confidence` : 'No AI analysis available'}
      >
        <Brain className={`w-4 h-4 ${getIconColor()}`} />
      </button>

      {/* Analysis Details Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Brain className={`w-5 h-5 ${getIconColor()}`} />
                <span>AI Analysis Details - {fieldName}</span>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsModalOpen(false)}
                className="h-6 w-6 -mr-2 -mt-2"
              >
                <X className="h-4 w-4" />
              </Button>
            </DialogTitle>
          </DialogHeader>
          
          <ScrollArea className="max-h-[60vh]">
            <div className="space-y-4 pr-4">
              {/* Status Badge */}
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-600">Status:</span>
                <Badge variant={getStatusBadge().variant}>
                  {getStatusBadge().text}
                </Badge>
              </div>

              {/* Confidence Score */}
              {hasAnalysis && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-gray-600">Confidence Level</span>
                    <span className="text-sm font-bold">
                      {confidence ? `${Math.round(confidence)}%` : 'N/A'}
                    </span>
                  </div>
                  {confidence > 0 && (
                    <div className="relative w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                      <div 
                        className={`absolute inset-y-0 left-0 ${isHighConfidence ? 'bg-blue-500' : 'bg-gray-400'} rounded-full transition-all`}
                        style={{ width: `${confidence}%` }}
                      />
                    </div>
                  )}
                </div>
              )}
              
              {/* Current Field Value */}
              {fieldValue && (
                <div>
                  <h4 className="text-sm font-medium text-gray-700 mb-2">Current Value</h4>
                  <Card className="p-3 bg-gray-50">
                    {Array.isArray(fieldValue) ? (
                      <ul className="space-y-1">
                        {fieldValue.map((item, idx) => (
                          <li key={idx} className="text-sm text-gray-600">• {item}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-gray-600">{fieldValue || 'No value set'}</p>
                    )}
                  </Card>
                </div>
              )}
              
              {/* Analysis Summary */}
              {summary && (
                <div>
                  <h4 className="text-sm font-medium text-gray-700 mb-2">Analysis Summary</h4>
                  <p className="text-sm text-gray-600">{summary}</p>
                </div>
              )}
              
              {/* Evidence from Transcript */}
              {evidence && evidence.length > 0 && (
                <div>
                  <h4 className="text-sm font-medium text-gray-700 mb-2">
                    Evidence from Transcript ({evidence.length} quote{evidence.length !== 1 ? 's' : ''})
                  </h4>
                  <div className="space-y-2">
                    {evidence.map((quote, idx) => (
                      <Card key={idx} className="p-3 bg-blue-50 border-blue-200">
                        <p className="text-sm text-gray-700 italic">"{quote}"</p>
                      </Card>
                    ))}
                  </div>
                </div>
              )}
              
              {/* Analysis Details */}
              {(analysisPrompt || aiModel || analysisTimestamp) && (
                <div>
                  <h4 className="text-sm font-medium text-gray-700 mb-2">Technical Details</h4>
                  <Card className="p-3 space-y-2">
                    {aiModel && (
                      <div className="flex items-center gap-2 text-sm">
                        <Cpu className="w-4 h-4 text-gray-500" />
                        <span className="text-gray-600">Model:</span>
                        <span className="font-medium">{aiProvider || 'AI'} - {aiModel}</span>
                      </div>
                    )}
                    {analysisTimestamp && (
                      <div className="flex items-center gap-2 text-sm">
                        <Clock className="w-4 h-4 text-gray-500" />
                        <span className="text-gray-600">Analyzed:</span>
                        <span className="font-medium">
                          {format(new Date(analysisTimestamp), 'MMM d, yyyy h:mm a')}
                        </span>
                      </div>
                    )}
                    {analysisPrompt && (
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-sm">
                          <FileText className="w-4 h-4 text-gray-500" />
                          <span className="text-gray-600">Prompt Used:</span>
                        </div>
                        <div className="bg-gray-100 p-2 rounded text-xs font-mono text-gray-700 max-h-32 overflow-y-auto">
                          {analysisPrompt}
                        </div>
                      </div>
                    )}
                  </Card>
                </div>
              )}
              
              {/* No Analysis Message */}
              {!hasAnalysis && (
                <div className="flex items-center gap-2 p-4 bg-gray-50 rounded-lg">
                  <AlertCircle className="w-5 h-5 text-gray-400" />
                  <div>
                    <p className="text-sm text-gray-600">No AI analysis available for this field</p>
                    <p className="text-xs text-gray-500 mt-1">
                      This field has not been analyzed by AI or was manually entered.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </>
  );
}