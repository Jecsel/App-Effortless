import { useState, useEffect, useRef, useMemo } from 'react';
import { Check, ChevronDown, X, Sparkles, Loader2, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  SOFTWARE_TOOLS, 
  SOFTWARE_CATEGORIES,
  getSoftwareToolsByCategory,
  getPopularSoftwareTools,
  searchSoftwareTools,
  getSoftwareToolsForIndustry,
  type SoftwareTool 
} from '../../../../shared/constants/softwareTools';
import { apiRequest } from '@/lib/queryClient';

interface SmartSoftwareToolSelectorProps {
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  industries?: string[];
  meetingId?: number;
}

interface AISuggestion {
  tool: string;
  confidence: number;
  reason?: string;
}

export function SmartSoftwareToolSelector({
  value = [],
  onChange,
  placeholder = "Select software tools...",
  className,
  disabled = false,
  industries = [],
  meetingId
}: SmartSoftwareToolSelectorProps) {
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [customInput, setCustomInput] = useState('');
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customToolInput, setCustomToolInput] = useState('');
  const [aiSuggestions, setAiSuggestions] = useState<AISuggestion[]>([]);
  const [isLoadingAI, setIsLoadingAI] = useState(false);
  const [showAllCategories, setShowAllCategories] = useState(false);
  const debounceTimerRef = useRef<NodeJS.Timeout>();
  const { toast } = useToast();
  
  // Helper functions for custom entries
  const isCustomEntry = (entry: string) => entry.startsWith('custom:');
  const getCustomEntryLabel = (entry: string) => entry.replace('custom:', '');
  const makeCustomEntry = (label: string) => `custom:${label}`;
  
  // Separate predefined and custom entries
  const predefinedEntries = value.filter(v => !isCustomEntry(v) && v !== 'Other');
  const customEntries = value.filter(v => isCustomEntry(v));
  const hasOther = value.includes('Other');

  // Check if "Other" is selected to show custom input
  useEffect(() => {
    // Check for both "Other" and "Other - Custom Tool" for compatibility
    const hasOtherSelected = value.includes('Other') || value.includes('Other - Custom Tool');
    
    console.log('[SmartSoftwareToolSelector] Value array:', value);
    console.log('[SmartSoftwareToolSelector] Has Other selected:', hasOtherSelected);
    console.log('[SmartSoftwareToolSelector] Custom entries:', customEntries);
    console.log('[SmartSoftwareToolSelector] Should show custom input:', hasOtherSelected || customEntries.length > 0);
    
    if (hasOtherSelected || customEntries.length > 0) {
      setShowCustomInput(true);
    } else {
      setShowCustomInput(false);
      setCustomToolInput('');
    }
  }, [value, customEntries.length]);

  // Get recommended tools based on selected industries
  const recommendedTools = useMemo(() => {
    // Ensure industries is an array
    const industriesArray = Array.isArray(industries) ? industries : [];
    if (industriesArray.length === 0) return getPopularSoftwareTools();
    
    const toolSet = new Set<string>();
    industriesArray.forEach(industry => {
      getSoftwareToolsForIndustry(industry).forEach(tool => toolSet.add(tool));
    });
    
    return SOFTWARE_TOOLS.filter(tool => toolSet.has(tool.value));
  }, [industries]);

  // Filter tools based on search
  const filteredTools = useMemo(() => {
    if (!searchQuery) return [];
    return searchSoftwareTools(searchQuery);
  }, [searchQuery]);

  // Group tools by category
  const groupedTools = useMemo(() => {
    const tools = searchQuery ? filteredTools : SOFTWARE_TOOLS;
    const groups: Record<string, SoftwareTool[]> = {};
    
    tools.forEach(tool => {
      if (!groups[tool.category]) {
        groups[tool.category] = [];
      }
      groups[tool.category].push(tool);
    });
    
    return groups;
  }, [searchQuery, filteredTools]);

  // Fetch AI suggestions when user types
  useEffect(() => {
    if (!customInput || customInput.length < 3) {
      setAiSuggestions([]);
      return;
    }

    // Clear existing timer
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    // Set new timer for debounced API call
    debounceTimerRef.current = setTimeout(async () => {
      setIsLoadingAI(true);
      try {
        const response = await apiRequest('/api/software-tools/match', {
          method: 'POST',
          data: {
            query: customInput,
            industries,
            existingTools: value,
            meetingId
          }
        }) as any;

        if (response.suggestions) {
          setAiSuggestions(response.suggestions);
        }
      } catch (error) {
        console.error('Error fetching AI suggestions:', error);
        setAiSuggestions([]);
      } finally {
        setIsLoadingAI(false);
      }
    }, 500);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [customInput, industries, value, meetingId]);

  const handleSelect = (toolValue: string) => {
    console.log('[handleSelect] Called with:', toolValue);
    console.log('[handleSelect] Current value:', value);
    
    // Handle both "Other" and "Other - Custom Tool" for compatibility
    const isOtherOption = toolValue === 'Other' || toolValue === 'Other - Custom Tool';
    
    if (isOtherOption) {
      // Check if any "Other" variant is already selected
      const hasOther = value.includes('Other') || value.includes('Other - Custom Tool');
      
      if (hasOther) {
        // Remove all "Other" variants and custom entries
        const filtered = value.filter(v => v !== 'Other' && v !== 'Other - Custom Tool' && !isCustomEntry(v));
        console.log('[handleSelect] Removing Other, new value:', filtered);
        onChange(filtered);
        setShowCustomInput(false);
        setCustomToolInput('');
      } else {
        // Add "Other - Custom Tool" to match the display
        const newValue = [...value, 'Other - Custom Tool'];
        console.log('[handleSelect] Adding Other, new value:', newValue);
        onChange(newValue);
        setShowCustomInput(true);
      }
    } else {
      const newValue = value.includes(toolValue)
        ? value.filter(v => v !== toolValue)
        : [...value, toolValue];
      onChange(newValue);
    }
  };

  const handleRemove = (toolValue: string) => {
    const newValues = value.filter(v => v !== toolValue);
    // If removing a custom entry and no other custom entries exist, consider removing "Other"
    if (isCustomEntry(toolValue)) {
      const remainingCustomEntries = newValues.filter(v => isCustomEntry(v));
      if (remainingCustomEntries.length === 0 && (newValues.includes('Other') || newValues.includes('Other - Custom Tool'))) {
        // Keep "Other" if user wants to add more
      }
    }
    // If removing "Other" or "Other - Custom Tool", also remove all custom entries
    const isOtherOption = toolValue === 'Other' || toolValue === 'Other - Custom Tool';
    if (isOtherOption) {
      onChange(newValues.filter(v => !isCustomEntry(v) && v !== 'Other' && v !== 'Other - Custom Tool'));
    } else {
      onChange(newValues);
    }
  };
  
  const handleCustomToolAdd = () => {
    const trimmedInput = customToolInput.trim();
    if (!trimmedInput) return;
    
    const customEntry = makeCustomEntry(trimmedInput);
    
    // Check if it already exists
    const alreadyExists = value.includes(customEntry) || 
                         value.some(v => v.toLowerCase() === trimmedInput.toLowerCase()) ||
                         SOFTWARE_TOOLS.some(t => t.label.toLowerCase() === trimmedInput.toLowerCase());
    
    if (!alreadyExists) {
      const newValues = [...value];
      // Ensure "Other" is selected
      if (!newValues.includes('Other')) {
        newValues.push('Other');
      }
      newValues.push(customEntry);
      onChange(newValues);
      setCustomToolInput('');
      toast({
        title: "Custom tool added",
        description: `"${trimmedInput}" has been added to your software tools.`
      });
    } else {
      toast({
        title: "Already added",
        description: `"${trimmedInput}" has already been added.`,
        variant: "destructive"
      });
    }
  };

  const handleCustomAdd = () => {
    if (customInput && !value.includes(customInput)) {
      onChange([...value, customInput]);
      setCustomInput('');
      setSearchQuery('');
    }
  };

  const handleAISuggestionSelect = (suggestion: string) => {
    if (!value.includes(suggestion)) {
      onChange([...value, suggestion]);
    }
    setCustomInput('');
    setAiSuggestions([]);
  };

  // Categories to show initially (most relevant)
  const priorityCategories = [
    SOFTWARE_CATEGORIES.ACCOUNTING,
    SOFTWARE_CATEGORIES.CRM,
    SOFTWARE_CATEGORIES.PROJECT_MANAGEMENT,
    SOFTWARE_CATEGORIES.FIELD_SERVICE,
    SOFTWARE_CATEGORIES.COMMUNICATION
  ];

  const categoriesToShow = showAllCategories 
    ? Object.values(SOFTWARE_CATEGORIES) 
    : priorityCategories;

  return (
    <div className={cn("w-full", className)}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className="w-full justify-between min-h-[40px] h-auto"
            disabled={disabled}
          >
            <div className="flex flex-wrap gap-1 flex-1 text-left">
              {value.length > 0 ? (
                value.slice(0, 3).map((tool) => (
                  <Badge key={tool} variant="secondary" className="mr-1">
                    {tool}
                  </Badge>
                ))
              ) : (
                <span className="text-muted-foreground">{placeholder}</span>
              )}
              {value.length > 3 && (
                <Badge variant="secondary">+{value.length - 3} more</Badge>
              )}
            </div>
            <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[600px] p-0" align="start">
          <Command>
            <div className="flex items-center border-b px-3">
              <CommandInput
                placeholder="Search or add custom software..."
                value={searchQuery}
                onValueChange={(value) => {
                  setSearchQuery(value);
                  setCustomInput(value);
                }}
              />
              {customInput && !SOFTWARE_TOOLS.find(t => t.value.toLowerCase() === customInput.toLowerCase()) && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={handleCustomAdd}
                  className="ml-2"
                >
                  Add "{customInput}"
                </Button>
              )}
            </div>
            <CommandList>
              <ScrollArea className="h-[400px]">
                {/* AI Suggestions */}
                {aiSuggestions.length > 0 && (
                  <CommandGroup heading={
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-blue-500" />
                      <span>AI Suggestions</span>
                      {isLoadingAI && <Loader2 className="w-3 h-3 animate-spin" />}
                    </div>
                  }>
                    {aiSuggestions.map((suggestion) => (
                      <CommandItem
                        key={suggestion.tool}
                        onSelect={() => handleAISuggestionSelect(suggestion.tool)}
                        className="flex items-center justify-between"
                      >
                        <div className="flex items-center gap-2">
                          <Check
                            className={cn(
                              "w-4 h-4",
                              value.includes(suggestion.tool) ? "opacity-100" : "opacity-0"
                            )}
                          />
                          <span>{suggestion.tool}</span>
                          {suggestion.confidence >= 0.8 && (
                            <Badge variant="secondary" className="text-xs">
                              {Math.round(suggestion.confidence * 100)}% match
                            </Badge>
                          )}
                        </div>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                )}

                {/* Recommended Tools (based on industry) */}
                {!searchQuery && recommendedTools.length > 0 && (
                  <CommandGroup heading="Recommended for Your Industry">
                    {recommendedTools.slice(0, 8).map((tool) => (
                      <CommandItem
                        key={tool.value}
                        onSelect={() => handleSelect(tool.value)}
                        className="flex items-center justify-between"
                      >
                        <div className="flex items-center gap-2">
                          <Check
                            className={cn(
                              "w-4 h-4",
                              value.includes(tool.value) ? "opacity-100" : "opacity-0"
                            )}
                          />
                          <span>{tool.label}</span>
                          {tool.popular && (
                            <Badge variant="secondary" className="text-xs">Popular</Badge>
                          )}
                        </div>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                )}

                {/* Search Results or Categories */}
                {searchQuery ? (
                  filteredTools.length === 0 ? (
                    <CommandEmpty>
                      No software found. Press Enter to add "{customInput}" as custom.
                    </CommandEmpty>
                  ) : (
                    Object.entries(groupedTools).map(([category, tools]) => (
                      <CommandGroup key={category} heading={category}>
                        {tools.map((tool) => (
                          <CommandItem
                            key={tool.value}
                            onSelect={() => handleSelect(tool.value)}
                            className="flex items-center justify-between"
                          >
                            <div className="flex items-center gap-2">
                              <Check
                                className={cn(
                                  "w-4 h-4",
                                  value.includes(tool.value) ? "opacity-100" : "opacity-0"
                                )}
                              />
                              <span>{tool.label}</span>
                              {tool.popular && (
                                <Badge variant="secondary" className="text-xs">Popular</Badge>
                              )}
                            </div>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    ))
                  )
                ) : (
                  <>
                    {/* Category Groups */}
                    {categoriesToShow.map((category) => {
                      const categoryTools = getSoftwareToolsByCategory(category);
                      if (categoryTools.length === 0) return null;
                      
                      return (
                        <CommandGroup key={category} heading={category}>
                          {categoryTools.slice(0, 10).map((tool) => (
                            <CommandItem
                              key={tool.value}
                              onSelect={() => handleSelect(tool.value)}
                              className="flex items-center justify-between"
                            >
                              <div className="flex items-center gap-2">
                                <Check
                                  className={cn(
                                    "w-4 h-4",
                                    value.includes(tool.value) ? "opacity-100" : "opacity-0"
                                  )}
                                />
                                <span>{tool.label}</span>
                                {tool.popular && (
                                  <Badge variant="secondary" className="text-xs">Popular</Badge>
                                )}
                              </div>
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      );
                    })}
                    
                    {/* Other - Custom option */}
                    <CommandGroup heading="Other">
                      <CommandItem
                        value="other-custom-tool"
                        onSelect={() => handleSelect('Other - Custom Tool')}
                        className="flex items-center justify-between"
                      >
                        <div className="flex items-center gap-2">
                          <Check
                            className={cn(
                              "w-4 h-4",
                              (value.includes('Other') || value.includes('Other - Custom Tool')) ? "opacity-100" : "opacity-0"
                            )}
                          />
                          <span>Other - Custom Tool</span>
                        </div>
                      </CommandItem>
                    </CommandGroup>
                    
                    {/* Show More Categories Button */}
                    {!showAllCategories && (
                      <div className="p-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="w-full"
                          onClick={() => setShowAllCategories(true)}
                        >
                          Show more categories...
                        </Button>
                      </div>
                    )}
                  </>
                )}
              </ScrollArea>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {/* Selected Tools Display */}
      {value.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-2">
          {value.filter(v => v !== 'Other' && v !== 'Other - Custom Tool').map((tool) => {
            const isCustom = isCustomEntry(tool);
            const displayLabel = isCustom ? getCustomEntryLabel(tool) : tool;
            
            return (
              <Badge key={tool} variant={isCustom ? "outline" : "secondary"} className="flex items-center gap-1">
                {displayLabel}
                <X
                  className="w-3 h-3 cursor-pointer hover:text-destructive"
                  onClick={() => handleRemove(tool)}
                />
              </Badge>
            );
          })}
        </div>
      )}
      
      {/* Custom input field */}
      {showCustomInput && (
        <div className="flex gap-2 mt-2">
          <Input
            type="text"
            placeholder="e.g., QuickBooks, Salesforce..."
            value={customToolInput}
            onChange={(e) => setCustomToolInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleCustomToolAdd();
              }
            }}
            disabled={disabled}
            className="flex-1"
          />
          <Button
            type="button"
            onClick={handleCustomToolAdd}
            disabled={disabled || !customToolInput.trim()}
            size="sm"
            className="px-4"
          >
            <Plus className="w-4 h-4 mr-1" />
            Add
          </Button>
        </div>
      )}
    </div>
  );
}