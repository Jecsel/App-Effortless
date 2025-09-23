import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Clock, AlertCircle, CheckCircle2, Scale, Calculator } from 'lucide-react';
import { AIFieldIndicator } from '@/components/ui/ai-field-indicator';
import { cn } from '@/lib/utils';

interface TimeAllocationData {
  adminWork: number;
  clientWork: number;
  businessDevelopment: number;
  other: number;
}

interface TimeAllocationSectionProps {
  data: TimeAllocationData;
  onChange: (data: TimeAllocationData) => void;
  aiSuggestions?: {
    timeAllocation?: TimeAllocationData;
    confidence?: number;
  };
  onValidationChange?: (isValid: boolean) => void;
}

export function TimeAllocationSection({
  data,
  onChange,
  aiSuggestions,
  onValidationChange
}: TimeAllocationSectionProps) {
  const [localData, setLocalData] = useState<TimeAllocationData>(data);
  const [isAdjusting, setIsAdjusting] = useState(false);

  // Calculate total percentage
  const total = localData.adminWork + localData.clientWork + localData.businessDevelopment + localData.other;
  const isValid = total === 100;

  // Update parent component when local data changes
  useEffect(() => {
    onChange(localData);
    if (onValidationChange) {
      onValidationChange(isValid);
    }
  }, [localData, onChange, isValid, onValidationChange]);

  // Smart percentage adjustment - only "Other" field auto-adjusts
  const handleFieldChange = useCallback((field: keyof TimeAllocationData, newValue: number) => {
    setIsAdjusting(true);
    
    setLocalData(prev => {
      const newData: TimeAllocationData = { ...prev };
      
      // Only allow changes to the first three fields - "Other" is auto-calculated
      if (field === 'other') {
        // Other field is read-only, ignore changes
        return prev;
      }
      
      // Special case: If setting to 100%, zero out all others
      if (newValue === 100) {
        return {
          adminWork: field === 'adminWork' ? 100 : 0,
          clientWork: field === 'clientWork' ? 100 : 0,
          businessDevelopment: field === 'businessDevelopment' ? 100 : 0,
          other: 0
        };
      }
      
      // Calculate the sum of the other two main fields (not including "Other")
      const mainFields = ['adminWork', 'clientWork', 'businessDevelopment'] as const;
      const otherMainFields = mainFields.filter(f => f !== field);
      const otherMainSum = otherMainFields.reduce((sum, f) => sum + prev[f], 0);
      
      // Limit the new value so the sum of the three main fields doesn't exceed 100
      const maxAllowed = 100 - otherMainSum;
      const clampedValue = Math.min(newValue, maxAllowed);
      
      // Update the field with the clamped value
      newData[field] = clampedValue;
      
      // Auto-calculate "Other" as the remainder
      const mainFieldsTotal = otherMainFields.reduce((sum, f) => sum + newData[f], 0) + clampedValue;
      newData.other = Math.max(0, 100 - mainFieldsTotal);
      
      return newData;
    });
    
    setTimeout(() => setIsAdjusting(false), 300);
  }, []);

  // Auto-balance to 100% button
  const handleAutoBalance = () => {
    setIsAdjusting(true);
    
    setLocalData(prev => {
      const currentTotal = Object.values(prev).reduce((sum, val) => sum + val, 0);
      
      if (currentTotal === 0) {
        // If all are 0, distribute equally
        return {
          adminWork: 25,
          clientWork: 50,
          businessDevelopment: 15,
          other: 10
        };
      }
      
      if (currentTotal === 100) {
        // Already balanced
        return prev;
      }
      
      // Scale all values proportionally
      const scale = 100 / currentTotal;
      const newData: TimeAllocationData = {
        adminWork: Math.round(prev.adminWork * scale),
        clientWork: Math.round(prev.clientWork * scale),
        businessDevelopment: Math.round(prev.businessDevelopment * scale),
        other: Math.round(prev.other * scale)
      };
      
      // Fix rounding errors
      const newTotal = Object.values(newData).reduce((sum, val) => sum + val, 0);
      if (newTotal !== 100) {
        // Adjust the largest value to compensate
        const largestField = (Object.keys(newData) as Array<keyof TimeAllocationData>)
          .reduce((max, key) => newData[key] > newData[max] ? key : max);
        newData[largestField] += (100 - newTotal);
      }
      
      return newData;
    });
    
    setTimeout(() => setIsAdjusting(false), 300);
  };

  // Apply AI suggestions
  const handleApplyAISuggestions = () => {
    if (aiSuggestions?.timeAllocation) {
      setLocalData(aiSuggestions.timeAllocation);
    }
  };

  // Get color class for total indicator
  const getTotalColorClass = () => {
    if (total === 100) return 'text-green-600 dark:text-green-400';
    if (Math.abs(total - 100) <= 5) return 'text-yellow-600 dark:text-yellow-400';
    return 'text-red-600 dark:text-red-400';
  };

  const getProgressColorClass = () => {
    if (total === 100) return 'bg-green-500';
    if (Math.abs(total - 100) <= 5) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  const fieldConfig = [
    { 
      key: 'adminWork' as const, 
      label: 'Admin Work', 
      description: 'Paperwork, invoicing, scheduling',
      color: 'bg-blue-500'
    },
    { 
      key: 'clientWork' as const, 
      label: 'Client Work', 
      description: 'Direct client service delivery',
      color: 'bg-green-500'
    },
    { 
      key: 'businessDevelopment' as const, 
      label: 'Business Development', 
      description: 'Sales, marketing, networking',
      color: 'bg-purple-500'
    },
    { 
      key: 'other' as const, 
      label: 'Other', 
      description: 'Training, maintenance, misc',
      color: 'bg-orange-500'
    }
  ];

  return (
    <Card className={cn(
      "transition-all duration-300",
      isAdjusting && "ring-2 ring-primary/20"
    )}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <Clock className="w-5 h-5" />
            Time Allocation Breakdown
          </CardTitle>
          {aiSuggestions?.timeAllocation && (
            <div className="flex items-center gap-2">
              <AIFieldIndicator 
                hasAnalysis={true}
                confidence={aiSuggestions.confidence || 70}
                summary='AI-estimated from role discussion'
                analysisType="operational"
                fieldName="Time Allocation"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={handleApplyAISuggestions}
                className="text-xs"
              >
                Apply AI Suggestions
              </Button>
            </div>
          )}
        </div>
        <CardDescription>
          How do you currently spend your working time? Adjust the first three activities and "Other" will automatically calculate.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Visual Progress Bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Total Allocation</span>
            <div className="flex items-center gap-2">
              {isValid ? (
                <CheckCircle2 className="w-4 h-4 text-green-600 dark:text-green-400" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400" />
              )}
              <span className={cn("text-sm font-semibold", getTotalColorClass())}>
                {total}%
              </span>
            </div>
          </div>
          <Progress 
            value={Math.min(total, 100)} 
            className="h-3"
          />
          {!isValid && (
            <p className="text-xs text-muted-foreground">
              {total < 100 
                ? `Add ${100 - total}% more to reach 100%`
                : `Reduce by ${total - 100}% to reach 100%`
              }
            </p>
          )}
        </div>

        {/* Auto-Balance Button - Hidden since it auto-balances */}
        {/* Removed as percentages now always total 100% automatically */}

        {/* Time Allocation Fields - Visually Grouped */}
        <div className="border rounded-lg p-4 space-y-6 bg-muted/5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {fieldConfig.map((field) => {
              // Calculate dynamic max for the first three fields
              const isOtherField = field.key === 'other';
              const mainFields = ['adminWork', 'clientWork', 'businessDevelopment'] as const;
              const otherMainSum = isOtherField 
                ? 0 
                : mainFields
                    .filter(f => f !== field.key)
                    .reduce((sum, f) => sum + localData[f], 0);
              const maxValue = isOtherField ? localData.other : (100 - otherMainSum);
              
              return (
                <div key={field.key} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium flex items-center gap-2">
                      <div className={cn("w-3 h-3 rounded-full", field.color)} />
                      {field.label}
                      {isOtherField && (
                        <Badge variant="secondary" className="text-xs gap-1">
                          <Calculator className="w-3 h-3" />
                          Auto-calculated
                        </Badge>
                      )}
                    </label>
                    <span className="text-sm font-bold tabular-nums">
                      {localData[field.key]}%
                    </span>
                  </div>
                  <Slider
                    value={[localData[field.key]]}
                    onValueChange={([value]) => handleFieldChange(field.key, value)}
                    max={isOtherField ? 100 : maxValue}
                    min={0}
                    step={5}
                    disabled={isOtherField}
                    className={cn(
                      "w-full",
                      isOtherField && "opacity-50 cursor-not-allowed"
                    )}
                    data-testid={`slider-${field.key}`}
                  />
                  <p className="text-xs text-muted-foreground">
                    {isOtherField 
                      ? "Automatically calculated to maintain 100% total"
                      : field.description}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Visual Breakdown Bar */}
          <div className="mt-4">
            <div className="h-8 w-full rounded-lg overflow-hidden flex">
              {fieldConfig.map((field) => {
                const percentage = localData[field.key];
                if (percentage === 0) return null;
                
                return (
                  <div
                    key={field.key}
                    className={cn(
                      "transition-all duration-300 flex items-center justify-center text-xs font-medium text-white",
                      field.color
                    )}
                    style={{ width: `${percentage}%` }}
                    title={`${field.label}: ${percentage}%`}
                  >
                    {percentage >= 10 && `${percentage}%`}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Validation Message - Not needed anymore since always totals 100% */}
      </CardContent>
    </Card>
  );
}