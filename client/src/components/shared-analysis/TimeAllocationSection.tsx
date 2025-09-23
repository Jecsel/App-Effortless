import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Clock, AlertCircle, CheckCircle2, Scale } from 'lucide-react';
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

  // Smart percentage adjustment when one field changes
  const handleFieldChange = useCallback((field: keyof TimeAllocationData, newValue: number) => {
    setIsAdjusting(true);
    
    setLocalData(prev => {
      const oldValue = prev[field];
      const difference = newValue - oldValue;
      
      // If setting to 100%, zero out all others
      if (newValue === 100) {
        const newData: TimeAllocationData = {
          adminWork: 0,
          clientWork: 0,
          businessDevelopment: 0,
          other: 0
        };
        newData[field] = 100;
        return newData;
      }
      
      // Calculate the sum of other fields
      const otherFields = (Object.keys(prev) as Array<keyof TimeAllocationData>)
        .filter(key => key !== field);
      const otherSum = otherFields.reduce((sum, key) => sum + prev[key], 0);
      
      // If other fields sum to 0, distribute equally
      if (otherSum === 0) {
        const distribution = (100 - newValue) / 3;
        const newData: TimeAllocationData = { ...prev };
        newData[field] = newValue;
        otherFields.forEach(key => {
          newData[key] = Math.round(distribution);
        });
        
        // Adjust for rounding errors
        const newTotal = Object.values(newData).reduce((sum, val) => sum + val, 0);
        if (newTotal !== 100) {
          // Add/subtract difference to the first other field
          newData[otherFields[0]] += (100 - newTotal);
        }
        
        return newData;
      }
      
      // Distribute the difference proportionally among other fields
      const newData: TimeAllocationData = { ...prev };
      newData[field] = newValue;
      
      let remainingDifference = -difference;
      const adjustments: Partial<TimeAllocationData> = {};
      
      // Calculate proportional adjustments
      otherFields.forEach(key => {
        const proportion = prev[key] / otherSum;
        const adjustment = Math.round(remainingDifference * proportion);
        const newFieldValue = Math.max(0, Math.min(100, prev[key] + adjustment));
        adjustments[key] = newFieldValue;
      });
      
      // Apply adjustments
      Object.assign(newData, adjustments);
      
      // Fix any rounding errors to ensure total is exactly 100
      const currentTotal = Object.values(newData).reduce((sum, val) => sum + val, 0);
      if (currentTotal !== 100) {
        const diff = 100 - currentTotal;
        // Find the field with the largest value (excluding the one being changed) to absorb rounding error
        const largestOtherField = otherFields.reduce((max, key) => 
          newData[key] > newData[max] ? key : max
        );
        newData[largestOtherField] = Math.max(0, newData[largestOtherField] + diff);
      }
      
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
          How do you currently spend your working time? Adjust one slider and others will automatically balance.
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

        {/* Auto-Balance Button */}
        <div className="flex justify-end">
          <Button
            variant={isValid ? "outline" : "default"}
            size="sm"
            onClick={handleAutoBalance}
            disabled={isValid}
            className="gap-2"
            data-testid="button-auto-balance"
          >
            <Scale className="w-4 h-4" />
            Balance to 100%
          </Button>
        </div>

        {/* Time Allocation Fields - Visually Grouped */}
        <div className="border rounded-lg p-4 space-y-6 bg-muted/5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {fieldConfig.map((field) => (
              <div key={field.key} className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium flex items-center gap-2">
                    <div className={cn("w-3 h-3 rounded-full", field.color)} />
                    {field.label}
                  </label>
                  <span className="text-sm font-bold tabular-nums">
                    {localData[field.key]}%
                  </span>
                </div>
                <Slider
                  value={[localData[field.key]]}
                  onValueChange={([value]) => handleFieldChange(field.key, value)}
                  max={100}
                  min={0}
                  step={5}
                  className="w-full"
                  data-testid={`slider-${field.key}`}
                />
                <p className="text-xs text-muted-foreground">
                  {field.description}
                </p>
              </div>
            ))}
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

        {/* Validation Message */}
        {!isValid && (
          <div className="flex items-start gap-2 p-3 bg-destructive/10 rounded-lg">
            <AlertCircle className="w-4 h-4 text-destructive mt-0.5" />
            <div className="flex-1 space-y-1">
              <p className="text-sm font-medium text-destructive">
                Percentages must total 100%
              </p>
              <p className="text-xs text-muted-foreground">
                Use the sliders to adjust or click "Balance to 100%" to automatically distribute.
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}