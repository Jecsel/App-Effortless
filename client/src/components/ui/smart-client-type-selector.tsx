// SmartClientTypeSelector - Industry-aware client type selection with AI assistance
import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Sparkles, Loader2, X, Building2, Users } from 'lucide-react';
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
import { ScrollArea } from '@/components/ui/scroll-area';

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
  placeholder = "Add client type...",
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
  
  const { toast } = useToast();

  // Get relevant client types based on selected industries
  const relevantClientTypes = useMemo(() => {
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

    // Remove empty groups
    return Object.entries(groups).filter(([_, types]) => types.length > 0);
  }, [relevantClientTypes]);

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
    if (!inputValue || value.includes(inputValue.trim())) return;
    
    const timer = setTimeout(() => {
      analyzeCustomClientType(inputValue);
    }, 800);
    
    return () => clearTimeout(timer);
  }, [inputValue, industries, meetingId]);

  const handleAddClientType = (clientType: string) => {
    if (!clientType || value.includes(clientType)) return;
    
    onChange([...value, clientType]);
    setInputValue('');
    setAiSuggestion(null);
    setShowSuggestion(false);
  };

  const handleRemoveClientType = (clientType: string) => {
    onChange(value.filter(v => v !== clientType));
  };

  const handleCustomAdd = () => {
    const trimmed = inputValue.trim();
    if (trimmed && !value.includes(trimmed)) {
      handleAddClientType(trimmed);
    }
  };

  const acceptAISuggestion = () => {
    if (aiSuggestion && !value.includes(aiSuggestion.match)) {
      handleAddClientType(aiSuggestion.match);
      toast({
        title: "Client type matched!",
        description: `Added "${aiSuggestion.match}" with ${Math.round(aiSuggestion.confidence * 100)}% confidence.`
      });
    }
  };

  const declineAISuggestion = () => {
    setShowSuggestion(false);
    setAiSuggestion(null);
    handleCustomAdd();
  };

  return (
    <div className={cn("space-y-3", className)}>
      {/* Selected client types */}
      {value.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {value.map((clientType) => (
            <Badge
              key={clientType}
              variant="secondary"
              className="px-3 py-1.5 flex items-center gap-1.5"
            >
              <Users className="h-3 w-3" />
              {clientType}
              <button
                type="button"
                onClick={() => handleRemoveClientType(clientType)}
                className="ml-1 hover:text-destructive transition-colors"
                disabled={disabled}
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}

      {/* Input and suggestions */}
      <div className="flex gap-2">
        <div className="flex-1 relative">
          <Input
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder={placeholder}
            disabled={disabled}
            onKeyPress={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleCustomAdd();
              }
            }}
            className="pr-10"
          />
          {isAnalyzing && (
            <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-muted-foreground" />
          )}
        </div>
        
        {/* Predefined options dropdown */}
        {relevantClientTypes.length > 0 && (
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon"
                disabled={disabled}
                className="shrink-0"
              >
                <Building2 className="h-4 w-4" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[400px] p-0" align="end">
              <ScrollArea className="h-[400px]">
                <div className="p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <h4 className="text-sm font-medium">Suggested Client Types</h4>
                    {industries.length > 0 && (
                      <span className="text-xs text-muted-foreground">
                        Based on {industries.join(', ')}
                      </span>
                    )}
                  </div>
                  
                  {groupedClientTypes.map(([group, types]) => (
                    <div key={group} className="mb-4">
                      <h5 className="text-xs font-medium text-muted-foreground mb-2">
                        {group}
                      </h5>
                      <div className="space-y-1">
                        {types.map((type) => {
                          const isSelected = value.includes(type.label);
                          return (
                            <button
                              key={type.value}
                              type="button"
                              onClick={() => {
                                if (!isSelected) {
                                  handleAddClientType(type.label);
                                  setOpen(false);
                                }
                              }}
                              disabled={isSelected || disabled}
                              className={cn(
                                "w-full text-left px-3 py-2 rounded-md text-sm transition-colors",
                                "hover:bg-accent hover:text-accent-foreground",
                                isSelected && "bg-muted text-muted-foreground cursor-not-allowed"
                              )}
                            >
                              <div>
                                <div className="font-medium">{type.label}</div>
                                {type.description && (
                                  <div className="text-xs text-muted-foreground mt-0.5">
                                    {type.description}
                                  </div>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                  
                  {relevantClientTypes.length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-4">
                      Select an industry to see relevant client types
                    </p>
                  )}
                </div>
              </ScrollArea>
            </PopoverContent>
          </Popover>
        )}
        
        {/* Add custom button */}
        <Button
          type="button"
          onClick={handleCustomAdd}
          disabled={!inputValue.trim() || disabled}
          size="sm"
          className="shrink-0"
        >
          <Plus className="h-4 w-4 mr-1" />
          Add
        </Button>
      </div>

      {/* AI suggestion card */}
      {showSuggestion && aiSuggestion && (
        <Card className="border-blue-200 bg-blue-50/50">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <Sparkles className="h-5 w-5 text-blue-600 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm font-medium text-blue-900">
                  AI Suggestion: "{aiSuggestion.match}"
                </p>
                <p className="text-xs text-blue-700 mt-1">
                  {aiSuggestion.reasoning}
                </p>
                <p className="text-xs text-blue-600 mt-1">
                  Confidence: {Math.round(aiSuggestion.confidence * 100)}%
                </p>
                <div className="flex gap-2 mt-3">
                  <Button
                    type="button"
                    size="sm"
                    onClick={acceptAISuggestion}
                    className="bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    Accept
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={declineAISuggestion}
                  >
                    Use my input instead
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Help text */}
      {industries.length === 0 && relevantClientTypes.length === 0 && (
        <p className="text-xs text-muted-foreground">
          Select an industry first to see relevant client type suggestions
        </p>
      )}
    </div>
  );
}