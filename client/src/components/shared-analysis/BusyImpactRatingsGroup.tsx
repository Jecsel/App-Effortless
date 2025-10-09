import { useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { 
  Clock, MessageSquare, CheckCircle, Target, 
  Users, TrendingUp, Brain
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface BusyImpactRatingsGroupProps {
  responses: Record<string, any>;
  onChange: (updates: Record<string, any>) => void;
  aiMetadata?: Record<string, any>;
  shareToken?: string;
  onBrainClick?: (fieldId: string) => void;
}

interface RatingFieldConfig {
  id: string;
  label: string;
  description: string;
  icon: React.ReactNode;
  iconColor: string;
  responseKey: string;
}

const ratingFields: RatingFieldConfig[] = [
  {
    id: 'quoteResponseScore',
    label: 'Quote Response Times',
    description: 'How quickly can you respond to customer inquiries and provide quotes?',
    icon: <Clock className="h-4 w-4" />,
    iconColor: 'text-blue-600',
    responseKey: 'quoteResponseScore'
  },
  {
    id: 'jobUpdateScore',
    label: 'Job Update Frequency',
    description: 'How often do you provide progress updates to your clients?',
    icon: <MessageSquare className="h-4 w-4" />,
    iconColor: 'text-green-600',
    responseKey: 'jobUpdateScore'
  },
  {
    id: 'communicationScore',
    label: 'Customer Communication',
    description: 'How effective is your overall communication with customers?',
    icon: <CheckCircle className="h-4 w-4" />,
    iconColor: 'text-purple-600',
    responseKey: 'communicationScore'
  },
  {
    id: 'projectCompletionScore',
    label: 'Project Completion Times',
    description: 'How well do you meet project deadlines and complete work on time?',
    icon: <Target className="h-4 w-4" />,
    iconColor: 'text-amber-600',
    responseKey: 'projectCompletionScore'
  },
  {
    id: 'customerSatisfactionScore',
    label: 'Customer Satisfaction',
    description: 'How satisfied are your customers with your service overall?',
    icon: <TrendingUp className="h-4 w-4" />,
    iconColor: 'text-emerald-600',
    responseKey: 'customerSatisfactionScore'
  },
  {
    id: 'revenueImpactScore',
    label: 'Revenue Performance',
    description: 'How well is your business performing in terms of revenue growth?',
    icon: <TrendingUp className="h-4 w-4" />,
    iconColor: 'text-indigo-600',
    responseKey: 'revenueImpactScore'
  }
];

const getScoreLevel = (score: number) => {
  if (score >= 8) return { label: 'Excellent', color: 'text-green-600', bgColor: 'bg-green-50' };
  if (score >= 6) return { label: 'Good', color: 'text-blue-600', bgColor: 'bg-blue-50' };
  if (score >= 4) return { label: 'Average', color: 'text-yellow-600', bgColor: 'bg-yellow-50' };
  if (score >= 2) return { label: 'Poor', color: 'text-orange-600', bgColor: 'bg-orange-50' };
  return { label: 'Critical', color: 'text-red-600', bgColor: 'bg-red-50' };
};

export function BusyImpactRatingsGroup({
  responses,
  onChange,
  aiMetadata,
  shareToken,
  onBrainClick
}: BusyImpactRatingsGroupProps) {
  
  // Set default values for all fields if not present
  useEffect(() => {
    const updates: Record<string, any> = {};
    let hasChanges = false;
    
    ratingFields.forEach(field => {
      if (responses[field.responseKey] === undefined || responses[field.responseKey] === '') {
        updates[field.responseKey] = '';
        hasChanges = true;
      }
    });
    
    if (hasChanges) {
      onChange(updates);
    }
  }, []); // Run only on mount
  
  const handleRatingChange = (fieldKey: string, value: string) => {
    // Validate input (1-10 or empty)
    if (value === '') {
      onChange({ [fieldKey]: '' });
      return;
    }
    
    const numValue = parseInt(value);
    if (!isNaN(numValue) && numValue >= 1 && numValue <= 10) {
      onChange({ [fieldKey]: numValue.toString() });
    }
  };
  
  const hasAiAnalysis = (fieldKey: string) => {
    return aiMetadata?.[fieldKey]?.hasAnalysis || false;
  };
  
  return (
    <div className="w-full space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Rate Your Business Performance</CardTitle>
          <CardDescription>
            Evaluate how being busy affects different aspects of your business (1 = Terrible, 10 = Excellent)
          </CardDescription>
        </CardHeader>
      </Card>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {ratingFields.map((field) => {
          const value = responses[field.responseKey] || '';
          const numValue = value ? parseInt(value) : 0;
          const level = numValue > 0 ? getScoreLevel(numValue) : null;
          
          return (
            <Card key={field.id} className="relative">
              <CardContent className="pt-6">
                <div className="space-y-4">
                  {/* Header with icon and label */}
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-3 flex-1">
                      <div className={cn("mt-1", field.iconColor)}>
                        {field.icon}
                      </div>
                      <div className="flex-1 space-y-1">
                        <Label htmlFor={field.id} className="text-sm font-medium">
                          {field.label}
                        </Label>
                        <p className="text-xs text-muted-foreground">
                          {field.description}
                        </p>
                      </div>
                    </div>
                    
                    {/* Brain icon for AI analysis */}
                    {hasAiAnalysis(field.responseKey) && onBrainClick && (
                      <button
                        type="button"
                        onClick={() => onBrainClick(field.responseKey)}
                        className="p-1 hover:bg-gray-100 rounded-md transition-colors"
                        data-testid={`brain-${field.id}`}
                      >
                        <Brain className="h-4 w-4 text-gray-600" />
                      </button>
                    )}
                  </div>
                  
                  {/* Rating input and badge */}
                  <div className="flex items-center gap-3">
                    <Input
                      id={field.id}
                      type="number"
                      min="1"
                      max="10"
                      value={value}
                      onChange={(e) => handleRatingChange(field.responseKey, e.target.value)}
                      placeholder="1-10"
                      className="w-24"
                      data-testid={`input-${field.id}`}
                    />
                    {level && (
                      <Badge 
                        className={cn("text-xs", level.bgColor, level.color)} 
                        variant="secondary"
                      >
                        {level.label}
                      </Badge>
                    )}
                  </div>
                  
                  {/* Scale hint */}
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>1 = Terrible</span>
                    <span>10 = Excellent</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
      
      {/* Overall Summary */}
      {(() => {
        const scores = ratingFields
          .map(field => {
            const val = responses[field.responseKey];
            return val ? parseInt(val) : null;
          })
          .filter(v => v !== null) as number[];
        
        if (scores.length === 0) return null;
        
        const average = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
        const level = getScoreLevel(average);
        
        return (
          <Card>
            <CardContent className="pt-6">
              <div className={cn("p-4 rounded-lg border", level.bgColor)}>
                <div className="flex items-center justify-between">
                  <span className="text-lg font-semibold">Average Impact Score</span>
                  <div className="flex items-center gap-2">
                    <span className={cn("text-3xl font-bold", level.color)}>
                      {average}
                    </span>
                    <span className="text-sm text-muted-foreground">/10</span>
                  </div>
                </div>
                <Badge className={cn("mt-2 text-sm", level.bgColor, level.color)} variant="secondary">
                  {level.label} Performance
                </Badge>
              </div>
            </CardContent>
          </Card>
        );
      })()}
    </div>
  );
}