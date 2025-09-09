// Smart Industry Multi-Select with AI-powered matching
import React, { useState, useEffect } from 'react';
import { Check, ChevronDown, Sparkles, Loader2, X } from 'lucide-react';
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
}

export function SmartIndustryMultiSelector({
  value = [],
  onChange,
  placeholder = "Select industries...",
  disabled = false,
  meetingId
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

  // Check if "Other" is selected to show custom input
  useEffect(() => {
    if (safeValue.includes('Other')) {
      setShowCustomInput(true);
    } else {
      setShowCustomInput(false);
      setCustomInput('');
    }
  }, [safeValue]);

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
        // Remove "Other" and any custom values
        const filtered = currentValues.filter(v => 
          v !== 'Other' && INDUSTRY_TYPES.includes(v as any)
        );
        onChange(filtered);
        setShowCustomInput(false);
        setCustomInput('');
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
    if (customInput.trim() && !safeValue.includes(customInput.trim())) {
      const newValues = [...safeValue];
      // Remove "Other" and add the custom value
      const filtered = newValues.filter(v => v !== 'Other');
      onChange([...filtered, customInput.trim()]);
      setCustomInput('');
      setShowCustomInput(false);
      setAiSuggestion(null);
      setShowSuggestion(false);
    }
  };

  const acceptAISuggestion = () => {
    if (aiSuggestion && !safeValue.includes(aiSuggestion.match)) {
      const newValues = [...safeValue];
      // Remove "Other" and add the AI suggestion
      const filtered = newValues.filter(v => v !== 'Other');
      onChange([...filtered, aiSuggestion.match]);
      setShowCustomInput(false);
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
    onChange(safeValue.filter(v => v !== industry));
  };

  const getCurrentDisplayValue = () => {
    if (safeValue.length === 0) {
      return placeholder;
    }
    if (safeValue.length === 1) {
      return INDUSTRY_DISPLAY_LABELS[safeValue[0]] || safeValue[0];
    }
    return `${safeValue.length} industries selected`;
  };

  return (
    <div className="space-y-3">
      {/* Selected Industries Display */}
      {safeValue.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {safeValue.map((industry) => (
            <Badge 
              key={industry} 
              variant="secondary"
              className="flex items-center gap-1 px-3 py-1"
            >
              <span className="text-xs">{INDUSTRY_DISPLAY_LABELS[industry] || industry}</span>
              <button
                type="button"
                onClick={() => removeIndustry(industry)}
                className="ml-1 hover:text-destructive transition-colors"
                disabled={disabled}
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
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
                    safeValue.includes(industry) 
                      ? "bg-primary text-primary-foreground" 
                      : "opacity-50"
                  )}>
                    <Check className={cn(
                      "h-4 w-4",
                      safeValue.includes(industry) ? "opacity-100" : "opacity-0"
                    )} />
                  </div>
                  {INDUSTRY_DISPLAY_LABELS[industry] || industry}
                </CommandItem>
              ))}
            </CommandGroup>
          </Command>
        </PopoverContent>
      </Popover>

      {/* Custom Input Field - Only show when "Other" is selected */}
      {showCustomInput && safeValue.includes('Other') && (
        <div className="space-y-2">
          <Label htmlFor="custom-industry" className="text-sm font-medium">
            Add a custom industry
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
            >
              Add
            </Button>
          </div>
          
          {/* Back to predefined option */}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              const filtered = safeValue.filter(v => v !== 'Other');
              onChange(filtered);
              setShowCustomInput(false);
              setCustomInput('');
              setAiSuggestion(null);
              setShowSuggestion(false);
            }}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            ← Remove custom option
          </Button>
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