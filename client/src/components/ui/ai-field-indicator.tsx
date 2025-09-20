import React, { useState } from 'react';
import { Brain, X, Clock, Cpu, FileText, AlertCircle, User, MessageSquare, Target, Info, Copy, Check } from 'lucide-react';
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
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';

// Enhanced evidence structure to match backend data
interface EvidenceQuote {
  quote: string;
  speaker?: string;
  timestamp?: string;
  reasoning?: string;
  confidence?: number;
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
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  
  // Debug logging when modal opens
  React.useEffect(() => {
    if (isModalOpen) {
      console.log(`🧠 [AI FIELD DEBUG] ${fieldName} Analysis Details:`, {
        dataSource,
        confidence,
        hasAnalysis: hasAnalysisOverride !== undefined ? hasAnalysisOverride : (confidence > 0 || evidence.length > 0 || !!summary),
        evidence: evidence?.length || 0,
        summary: !!summary,
        analysisPrompt: !!analysisPrompt,
        effectiveAnalysisPrompt: !!(details?.analysisPrompt || analysisPrompt),
        aiModel: !!aiModel,
        effectiveAiModel: !!(details?.aiModel || aiModel),
        aiProvider: !!aiProvider,
        effectiveAiProvider: !!(details?.aiProvider || aiProvider),
        analysisTimestamp: !!analysisTimestamp,
        effectiveAnalysisTimestamp: !!(details?.analysisTimestamp || analysisTimestamp),
        details: {
          hasDetails: !!details,
          analysisPrompt: !!details?.analysisPrompt,
          transcript: !!details?.transcript,
          sourceQuotes: details?.sourceQuotes?.length || 0,
          logicSummary: !!details?.logicSummary,
          aiModel: !!details?.aiModel,
          aiProvider: !!details?.aiProvider,
          analysisTimestamp: !!details?.analysisTimestamp
        },
        sectionsVisible: {
          sourceStatus: true, // Always visible
          analysisPrompt: !!(details?.analysisPrompt || analysisPrompt) && (dataSource === 'ai_transcript' || dataSource === 'ai_analysis'),
          transcript: !!details?.transcript && (dataSource === 'ai_transcript' || dataSource === 'ai_analysis'),
          sourceEvidence: ((details?.sourceQuotes || evidence)?.length || 0) > 0,
          aiModelDetails: (!!(details?.aiModel || aiModel) || !!(details?.analysisTimestamp || analysisTimestamp)) && (dataSource === 'ai_transcript' || dataSource === 'ai_analysis')
        }
      });
    }
  }, [isModalOpen, fieldName, dataSource, confidence, evidence, summary, analysisPrompt, aiModel, aiProvider, analysisTimestamp, details, hasAnalysisOverride]);
  
  // Merge legacy props with new details structure
  const effectiveAnalysisPrompt = details?.analysisPrompt || analysisPrompt;
  const effectiveAiModel = details?.aiModel || aiModel;
  const effectiveAiProvider = details?.aiProvider || aiProvider;
  const effectiveAnalysisTimestamp = details?.analysisTimestamp || analysisTimestamp;
  const effectiveSourceQuotes = details?.sourceQuotes || evidence;
  
  // Copy to clipboard function
  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  // Determine if AI analysis exists and confidence level
  const hasAnalysis = hasAnalysisOverride !== undefined ? hasAnalysisOverride : (confidence > 0 || evidence.length > 0 || !!summary);
  const isHighConfidence = confidence > 70;
  
  // Determine icon color based on analysis status and confidence
  const getIconColor = () => {
    if (!hasAnalysis) return 'text-gray-400'; // No analysis
    if (!isHighConfidence) return 'text-amber-500'; // Low confidence  
    return 'text-blue-500'; // High confidence (71% or more)
  };
  
  const getStatusBadge = () => {
    // If data came from a specific source, show that
    if (dataSource === 'ghl_crm') {
      return { text: 'Synced with CRM', variant: 'secondary' as const, icon: '🔄' };
    }
    if (dataSource === 'manual_entry') {
      return { text: 'Manually Entered', variant: 'outline' as const, icon: '✏️' };
    }
    if (dataSource === 'ai_transcript' || dataSource === 'ai_analysis') {
      if (confidence >= 90) return { text: 'AI Analyzed - High Confidence', variant: 'default' as const, icon: '🤖' };
      if (confidence > 70) return { text: 'AI Analyzed - Good Confidence', variant: 'default' as const, icon: '🤖' };
      if (confidence >= 50) return { text: 'AI Analyzed - Medium Confidence', variant: 'secondary' as const, icon: '🤖' };
      return { text: 'AI Analyzed - Low Confidence', variant: 'outline' as const, icon: '🤖' };
    }
    
    // Default case
    if (!hasAnalysis) return { text: 'Not Analyzed', variant: 'secondary' as const, icon: '❔' };
    if (confidence >= 90) return { text: 'High Confidence', variant: 'default' as const, icon: '✅' };
    if (confidence > 70) return { text: 'Good Confidence', variant: 'default' as const, icon: '👍' };
    if (confidence >= 50) return { text: 'Medium Confidence', variant: 'secondary' as const, icon: '⚠️' };
    return { text: 'Low Confidence', variant: 'outline' as const, icon: '⚠️' };
  };

  // Helper to check if evidence is structured or simple string
  const isStructuredEvidence = (item: string | EvidenceQuote): item is EvidenceQuote => {
    return typeof item === 'object' && 'quote' in item;
  };

  // Format timestamp for display
  const formatTimestamp = (timestamp: string) => {
    if (!timestamp) return '';
    // If it's in seconds format (like "00:15:32"), return as is
    if (/^\d{2}:\d{2}:\d{2}$/.test(timestamp)) {
      return timestamp;
    }
    // Otherwise try to parse as date
    try {
      return format(new Date(timestamp), 'h:mm:ss a');
    } catch {
      return timestamp;
    }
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
        title={hasAnalysis ? `AI Analysis: ${Math.round(confidence)}% confidence` : 'AI analysis details'}
      >
        <Brain className={`w-4 h-4 ${getIconColor()}`} />
      </button>

      {/* Analysis Details Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-3xl max-h-[85vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Brain className={`w-5 h-5 ${getIconColor()}`} />
              <span>AI Analysis Details - {fieldName}</span>
            </DialogTitle>
          </DialogHeader>
          
          <ScrollArea className="max-h-[65vh]">
            {/* Use Accordion for organized sections */}
            <Accordion 
              type="single" 
              collapsible 
              defaultValue="source-status"
              className="pr-4"
            >
              {/* Source & Status Section */}
              <AccordionItem value="source-status" className="border-b">
                <AccordionTrigger>Source & Status</AccordionTrigger>
                <AccordionContent>
                  <div className="space-y-4">
                    {/* Status Badge */}
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-gray-600">Status:</span>
                      <Badge variant={getStatusBadge().variant} className="flex items-center gap-1">
                        {getStatusBadge().icon && <span>{getStatusBadge().icon}</span>}
                        {getStatusBadge().text}
                      </Badge>
                      {hasAnalysis && confidence > 0 && (dataSource === 'ai_transcript' || dataSource === 'ai_analysis') && (
                        <span className="text-xs text-gray-500 ml-2">
                          {Math.round(confidence)}% confidence
                        </span>
                      )}
                    </div>

                    {/* Confidence Score Visual */}
                    {hasAnalysis && confidence > 0 && (
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm text-gray-600">Confidence Level</span>
                          <span className="text-sm font-bold">
                            {Math.round(confidence)}%
                          </span>
                        </div>
                        <div className="relative w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                          <div 
                            className={`absolute inset-y-0 left-0 ${
                              confidence >= 90 ? 'bg-green-500' :
                              confidence >= 70 ? 'bg-blue-500' :
                              confidence >= 50 ? 'bg-amber-500' :
                              'bg-gray-400'
                            } rounded-full transition-all`}
                            style={{ width: `${confidence}%` }}
                          />
                        </div>
                        <div className="flex justify-between mt-1">
                          <span className="text-xs text-gray-500">0%</span>
                          <span className="text-xs text-gray-500">50%</span>
                          <span className="text-xs text-gray-500">100%</span>
                        </div>
                      </div>
                    )}
              
                    {/* Current Field Value */}
                    {fieldValue && (
                      <div>
                        <h4 className="text-sm font-medium text-gray-700 mb-2">Current Value</h4>
                        <Card className="p-3 bg-gray-50">
                          {Array.isArray(fieldValue) ? (
                            fieldValue.length > 0 ? (
                              <ul className="space-y-1">
                                {fieldValue.map((item, idx) => (
                                  <li key={idx} className="text-sm text-gray-700 flex items-start">
                                    <span className="text-blue-500 mr-2">•</span>
                                    <span>{item}</span>
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <p className="text-sm text-gray-500 italic">No values set</p>
                            )
                          ) : (
                            <p className="text-sm text-gray-700">{fieldValue || 'No value set'}</p>
                          )}
                        </Card>
                      </div>
                    )}
              
                    {/* Data Source Information for GHL */}
                    {dataSource === 'ghl_crm' && (
                      <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                        <div className="flex items-start gap-3">
                          <Info className="w-5 h-5 text-blue-600 mt-0.5" />
                          <div className="flex-1">
                            <p className="text-sm font-medium text-gray-800">
                              Data Synced from GoHighLevel CRM
                            </p>
                            <div className="mt-2 space-y-2">
                              <p className="text-sm text-gray-600">
                                {notAnalyzedReason || 
                                 'This information is synchronized from your GoHighLevel contact record and stays up-to-date with your CRM.'}
                              </p>
                              <p className="text-xs text-gray-500">
                                This data was not extracted from the meeting transcript. It reflects the current information stored in your CRM system and updates automatically when your CRM data changes.
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                    
                    {/* Data Source Information for Manual Entry */}
                    {dataSource === 'manual_entry' && (
                      <div className="p-4 bg-gray-50 rounded-lg border border-gray-300">
                        <div className="flex items-start gap-3">
                          <Info className="w-5 h-5 text-gray-600 mt-0.5" />
                          <div className="flex-1">
                            <p className="text-sm font-medium text-gray-800">
                              Manually Entered Data
                            </p>
                            <div className="mt-2 space-y-2">
                              <p className="text-sm text-gray-600">
                                {notAnalyzedReason || 
                                 'This value was entered manually, not extracted from the meeting transcript.'}
                              </p>
                              <p className="text-xs text-gray-500">
                                You or someone else typed this information directly into the form.
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                    
                    {/* No Analysis Message */}
                    {!hasAnalysis && dataSource === 'unknown' && (
                      <div className="p-4 bg-amber-50 rounded-lg border border-amber-200">
                        <div className="flex items-start gap-3">
                          <AlertCircle className="w-5 h-5 text-amber-600 mt-0.5" />
                          <div className="flex-1">
                            <p className="text-sm font-medium text-gray-800">
                              No AI analysis available for this field
                            </p>
                            <div className="mt-2 space-y-2">
                              <p className="text-sm text-gray-600">
                                {notAnalyzedReason || 
                                 'This topic was not discussed in the meeting transcript.'}
                              </p>
                              <div className="text-xs text-gray-500 space-y-1">
                                <p>Possible reasons:</p>
                                <ul className="ml-4 space-y-1">
                                  <li>• Topic wasn't covered in the conversation</li>
                                  <li>• Information was too vague to extract</li>
                                  <li>• Field requires manual input</li>
                                </ul>
                              </div>
                              <p className="text-sm text-blue-600 font-medium mt-2">
                                ℹ️ You can manually add or edit this information
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </AccordionContent>
              </AccordionItem>
              
              {/* Analysis Prompt Section - Only for AI analyzed fields */}
              {effectiveAnalysisPrompt && (dataSource === 'ai_transcript' || dataSource === 'ai_analysis') && (
                <AccordionItem value="analysis-prompt" className="border-b">
                  <AccordionTrigger>Analysis Prompt</AccordionTrigger>
                  <AccordionContent>
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1">
                          <p className="text-xs text-gray-500 mb-2">
                            The exact prompt used to analyze the transcript:
                          </p>
                          <Card className="p-3 bg-gray-50">
                            <pre className="text-sm text-gray-700 whitespace-pre-wrap font-mono">
                              {effectiveAnalysisPrompt}
                            </pre>
                          </Card>
                        </div>
                        <Button
                          size="icon"
                          variant="outline"
                          onClick={() => copyToClipboard(effectiveAnalysisPrompt)}
                          className="flex-shrink-0"
                          title="Copy prompt to clipboard"
                        >
                          {copiedPrompt ? (
                            <Check className="h-4 w-4 text-green-600" />
                          ) : (
                            <Copy className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                      {details?.logicSummary && (
                        <div>
                          <p className="text-xs text-gray-500 mb-1">Analysis approach:</p>
                          <p className="text-sm text-gray-600">{details.logicSummary}</p>
                        </div>
                      )}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              )}
              
              {/* Transcript Section - Separate from Analysis Prompt */}
              {details?.transcript && (dataSource === 'ai_transcript' || dataSource === 'ai_analysis') && (
                <AccordionItem value="transcript" className="border-b">
                  <AccordionTrigger>Transcript</AccordionTrigger>
                  <AccordionContent>
                    <div className="space-y-3">
                      <p className="text-xs text-gray-500 mb-2">
                        The relevant portion of the meeting transcript analyzed for this field:
                      </p>
                      <Card className="p-3 bg-gray-50">
                        <ScrollArea className="max-h-64">
                          <pre className="text-sm text-gray-700 whitespace-pre-wrap">
                            {details.transcript}
                          </pre>
                        </ScrollArea>
                      </Card>
                    </div>
                  </AccordionContent>
                </AccordionItem>
              )}
              
              {/* Source Evidence Section */}
              {effectiveSourceQuotes && effectiveSourceQuotes.length > 0 && (
                <AccordionItem value="source-evidence" className="border-b">
                  <AccordionTrigger>
                    Source Evidence ({effectiveSourceQuotes.length} quote{effectiveSourceQuotes.length !== 1 ? 's' : ''})
                  </AccordionTrigger>
                  <AccordionContent>
                    <div className="space-y-3">
                      {(summary || details?.logicSummary) && (
                        <div className="mb-4">
                          <h4 className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-1">
                            <Info className="w-4 h-4" />
                            Analysis Summary
                          </h4>
                          <Card className="p-3 bg-blue-50 border-blue-200">
                            <p className="text-sm text-gray-700">{summary || details?.logicSummary}</p>
                          </Card>
                        </div>
                      )}
                      
                      <p className="text-xs text-gray-500 mb-2">
                        Relevant quotes from the meeting transcript:
                      </p>
                      
                      {effectiveSourceQuotes.map((item, idx) => {
                        if (isStructuredEvidence(item)) {
                          // Structured evidence with speaker, timestamp, etc.
                          return (
                            <Card key={idx} className="p-4 bg-blue-50 border-blue-200">
                              <div className="space-y-2">
                                {/* Quote */}
                                <p className="text-sm text-gray-800 italic">
                                  "{item.quote}"
                                </p>
                                
                                {/* Metadata */}
                                <div className="flex flex-wrap gap-3 text-xs">
                                  {item.speaker && (
                                    <div className="flex items-center gap-1 text-gray-600">
                                      <User className="w-3 h-3" />
                                      <span>{item.speaker}</span>
                                    </div>
                                  )}
                                  {item.timestamp && (
                                    <div className="flex items-center gap-1 text-gray-600">
                                      <Clock className="w-3 h-3" />
                                      <span>{formatTimestamp(item.timestamp)}</span>
                                    </div>
                                  )}
                                  {item.confidence && (
                                    <div className="flex items-center gap-1 text-gray-600">
                                      <Target className="w-3 h-3" />
                                      <span>{Math.round(item.confidence * 100)}% match</span>
                                    </div>
                                  )}
                                </div>
                                
                                {/* Reasoning */}
                                {item.reasoning && (
                                  <div className="mt-2 pt-2 border-t border-blue-200">
                                    <p className="text-xs text-gray-600">
                                      <span className="font-semibold">Why this matters: </span>
                                      {item.reasoning}
                                    </p>
                                  </div>
                                )}
                              </div>
                            </Card>
                          );
                        } else {
                          // Simple string evidence (legacy support)
                          return (
                            <Card key={idx} className="p-3 bg-blue-50 border-blue-200">
                              <p className="text-sm text-gray-700 italic">"{String(item)}"</p>
                            </Card>
                          );
                        }
                      })}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              )}
              
              
              {/* AI Model Details Section */}
              {(effectiveAiModel || effectiveAnalysisTimestamp) && (dataSource === 'ai_transcript' || dataSource === 'ai_analysis') && (
                <AccordionItem value="ai-model-details" className="border-b">
                  <AccordionTrigger>AI Model Details</AccordionTrigger>
                  <AccordionContent>
                    <Card className="p-4 space-y-3 bg-gray-50">
                      {effectiveAiModel && (
                        <div className="flex items-center gap-2 text-sm">
                          <Cpu className="w-4 h-4 text-gray-500" />
                          <span className="text-gray-600">Model:</span>
                          <span className="font-medium">{effectiveAiProvider || 'AI'} - {effectiveAiModel}</span>
                        </div>
                      )}
                      {effectiveAnalysisTimestamp && (
                        <div className="flex items-center gap-2 text-sm">
                          <Clock className="w-4 h-4 text-gray-500" />
                          <span className="text-gray-600">Analyzed:</span>
                          <span className="font-medium">
                            {format(new Date(effectiveAnalysisTimestamp), 'MMM d, yyyy h:mm a')}
                          </span>
                        </div>
                      )}
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-sm">
                          <FileText className="w-4 h-4 text-gray-500" />
                          <span className="text-gray-600">Analysis Method:</span>
                        </div>
                        <div className="bg-gray-100 p-2 rounded text-xs text-gray-600">
                          AI analyzed the meeting transcript to extract relevant information for this field
                        </div>
                      </div>
                    </Card>
                  </AccordionContent>
                </AccordionItem>
              )}
            </Accordion>
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </>
  );
}