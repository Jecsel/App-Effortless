// SmartChallengeSelector - Business challenges selection with checkboxes and severity indicators
import React, { useState, useMemo } from 'react';
import { Check, ChevronDown, X, AlertTriangle, AlertCircle, Info } from 'lucide-react';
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
  BUSINESS_CHALLENGES,
  CHALLENGE_CATEGORIES,
  getChallengesForIndustry,
  type ChallengeDefinition
} from '../../../../shared/constants/businessChallenges';

interface SmartChallengeSelectorProps {
  value?: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
  industries?: string[];
  className?: string;
}

const getSeverityIcon = (severity?: string) => {
  switch (severity) {
    case 'high':
      return <AlertTriangle className="h-3 w-3 text-red-500" />;
    case 'medium':
      return <AlertCircle className="h-3 w-3 text-yellow-500" />;
    case 'low':
      return <Info className="h-3 w-3 text-blue-500" />;
    default:
      return <AlertCircle className="h-3 w-3 text-gray-400" />;
  }
};

const getSeverityBadgeVariant = (severity?: string): "default" | "secondary" | "destructive" | "outline" => {
  switch (severity) {
    case 'high':
      return 'destructive';
    case 'medium':
      return 'secondary';
    case 'low':
      return 'outline';
    default:
      return 'secondary';
  }
};

export function SmartChallengeSelector({
  value = [],
  onChange,
  placeholder = "Select business challenges...",
  disabled = false,
  industries = [],
  className
}: SmartChallengeSelectorProps) {
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Ensure value is always an array
  const safeValue = React.useMemo(() => {
    if (!value) return [];
    if (Array.isArray(value)) return value;
    if (typeof value === 'string') return [value];
    return [];
  }, [value]);

  // Get relevant challenges based on industries
  const relevantChallenges = useMemo(() => {
    if (industries.length === 0) return BUSINESS_CHALLENGES;
    
    // Get challenges for each industry and combine
    const challengeSet = new Set<ChallengeDefinition>();
    industries.forEach(industry => {
      const industryChallenges = getChallengesForIndustry(industry);
      industryChallenges.forEach(c => challengeSet.add(c));
    });
    
    return Array.from(challengeSet);
  }, [industries]);

  // Group challenges by category
  const groupedChallenges = useMemo(() => {
    const groups = new Map<string, ChallengeDefinition[]>();
    
    // Filter by search query
    let filteredChallenges = relevantChallenges;
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filteredChallenges = relevantChallenges.filter(challenge =>
        challenge.label.toLowerCase().includes(query) ||
        challenge.category.toLowerCase().includes(query) ||
        challenge.description?.toLowerCase().includes(query)
      );
    }
    
    // Group by category
    filteredChallenges.forEach(challenge => {
      const category = challenge.category;
      if (!groups.has(category)) {
        groups.set(category, []);
      }
      groups.get(category)!.push(challenge);
    });
    
    // Sort categories - put high severity challenges categories first
    const sortedGroups = Array.from(groups.entries())
      .sort(([a, aChallenges], [b, bChallenges]) => {
        const aHighCount = aChallenges.filter(c => c.severity === 'high').length;
        const bHighCount = bChallenges.filter(c => c.severity === 'high').length;
        if (aHighCount !== bHighCount) return bHighCount - aHighCount;
        return a.localeCompare(b);
      });
    
    return sortedGroups;
  }, [searchQuery, relevantChallenges]);

  const handleChallengeToggle = (challengeId: string) => {
    if (safeValue.includes(challengeId)) {
      onChange(safeValue.filter(v => v !== challengeId));
    } else {
      onChange([...safeValue, challengeId]);
    }
  };

  const removeChallenge = (challengeId: string) => {
    onChange(safeValue.filter(v => v !== challengeId));
  };

  const getCurrentDisplayValue = () => {
    if (safeValue.length === 0) {
      return placeholder;
    }
    if (safeValue.length === 1) {
      const challenge = BUSINESS_CHALLENGES.find(c => c.value === safeValue[0]);
      return challenge?.label || safeValue[0];
    }
    return `${safeValue.length} challenges selected`;
  };

  return (
    <div className={cn("space-y-3", className)}>
      {/* Selected challenges display */}
      {safeValue.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {safeValue.map((challengeId) => {
            const challenge = BUSINESS_CHALLENGES.find(c => c.value === challengeId);
            return (
              <Badge
                key={challengeId}
                variant={getSeverityBadgeVariant(challenge?.severity)}
                className="flex items-center gap-1 px-3 py-1"
              >
                {getSeverityIcon(challenge?.severity)}
                <span className="text-xs">{challenge?.label || challengeId}</span>
                <button
                  type="button"
                  onClick={() => removeChallenge(challengeId)}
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
              placeholder="Search challenges..." 
              value={searchQuery}
              onValueChange={setSearchQuery}
            />
            <CommandEmpty>No challenges found.</CommandEmpty>
            <div className="max-h-[400px] overflow-y-auto">
              {groupedChallenges.map(([category, challenges]) => (
                <CommandGroup key={category} heading={category}>
                  {challenges.map((challenge) => (
                    <CommandItem
                      key={challenge.value}
                      value={challenge.value}
                      onSelect={() => handleChallengeToggle(challenge.value)}
                      className="cursor-pointer"
                    >
                      <div className={cn(
                        "mr-2 flex h-4 w-4 items-center justify-center rounded-sm border border-primary",
                        safeValue.includes(challenge.value) 
                          ? "bg-primary text-primary-foreground" 
                          : "opacity-50"
                      )}>
                        <Check className={cn(
                          "h-4 w-4",
                          safeValue.includes(challenge.value) ? "opacity-100" : "opacity-0"
                        )} />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">{challenge.label}</span>
                          {getSeverityIcon(challenge.severity)}
                        </div>
                        {challenge.description && (
                          <div className="text-xs text-muted-foreground">{challenge.description}</div>
                        )}
                      </div>
                    </CommandItem>
                  ))}
                </CommandGroup>
              ))}
              
              {/* Other - Custom option */}
              <CommandGroup heading="Other">
                <CommandItem
                  value="other-custom-challenge"
                  onSelect={() => handleChallengeToggle('Other - Custom Challenge')}
                  className="cursor-pointer"
                >
                  <div className={cn(
                    "mr-2 flex h-4 w-4 items-center justify-center rounded-sm border border-primary",
                    safeValue.includes('Other - Custom Challenge') 
                      ? "bg-primary text-primary-foreground" 
                      : "opacity-50"
                  )}>
                    <Check className={cn(
                      "h-4 w-4",
                      safeValue.includes('Other - Custom Challenge') ? "opacity-100" : "opacity-0"
                    )} />
                  </div>
                  <div className="flex-1">
                    <div className="text-sm">Other - Custom Challenge</div>
                    <div className="text-xs text-muted-foreground">Add a challenge not listed here</div>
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