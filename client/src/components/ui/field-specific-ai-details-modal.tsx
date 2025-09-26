import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Brain } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SourceQuote {
  quote?: string;
  text?: string;
  speaker?: string;
  timestamp?: string;
  reasoning?: string;
  reason?: string;
  confidence?: number;
  relevance?: number;
}

interface FieldSpecificAIDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  fieldName: string;
  fieldLabel: string;
  fieldValue?: any;
  confidence?: number;
  evidence?: (string | SourceQuote)[];
  analysisPrompt?: string;
  aiModel?: string;
  aiProvider?: string;
  analysisTimestamp?: string;
  logicSummary?: string;
  dataSource?: string;
}

export function FieldSpecificAIDetailsModal({
  isOpen,
  onClose,
  fieldName,
  fieldLabel,
  fieldValue,
  confidence = 0,
  evidence = [],
  analysisPrompt,
  aiModel,
  aiProvider,
  analysisTimestamp,
  logicSummary,
  dataSource = 'ai_analysis'
}: FieldSpecificAIDetailsModalProps) {
  // Normalize confidence to 0-100 range
  const normalizedConfidence = confidence <= 1 && confidence > 0 ? confidence * 100 : confidence;
  const confidencePercent = Math.round(normalizedConfidence);
  
  // Determine confidence level and badge text
  const getConfidenceStatus = () => {
    if (normalizedConfidence >= 90) return { text: 'AI Analyzed - High Confidence', color: 'bg-blue-500' };
    if (normalizedConfidence >= 70) return { text: 'AI Analyzed - Good Confidence', color: 'bg-blue-500' };
    if (normalizedConfidence >= 50) return { text: 'AI Analyzed - Medium Confidence', color: 'bg-yellow-500' };
    return { text: 'AI Analyzed - Low Confidence', color: 'bg-yellow-500' };
  };

  const status = getConfidenceStatus();

  // Process evidence/source quotes
  const processedEvidence = evidence.map((item) => {
    if (typeof item === 'string') {
      return { quote: item };
    }
    return item;
  }).filter(item => {
    const quote = item.quote || item.text || '';
    const reason = item.reason || item.reasoning || '';
    return quote.trim().length > 0 || reason.trim().length > 0;
  });

  // Format field value for display
  const formatFieldValue = (value: any): string => {
    if (!value) return 'Not provided';
    if (Array.isArray(value)) {
      return value.join(', ');
    }
    if (typeof value === 'object') {
      return JSON.stringify(value, null, 2);
    }
    return String(value);
  };

  // Format model name for display
  const formatModelName = (model?: string) => {
    if (!model) return 'GPT-4';
    if (model.includes('gpt-4')) return 'GPT-4';
    if (model.includes('gpt-3')) return 'GPT-3.5';
    if (model.includes('claude')) return 'Claude';
    return model;
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[85vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Brain className="w-5 h-5 text-blue-500" />
            <span>AI Analysis Details - {fieldLabel || fieldName}</span>
          </DialogTitle>
        </DialogHeader>

        <ScrollArea className="max-h-[65vh]">
          <Accordion 
            type="single" 
            collapsible 
            defaultValue="source-status"
            className="w-full space-y-2"
          >
            {/* Source & Status Section - Expanded by Default */}
            <AccordionItem value="source-status" className="border rounded-lg">
              <AccordionTrigger className="px-4 hover:no-underline">
                <span className="font-medium">Source & Status</span>
              </AccordionTrigger>
              <AccordionContent className="px-4 pb-4 space-y-4">
                {/* Status Badge */}
                <div className="flex items-center gap-2">
                  <Badge className={cn("text-white", status.color)}>
                    {status.text}
                  </Badge>
                  <span className="text-sm text-gray-500">{confidencePercent}%</span>
                </div>

                {/* Confidence Progress Bar - Green for high confidence */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-gray-600">Confidence Level</span>
                    <span className="text-sm text-gray-500">{confidencePercent}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                    <div 
                      className={cn(
                        "h-full transition-all",
                        normalizedConfidence >= 90 ? "bg-green-500" : 
                        normalizedConfidence >= 70 ? "bg-blue-500" :
                        normalizedConfidence >= 50 ? "bg-yellow-500" : "bg-red-500"
                      )}
                      style={{ width: `${confidencePercent}%` }}
                    />
                  </div>
                </div>

                {/* Current Value */}
                <div>
                  <h4 className="text-sm font-medium text-gray-700 mb-2">Current Value</h4>
                  <div className="p-3 bg-gray-50 rounded-md">
                    <p className="text-sm text-gray-900 whitespace-pre-wrap">
                      {formatFieldValue(fieldValue)}
                    </p>
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>

            {/* Analysis Prompt Section - Collapsed */}
            <AccordionItem value="analysis-prompt" className="border rounded-lg">
              <AccordionTrigger className="px-4 hover:no-underline">
                <span className="font-medium">Analysis Prompt</span>
              </AccordionTrigger>
              <AccordionContent className="px-4 pb-4">
                <div className="p-3 bg-blue-50 rounded-md">
                  <p className="text-sm text-gray-700 font-mono whitespace-pre-wrap">
                    {analysisPrompt || "No analysis prompt available"}
                  </p>
                </div>
              </AccordionContent>
            </AccordionItem>

            {/* Source Evidence Section - Collapsed */}
            <AccordionItem value="source-evidence" className="border rounded-lg">
              <AccordionTrigger className="px-4 hover:no-underline">
                <span className="font-medium">
                  Source Evidence ({processedEvidence.length} quote{processedEvidence.length !== 1 ? 's' : ''})
                </span>
              </AccordionTrigger>
              <AccordionContent className="px-4 pb-4">
                {processedEvidence.length > 0 ? (
                  <div className="space-y-3">
                    {processedEvidence.map((item, idx) => {
                      const quote = item.quote || item.text || '';
                      const speaker = item.speaker;
                      const timestamp = item.timestamp;
                      const reason = item.reason || item.reasoning;
                      const itemConfidence = item.confidence || item.relevance;

                      return (
                        <div key={idx} className="p-3 bg-green-50 rounded-md border-l-4 border-green-400">
                          {quote && (
                            <p className="text-sm text-gray-700 italic">"{quote}"</p>
                          )}
                          {speaker && (
                            <p className="text-xs text-gray-600 mt-2">— {speaker}</p>
                          )}
                          {timestamp && (
                            <p className="text-xs text-gray-500 mt-1">{timestamp}</p>
                          )}
                          {reason && (
                            <p className="text-xs text-gray-600 mt-2">{reason}</p>
                          )}
                          {itemConfidence && (
                            <p className="text-xs text-gray-500 mt-1">
                              Relevance: {Math.round(itemConfidence * 100)}%
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="p-3 bg-gray-50 rounded-md">
                    <p className="text-sm text-gray-500">No source evidence available</p>
                  </div>
                )}
              </AccordionContent>
            </AccordionItem>

            {/* AI Model Details Section - Collapsed */}
            <AccordionItem value="ai-model-details" className="border rounded-lg">
              <AccordionTrigger className="px-4 hover:no-underline">
                <span className="font-medium">AI Model Details</span>
              </AccordionTrigger>
              <AccordionContent className="px-4 pb-4">
                <div className="p-3 bg-purple-50 rounded-md space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-gray-600">Model:</span>
                    <span className="text-sm text-gray-700">
                      {formatModelName(aiModel)}
                    </span>
                  </div>
                  {aiProvider && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-gray-600">Provider:</span>
                      <span className="text-sm text-gray-700">{aiProvider}</span>
                    </div>
                  )}
                  {dataSource && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-gray-600">Source:</span>
                      <span className="text-sm text-gray-700">
                        {dataSource === 'ai_transcript' ? 'Transcript Analysis' :
                         dataSource === 'ai_analysis' ? 'AI Analysis' :
                         dataSource === 'ghl_crm' ? 'CRM Integration' :
                         dataSource === 'manual_entry' ? 'Manual Entry' : dataSource}
                      </span>
                    </div>
                  )}
                  {analysisTimestamp && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-gray-600">Analyzed:</span>
                      <span className="text-sm text-gray-700">{analysisTimestamp}</span>
                    </div>
                  )}
                  {logicSummary && (
                    <div>
                      <span className="text-sm font-medium text-gray-600">Analysis Logic:</span>
                      <p className="text-sm text-gray-700 mt-1">{logicSummary}</p>
                    </div>
                  )}
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}