// Enhanced Busy Impact Analysis component with 1-10 rating scale
import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem } from '@/components/ui/command';
import { 
  Clock, MessageSquare, CheckCircle, AlertCircle, TrendingUp, 
  Users, Target, DollarSign, AlertTriangle, Info, Check, X,
  ChevronDown
} from 'lucide-react';
import { AIFieldIndicator } from '@/components/ui/ai-field-indicator';
import { cn } from '@/lib/utils';
import { 
  BusyImpactAnalysis,
  QUOTE_RESPONSE_OPTIONS,
  JOB_UPDATE_OPTIONS,
  COMMUNICATION_QUALITY_OPTIONS,
  QUOTE_RESPONSE_FACTORS,
  JOB_UPDATE_FACTORS,
  COMMUNICATION_FACTORS,
  getScoreLevel,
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

// Score visualization component
const ScoreDisplay = ({ score, label }: { score?: number; label: string }) => {
  if (!score) return null;
  const level = getScoreLevel(score);
  
  return (
    <div className={cn("p-3 rounded-lg border", level.bgColor)}>
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium">{label}</span>
        <div className="flex items-center gap-2">
          <span className={cn("text-2xl font-bold", level.color)}>
            {score}
          </span>
          <span className="text-sm text-muted-foreground">/10</span>
        </div>
      </div>
      <Badge className={cn("text-xs", level.bgColor, level.color)} variant="secondary">
        {level.label}
      </Badge>
    </div>
  );
};

// Multi-select dropdown component
const MultiSelectDropdown = ({ 
  options, 
  selectedValues = [], 
  onSelect,
  placeholder,
  customOptions = [],
  onAddCustom,
  disabled = false
}: {
  options: readonly string[];
  selectedValues: string[];
  onSelect: (values: string[]) => void;
  placeholder: string;
  customOptions?: string[];
  onAddCustom?: (value: string) => void;
  disabled?: boolean;
}) => {
  const [open, setOpen] = useState(false);
  const [customInput, setCustomInput] = useState('');
  const allOptions = [...options, ...customOptions];

  const toggleOption = (option: string) => {
    const newValues = selectedValues.includes(option)
      ? selectedValues.filter(v => v !== option)
      : [...selectedValues, option];
    onSelect(newValues);
  };

  const addCustomOption = () => {
    if (customInput && !allOptions.includes(customInput)) {
      onAddCustom?.(customInput);
      onSelect([...selectedValues, customInput]);
      setCustomInput('');
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className="w-full justify-between text-left font-normal"
        >
          <span className="truncate">
            {selectedValues.length > 0 
              ? `${selectedValues.length} selected`
              : placeholder}
          </span>
          <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-full p-0" align="start">
        <Command>
          <CommandInput 
            placeholder="Search or add custom..." 
            value={customInput}
            onValueChange={setCustomInput}
          />
          <CommandEmpty>
            <div className="p-2">
              <Button
                size="sm"
                onClick={addCustomOption}
                disabled={!customInput}
                className="w-full"
              >
                Add "{customInput}"
              </Button>
            </div>
          </CommandEmpty>
          <CommandGroup>
            {allOptions.map((option) => (
              <CommandItem
                key={option}
                onSelect={() => toggleOption(option)}
              >
                <div className="flex items-center gap-2 w-full">
                  <div className={cn(
                    "h-4 w-4 border rounded flex items-center justify-center",
                    selectedValues.includes(option) 
                      ? "bg-primary border-primary" 
                      : "border-muted-foreground"
                  )}>
                    {selectedValues.includes(option) && (
                      <Check className="h-3 w-3 text-primary-foreground" />
                    )}
                  </div>
                  <span className="flex-1">{option}</span>
                  {customOptions.includes(option) && (
                    <Badge variant="outline" className="text-xs">Custom</Badge>
                  )}
                </div>
              </CommandItem>
            ))}
          </CommandGroup>
        </Command>
      </PopoverContent>
    </Popover>
  );
};

export function BusyImpactSection({
  data,
  onChange,
  isLoading = false,
  aiSuggestions
}: BusyImpactSectionProps) {
  const [localData, setLocalData] = useState<BusyImpactAnalysis>(data);
  const [activeTab, setActiveTab] = useState('core');

  useEffect(() => {
    setLocalData(data);
  }, [data]);

  const handleFieldChange = (field: keyof BusyImpactAnalysis, value: any) => {
    const updated = { ...localData, [field]: value };
    setLocalData(updated);
    onChange(updated);
  };

  const hasAiSuggestion = (field: keyof BusyImpactAnalysis) => {
    return aiSuggestions?.[field] !== undefined && aiSuggestions[field] !== localData[field];
  };

  const renderScoreSlider = (
    field: keyof BusyImpactAnalysis,
    label: string,
    icon: React.ReactNode,
    description?: string
  ) => {
    const scoreValue = (localData[field] as number) || 5;
    const level = getScoreLevel(scoreValue);
    
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {icon}
            <Label className="text-sm font-medium">{label}</Label>
            {hasAiSuggestion(field) && (
              <AIFieldIndicator 
                hasAnalysis={true}
                confidence={aiSuggestions?.confidence || 0}
                evidence={aiSuggestions?.evidence || []}
              />
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className={cn("text-xl font-bold", level.color)}>
              {scoreValue}
            </span>
            <Badge className={cn("text-xs", level.bgColor, level.color)} variant="secondary">
              {level.label}
            </Badge>
          </div>
        </div>
        
        {description && (
          <p className="text-xs text-muted-foreground">{description}</p>
        )}
        
        <div className="px-3">
          <Slider
            value={[scoreValue]}
            onValueChange={([value]) => handleFieldChange(field, value)}
            min={1}
            max={10}
            step={1}
            disabled={isLoading}
            className="w-full"
          />
          <div className="flex justify-between mt-1">
            <span className="text-xs text-muted-foreground">1 (Terrible)</span>
            <span className="text-xs text-muted-foreground">10 (Excellent)</span>
          </div>
        </div>
      </div>
    );
  };

  const renderMetricSection = (
    scoreField: keyof BusyImpactAnalysis,
    detailField: keyof BusyImpactAnalysis,
    factorsField: keyof BusyImpactAnalysis,
    notesField: keyof BusyImpactAnalysis,
    customOptionsField: keyof BusyImpactAnalysis,
    label: string,
    icon: React.ReactNode,
    options: readonly string[],
    factors: readonly string[],
    description: string
  ) => {
    return (
      <Card className="border-l-4 border-l-primary">
        <CardHeader className="pb-4">
          <CardTitle className="text-base flex items-center gap-2">
            {icon}
            <span>{label}</span>
          </CardTitle>
          <CardDescription className="text-sm">{description}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Score Slider */}
          {renderScoreSlider(scoreField, 'Overall Rating', 
            <Target className="h-4 w-4 text-primary" />,
            'Rate the overall impact on a scale of 1 (terrible) to 10 (excellent)'
          )}
          
          {/* Detail Selection */}
          <div className="space-y-2">
            <Label className="text-sm">Specific Details</Label>
            <Select
              value={localData[detailField] as string || ''}
              onValueChange={(value) => handleFieldChange(detailField, value)}
              disabled={isLoading}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select an option..." />
              </SelectTrigger>
              <SelectContent>
                {options.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
                <SelectItem value="custom">Custom (specify in notes)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          {/* Contributing Factors */}
          <div className="space-y-2">
            <Label className="text-sm">Contributing Factors</Label>
            <MultiSelectDropdown
              options={factors}
              selectedValues={(localData[factorsField] as string[]) || []}
              onSelect={(values) => handleFieldChange(factorsField, values)}
              placeholder="Select factors..."
              customOptions={(localData[customOptionsField] as string[]) || []}
              onAddCustom={(value) => {
                const currentCustom = (localData[customOptionsField] as string[]) || [];
                handleFieldChange(customOptionsField, [...currentCustom, value]);
              }}
              disabled={isLoading}
            />
          </div>
          
          {/* Notes */}
          <div className="space-y-2">
            <Label className="text-sm">Additional Notes</Label>
            <Textarea
              value={(localData[notesField] as string) || ''}
              onChange={(e) => handleFieldChange(notesField, e.target.value)}
              placeholder="Add any additional context or custom details..."
              className="min-h-[60px]"
              disabled={isLoading}
            />
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="w-full space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Business Impact Analysis</CardTitle>
          <CardDescription>
            Assess how operational factors affect your business performance on a scale of 1 (terrible) to 10 (excellent)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="core">Core Metrics</TabsTrigger>
              <TabsTrigger value="additional">Additional Impact</TabsTrigger>
              <TabsTrigger value="overview">Overview</TabsTrigger>
            </TabsList>
            
            <TabsContent value="core" className="space-y-6 mt-6">
              {/* Quote Response Times */}
              {renderMetricSection(
                'quoteResponseScore',
                'quoteResponseTime',
                'quoteResponseFactors',
                'quoteResponseNotes',
                'customQuoteResponseOptions',
                'Quote Response Times',
                <Clock className="h-4 w-4 text-blue-600" />,
                QUOTE_RESPONSE_OPTIONS,
                QUOTE_RESPONSE_FACTORS,
                'How quickly can you respond to customer inquiries and provide quotes?'
              )}
              
              {/* Job Update Frequency */}
              {renderMetricSection(
                'jobUpdateScore',
                'jobUpdateFrequency',
                'jobUpdateFactors',
                'jobUpdateNotes',
                'customJobUpdateOptions',
                'Job Update Frequency',
                <MessageSquare className="h-4 w-4 text-green-600" />,
                JOB_UPDATE_OPTIONS,
                JOB_UPDATE_FACTORS,
                'How often do you provide progress updates to your clients?'
              )}
              
              {/* Customer Communication Quality */}
              {renderMetricSection(
                'communicationScore',
                'customerCommunicationQuality',
                'communicationFactors',
                'communicationNotes',
                'customCommunicationOptions',
                'Customer Communication Quality',
                <CheckCircle className="h-4 w-4 text-purple-600" />,
                COMMUNICATION_QUALITY_OPTIONS,
                COMMUNICATION_FACTORS,
                'How would you rate the quality of your customer communications?'
              )}
            </TabsContent>
            
            <TabsContent value="additional" className="space-y-6 mt-6">
              <div className="grid gap-6">
                {/* Project Completion Rate */}
                <Card>
                  <CardContent className="pt-6">
                    {renderScoreSlider(
                      'projectCompletionScore',
                      'Project Completion Rate',
                      <Target className="h-4 w-4 text-amber-600" />,
                      'How well do you deliver projects on time and within scope?'
                    )}
                    <Textarea
                      value={(localData.projectCompletionNotes as string) || ''}
                      onChange={(e) => handleFieldChange('projectCompletionNotes', e.target.value)}
                      placeholder="Additional notes..."
                      className="min-h-[60px] mt-4"
                      disabled={isLoading}
                    />
                  </CardContent>
                </Card>
                
                {/* Resource Utilization */}
                <Card>
                  <CardContent className="pt-6">
                    {renderScoreSlider(
                      'resourceUtilizationScore',
                      'Resource Utilization',
                      <Users className="h-4 w-4 text-cyan-600" />,
                      'How efficiently are you using your team and resources?'
                    )}
                    <Textarea
                      value={(localData.resourceUtilizationNotes as string) || ''}
                      onChange={(e) => handleFieldChange('resourceUtilizationNotes', e.target.value)}
                      placeholder="Additional notes..."
                      className="min-h-[60px] mt-4"
                      disabled={isLoading}
                    />
                  </CardContent>
                </Card>
                
                {/* Customer Satisfaction Impact */}
                <Card>
                  <CardContent className="pt-6">
                    {renderScoreSlider(
                      'customerSatisfactionScore',
                      'Customer Satisfaction Impact',
                      <TrendingUp className="h-4 w-4 text-emerald-600" />,
                      'How does being busy affect your customer satisfaction levels?'
                    )}
                    <Textarea
                      value={(localData.customerSatisfactionNotes as string) || ''}
                      onChange={(e) => handleFieldChange('customerSatisfactionNotes', e.target.value)}
                      placeholder="Additional notes..."
                      className="min-h-[60px] mt-4"
                      disabled={isLoading}
                    />
                  </CardContent>
                </Card>
                
                {/* Revenue Impact */}
                <Card>
                  <CardContent className="pt-6">
                    {renderScoreSlider(
                      'revenueImpactScore',
                      'Revenue Impact',
                      <DollarSign className="h-4 w-4 text-green-600" />,
                      'How does your current workload affect revenue potential?'
                    )}
                    <Textarea
                      value={(localData.revenueImpactNotes as string) || ''}
                      onChange={(e) => handleFieldChange('revenueImpactNotes', e.target.value)}
                      placeholder="Additional notes..."
                      className="min-h-[60px] mt-4"
                      disabled={isLoading}
                    />
                  </CardContent>
                </Card>
                
                {/* Team Stress Level */}
                <Card>
                  <CardContent className="pt-6">
                    {renderScoreSlider(
                      'teamStressScore',
                      'Team Stress Level',
                      <AlertTriangle className="h-4 w-4 text-red-600" />,
                      'What is the stress level of your team? (1 = extremely stressed, 10 = very relaxed)'
                    )}
                    <Textarea
                      value={(localData.teamStressNotes as string) || ''}
                      onChange={(e) => handleFieldChange('teamStressNotes', e.target.value)}
                      placeholder="Additional notes..."
                      className="min-h-[60px] mt-4"
                      disabled={isLoading}
                    />
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
            
            <TabsContent value="overview" className="mt-6">
              <div className="space-y-6">
                {/* Overall Scores Summary */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Impact Summary</CardTitle>
                    <CardDescription>Overall assessment of business impact areas</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                      <ScoreDisplay score={localData.quoteResponseScore} label="Quote Response" />
                      <ScoreDisplay score={localData.jobUpdateScore} label="Job Updates" />
                      <ScoreDisplay score={localData.communicationScore} label="Communication" />
                      <ScoreDisplay score={localData.projectCompletionScore} label="Project Completion" />
                      <ScoreDisplay score={localData.resourceUtilizationScore} label="Resource Use" />
                      <ScoreDisplay score={localData.customerSatisfactionScore} label="Customer Satisfaction" />
                      <ScoreDisplay score={localData.revenueImpactScore} label="Revenue Impact" />
                      <ScoreDisplay score={localData.teamStressScore} label="Team Stress" />
                    </div>
                    
                    {/* Average Score */}
                    {(() => {
                      const scores = [
                        localData.quoteResponseScore,
                        localData.jobUpdateScore,
                        localData.communicationScore,
                        localData.projectCompletionScore,
                        localData.resourceUtilizationScore,
                        localData.customerSatisfactionScore,
                        localData.revenueImpactScore,
                        localData.teamStressScore
                      ].filter(Boolean) as number[];
                      
                      if (scores.length > 0) {
                        const average = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
                        const level = getScoreLevel(average);
                        
                        return (
                          <div className={cn("mt-6 p-4 rounded-lg border", level.bgColor)}>
                            <div className="flex items-center justify-between">
                              <span className="text-lg font-semibold">Overall Business Impact</span>
                              <div className="flex items-center gap-2">
                                <span className={cn("text-3xl font-bold", level.color)}>
                                  {average}
                                </span>
                                <span className="text-sm text-muted-foreground">/10</span>
                              </div>
                            </div>
                            <Badge className={cn("mt-2 text-sm", level.bgColor, level.color)} variant="secondary">
                              {level.label} Performance
                            </Badge>
                          </div>
                        );
                      }
                      return null;
                    })()}
                  </CardContent>
                </Card>
                
                {/* AI Analysis Evidence */}
                {aiSuggestions?.evidence && aiSuggestions.evidence.length > 0 && (
                  <Card className="border-blue-200 dark:border-blue-800">
                    <CardHeader>
                      <CardTitle className="text-base flex items-center gap-2">
                        <Info className="h-4 w-4 text-blue-600" />
                        AI Analysis Evidence
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        {aiSuggestions.evidence.map((quote: string, index: number) => (
                          <div key={index} className="p-2 bg-blue-50 dark:bg-blue-950/20 rounded text-sm italic">
                            "{quote}"
                          </div>
                        ))}
                      </div>
                      {aiSuggestions.confidence && (
                        <Badge variant="outline" className="mt-3">
                          Confidence: {Math.round(aiSuggestions.confidence * 100)}%
                        </Badge>
                      )}
                    </CardContent>
                  </Card>
                )}
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}