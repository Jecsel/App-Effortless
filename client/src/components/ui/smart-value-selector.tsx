// SmartValueSelector - Company values selection with checkboxes
import React, { useState, useMemo } from 'react';
import { Check, ChevronDown, X, Heart } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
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

  // Ensure value is always an array
  const safeValue = React.useMemo(() => {
    if (!value) return [];
    if (Array.isArray(value)) return value;
    if (typeof value === 'string') return [value];
    return [];
  }, [value]);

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
    if (safeValue.includes(valueId)) {
      onChange(safeValue.filter(v => v !== valueId));
    } else {
      onChange([...safeValue, valueId]);
    }
  };

  const removeValue = (valueId: string) => {
    onChange(safeValue.filter(v => v !== valueId));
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
          {safeValue.map((valueId) => {
            const value = COMPANY_VALUES.find(v => v.value === valueId);
            return (
              <Badge
                key={valueId}
                variant="secondary"
                className="flex items-center gap-1 px-3 py-1"
              >
                <Heart className="h-3 w-3" />
                <span className="text-xs">{value?.label || valueId}</span>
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
                  onSelect={() => handleValueToggle('Other - Custom Value')}
                  className="cursor-pointer"
                >
                  <div className={cn(
                    "mr-2 flex h-4 w-4 items-center justify-center rounded-sm border border-primary",
                    safeValue.includes('Other - Custom Value') 
                      ? "bg-primary text-primary-foreground" 
                      : "opacity-50"
                  )}>
                    <Check className={cn(
                      "h-4 w-4",
                      safeValue.includes('Other - Custom Value') ? "opacity-100" : "opacity-0"
                    )} />
                  </div>
                  <div className="flex-1">
                    <div className="text-sm">Other - Custom Value</div>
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