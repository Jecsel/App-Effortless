// Smart Industry Multi-Select with AI-powered matching
import React, { useState, useEffect } from 'react';
import { Check, ChevronDown, Sparkles, Loader2, X, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
} from '@/components/ui/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { INDUSTRY_TYPES } from '../../../../shared/constants/industryTypes';

// Display labels for industries
const INDUSTRY_DISPLAY_LABELS: Record<string, string> = {
  'HVAC': 'Air Conditioning & Heating',
  'Building - Residential': 'Building - Residential',
  'Building - Commercial': 'Building - Commercial',
  'Plumbing': 'Plumbing',
  'Roofer': 'Roofer',
  'Solar': 'Solar',
  'Electrical': 'Electrical',
  'Plastering': 'Plastering',
  'Painting': 'Painting',
  'Tiling': 'Tiling',
  'Concreting': 'Concreting',
  'Allied Health': 'Allied Health',
  'NDIS': 'NDIS',
  'Other': 'Other'
};
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';

interface IndustryMatch {
  match: string;
  confidence: number;
  reasoning: string;
}

interface SmartIndustryMultiSelectorProps {
  value?: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
  meetingId?: number;
  industryMetadata?: {
    confidence?: number;
    sources?: Array<{ type: string; weight: number }>;
    detectedIndustry?: string;
    aiModel?: string;
  };
}

export function SmartIndustryMultiSelector({
  value = [],
  onChange,
  placeholder = "Select industries...",
  disabled = false,
  meetingId,
  industryMetadata
}: SmartIndustryMultiSelectorProps) {
  // Ensure value is always an array with extra safety checks
  const safeValue = React.useMemo(() => {
    if (!value) return [];
    if (Array.isArray(value)) return value;
    if (typeof value === 'string') return [value];
    console.warn('SmartIndustryMultiSelector received non-array value:', value);
    return [];
  }, [value]);
  const [open, setOpen] = useState(false);
  const [customInput, setCustomInput] = useState('');
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState<IndustryMatch | null>(null);
  const [showSuggestion, setShowSuggestion] = useState(false);
  
  const { toast } = useToast();

  // Helper functions to identify and manage custom entries
  const isCustomEntry = (entry: string) => entry.startsWith('custom:');
  const getCustomEntryLabel = (entry: string) => entry.replace('custom:', '');
  const makeCustomEntry = (label: string) => `custom:${label}`;
  
  // Separate predefined and custom entries
  const predefinedEntries = safeValue.filter(v => !isCustomEntry(v) && v !== 'Other');
  const customEntries = safeValue.filter(v => isCustomEntry(v));
  const hasOther = safeValue.includes('Other');

  // Check if "Other" is selected to show custom input
  useEffect(() => {
    if (safeValue.includes('Other') || customEntries.length > 0) {
      setShowCustomInput(true);
    } else {
      setShowCustomInput(false);
      setCustomInput('');
    }
  }, [safeValue, customEntries.length]);

  // AI analysis for custom input
  const analyzeCustomInput = async (input: string) => {
    if (!input.trim() || input.length < 3) return;
    
    setIsAnalyzing(true);
    setAiSuggestion(null);
    
    try {
      const response = await apiRequest('/api/industry/match', {
        method: 'POST',
        data: {
          description: input.trim(),
          meetingId: meetingId
        }
      });
      
      if (response.data?.match && response.data.confidence > 0.6) {
        setAiSuggestion(response.data);
        setShowSuggestion(true);
      }
    } catch (error) {
      console.warn('AI industry matching failed:', error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Debounced analysis trigger
  useEffect(() => {
    if (!showCustomInput || !customInput) return;
    
    const timer = setTimeout(() => {
      analyzeCustomInput(customInput);
    }, 1000);
    
    return () => clearTimeout(timer);
  }, [customInput, showCustomInput]);

  const handleIndustryToggle = (industry: string) => {
    const currentValues = [...safeValue];
    
    if (industry === 'Other') {
      if (currentValues.includes('Other')) {
        // Remove "Other" and all custom entries
        const filtered = currentValues.filter(v => 
          v !== 'Other' && !isCustomEntry(v)
        );
        onChange(filtered);
        setShowCustomInput(false);
        setCustomInput('');
        setAiSuggestion(null);
        setShowSuggestion(false);
      } else {
        // Add "Other"
        onChange([...currentValues, 'Other']);
        setShowCustomInput(true);
      }
    } else {
      if (currentValues.includes(industry)) {
        // Remove the industry
        onChange(currentValues.filter(v => v !== industry));
      } else {
        // Add the industry
        onChange([...currentValues, industry]);
      }
    }
  };

  const handleCustomInputAdd = () => {
    const trimmedInput = customInput.trim();
    if (trimmedInput) {
      const customEntry = makeCustomEntry(trimmedInput);
      // Check if this custom entry already exists
      if (!safeValue.includes(customEntry)) {
        const newValues = [...safeValue];
        // Ensure "Other" is selected when adding custom entries
        if (!newValues.includes('Other')) {
          newValues.push('Other');
        }
        // Add the custom entry
        newValues.push(customEntry);
        onChange(newValues);
        setCustomInput('');
        setAiSuggestion(null);
        setShowSuggestion(false);
        toast({
          title: "Custom industry added",
          description: `Added "${trimmedInput}" as a custom industry.`
        });
      } else {
        toast({
          title: "Already added",
          description: `"${trimmedInput}" has already been added.`,
          variant: "destructive"
        });
      }
    }
  };

  const acceptAISuggestion = () => {
    if (aiSuggestion && !safeValue.includes(aiSuggestion.match)) {
      const newValues = [...safeValue];
      // Check if the AI suggestion is a predefined industry
      if (INDUSTRY_TYPES.includes(aiSuggestion.match as any)) {
        // Add as predefined industry
        newValues.push(aiSuggestion.match);
      } else {
        // Add as custom entry
        if (!newValues.includes('Other')) {
          newValues.push('Other');
        }
        newValues.push(makeCustomEntry(aiSuggestion.match));
      }
      onChange(newValues);
      setCustomInput('');
      setShowSuggestion(false);
      toast({
        title: "Industry matched!",
        description: `Added "${aiSuggestion.match}" with ${Math.round(aiSuggestion.confidence * 100)}% confidence.`
      });
    }
  };

  const declineAISuggestion = () => {
    setShowSuggestion(false);
    setAiSuggestion(null);
    handleCustomInputAdd();
  };

  const removeIndustry = (industry: string) => {
    const newValues = safeValue.filter(v => v !== industry);
    // If removing a custom entry and no other custom entries exist, consider removing "Other"
    if (isCustomEntry(industry)) {
      const remainingCustomEntries = newValues.filter(v => isCustomEntry(v));
      if (remainingCustomEntries.length === 0 && newValues.includes('Other')) {
        // Optional: Keep "Other" if user wants to add more custom entries
        // Or remove it: newValues = newValues.filter(v => v !== 'Other');
      }
    }
    // If removing "Other", also remove all custom entries
    if (industry === 'Other') {
      onChange(newValues.filter(v => !isCustomEntry(v) && v !== 'Other'));
    } else {
      onChange(newValues);
    }
  };

  const getCurrentDisplayValue = () => {
    // Count actual industries (excluding 'Other' when it's just a placeholder for custom entries)
    const displayCount = predefinedEntries.length + customEntries.length + (hasOther && customEntries.length === 0 ? 1 : 0);
    
    if (displayCount === 0) {
      return placeholder;
    }
    if (displayCount === 1) {
      if (predefinedEntries.length === 1) {
        return INDUSTRY_DISPLAY_LABELS[predefinedEntries[0]] || predefinedEntries[0];
      }
      if (customEntries.length === 1) {
        return getCustomEntryLabel(customEntries[0]);
      }
      if (hasOther && customEntries.length === 0) {
        return 'Other';
      }
    }
    return `${displayCount} industries selected`;
  };

  return (
    <div className="space-y-3">
      {/* Selected Industries Display */}
      {safeValue.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {/* Predefined industries */}
          {predefinedEntries.map((industry) => (
            <Badge 
              key={industry} 
              variant="secondary"
              className="flex items-center gap-1 px-3 py-1"
              data-testid={`badge-predefined-${industry}`}
            >
              <span className="text-xs">{INDUSTRY_DISPLAY_LABELS[industry] || industry}</span>
              <button
                type="button"
                onClick={() => removeIndustry(industry)}
                className="ml-1 hover:text-destructive transition-colors"
                disabled={disabled}
                data-testid={`remove-predefined-${industry}`}
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
          
          {/* Custom entries with visual distinction */}
          {customEntries.map((customEntry) => (
            <Badge 
              key={customEntry} 
              variant="outline"
              className="flex items-center gap-1 px-3 py-1 bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-950 dark:border-blue-800 dark:text-blue-300"
              data-testid={`badge-custom-${customEntry}`}
            >
              <Sparkles className="h-3 w-3" />
              <span className="text-xs">{getCustomEntryLabel(customEntry)}</span>
              <button
                type="button"
                onClick={() => removeIndustry(customEntry)}
                className="ml-1 hover:text-destructive transition-colors"
                disabled={disabled}
                data-testid={`remove-custom-${customEntry}`}
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
          
          {/* Show 'Other' badge only if selected but no custom entries yet */}
          {hasOther && customEntries.length === 0 && (
            <Badge 
              variant="outline"
              className="flex items-center gap-1 px-3 py-1"
              data-testid="badge-other"
            >
              <span className="text-xs">Other (add custom below)</span>
              <button
                type="button"
                onClick={() => removeIndustry('Other')}
                className="ml-1 hover:text-destructive transition-colors"
                disabled={disabled}
                data-testid="remove-other"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}
        </div>
      )}

      {/* Main Dropdown */}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className={cn(
              "w-full justify-between",
              safeValue.length === 0 && "text-muted-foreground",
              disabled && "opacity-50 cursor-not-allowed"
            )}
            disabled={disabled}
          >
            <span className="truncate">
              {getCurrentDisplayValue()}
            </span>
            <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-full p-0">
          <Command>
            <CommandInput placeholder="Search industries..." />
            <CommandEmpty>No industry found.</CommandEmpty>
            <CommandGroup className="max-h-[300px] overflow-y-auto">
              {INDUSTRY_TYPES.map((industry: string) => (
                <CommandItem
                  key={industry}
                  value={industry}
                  onSelect={() => handleIndustryToggle(industry)}
                  className="cursor-pointer"
                >
                  <div className={cn(
                    "mr-2 flex h-4 w-4 items-center justify-center rounded-sm border border-primary",
                    safeValue.includes(industry) || (industry === 'Other' && (hasOther || customEntries.length > 0))
                      ? "bg-primary text-primary-foreground" 
                      : "opacity-50"
                  )}>
                    <Check className={cn(
                      "h-4 w-4",
                      safeValue.includes(industry) || (industry === 'Other' && (hasOther || customEntries.length > 0)) ? "opacity-100" : "opacity-0"
                    )} />
                  </div>
                  {INDUSTRY_DISPLAY_LABELS[industry] || industry}
                </CommandItem>
              ))}
            </CommandGroup>
          </Command>
        </PopoverContent>
      </Popover>

      {/* Custom Input Field - Show when "Other" is selected or custom entries exist */}
      {showCustomInput && (hasOther || customEntries.length > 0) && (
        <div className="space-y-2">
          <Label htmlFor="custom-industry" className="text-sm font-medium flex items-center gap-2">
            <Sparkles className="h-3 w-3 text-blue-500" />
            Add custom industries
            <span className="text-xs text-muted-foreground font-normal">
              ({customEntries.length} custom {customEntries.length === 1 ? 'entry' : 'entries'} added)
            </span>
          </Label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Input
                id="custom-industry"
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                placeholder="e.g., Website design, Digital marketing..."
                disabled={disabled}
                onKeyPress={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleCustomInputAdd();
                  }
                }}
                className={cn(isAnalyzing && "pr-10")}
                data-testid="input-custom-industry"
              />
              {isAnalyzing && (
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                  <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
                </div>
              )}
            </div>
            <Button
              type="button"
              size="sm"
              onClick={handleCustomInputAdd}
              disabled={!customInput.trim() || disabled}
              data-testid="button-add-custom"
            >
              <Plus className="h-3 w-3 mr-1" />
              Add
            </Button>
          </div>
          
          {/* Remove all custom entries */}
          {(hasOther || customEntries.length > 0) && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                const filtered = safeValue.filter(v => v !== 'Other' && !isCustomEntry(v));
                onChange(filtered);
                setShowCustomInput(false);
                setCustomInput('');
                setAiSuggestion(null);
                setShowSuggestion(false);
              }}
              className="text-xs text-muted-foreground hover:text-foreground"
              data-testid="button-remove-all-custom"
            >
              ← Remove all custom industries
            </Button>
          )}
        </div>
      )}

      {/* AI Suggestion Card */}
      {showSuggestion && aiSuggestion && (
        <Card className="border-blue-200 bg-blue-50/50">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <div className="p-1 bg-blue-100 rounded-full">
                <Sparkles className="h-4 w-4 text-blue-600" />
              </div>
              <div className="flex-1 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-blue-900">
                    AI Suggestion
                  </p>
                  <Badge variant="secondary" className="text-xs">
                    {Math.round(aiSuggestion.confidence * 100)}% match
                  </Badge>
                </div>
                
                <p className="text-sm text-blue-800">
                  Did you mean: <strong>{aiSuggestion.match}</strong>?
                </p>
                
                <p className="text-xs text-blue-700">
                  {aiSuggestion.reasoning}
                </p>
                
                <div className="flex gap-2 pt-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={acceptAISuggestion}
                    className="bg-blue-600 hover:bg-blue-700 text-white h-8 px-3 text-xs"
                  >
                    <Check className="h-3 w-3 mr-1" />
                    Accept
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={declineAISuggestion}
                    className="h-8 px-3 text-xs"
                  >
                    <X className="h-3 w-3 mr-1" />
                    Use Custom
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}