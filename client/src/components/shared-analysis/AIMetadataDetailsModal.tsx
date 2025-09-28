import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { 
  Loader2, 
  Sparkles, 
  Brain, 
  FileText, 
  Target, 
  CheckCircle,
  AlertCircle,
  ChevronRight,
  Quote
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface FieldMetadata {
  fieldName: string;
  value: any;
  confidence: number;
  model?: string;
  source?: string;
  sourceQuotes?: Array<{
    text: string;
    relevance?: number;
    page?: number;
  }>;
  logicSummary?: string;
  analysisPrompt?: string;
  details?: any;
}

interface StepMetadata {
  stepName: string;
  fields: FieldMetadata[];
  completionPercentage: number;
  overallConfidence: number;
}

interface AIMetadataDetailsModalProps {
  isOpen: boolean;
  onClose?: () => void;
  analysisProgress?: number;
  analysisStage?: 'initializing' | 'analyzing' | 'extracting' | 'finalizing' | 'complete';
  error?: string | null;
  metadata?: {
    step1?: StepMetadata;
    step2?: StepMetadata;
    step3?: StepMetadata;
    step4?: StepMetadata;
    step5?: StepMetadata;
    overallMetrics?: {
      totalFields: number;
      analyzedFields: number;
      averageConfidence: number;
      aiModel: string;
      analysisTime?: string;
    };
  };
  isLoading?: boolean;
  showProgressOnly?: boolean; // When true, shows only progress, when false shows full metadata
}

const STAGE_MESSAGES = {
  initializing: "Preparing your business analysis...",
  analyzing: "Analyzing your transcript data...",
  extracting: "Extracting industry insights...",
  finalizing: "Preparing your personalized recommendations...",
  complete: "Analysis complete!"
};

const STEP_NAMES = {
  step1: 'Personal Profile',
  step2: 'Business Core',
  step3: 'Operational Insights',
  step4: 'Core Role Objectives',
  step5: 'Key Tasks & Responsibilities'
};

export const AIMetadataDetailsModal: React.FC<AIMetadataDetailsModalProps> = ({
  isOpen,
  onClose,
  analysisProgress = 0,
  analysisStage = 'initializing',
  error,
  metadata,
  isLoading = false,
  showProgressOnly = false
}) => {
  const [selectedStep, setSelectedStep] = useState<string>('overview');
  const [expandedFields, setExpandedFields] = useState<Set<string>>(new Set());

  const toggleFieldExpansion = (fieldKey: string) => {
    const newExpanded = new Set(expandedFields);
    if (newExpanded.has(fieldKey)) {
      newExpanded.delete(fieldKey);
    } else {
      newExpanded.add(fieldKey);
    }
    setExpandedFields(newExpanded);
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.8) return 'text-green-600 bg-green-50';
    if (confidence >= 0.6) return 'text-yellow-600 bg-yellow-50';
    return 'text-red-600 bg-red-50';
  };

  const renderFieldMetadata = (field: FieldMetadata, stepKey: string) => {
    const fieldKey = `${stepKey}-${field.fieldName}`;
    const isExpanded = expandedFields.has(fieldKey);
    
    // Check for real sourceQuotes - must have actual content
    const realSourceQuotes = (field.sourceQuotes || field.details?.sourceQuotes || []).filter((q: any) => {
      const quoteText = (q as any).text || (q as any).quote || '';
      const reason = (q as any).reason || '';
      return quoteText.trim().length > 0 || reason.trim().length > 0;
    });
    
    const hasSourceQuotes = realSourceQuotes.length > 0;
    const hasLogic = !!field.logicSummary;
    
    // Don't show field if confidence <= 0.3 or no real quotes
    const fieldConfidence = field.confidence || field.details?.confidence || 0;
    if (fieldConfidence <= 0.3 || !hasSourceQuotes) {
      return null; // Skip this field entirely
    }
    
    return (
      <Card key={fieldKey} className="mb-3">
        <CardHeader 
          className="cursor-pointer pb-3"
          onClick={() => toggleFieldExpansion(fieldKey)}
        >
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Brain className="w-4 h-4 text-blue-500" />
                {field.fieldName}
                <ChevronRight 
                  className={cn(
                    "w-4 h-4 transition-transform text-gray-400",
                    isExpanded && "rotate-90"
                  )}
                />
              </CardTitle>
              <div className="flex items-center gap-2 mt-1">
                <Badge 
                  className={cn(
                    "text-xs",
                    getConfidenceColor(field.confidence)
                  )}
                >
                  {Math.round(field.confidence * 100)}% confidence
                </Badge>
                {field.model && (
                  <Badge variant="outline" className="text-xs">
                    {field.model}
                  </Badge>
                )}
                {field.source && (
                  <Badge variant="secondary" className="text-xs">
                    {field.source}
                  </Badge>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1">
              {hasSourceQuotes && (
                <Badge variant="outline" className="text-xs">
                  <Quote className="w-3 h-3 mr-1" />
                  {field.sourceQuotes?.length || 0}
                </Badge>
              )}
              {hasLogic && (
                <Badge variant="outline" className="text-xs">
                  <Brain className="w-3 h-3" />
                </Badge>
              )}
            </div>
          </div>
        </CardHeader>
        
        {isExpanded && (
          <CardContent className="pt-0 space-y-3">
            {/* Current Value */}
            <div>
              <p className="text-xs font-medium text-gray-500 mb-1">Current Value:</p>
              <div className="p-2 bg-gray-50 rounded text-sm">
                {typeof field.value === 'object' 
                  ? JSON.stringify(field.value, null, 2)
                  : field.value || 'Not set'}
              </div>
            </div>

            {/* Logic Summary - only show if not generic */}
            {field.logicSummary && 
             !field.logicSummary.includes('Data extracted from meeting transcript') && (
              <div>
                <p className="text-xs font-medium text-gray-500 mb-1">AI Logic:</p>
                <div className="p-2 bg-blue-50 rounded text-sm text-blue-900">
                  {field.logicSummary}
                </div>
              </div>
            )}

            {/* Source Quotes - only show if real quotes exist */}
            {hasSourceQuotes && (
              <div>
                <p className="text-xs font-medium text-gray-500 mb-1">Source Evidence:</p>
                <div className="space-y-2">
                  {field.sourceQuotes!.map((quote, idx) => {
                    // Handle both formats: quote.text and quote.quote
                    const quoteText = quote.text || (quote as any).quote || '';
                    const speaker = (quote as any).speaker;
                    const timestamp = (quote as any).timestamp;
                    const reason = (quote as any).reason;
                    const confidence = (quote as any).confidence;
                    
                    // Skip empty quotes
                    if (!quoteText && !reason) return null;
                    
                    return (
                      <div key={idx} className="p-2 bg-gray-50 rounded border-l-2 border-blue-400">
                        {quoteText && <p className="text-sm italic">"{quoteText}"</p>}
                        {speaker && <p className="text-xs text-gray-600 mt-1">— {speaker}</p>}
                        {timestamp && <p className="text-xs text-gray-500">{timestamp}</p>}
                        {reason && <p className="text-xs text-gray-500 mt-1">{reason}</p>}
                        {quote.page && (
                          <p className="text-xs text-gray-500 mt-1">Page {quote.page}</p>
                        )}
                        {(quote.relevance || confidence) && (
                          <p className="text-xs text-gray-500">
                            Relevance: {Math.round((quote.relevance || confidence || 0) * 100)}%
                          </p>
                        )}
                      </div>
                    );
                  }).filter(Boolean)}
                </div>
              </div>
            )}

            {/* Analysis Prompt (if available) */}
            {field.analysisPrompt && (
              <div>
                <p className="text-xs font-medium text-gray-500 mb-1">Analysis Context:</p>
                <div className="p-2 bg-purple-50 rounded text-xs text-purple-900">
                  {field.analysisPrompt}
                </div>
              </div>
            )}
          </CardContent>
        )}
      </Card>
    );
  };

  const renderStepContent = (step: StepMetadata | undefined, stepKey: string) => {
    if (!step) {
      return (
        <div className="text-center py-8 text-gray-500">
          <AlertCircle className="w-8 h-8 mx-auto mb-2" />
          <p>No metadata available for this step yet.</p>
        </div>
      );
    }

    return (
      <div>
        {/* Step Summary */}
        <div className="mb-4 p-3 bg-blue-50 rounded-lg">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-medium text-blue-900">{STEP_NAMES[stepKey as keyof typeof STEP_NAMES]}</h3>
            <div className="flex items-center gap-2">
              <Badge variant="outline">
                {step.fields.length} fields analyzed
              </Badge>
              <Badge className={cn(getConfidenceColor(step.overallConfidence))}>
                {Math.round(step.overallConfidence * 100)}% avg confidence
              </Badge>
            </div>
          </div>
          <Progress value={step.completionPercentage} className="h-2" />
        </div>

        {/* Fields */}
        <ScrollArea className="h-[400px]">
          <div className="space-y-2">
            {step.fields.map(field => renderFieldMetadata(field, stepKey))}
          </div>
        </ScrollArea>
      </div>
    );
  };

  const renderOverview = () => {
    const metrics = metadata?.overallMetrics;
    
    return (
      <div className="space-y-4">
        {/* Overall Metrics */}
        {metrics && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Analysis Overview</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <div className="text-center p-3 bg-gray-50 rounded">
                  <p className="text-2xl font-bold text-blue-600">
                    {metrics.analyzedFields}/{metrics.totalFields}
                  </p>
                  <p className="text-xs text-gray-600">Fields Analyzed</p>
                </div>
                <div className="text-center p-3 bg-gray-50 rounded">
                  <p className="text-2xl font-bold text-green-600">
                    {Math.round(metrics.averageConfidence * 100)}%
                  </p>
                  <p className="text-xs text-gray-600">Average Confidence</p>
                </div>
                <div className="col-span-2 text-center p-3 bg-gray-50 rounded">
                  <Badge variant="outline" className="mb-1">
                    {metrics.aiModel}
                  </Badge>
                  <p className="text-xs text-gray-600">AI Model Used</p>
                </div>
                {metrics.analysisTime && (
                  <div className="col-span-2 text-center p-3 bg-gray-50 rounded">
                    <p className="text-sm text-gray-600">
                      Analysis completed in {metrics.analysisTime}
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step Summaries */}
        <div className="space-y-2">
          {['step1', 'step2', 'step3', 'step4', 'step5'].map(stepKey => {
            const step = metadata?.[stepKey as keyof typeof metadata] as StepMetadata | undefined;
            if (!step) return null;
            
            return (
              <Card 
                key={stepKey}
                className="cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => setSelectedStep(stepKey)}
              >
                <CardHeader className="py-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CheckCircle className="w-4 h-4 text-green-500" />
                      <CardTitle className="text-sm">
                        {STEP_NAMES[stepKey as keyof typeof STEP_NAMES]}
                      </CardTitle>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-xs">
                        {step.fields.length} fields
                      </Badge>
                      <Badge className={cn("text-xs", getConfidenceColor(step.overallConfidence))}>
                        {Math.round(step.overallConfidence * 100)}%
                      </Badge>
                      <ChevronRight className="w-4 h-4 text-gray-400" />
                    </div>
                  </div>
                </CardHeader>
              </Card>
            );
          })}
        </div>
      </div>
    );
  };

  // If showing progress only mode
  if (showProgressOnly) {
    return (
      <Dialog open={isOpen} onOpenChange={() => {}}>
        <DialogContent 
          className="sm:max-w-[600px] bg-white dark:bg-gray-950"
          onPointerDownOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => e.preventDefault()}
        >
          <DialogHeader className="text-center">
            <DialogTitle className="flex items-center justify-center gap-2 text-xl">
              <Sparkles className="w-6 h-6 text-blue-600 animate-pulse" />
              <span>AI Analysis in Progress</span>
            </DialogTitle>
            <DialogDescription className="text-base mt-2">
              {error ? (
                <span className="text-red-600">{error}</span>
              ) : (
                STAGE_MESSAGES[analysisStage]
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <div className="flex justify-between text-sm text-gray-600">
                <span>Progress</span>
                <span>{Math.round(analysisProgress)}%</span>
              </div>
              <Progress value={analysisProgress} className="h-2" />
            </div>

            {!error && analysisStage !== 'complete' && (
              <div className="flex justify-center">
                <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  // Full metadata display mode
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[800px] max-h-[80vh] bg-white dark:bg-gray-950">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Brain className="w-5 h-5 text-blue-600" />
            AI Analysis Details
          </DialogTitle>
          <DialogDescription>
            Comprehensive metadata and insights from AI analysis
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
          </div>
        ) : error ? (
          <div className="p-4 bg-red-50 rounded-lg text-red-600">
            <AlertCircle className="w-5 h-5 inline mr-2" />
            {error}
          </div>
        ) : (
          <Tabs value={selectedStep} onValueChange={setSelectedStep} className="w-full">
            <TabsList className="grid w-full grid-cols-6">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="step1">Step 1</TabsTrigger>
              <TabsTrigger value="step2">Step 2</TabsTrigger>
              <TabsTrigger value="step3">Step 3</TabsTrigger>
              <TabsTrigger value="step4">Step 4</TabsTrigger>
              <TabsTrigger value="step5">Step 5</TabsTrigger>
            </TabsList>

            <div className="mt-4">
              <TabsContent value="overview">
                {renderOverview()}
              </TabsContent>
              
              {['step1', 'step2', 'step3', 'step4', 'step5'].map(stepKey => (
                <TabsContent key={stepKey} value={stepKey}>
                  {renderStepContent(
                    metadata?.[stepKey as keyof typeof metadata] as StepMetadata | undefined,
                    stepKey
                  )}
                </TabsContent>
              ))}
            </div>
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  );
};