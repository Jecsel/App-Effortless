// SmartClientTypeSelector - Industry-aware client type selection with checkboxes like Industry selector
import React, { useState, useEffect, useMemo } from 'react';
import { Check, ChevronDown, Sparkles, Loader2, X, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { 
  getClientTypesForIndustry, 
  CLIENT_TYPES,
  type ClientTypeDefinition 
} from '../../../../shared/constants/clientTypes';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
} from '@/components/ui/command';

interface ClientTypeMatch {
  match: string;
  confidence: number;
  reasoning: string;
}

interface SmartClientTypeSelectorProps {
  value?: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
  industries?: string[];
  meetingId?: number;
  className?: string;
}

export function SmartClientTypeSelector({
  value = [],
  onChange,
  placeholder = "Select client types...",
  disabled = false,
  industries = [],
  meetingId,
  className
}: SmartClientTypeSelectorProps) {
  const [inputValue, setInputValue] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState<ClientTypeMatch | null>(null);
  const [showSuggestion, setShowSuggestion] = useState(false);
  const [open, setOpen] = useState(false);
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customInput, setCustomInput] = useState('');
  
  const { toast } = useToast();

  // Ensure value is always an array
  const safeValue = React.useMemo(() => {
    if (!value) return [];
    if (Array.isArray(value)) return value;
    if (typeof value === 'string') return [value];
    console.warn('SmartClientTypeSelector received non-array value:', value);
    return [];
  }, [value]);

  // Get relevant client types based on selected industries
  const relevantClientTypes = useMemo(() => {
    // If no industries selected, show all client types
    if (!industries || industries.length === 0) {
      return CLIENT_TYPES;
    }
    
    const types = getClientTypesForIndustry(industries);
    // Sort by relevance (those with more industry matches first)
    return types.sort((a, b) => {
      const aMatches = industries.filter(ind => 
        a.industries.some(ai => ai.toLowerCase().includes(ind.toLowerCase()))
      ).length;
      const bMatches = industries.filter(ind => 
        b.industries.some(bi => bi.toLowerCase().includes(ind.toLowerCase()))
      ).length;
      return bMatches - aMatches;
    });
  }, [industries]);

  // Group client types by category for better UX
  const groupedClientTypes = useMemo(() => {
    const groups: Record<string, ClientTypeDefinition[]> = {
      'Government & Public': [],
      'Residential': [],
      'Commercial': [],
      'Industrial': [],
      'Healthcare & Education': [],
      'Other': []
    };

    relevantClientTypes.forEach(type => {
      if (type.value.includes('government') || type.value.includes('municipal')) {
        groups['Government & Public'].push(type);
      } else if (type.value.includes('residential')) {
        groups['Residential'].push(type);
      } else if (type.value.includes('commercial') || type.value.includes('business')) {
        groups['Commercial'].push(type);
      } else if (type.value.includes('industrial') || type.value.includes('manufacturing')) {
        groups['Industrial'].push(type);
      } else if (type.value.includes('healthcare') || type.value.includes('education')) {
        groups['Healthcare & Education'].push(type);
      } else {
        groups['Other'].push(type);
      }
    });

    // Remove empty groups but ensure at least something is available
    const nonEmptyGroups = Object.entries(groups).filter(([_, types]) => types.length > 0);
    
    // If no groups have content (shouldn't happen with CLIENT_TYPES fallback), return a default set
    if (nonEmptyGroups.length === 0) {
      return [
        ['Common', [
          { value: 'Residential Customers', label: 'Residential Customers', description: 'Individual homeowners and tenants', industries: [] },
          { value: 'Commercial Clients', label: 'Commercial Clients', description: 'Business and commercial establishments', industries: [] },
          { value: 'Government', label: 'Government', description: 'Government and public sector', industries: [] }
        ]]
      ];
    }
    
    return nonEmptyGroups;
  }, [relevantClientTypes]);

  // Check if "Other" is selected to show custom input
  useEffect(() => {
    if (safeValue.includes('Other - Custom')) {
      setShowCustomInput(true);
    } else {
      setShowCustomInput(false);
      setCustomInput('');
    }
  }, [safeValue]);

  // AI analysis for custom input
  const analyzeCustomClientType = async (input: string) => {
    if (!input.trim() || input.length < 3) return;
    
    setIsAnalyzing(true);
    setAiSuggestion(null);
    
    try {
      const response = await apiRequest('/api/client-type/match', {
        method: 'POST',
        data: {
          description: input.trim(),
          industries: industries,
          meetingId: meetingId
        }
      });
      
      if (response.data?.match && response.data.confidence > 0.6) {
        setAiSuggestion(response.data);
        setShowSuggestion(true);
      }
    } catch (error) {
      console.warn('AI client type matching failed:', error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Debounced AI analysis
  useEffect(() => {
    if (!customInput || safeValue.includes(customInput.trim())) return;
    
    const timer = setTimeout(() => {
      analyzeCustomClientType(customInput);
    }, 800);
    
    return () => clearTimeout(timer);
  }, [customInput, industries, meetingId]);

  const handleClientTypeToggle = (clientType: string) => {
    if (safeValue.includes(clientType)) {
      onChange(safeValue.filter(v => v !== clientType));
    } else {
      onChange([...safeValue, clientType]);
    }
  };

  const handleCustomInputAdd = () => {
    const trimmed = customInput.trim();
    if (trimmed && !safeValue.includes(trimmed)) {
      // Remove "Other - Custom" and add the actual custom value
      const newValues = safeValue.filter(v => v !== 'Other - Custom');
      onChange([...newValues, trimmed]);
      setCustomInput('');
      setShowCustomInput(false);
      setAiSuggestion(null);
      setShowSuggestion(false);
    }
  };

  const acceptAISuggestion = () => {
    if (aiSuggestion && !safeValue.includes(aiSuggestion.match)) {
      const newValues = safeValue.filter(v => v !== 'Other - Custom');
      onChange([...newValues, aiSuggestion.match]);
      setCustomInput('');
      setShowCustomInput(false);
      setAiSuggestion(null);
      setShowSuggestion(false);
      toast({
        title: "Client type matched!",
        description: `Added "${aiSuggestion.match}" with ${Math.round(aiSuggestion.confidence * 100)}% confidence.`
      });
    }
  };

  const declineAISuggestion = () => {
    setShowSuggestion(false);
    setAiSuggestion(null);
    handleCustomInputAdd();
  };

  const removeClientType = (clientType: string) => {
    onChange(safeValue.filter(v => v !== clientType));
  };

  const getCurrentDisplayValue = () => {
    if (safeValue.length === 0) {
      return placeholder;
    }
    if (safeValue.length === 1) {
      return safeValue[0];
    }
    return `${safeValue.length} client types selected`;
  };

  // Flatten all client types for the dropdown
  const allClientTypes = useMemo(() => {
    const types: string[] = [];
    relevantClientTypes.forEach(type => {
      if (!types.includes(type.value)) {
        types.push(type.value);
      }
    });
    // Add "Other" option at the end
    types.push('Other - Custom');
    return types;
  }, [relevantClientTypes]);

  return (
    <div className={cn("space-y-3", className)}>
      {/* Selected client types display */}
      {safeValue.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {safeValue.map((clientType) => (
            <Badge
              key={clientType}
              variant="secondary"
              className="flex items-center gap-1 px-3 py-1"
            >
              <Users className="h-3 w-3" />
              <span className="text-xs">{clientType}</span>
              <button
                type="button"
                onClick={() => removeClientType(clientType)}
                className="ml-1 hover:text-destructive transition-colors"
                disabled={disabled}
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}

      {/* Main Dropdown with Checkboxes */}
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
        <PopoverContent className="w-full p-0" align="start">
          <Command>
            <CommandInput placeholder="Search client types..." />
            <CommandEmpty>No client type found.</CommandEmpty>
            <CommandGroup className="max-h-[300px] overflow-y-auto">
              {groupedClientTypes.map(([category, types]) => (
                <div key={category}>
                  <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">
                    {category}
                  </div>
                  {types.map((type) => (
                    <CommandItem
                      key={type.value}
                      value={type.value}
                      onSelect={() => handleClientTypeToggle(type.value)}
                      className="cursor-pointer"
                    >
                      <div className={cn(
                        "mr-2 flex h-4 w-4 items-center justify-center rounded-sm border border-primary",
                        safeValue.includes(type.value) 
                          ? "bg-primary text-primary-foreground" 
                          : "opacity-50"
                      )}>
                        <Check className={cn(
                          "h-4 w-4",
                          safeValue.includes(type.value) ? "opacity-100" : "opacity-0"
                        )} />
                      </div>
                      <div className="flex-1">
                        <div className="text-sm">{type.value}</div>
                        {type.description && (
                          <div className="text-xs text-muted-foreground">{type.description}</div>
                        )}
                      </div>
                    </CommandItem>
                  ))}
                </div>
              ))}
              
              {/* Other - Custom option */}
              <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">
                Custom
              </div>
              <CommandItem
                value="Other - Custom"
                onSelect={() => handleClientTypeToggle('Other - Custom')}
                className="cursor-pointer"
              >
                <div className={cn(
                  "mr-2 flex h-4 w-4 items-center justify-center rounded-sm border border-primary",
                  safeValue.includes('Other - Custom') 
                    ? "bg-primary text-primary-foreground" 
                    : "opacity-50"
                )}>
                  <Check className={cn(
                    "h-4 w-4",
                    safeValue.includes('Other - Custom') ? "opacity-100" : "opacity-0"
                  )} />
                </div>
                <div className="flex-1">
                  <div className="text-sm">Other - Custom</div>
                  <div className="text-xs text-muted-foreground">Add your own client type</div>
                </div>
              </CommandItem>
            </CommandGroup>
          </Command>
        </PopoverContent>
      </Popover>

      {/* Custom Input Field - Only show when "Other - Custom" is selected */}
      {showCustomInput && safeValue.includes('Other - Custom') && (
        <div className="space-y-2">
          <Label htmlFor="custom-client" className="text-sm font-medium">
            Add a custom client type
          </Label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Input
                id="custom-client"
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                placeholder="e.g., Property managers, Real estate agents..."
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
              const filtered = safeValue.filter(v => v !== 'Other - Custom');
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