// SmartSoftwareSelector - Industry-aware software tool selection with checkboxes
import React, { useState, useMemo } from 'react';
import { Check, ChevronDown, X, Package, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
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
import { 
  SOFTWARE_TOOLS,
  SOFTWARE_CATEGORIES,
  getSoftwareToolsByCategory,
  getSoftwareToolsForIndustry,
  type SoftwareTool
} from '../../../../shared/constants/softwareTools';

interface SmartSoftwareSelectorProps {
  value?: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
  industries?: string[];
  className?: string;
}

export function SmartSoftwareSelector({
  value = [],
  onChange,
  placeholder = "Select software tools...",
  disabled = false,
  industries = [],
  className
}: SmartSoftwareSelectorProps) {
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customToolName, setCustomToolName] = useState('');

  // Ensure value is always an array
  const safeValue = React.useMemo(() => {
    if (!value) return [];
    if (Array.isArray(value)) return value;
    if (typeof value === 'string') return [value];
    return [];
  }, [value]);

  // Get recommended tools based on industries
  const recommendedTools = useMemo(() => {
    if (industries.length === 0) return [];
    const toolSet = new Set<string>();
    industries.forEach(industry => {
      const industryTools = getSoftwareToolsForIndustry(industry);
      industryTools.forEach(tool => toolSet.add(tool));
    });
    return Array.from(toolSet);
  }, [industries]);

  // Group tools by category
  const groupedTools = useMemo(() => {
    const groups = new Map<string, SoftwareTool[]>();
    
    // Filter by search query
    let filteredTools = SOFTWARE_TOOLS;
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filteredTools = SOFTWARE_TOOLS.filter(tool =>
        tool.label.toLowerCase().includes(query) ||
        tool.category.toLowerCase().includes(query) ||
        tool.description?.toLowerCase().includes(query)
      );
    }
    
    // Group by category
    filteredTools.forEach(tool => {
      const category = tool.category;
      if (!groups.has(category)) {
        groups.set(category, []);
      }
      groups.get(category)!.push(tool);
    });
    
    // Sort categories with recommended first
    const sortedGroups = new Map<string, SoftwareTool[]>();
    
    // Add recommended tools first if any
    if (recommendedTools.length > 0 && !searchQuery) {
      const recommended = filteredTools.filter(tool => 
        recommendedTools.includes(tool.value)
      );
      if (recommended.length > 0) {
        sortedGroups.set('Recommended for Your Industry', recommended);
      }
    }
    
    // Add other categories
    Array.from(groups.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .forEach(([category, tools]) => {
        sortedGroups.set(category, tools);
      });
    
    return Array.from(sortedGroups.entries());
  }, [searchQuery, recommendedTools]);

  const handleToolToggle = (toolValue: string) => {
    if (toolValue === 'Other - Custom Tool') {
      // Toggle the custom input display
      setShowCustomInput(!showCustomInput);
      // If turning off, also remove "Other - Custom Tool" from selection
      if (showCustomInput) {
        onChange(safeValue.filter(v => v !== 'Other - Custom Tool'));
      }
    } else {
      if (safeValue.includes(toolValue)) {
        onChange(safeValue.filter(v => v !== toolValue));
      } else {
        onChange([...safeValue, toolValue]);
      }
    }
  };

  const handleAddCustomTool = () => {
    if (customToolName.trim()) {
      // Add the custom tool to the list
      const newTools = [...safeValue];
      if (!newTools.includes(customToolName.trim())) {
        newTools.push(customToolName.trim());
      }
      onChange(newTools);
      setCustomToolName('');
      // Keep the custom input visible for adding more tools
    }
  };

  const removeTool = (toolValue: string) => {
    onChange(safeValue.filter(v => v !== toolValue));
  };

  const getCurrentDisplayValue = () => {
    if (safeValue.length === 0) {
      return placeholder;
    }
    if (safeValue.length === 1) {
      return safeValue[0];
    }
    return `${safeValue.length} tools selected`;
  };

  return (
    <div className={cn("space-y-3", className)}>
      {/* Selected tools display */}
      {safeValue.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {safeValue.map((toolValue) => {
            const tool = SOFTWARE_TOOLS.find(t => t.value === toolValue);
            return (
              <Badge
                key={toolValue}
                variant="secondary"
                className="flex items-center gap-1 px-3 py-1"
              >
                <Package className="h-3 w-3" />
                <span className="text-xs">{tool?.label || toolValue}</span>
                <button
                  type="button"
                  onClick={() => removeTool(toolValue)}
                  className="ml-1 hover:text-destructive transition-colors"
                  disabled={disabled}
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            );
          })}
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
            <CommandInput 
              placeholder="Search software tools..." 
              value={searchQuery}
              onValueChange={setSearchQuery}
            />
            <CommandEmpty>No software tool found.</CommandEmpty>
            <div className="max-h-[400px] overflow-y-auto">
              {groupedTools.map(([category, tools]) => (
                <CommandGroup key={category} heading={category}>
                  {tools.map((tool) => (
                    <CommandItem
                      key={tool.value}
                      value={tool.value}
                      onSelect={() => handleToolToggle(tool.value)}
                      className="cursor-pointer"
                    >
                      <div className={cn(
                        "mr-2 flex h-4 w-4 items-center justify-center rounded-sm border border-primary",
                        safeValue.includes(tool.value) 
                          ? "bg-primary text-primary-foreground" 
                          : "opacity-50"
                      )}>
                        <Check className={cn(
                          "h-4 w-4",
                          safeValue.includes(tool.value) ? "opacity-100" : "opacity-0"
                        )} />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">{tool.label}</span>
                          {tool.popular && (
                            <Badge variant="outline" className="text-xs px-1 py-0">
                              Popular
                            </Badge>
                          )}
                          {recommendedTools.includes(tool.value) && (
                            <Badge variant="default" className="text-xs px-1 py-0">
                              Recommended
                            </Badge>
                          )}
                        </div>
                        {tool.description && (
                          <div className="text-xs text-muted-foreground">{tool.description}</div>
                        )}
                      </div>
                    </CommandItem>
                  ))}
                </CommandGroup>
              ))}
              
              {/* Other - Custom option */}
              <CommandGroup heading="Other">
                <CommandItem
                  value="other-custom"
                  onSelect={() => handleToolToggle('Other - Custom Tool')}
                  className="cursor-pointer"
                >
                  <div className={cn(
                    "mr-2 flex h-4 w-4 items-center justify-center rounded-sm border border-primary",
                    showCustomInput 
                      ? "bg-primary text-primary-foreground" 
                      : "opacity-50"
                  )}>
                    <Check className={cn(
                      "h-4 w-4",
                      showCustomInput ? "opacity-100" : "opacity-0"
                    )} />
                  </div>
                  <div className="flex-1">
                    <div className="text-sm">Other - Custom Tool</div>
                    <div className="text-xs text-muted-foreground">Add a tool not listed here</div>
                  </div>
                </CommandItem>
              </CommandGroup>
            </div>
          </Command>
        </PopoverContent>
      </Popover>

      {/* Custom Tool Input Field */}
      {showCustomInput && (
        <div className="flex items-center gap-2">
          <Input
            type="text"
            placeholder="Enter custom tool name..."
            value={customToolName}
            onChange={(e) => setCustomToolName(e.target.value)}
            onKeyPress={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddCustomTool();
              }
            }}
            disabled={disabled}
            className="flex-1"
          />
          <Button
            type="button"
            onClick={handleAddCustomTool}
            disabled={disabled || !customToolName.trim()}
            size="sm"
            className="shrink-0"
          >
            <Plus className="h-4 w-4 mr-1" />
            Add Tool
          </Button>
        </div>
      )}
    </div>
  );
}