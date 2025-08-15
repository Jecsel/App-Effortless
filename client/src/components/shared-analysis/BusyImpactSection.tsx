// Busy Impact Analysis component for operational insights
import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Clock, MessageSquare, CheckCircle, AlertCircle } from 'lucide-react';
import { AIFieldIndicator } from '@/components/ui/ai-field-indicator';
import { 
  BusyImpactAnalysis,
  QUOTE_RESPONSE_OPTIONS,
  JOB_UPDATE_OPTIONS,
  COMMUNICATION_QUALITY_OPTIONS,
  QuoteResponseOption,
  JobUpdateOption,
  CommunicationQualityOption
} from '../../../../shared/types/operationalAnalysis';

interface BusyImpactSectionProps {
  data: BusyImpactAnalysis;
  onChange: (data: BusyImpactAnalysis) => void;
  isLoading?: boolean;
  aiSuggestions?: BusyImpactAnalysis;
}

export function BusyImpactSection({
  data,
  onChange,
  isLoading = false,
  aiSuggestions
}: BusyImpactSectionProps) {
  const [localData, setLocalData] = useState<BusyImpactAnalysis>(data);
  const [showCustomQuoteResponse, setShowCustomQuoteResponse] = useState(false);
  const [showCustomJobUpdate, setShowCustomJobUpdate] = useState(false);
  const [showCustomCommunication, setShowCustomCommunication] = useState(false);

  useEffect(() => {
    setLocalData(data);
    
    // Show custom fields if data contains non-standard options
    // Add safety checks to prevent includes errors
    setShowCustomQuoteResponse(!!(data.customQuoteResponseTime || 
      (data.quoteResponseTime && Array.isArray(QUOTE_RESPONSE_OPTIONS) && 
       !QUOTE_RESPONSE_OPTIONS.includes(data.quoteResponseTime as QuoteResponseOption))));
    
    setShowCustomJobUpdate(!!(data.customJobUpdateFrequency || 
      (data.jobUpdateFrequency && Array.isArray(JOB_UPDATE_OPTIONS) && 
       !JOB_UPDATE_OPTIONS.includes(data.jobUpdateFrequency as JobUpdateOption))));
    
    setShowCustomCommunication(!!(data.customCommunicationQuality || 
      (data.customerCommunicationQuality && Array.isArray(COMMUNICATION_QUALITY_OPTIONS) && 
       !COMMUNICATION_QUALITY_OPTIONS.includes(data.customerCommunicationQuality as CommunicationQualityOption))));
  }, [data]);

  const handleFieldChange = (field: keyof BusyImpactAnalysis, value: any) => {
    const updated = { ...localData, [field]: value };
    setLocalData(updated);
    onChange(updated);
  };

  const hasAiSuggestion = (field: keyof BusyImpactAnalysis) => {
    return aiSuggestions?.[field] !== undefined && aiSuggestions[field] !== localData[field];
  };

  const getConfidenceForField = (): number => {
    return aiSuggestions?.confidence || 0;
  };

  const ButtonGroup = ({ 
    options, 
    selectedValue, 
    onSelect, 
    customValue, 
    showCustom, 
    onToggleCustom,
    customPlaceholder 
  }: {
    options: readonly string[];
    selectedValue?: string;
    onSelect: (value: string) => void;
    customValue?: string;
    showCustom: boolean;
    onToggleCustom: (show: boolean) => void;
    customPlaceholder: string;
  }) => (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        {options.map((option) => (
          <Button
            key={option}
            variant={selectedValue === option ? "default" : "outline"}
            size="sm"
            onClick={() => {
              onSelect(option);
              onToggleCustom(false);
            }}
            disabled={isLoading}
            className="justify-start text-sm"
          >
            {option}
          </Button>
        ))}
      </div>
      
      {showCustom && (
        <Input
          value={customValue || ''}
          onChange={(e) => onSelect(e.target.value)}
          placeholder={customPlaceholder}
          className="mt-2"
          disabled={isLoading}
        />
      )}
      
      <Button
        variant="ghost"
        size="sm"
        onClick={() => onToggleCustom(!showCustom)}
        disabled={isLoading}
        className="text-xs text-muted-foreground"
      >
        Or specify custom {customPlaceholder.toLowerCase()}...
      </Button>
    </div>
  );

  return (
    <Card className="w-full">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">Busy Impact Analysis</CardTitle>
        <CardDescription>
          How does being busy affect your business operations? Select or specify custom options.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Quote Response Times */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-blue-600" />
            <Label className="text-sm font-medium">Quote Response Times</Label>
            {hasAiSuggestion('quoteResponseTime') && (
              <AIFieldIndicator 
                hasAnalysis={true}
                confidence={getConfidenceForField()}
                evidence={aiSuggestions?.evidence || []}
              />
            )}
          </div>
          <ButtonGroup
            options={QUOTE_RESPONSE_OPTIONS}
            selectedValue={localData.quoteResponseTime}
            onSelect={(value) => handleFieldChange('quoteResponseTime', value)}
            customValue={localData.customQuoteResponseTime}
            showCustom={showCustomQuoteResponse}
            onToggleCustom={setShowCustomQuoteResponse}
            customPlaceholder="response time"
          />
        </div>

        {/* Job Update Frequency */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-blue-600" />
            <Label className="text-sm font-medium">Job Update Frequency</Label>
            {hasAiSuggestion('jobUpdateFrequency') && (
              <AIFieldIndicator 
                hasAnalysis={true}
                confidence={getConfidenceForField()}
                evidence={aiSuggestions?.evidence || []}
              />
            )}
          </div>
          <ButtonGroup
            options={JOB_UPDATE_OPTIONS}
            selectedValue={localData.jobUpdateFrequency}
            onSelect={(value) => handleFieldChange('jobUpdateFrequency', value)}
            customValue={localData.customJobUpdateFrequency}
            showCustom={showCustomJobUpdate}
            onToggleCustom={setShowCustomJobUpdate}
            customPlaceholder="update frequency"
          />
        </div>

        {/* Customer Communication Quality */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <CheckCircle className="h-4 w-4 text-blue-600" />
            <Label className="text-sm font-medium">Customer Communication Quality</Label>
            {hasAiSuggestion('customerCommunicationQuality') && (
              <AIFieldIndicator 
                hasAnalysis={true}
                confidence={getConfidenceForField()}
                evidence={aiSuggestions?.evidence || []}
              />
            )}
          </div>
          <ButtonGroup
            options={COMMUNICATION_QUALITY_OPTIONS}
            selectedValue={localData.customerCommunicationQuality}
            onSelect={(value) => handleFieldChange('customerCommunicationQuality', value)}
            customValue={localData.customCommunicationQuality}
            showCustom={showCustomCommunication}
            onToggleCustom={setShowCustomCommunication}
            customPlaceholder="communication approach"
          />
        </div>

        {/* AI Analysis Evidence */}
        {aiSuggestions?.evidence && aiSuggestions.evidence.length > 0 && (
          <div className="mt-4 p-3 bg-blue-50 dark:bg-blue-950/20 rounded-md">
            <div className="text-sm font-medium text-blue-900 dark:text-blue-100 mb-2">
              AI Analysis Evidence
            </div>
            <div className="space-y-1">
              {aiSuggestions.evidence.map((quote: string, index: number) => (
                <div key={index} className="text-xs text-blue-800 dark:text-blue-200 italic">
                  "{quote}"
                </div>
              ))}
            </div>
            {aiSuggestions.confidence && (
              <Badge variant="outline" className="mt-2 text-xs">
                Confidence: {Math.round(aiSuggestions.confidence * 100)}%
              </Badge>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}