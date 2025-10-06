import { useState, useEffect } from 'react';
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
import { Brain } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';

interface FieldAnalysisModalProps {
  fieldName: string;
  fieldLabel: string;
  isOpen: boolean;
  onClose: () => void;
  analysisData?: {
    sourceStatus?: {
      source: string;
      status: string;
      confidence?: number;
    };
    analysisPrompt?: {
      prompt: string;
      variables?: Record<string, any>;
    };
    sourceEvidence?: Array<{
      quote: string;
      speaker?: string;
      timestamp?: string;
      confidence?: number;
      reason?: string;
    }>;
    aiModelDetails?: {
      model: string;
      provider: string;
      temperature?: number;
      timestamp?: string;
    };
  };
}

export const FieldAnalysisModal = ({
  fieldName,
  fieldLabel,
  isOpen,
  onClose,
  analysisData = {}
}: FieldAnalysisModalProps) => {
  // Auto-expand sections that have meaningful data
  const getInitialOpenItems = () => {
    const items = ['source-status'];
    
    // Add source-evidence if there are quotes
    if (analysisData.sourceEvidence && analysisData.sourceEvidence.length > 0) {
      items.push('source-evidence');
    }
    
    // Add AI model if it has real model info (not N/A)
    if (analysisData.aiModelDetails?.model && 
        !analysisData.aiModelDetails.model.includes('N/A')) {
      items.push('ai-model');
    }
    
    // Add analysis prompt if it has a real prompt (not placeholder text)
    if (analysisData.analysisPrompt?.prompt && 
        !analysisData.analysisPrompt.prompt.includes('Field value entered') &&
        !analysisData.analysisPrompt.prompt.includes('Data imported')) {
      items.push('analysis-prompt');
    }
    
    return items;
  };
  
  const [openItems, setOpenItems] = useState<string[]>(getInitialOpenItems());
  
  // Update open items when analysisData changes
  useEffect(() => {
    setOpenItems(getInitialOpenItems());
    
    // Log for debugging
    if (isOpen) {
      console.log('FieldAnalysisModal - Analysis Data:', {
        fieldName,
        fieldLabel,
        hasSourceEvidence: analysisData.sourceEvidence?.length || 0,
        sourceEvidence: analysisData.sourceEvidence,
        aiModel: analysisData.aiModelDetails,
        sourceStatus: analysisData.sourceStatus,
        analysisPrompt: analysisData.analysisPrompt
      });
    }
  }, [analysisData, isOpen]);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Brain className="h-5 w-5 text-yellow-600" />
            <span>AI Analysis Details - {fieldLabel}</span>
          </DialogTitle>
        </DialogHeader>

        <ScrollArea className="h-[60vh] pr-4">
          <Accordion 
            type="multiple" 
            value={openItems}
            onValueChange={setOpenItems}
            className="w-full"
          >
            {/* Source & Status Accordion */}
            <AccordionItem value="source-status">
              <AccordionTrigger className="flex justify-between">
                <span>Source & Status</span>
                {analysisData.sourceStatus?.confidence && (
                  <Badge variant="outline" className="ml-2 text-xs">
                    {analysisData.sourceStatus.confidence}% confidence
                  </Badge>
                )}
              </AccordionTrigger>
              <AccordionContent>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Source:</span>
                    <Badge variant="secondary">
                      {analysisData.sourceStatus?.source || 'Transcript Analysis'}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Status:</span>
                    <Badge variant={analysisData.sourceStatus?.status === 'verified' ? 'default' : 'outline'}>
                      {analysisData.sourceStatus?.status || 'Extracted'}
                    </Badge>
                  </div>
                  {analysisData.sourceStatus?.confidence && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">Confidence:</span>
                      <span className="text-sm text-muted-foreground">
                        {analysisData.sourceStatus.confidence}%
                      </span>
                    </div>
                  )}
                </div>
              </AccordionContent>
            </AccordionItem>

            {/* Analysis Prompt Accordion */}
            <AccordionItem value="analysis-prompt">
              <AccordionTrigger>Analysis Prompt</AccordionTrigger>
              <AccordionContent>
                <div className="space-y-3">
                  <div className="p-3 bg-muted rounded-md">
                    <pre className="text-sm whitespace-pre-wrap">
                      {analysisData.analysisPrompt?.prompt || 
                       `Extract and analyze ${fieldLabel} from the transcript using AI-powered analysis.`}
                    </pre>
                  </div>
                  {analysisData.analysisPrompt?.variables && (
                    <div className="space-y-1">
                      <span className="text-sm font-medium">Variables:</span>
                      <div className="flex flex-wrap gap-1">
                        {Object.entries(analysisData.analysisPrompt.variables).map(([key, value]) => (
                          <Badge key={key} variant="outline" className="text-xs">
                            {key}: {String(value)}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </AccordionContent>
            </AccordionItem>

            {/* Source Evidence Accordion */}
            <AccordionItem value="source-evidence">
              <AccordionTrigger className="flex justify-between">
                <span>Source Evidence</span>
                {analysisData.sourceEvidence && analysisData.sourceEvidence.length > 0 && (
                  <Badge variant="default" className="ml-2">
                    {analysisData.sourceEvidence.length} quote{analysisData.sourceEvidence.length !== 1 ? 's' : ''}
                  </Badge>
                )}
              </AccordionTrigger>
              <AccordionContent>
                <div className="space-y-3">
                  {analysisData.sourceEvidence && analysisData.sourceEvidence.length > 0 ? (
                    analysisData.sourceEvidence.map((evidence, idx) => (
                      <div key={idx} className="p-3 bg-muted rounded-md space-y-2">
                        <blockquote className="text-sm italic">
                          "{evidence.quote}"
                        </blockquote>
                        <div className="space-y-1">
                          {(evidence.speaker || evidence.timestamp) && (
                            <div className="flex gap-4 text-xs text-muted-foreground">
                              {evidence.speaker && (
                                <span>Speaker: {evidence.speaker}</span>
                              )}
                              {evidence.timestamp && (
                                <span>Time: {evidence.timestamp}</span>
                              )}
                            </div>
                          )}
                          {evidence.confidence !== undefined && (
                            <div className="flex items-center gap-2 text-xs">
                              <span className="text-muted-foreground">Confidence:</span>
                              <Badge variant={evidence.confidence > 70 ? "default" : evidence.confidence > 40 ? "secondary" : "outline"} className="text-xs">
                                {evidence.confidence}%
                              </Badge>
                            </div>
                          )}
                          {evidence.reason && (
                            <div className="text-xs">
                              <span className="text-muted-foreground">Reason: </span>
                              <span className="text-muted-foreground italic">{evidence.reason}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      No source quotes available for this field.
                    </p>
                  )}
                </div>
              </AccordionContent>
            </AccordionItem>

            {/* AI Model Details Accordion */}
            <AccordionItem value="ai-model">
              <AccordionTrigger>AI Model Details</AccordionTrigger>
              <AccordionContent>
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="text-sm font-medium">Model:</span>
                      <p className="text-sm text-muted-foreground">
                        {analysisData.aiModelDetails?.model || 'Claude 3 Sonnet'}
                      </p>
                    </div>
                    <div>
                      <span className="text-sm font-medium">Provider:</span>
                      <p className="text-sm text-muted-foreground">
                        {analysisData.aiModelDetails?.provider || 'Anthropic'}
                      </p>
                    </div>
                    {analysisData.aiModelDetails?.temperature !== undefined && (
                      <div>
                        <span className="text-sm font-medium">Temperature:</span>
                        <p className="text-sm text-muted-foreground">
                          {analysisData.aiModelDetails.temperature}
                        </p>
                      </div>
                    )}
                    {analysisData.aiModelDetails?.timestamp && (
                      <div>
                        <span className="text-sm font-medium">Analyzed:</span>
                        <p className="text-sm text-muted-foreground">
                          {new Date(analysisData.aiModelDetails.timestamp).toLocaleString()}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
};