import { useState, useEffect } from 'react';
import { Slider } from '@/components/ui/slider';
import { AIFieldIndicator } from '@/components/ui/ai-field-indicator';

interface BusyImpactRatingsPageProps {
  responses: Record<string, any>;
  onUpdate: (updates: Record<string, any>) => void;
  aiMetadata?: Record<string, any>;
}

interface RatingField {
  id: string;
  label: string;
  description: string;
  value: number;
}

export function BusyImpactRatingsPage({ 
  responses, 
  onUpdate,
  aiMetadata = {}
}: BusyImpactRatingsPageProps) {

  // Define all rating fields
  const ratingFields: RatingField[] = [
    {
      id: 'quoteResponseScore',
      label: 'Quote Response Times',
      description: 'How quickly can you respond to customer inquiries and provide quotes?',
      value: parseInt(responses.quoteResponseScore || '0')
    },
    {
      id: 'jobUpdateScore',
      label: 'Job Update Frequency',
      description: 'How often do you provide progress updates to your clients?',
      value: parseInt(responses.jobUpdateScore || '0')
    },
    {
      id: 'communicationScore',
      label: 'Customer Communication',
      description: 'How effective is your overall communication with customers?',
      value: parseInt(responses.communicationScore || '0')
    },
    {
      id: 'projectCompletionScore',
      label: 'Project Completion Times',
      description: 'How well do you meet project deadlines and complete work on time?',
      value: parseInt(responses.projectCompletionScore || '0')
    },
    {
      id: 'customerSatisfactionScore',
      label: 'Customer Satisfaction',
      description: 'How satisfied are your customers with your service overall?',
      value: parseInt(responses.customerSatisfactionScore || '0')
    },
    {
      id: 'revenueImpactScore',
      label: 'Revenue Performance',
      description: 'How well is your business performing in terms of revenue growth?',
      value: parseInt(responses.revenueImpactScore || '0')
    }
  ];

  const handleSliderChange = (fieldId: string, value: number[]) => {
    onUpdate({ [fieldId]: value[0].toString() });
  };

  const getRatingColor = (value: number) => {
    if (value <= 3) return 'text-red-500';
    if (value <= 6) return 'text-yellow-500';
    return 'text-green-500';
  };

  const getRatingText = (value: number) => {
    if (value === 0) return 'Not rated';
    if (value <= 2) return 'Terrible';
    if (value <= 4) return 'Poor';
    if (value <= 6) return 'Average';
    if (value <= 8) return 'Good';
    return 'Excellent';
  };

  return (
    <div className="w-full max-w-3xl mx-auto space-y-8">
      {/* Page Title and Description */}
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold">Rate Your Business Operations</h2>
        <p className="text-muted-foreground">
          On a scale of 1-10, how would you rate these aspects of your business?
        </p>
        <p className="text-sm text-muted-foreground">
          1 = Terrible, 10 = Excellent
        </p>
      </div>

      {/* Rating Fields Grid */}
      <div className="space-y-6">
        {ratingFields.map((field) => {
          const hasAiMetadata = aiMetadata[field.id]?.hasAnalysis || 
                               aiMetadata.busyImpact?.hasAnalysis;
          
          return (
            <div key={field.id} className="bg-card rounded-lg border p-6 space-y-4">
              {/* Field Header */}
              <div className="space-y-1">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h3 className="font-semibold">{field.label}</h3>
                    <p className="text-sm text-muted-foreground mt-1">{field.description}</p>
                  </div>
                  {hasAiMetadata && (
                    <AIFieldIndicator
                      fieldName={field.label}
                      fieldValue={field.value.toString()}
                      confidence={aiMetadata[field.id]?.confidence || aiMetadata.busyImpact?.confidence || 0}
                      evidence={aiMetadata[field.id]?.evidence || aiMetadata.busyImpact?.evidence || []}
                      summary={aiMetadata[field.id]?.summary || aiMetadata.busyImpact?.summary}
                      dataSource={aiMetadata[field.id]?.dataSource || aiMetadata.busyImpact?.dataSource || 'unknown'}
                      analysisTimestamp={aiMetadata[field.id]?.analysisTimestamp || aiMetadata.busyImpact?.analysisTimestamp}
                      hasAnalysis={true}
                      details={aiMetadata[field.id]?.details || aiMetadata.busyImpact?.details}
                    />
                  )}
                </div>
              </div>

              {/* Slider and Value Display */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-2xl font-bold tabular-nums">
                    {field.value}
                  </span>
                  <span className={`font-medium ${getRatingColor(field.value)}`}>
                    {getRatingText(field.value)}
                  </span>
                </div>
                
                <Slider
                  value={[field.value]}
                  onValueChange={(value) => handleSliderChange(field.id, value)}
                  max={10}
                  min={0}
                  step={1}
                  className="w-full"
                />
                
                {/* Scale Labels */}
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>0</span>
                  <span>2</span>
                  <span>4</span>
                  <span>6</span>
                  <span>8</span>
                  <span>10</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

    </div>
  );
}