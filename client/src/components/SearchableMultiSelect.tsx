import { useState, useRef, useEffect } from 'react';
import { Search, ChevronDown, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';

interface Option {
  value: string;
  label: string;
  description?: string;
  category?: string;
  badge?: string;
  recommended?: boolean;
}

interface SearchableMultiSelectProps {
  options: Option[];
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  className?: string;
  itemLabel?: string; // For customizing "tool", "client type", etc.
}

export function SearchableMultiSelect({
  options,
  value = [],
  onChange,
  placeholder = 'Select options...',
  searchPlaceholder = 'Search...',
  className,
  itemLabel = 'item',
}: SearchableMultiSelectProps) {
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Group options by category
  const groupedOptions = options.reduce((acc, option) => {
    const category = option.category || 'Other';
    if (!acc[category]) {
      acc[category] = [];
    }
    acc[category].push(option);
    return acc;
  }, {} as Record<string, Option[]>);

  // Filter options based on search
  const filteredGroups = Object.entries(groupedOptions).reduce((acc, [category, items]) => {
    const filtered = items.filter(
      option =>
        option.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
        option.description?.toLowerCase().includes(searchQuery.toLowerCase())
    );
    if (filtered.length > 0) {
      acc[category] = filtered;
    }
    return acc;
  }, {} as Record<string, Option[]>);

  const handleSelect = (optionValue: string) => {
    const newValue = value.includes(optionValue)
      ? value.filter(v => v !== optionValue)
      : [...value, optionValue];
    onChange(newValue);
  };

  const selectedLabels = options
    .filter(opt => value.includes(opt.value))
    .map(opt => opt.label);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn('w-full justify-between text-left font-normal', className)}
        >
          <span className="truncate">
            {selectedLabels.length > 0
              ? `${selectedLabels.length} selected`
              : placeholder}
          </span>
          <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-full p-0" align="start">
        <div className="p-2 border-b">
          <div className="relative">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={searchPlaceholder}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8"
            />
          </div>
        </div>
        <div className="max-h-[300px] overflow-auto p-2">
          {Object.keys(filteredGroups).length === 0 ? (
            <div className="py-6 text-center text-sm text-muted-foreground">
              No options found
            </div>
          ) : (
            Object.entries(filteredGroups).map(([category, items]) => (
              <div key={category} className="mb-4">
                <div className="text-xs font-semibold text-muted-foreground mb-2">
                  {category}
                </div>
                {items.map((option) => (
                  <label
                    key={option.value}
                    className="flex items-start space-x-2 py-2 px-2 hover:bg-accent rounded-sm cursor-pointer"
                  >
                    <Checkbox
                      checked={value.includes(option.value)}
                      onCheckedChange={() => handleSelect(option.value)}
                      className="mt-0.5"
                    />
                    <div className="flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium">{option.label}</span>
                        {option.badge && (
                          <span className={cn(
                            "text-xs px-2 py-0.5 rounded-full font-medium",
                            option.badge === 'Popular' && "bg-gray-100 text-gray-700",
                            option.badge === 'Trade Industry' && "bg-orange-100 text-orange-700",
                            !['Popular', 'Trade Industry'].includes(option.badge) && "bg-gray-100 text-gray-600"
                          )}>
                            {option.badge}
                          </span>
                        )}
                        {option.recommended && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500 text-white font-medium">
                            Recommended
                          </span>
                        )}
                      </div>
                      {option.description && (
                        <div className="text-xs text-muted-foreground">
                          {option.description}
                        </div>
                      )}
                    </div>
                  </label>
                ))}
              </div>
            ))
          )}
        </div>
        {selectedLabels.length > 0 && (
          <div className="border-t p-2">
            <div className="text-sm font-medium">
              {selectedLabels.length} {selectedLabels.length === 1 ? itemLabel : `${itemLabel}s`} selected
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}