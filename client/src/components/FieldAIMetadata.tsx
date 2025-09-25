import { useState } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Button } from '@/components/ui/button';
import { ChevronDown, ChevronUp, Brain, FileText, Quote, CheckCircle } from 'lucide-react';

interface FieldAIMetadataProps {
  fieldName: string;
  fieldLabel: string;
  fieldValue: any;
  aiMetadata?: {
    value?: any;
    confidence?: number;
    model?: string;
    source?: string;
    sourceQuotes?: string[];
    prompt?: string;
    logicSummary?: string;
    details?: any;
  };
}

export function FieldAIMetadata({ fieldName, fieldLabel, fieldValue, aiMetadata }: FieldAIMetadataProps) {
  const [sourceStatusOpen, setSourceStatusOpen] = useState(true);
  const [promptOpen, setPromptOpen] = useState(false);
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [modelOpen, setModelOpen] = useState(false);

  // If no AI metadata, just display the field value normally
  if (!aiMetadata) {
    return (
      <div className="mb-4">
        <label className="text-sm font-medium text-gray-600">{fieldLabel}</label>
        <p className="text-sm mt-1 whitespace-pre-line">{formatValue(fieldValue)}</p>
      </div>
    );
  }

  const confidence = aiMetadata.confidence || 0.7;
  const confidencePercent = Math.round(confidence * 100);
  const confidenceLevel = confidence >= 0.8 ? 'High' : confidence >= 0.6 ? 'Medium' : 'Low';
  const confidenceColor = confidence >= 0.8 ? 'bg-green-500' : confidence >= 0.6 ? 'bg-yellow-500' : 'bg-red-500';
  const badgeVariant = confidence >= 0.8 ? 'default' : confidence >= 0.6 ? 'secondary' : 'destructive';

  // Format AI value - could be different from the actual field value
  const aiValue = aiMetadata.value || fieldValue;
  
  return (
    <Card className="mb-4 border-l-4 border-l-blue-500">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <h4 className="text-sm font-semibold text-gray-700">{fieldLabel}</h4>
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-3 pt-0">
        {/* Collapsible Source & Status Section */}
        <Collapsible open={sourceStatusOpen} onOpenChange={setSourceStatusOpen}>
          <CollapsibleTrigger asChild>
            <Button 
              variant="ghost" 
              size="sm" 
              className="w-full justify-between hover:bg-gray-50 px-0"
            >
              <div className="flex items-center">
                <span className="text-sm font-medium">Source & Status</span>
              </div>
              {sourceStatusOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="pt-2 space-y-3">
            {/* Status Badge */}
            <div className="flex items-center gap-2">
              <Badge variant={badgeVariant} className="text-xs">
                <Brain className="w-3 h-3 mr-1" />
                AI Analyzed - {confidenceLevel} Confidence
              </Badge>
              <span className="text-xs text-gray-500">{confidencePercent}% confidence</span>
            </div>
            
            {/* Confidence Progress Bar */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-medium text-gray-600">Confidence Level</span>
                <span className="text-xs text-gray-500">{confidencePercent}%</span>
              </div>
              <Progress value={confidencePercent} className="h-2" />
            </div>

            {/* Current Value */}
            <div>
              <span className="text-xs font-medium text-gray-600">Current Value</span>
              <div className="mt-1 p-2 bg-gray-50 rounded text-sm">
                <div className="whitespace-pre-line">{formatValue(aiValue)}</div>
              </div>
            </div>
          </CollapsibleContent>
        </Collapsible>

        {/* Expandable Sections */}
        <div className="space-y-2">
          {/* Analysis Prompt */}
          {aiMetadata.prompt && (
            <Collapsible open={promptOpen} onOpenChange={setPromptOpen}>
              <CollapsibleTrigger asChild>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="w-full justify-between hover:bg-gray-50"
                >
                  <div className="flex items-center">
                    <FileText className="w-4 h-4 mr-2 text-blue-500" />
                    <span className="text-sm">Analysis Prompt</span>
                  </div>
                  {promptOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent className="pt-2">
                <div className="p-3 bg-blue-50 rounded text-xs text-gray-700 font-mono">
                  {aiMetadata.prompt}
                </div>
              </CollapsibleContent>
            </Collapsible>
          )}

          {/* Source Evidence */}
          {aiMetadata.sourceQuotes && aiMetadata.sourceQuotes.length > 0 && (
            <Collapsible open={evidenceOpen} onOpenChange={setEvidenceOpen}>
              <CollapsibleTrigger asChild>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="w-full justify-between hover:bg-gray-50"
                >
                  <div className="flex items-center">
                    <Quote className="w-4 h-4 mr-2 text-green-500" />
                    <span className="text-sm">Source Evidence ({aiMetadata.sourceQuotes.length} quotes)</span>
                  </div>
                  {evidenceOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent className="pt-2">
                <div className="space-y-2">
                  {aiMetadata.sourceQuotes.map((quote, idx) => (
                    <div key={idx} className="p-3 bg-green-50 rounded border-l-4 border-green-400">
                      <p className="text-xs text-gray-700 italic">"{quote}"</p>
                    </div>
                  ))}
                </div>
              </CollapsibleContent>
            </Collapsible>
          )}

          {/* AI Model Details */}
          <Collapsible open={modelOpen} onOpenChange={setModelOpen}>
            <CollapsibleTrigger asChild>
              <Button 
                variant="ghost" 
                size="sm" 
                className="w-full justify-between hover:bg-gray-50"
              >
                <div className="flex items-center">
                  <Brain className="w-4 h-4 mr-2 text-purple-500" />
                  <span className="text-sm">AI Model Details</span>
                </div>
                {modelOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="pt-2">
              <div className="p-3 bg-purple-50 rounded space-y-2 text-xs">
                <div>
                  <span className="font-medium text-gray-600">Model:</span>
                  <span className="ml-2 text-gray-700">
                    {formatModelName(aiMetadata.model)}
                  </span>
                </div>
                <div>
                  <span className="font-medium text-gray-600">Source:</span>
                  <span className="ml-2 text-gray-700">
                    {aiMetadata.source || 'Transcript Analysis'}
                  </span>
                </div>
                {aiMetadata.logicSummary && (
                  <div>
                    <span className="font-medium text-gray-600">Analysis Logic:</span>
                    <p className="mt-1 text-gray-700">{aiMetadata.logicSummary}</p>
                  </div>
                )}
              </div>
            </CollapsibleContent>
          </Collapsible>
        </div>
      </CardContent>
    </Card>
  );
}

// Helper function to format values
function formatValue(value: any): string {
  if (!value) return 'Not provided';
  
  if (typeof value === 'string') {
    // Check if it's a comma-separated string that should be a list
    if (value.includes(',') && !value.includes('\n')) {
      const items = value.split(',').map(item => item.trim()).filter(item => item);
      if (items.length > 1) {
        return items.map(item => `• ${item}`).join('\n');
      }
    }
    
    // Try to parse JSON arrays
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) {
        return parsed.map(item => `• ${item}`).join('\n');
      }
      return value;
    } catch {
      return value;
    }
  }
  
  if (Array.isArray(value)) {
    if (value.length === 0) return 'Not provided';
    return value.map(item => {
      if (typeof item === 'object' && item !== null) {
        // Handle complex objects in arrays
        if (item.title || item.name || item.label) {
          return `• ${item.title || item.name || item.label}`;
        }
        return `• ${JSON.stringify(item)}`;
      }
      return `• ${item}`;
    }).join('\n');
  }
  
  if (typeof value === 'object' && value !== null) {
    // Handle time allocation and team structure objects
    if (value.adminWork !== undefined || value.clientWork !== undefined) {
      return Object.entries(value)
        .map(([key, val]) => `${formatFieldName(key)}: ${val}%`)
        .join('\n');
    }
    if (value.totalEmployees !== undefined) {
      let result = `Total Employees: ${value.totalEmployees}`;
      if (value.roles && Array.isArray(value.roles)) {
        result += '\nRoles:\n' + value.roles.map((role: string) => `• ${role}`).join('\n');
      }
      return result;
    }
    return JSON.stringify(value, null, 2);
  }
  
  return String(value);
}

// Helper function to format model names
function formatModelName(model?: string): string {
  if (!model) return 'AI Assistant';
  if (model.includes('claude-3-5-sonnet')) return 'Claude 3.5 Sonnet';
  if (model.includes('claude')) return 'Claude AI';
  if (model.includes('gpt-4')) return 'GPT-4';
  if (model.includes('gpt-3.5')) return 'GPT-3.5';
  return model;
}

// Helper function to format field names
function formatFieldName(fieldName: string): string {
  return fieldName
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, str => str.toUpperCase())
    .trim();
}