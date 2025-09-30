// SmartValueSelector - Company values selection with checkboxes
import React, { useState, useMemo, useEffect } from 'react';
import { Check, ChevronDown, X, Heart, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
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
import { 
  COMPANY_VALUES,
  VALUE_CATEGORIES,
  getValuesForIndustry,
  type CompanyValueDefinition
} from '../../../../shared/constants/companyValues';

interface SmartValueSelectorProps {
  value?: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
  industries?: string[];
  className?: string;
}

export function SmartValueSelector({
  value = [],
  onChange,
  placeholder = "Select company values...",
  disabled = false,
  industries = [],
  className
}: SmartValueSelectorProps) {
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customInput, setCustomInput] = useState('');
  const { toast } = useToast();

  // Ensure value is always an array
  const safeValue = React.useMemo(() => {
    if (!value) return [];
    if (Array.isArray(value)) return value;
    if (typeof value === 'string') return [value];
    return [];
  }, [value]);

  // Helper functions for custom entries
  const isCustomEntry = (entry: string) => entry.startsWith('custom:');
  const getCustomEntryLabel = (entry: string) => entry.replace('custom:', '');
  const makeCustomEntry = (label: string) => `custom:${label}`;
  
  // Separate predefined and custom entries
  const predefinedEntries = safeValue.filter(v => !isCustomEntry(v) && v !== 'Other');
  const customEntries = safeValue.filter(v => isCustomEntry(v));
  const hasOther = safeValue.includes('Other');

  // Get relevant values based on industries
  const relevantValues = useMemo(() => {
    if (industries.length === 0) return COMPANY_VALUES;
    
    // Get values for each industry and combine
    const valueSet = new Set<CompanyValueDefinition>();
    industries.forEach(industry => {
      const industryValues = getValuesForIndustry(industry);
      industryValues.forEach(v => valueSet.add(v));
    });
    
    return Array.from(valueSet);
  }, [industries]);

  // Check if "Other" is selected to show custom input
  useEffect(() => {
    if (safeValue.includes('Other') || customEntries.length > 0) {
      setShowCustomInput(true);
    } else {
      setShowCustomInput(false);
      setCustomInput('');
    }
  }, [safeValue, customEntries.length]);

  // Group values by category
  const groupedValues = useMemo(() => {
    const groups = new Map<string, CompanyValueDefinition[]>();
    
    // Filter by search query
    let filteredValues = relevantValues;
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filteredValues = relevantValues.filter(value =>
        value.label.toLowerCase().includes(query) ||
        value.category.toLowerCase().includes(query) ||
        value.description?.toLowerCase().includes(query)
      );
    }
    
    // Group by category
    filteredValues.forEach(value => {
      const category = value.category;
      if (!groups.has(category)) {
        groups.set(category, []);
      }
      groups.get(category)!.push(value);
    });
    
    // Sort categories
    const sortedGroups = Array.from(groups.entries())
      .sort(([a], [b]) => a.localeCompare(b));
    
    return sortedGroups;
  }, [searchQuery, relevantValues]);

  const handleValueToggle = (valueId: string) => {
    if (valueId === 'Other') {
      if (safeValue.includes('Other')) {
        // Remove "Other" and all custom entries
        const filtered = safeValue.filter(v => v !== 'Other' && !isCustomEntry(v));
        onChange(filtered);
        setShowCustomInput(false);
        setCustomInput('');
      } else {
        // Add "Other"
        onChange([...safeValue, 'Other']);
        setShowCustomInput(true);
      }
    } else {
      if (safeValue.includes(valueId)) {
        onChange(safeValue.filter(v => v !== valueId));
      } else {
        onChange([...safeValue, valueId]);
      }
    }
  };

  const handleCustomInputAdd = () => {
    const trimmedInput = customInput.trim();
    if (!trimmedInput) return;
    
    const customEntry = makeCustomEntry(trimmedInput);
    
    // Check if it already exists (either as custom or predefined)
    const alreadyExists = safeValue.includes(customEntry) || 
                         safeValue.some(v => v.toLowerCase() === trimmedInput.toLowerCase()) ||
                         COMPANY_VALUES.some(v => v.label.toLowerCase() === trimmedInput.toLowerCase());
    
    if (!alreadyExists) {
      const newValues = [...safeValue];
      // Ensure "Other" is selected
      if (!newValues.includes('Other')) {
        newValues.push('Other');
      }
      newValues.push(customEntry);
      onChange(newValues);
      setCustomInput('');
      toast({
        title: "Custom value added",
        description: `"${trimmedInput}" has been added to your company values.`
      });
    } else {
      toast({
        title: "Already added",
        description: `"${trimmedInput}" has already been added.`,
        variant: "destructive"
      });
    }
  };

  const removeValue = (valueId: string) => {
    const newValues = safeValue.filter(v => v !== valueId);
    // If removing a custom entry and no other custom entries exist, consider removing "Other"
    if (isCustomEntry(valueId)) {
      const remainingCustomEntries = newValues.filter(v => isCustomEntry(v));
      if (remainingCustomEntries.length === 0 && newValues.includes('Other')) {
        // Optional: Keep "Other" if user wants to add more custom entries
        // Or remove it: newValues = newValues.filter(v => v !== 'Other');
      }
    }
    // If removing "Other", also remove all custom entries
    if (valueId === 'Other') {
      onChange(newValues.filter(v => !isCustomEntry(v) && v !== 'Other'));
    } else {
      onChange(newValues);
    }
  };

  const getCurrentDisplayValue = () => {
    if (safeValue.length === 0) {
      return placeholder;
    }
    if (safeValue.length === 1) {
      const value = COMPANY_VALUES.find(v => v.value === safeValue[0]);
      return value?.label || safeValue[0];
    }
    return `${safeValue.length} values selected`;
  };

  return (
    <div className={cn("space-y-3", className)}>
      {/* Selected values display */}
      {safeValue.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {safeValue.filter(v => v !== 'Other').map((valueId) => {
            const isCustom = isCustomEntry(valueId);
            const displayLabel = isCustom 
              ? getCustomEntryLabel(valueId)
              : COMPANY_VALUES.find(v => v.value === valueId)?.label || valueId;
            
            return (
              <Badge
                key={valueId}
                variant={isCustom ? "outline" : "secondary"}
                className="flex items-center gap-1 px-3 py-1"
              >
                <Heart className="h-3 w-3" />
                <span className="text-xs">{displayLabel}</span>
                <button
                  type="button"
                  onClick={() => removeValue(valueId)}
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
      
      {/* Custom input field */}
      {showCustomInput && (
        <div className="flex gap-2">
          <Input
            type="text"
            placeholder="e.g., Innovation, Collaboration..."
            value={customInput}
            onChange={(e) => setCustomInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleCustomInputAdd();
              }
            }}
            disabled={disabled}
            className="flex-1"
          />
          <Button
            type="button"
            onClick={handleCustomInputAdd}
            disabled={disabled || !customInput.trim()}
            size="sm"
            className="px-4"
          >
            <Plus className="w-4 h-4 mr-1" />
            Add
          </Button>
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
              placeholder="Search values..." 
              value={searchQuery}
              onValueChange={setSearchQuery}
            />
            <CommandEmpty>No values found.</CommandEmpty>
            <div className="max-h-[400px] overflow-y-auto">
              {groupedValues.map(([category, values]) => (
                <CommandGroup key={category} heading={category}>
                  {values.map((value) => (
                    <CommandItem
                      key={value.value}
                      value={value.value}
                      onSelect={() => handleValueToggle(value.value)}
                      className="cursor-pointer"
                    >
                      <div className={cn(
                        "mr-2 flex h-4 w-4 items-center justify-center rounded-sm border border-primary",
                        safeValue.includes(value.value) 
                          ? "bg-primary text-primary-foreground" 
                          : "opacity-50"
                      )}>
                        <Check className={cn(
                          "h-4 w-4",
                          safeValue.includes(value.value) ? "opacity-100" : "opacity-0"
                        )} />
                      </div>
                      <div className="flex-1">
                        <div className="text-sm font-medium">{value.label}</div>
                        {value.description && (
                          <div className="text-xs text-muted-foreground">{value.description}</div>
                        )}
                      </div>
                    </CommandItem>
                  ))}
                </CommandGroup>
              ))}
              
              {/* Other - Custom option */}
              <CommandGroup heading="Other">
                <CommandItem
                  value="other-custom-value"
                  onSelect={() => handleValueToggle('Other')}
                  className="cursor-pointer"
                >
                  <div className={cn(
                    "mr-2 flex h-4 w-4 items-center justify-center rounded-sm border border-primary",
                    safeValue.includes('Other') 
                      ? "bg-primary text-primary-foreground" 
                      : "opacity-50"
                  )}>
                    <Check className={cn(
                      "h-4 w-4",
                      safeValue.includes('Other') ? "opacity-100" : "opacity-0"
                    )} />
                  </div>
                  <div className="flex-1">
                    <div className="text-sm">Other (add custom below)</div>
                    <div className="text-xs text-muted-foreground">Add a value not listed here</div>
                  </div>
                </CommandItem>
              </CommandGroup>
            </div>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}