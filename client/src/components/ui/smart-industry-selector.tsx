// Smart Industry Selector with AI-powered matching
import { useState, useEffect } from 'react';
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
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';

interface IndustryMatch {
  match: string;
  confidence: number;
  reasoning: string;
}

interface SmartIndustrySelectorProps {
  value?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  meetingId?: number;
}

export function SmartIndustrySelector({
  value,
  onChange,
  placeholder = "Select your industry...",
  disabled = false,
  meetingId
}: SmartIndustrySelectorProps) {
  const [open, setOpen] = useState(false);
  const [customInput, setCustomInput] = useState('');
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState<IndustryMatch | null>(null);
  const [showSuggestion, setShowSuggestion] = useState(false);
  
  const { toast } = useToast();

  // Initialize state based on current value
  useEffect(() => {
    if (value === 'Other' && !INDUSTRY_TYPES.includes(value as any)) {
      setShowCustomInput(true);
      setCustomInput(value);
    } else if (value && !INDUSTRY_TYPES.includes(value as any)) {
      // Value is custom but not "Other" - treat as custom input
      setShowCustomInput(true);
      setCustomInput(value);
    }
  }, [value]);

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

  const handleIndustrySelect = (selectedValue: string) => {
    if (selectedValue === 'Other') {
      setShowCustomInput(true);
      setCustomInput('');
      onChange('Other');
    } else {
      setShowCustomInput(false);
      setCustomInput('');
      setAiSuggestion(null);
      setShowSuggestion(false);
      onChange(selectedValue);
    }
    setOpen(false);
  };

  const handleCustomInputChange = (input: string) => {
    setCustomInput(input);
    onChange(input);
    setShowSuggestion(false);
  };

  const acceptAISuggestion = () => {
    if (aiSuggestion) {
      setShowCustomInput(false);
      setCustomInput('');
      setShowSuggestion(false);
      onChange(aiSuggestion.match);
      toast({
        title: "Industry matched!",
        description: `Set to "${aiSuggestion.match}" with ${Math.round(aiSuggestion.confidence * 100)}% confidence.`
      });
    }
  };

  const declineAISuggestion = () => {
    setShowSuggestion(false);
    setAiSuggestion(null);
  };

  const getCurrentDisplayValue = () => {
    if (showCustomInput) {
      return customInput || 'Other';
    }
    return value || placeholder;
  };

  const isCustomValue = showCustomInput || (value && value !== 'Other' && !INDUSTRY_TYPES.includes(value as any));

  return (
    <div className="space-y-3">
      {/* Main Dropdown */}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className={cn(
              "w-full justify-between",
              !value && "text-muted-foreground",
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
            <CommandGroup>
              {INDUSTRY_TYPES.map((industry: string) => (
                <CommandItem
                  key={industry}
                  value={industry}
                  onSelect={() => handleIndustrySelect(industry)}
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      value === industry ? "opacity-100" : "opacity-0"
                    )}
                  />
                  {industry}
                </CommandItem>
              ))}
            </CommandGroup>
          </Command>
        </PopoverContent>
      </Popover>

      {/* Custom Input Field */}
      {showCustomInput && (
        <div className="space-y-2">
          <Label htmlFor="custom-industry" className="text-sm font-medium">
            Describe your industry
          </Label>
          <div className="relative">
            <Input
              id="custom-industry"
              value={customInput}
              onChange={(e) => handleCustomInputChange(e.target.value)}
              placeholder="e.g., Website design, Digital marketing, Dog grooming..."
              disabled={disabled}
              className={cn(isAnalyzing && "pr-10")}
            />
            {isAnalyzing && (
              <div className="absolute right-3 top-1/2 -translate-y-1/2">
                <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
              </div>
            )}
          </div>
          
          {/* Back to predefined option */}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setShowCustomInput(false);
              setCustomInput('');
              setAiSuggestion(null);
              setShowSuggestion(false);
              onChange('');
            }}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            ← Back to predefined options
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
                    Keep Custom
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Selected Value Display */}
      {isCustomValue && customInput && !showSuggestion && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Badge variant="outline" className="text-xs">
            Custom Industry
          </Badge>
          <span>Using: "{customInput}"</span>
        </div>
      )}
    </div>
  );
}