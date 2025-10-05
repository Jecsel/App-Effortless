/**
 * Public shareable form for viewing general analysis data without authentication
 * Provides read-only access via share token
 */

import { useState, useEffect } from 'react';
import { useParams } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  ChevronLeft, 
  ChevronRight, 
  AlertCircle,
  CheckCircle2,
  Circle,
  Brain,
  Building2,
  X
} from "lucide-react";
import { GeneralAnalysisStructure } from '@shared/types/generalAnalysisStructure';
import { StandardFieldStructure, isValidFieldStructure } from '@shared/types/analysisFieldStructure';
import { FieldAnalysisModal } from '@/components/FieldAnalysisModal';
import { SearchableMultiSelect } from '@/components/SearchableMultiSelect';

// Step titles for the progress indicator
const STEP_TITLES = [
  'Personal Profile',
  'Business Profile',
  'Operational Insights',
  'Core Role Objectives',
  'Key Tasks'
];

// Type definition for field structure
interface FieldDefinition {
  step: number;
  fieldName: string;
  label: string;
  type: string;
  placeholder?: string;
  helper?: string;
  options?: string[];
  required?: boolean;
  validation?: {
    min?: number;
    max?: number;
    minLength?: number;
    maxLength?: number;
    pattern?: string;
  };
}

interface DynamicListDisplayProps {
  value: string[];
  placeholder: string;
}

function DynamicListDisplay({ value = [], placeholder }: DynamicListDisplayProps) {
  if (value.length === 0) {
    return (
      <div className="text-gray-500 italic">{placeholder}</div>
    );
  }

  return (
    <div className="space-y-2">
      {value.map((item, index) => (
        <div
          key={index}
          className="flex items-center gap-2 bg-gray-50 dark:bg-gray-800 p-3 rounded-lg"
          data-testid={`list-item-${index}`}
        >
          <span className="flex-1">{item}</span>
        </div>
      ))}
    </div>
  );
}

interface TimeAllocationDisplayProps {
  value: any;
}

function TimeAllocationDisplay({ value = {} }: TimeAllocationDisplayProps) {
  const categories = [
    { key: 'adminWork', label: 'Admin Work' },
    { key: 'clientWork', label: 'Client Work' },
    { key: 'businessDevelopment', label: 'Business Development' },
    { key: 'other', label: 'Other' }
  ];

  const total = categories.reduce((sum, cat) => sum + (value[cat.key] || 0), 0);

  return (
    <div className="space-y-4">
      {categories.map(cat => (
        <div key={cat.key} className="space-y-2">
          <Label className="text-sm font-medium">{cat.label}</Label>
          <div className="flex items-center gap-3">
            <span className="w-24 text-sm font-medium">{value[cat.key] || 0}%</span>
            <div className="flex-1 bg-gray-200 dark:bg-gray-700 rounded-full h-2 overflow-hidden">
              <div
                className="bg-blue-500 h-full transition-all duration-300"
                style={{ width: `${value[cat.key] || 0}%` }}
              />
            </div>
          </div>
        </div>
      ))}
      
      {total !== 100 && (
        <div className="text-sm text-gray-600">
          Total: {total}%
        </div>
      )}
    </div>
  );
}

interface ImpactScoresDisplayProps {
  value: any;
}

function ImpactScoresDisplay({ value = {} }: ImpactScoresDisplayProps) {
  const metrics = [
    { key: 'quoteResponseScore', label: 'Quote Response Speed', notes: 'quoteResponseNotes' },
    { key: 'jobUpdateScore', label: 'Job Updates', notes: 'jobUpdateNotes' },
    { key: 'communicationScore', label: 'Communication Quality', notes: 'communicationNotes' },
    { key: 'projectCompletionScore', label: 'Project Completion', notes: 'projectCompletionNotes' },
    { key: 'resourceUtilizationScore', label: 'Resource Utilization', notes: 'resourceUtilizationNotes' },
    { key: 'customerSatisfactionScore', label: 'Customer Satisfaction', notes: 'customerSatisfactionNotes' },
    { key: 'revenueImpactScore', label: 'Revenue Impact', notes: 'revenueImpactNotes' },
    { key: 'teamStressScore', label: 'Team Stress Level', notes: 'teamStressNotes' }
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      {metrics.map(metric => (
        <div key={metric.key} className="space-y-2 sm:space-y-3 p-3 sm:p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
          <Label className="text-sm font-medium">{metric.label}</Label>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
            <span className="text-sm font-medium w-16 sm:w-20">
              {value[metric.key] || 5}/10
            </span>
            <div className="flex gap-0.5 sm:gap-1 flex-wrap">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => (
                <div
                  key={n}
                  className={`w-5 h-5 sm:w-6 sm:h-6 rounded-full ${
                    n <= (value[metric.key] || 5)
                      ? 'bg-blue-500'
                      : 'bg-gray-300 dark:bg-gray-600'
                  }`}
                />
              ))}
            </div>
          </div>
          {value[metric.notes] && (
            <div className="text-sm text-gray-600 dark:text-gray-400">
              {value[metric.notes]}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export default function ShareableGeneralAnalysisForm() {
  const params = useParams();
  const shareToken = params.shareToken;
  
  const [currentFieldIndex, setCurrentFieldIndex] = useState(0);
  const [formData, setFormData] = useState<GeneralAnalysisStructure | null>(null);
  const [selectedAnalysisField, setSelectedAnalysisField] = useState<string | null>(null);
  const [analysisModalOpen, setAnalysisModalOpen] = useState(false);

  // Fetch field definitions from public API
  const { data: fieldDefinitionsResponse, isLoading: isLoadingFields, error: fieldError } = useQuery({
    queryKey: ['/api/general-analysis/field-definitions'],
    queryFn: async () => {
      const response = await fetch('/api/general-analysis/field-definitions');
      if (!response.ok) throw new Error('Failed to load field definitions');
      return response.json();
    }
  });

  const fieldDefinitions: FieldDefinition[] = fieldDefinitionsResponse?.fields || [];
  const currentField = fieldDefinitions[currentFieldIndex];
  const totalFields = fieldDefinitions.length;
  
  // Function to get the current step number from the field definition
  const getCurrentStepNumber = (fieldIndex: number): number => {
    const field = fieldDefinitions[fieldIndex];
    return field?.step || 1;
  };
  
  // Function to get step status
  const getStepStatus = (stepNumber: number): 'completed' | 'current' | 'future' => {
    const currentStep = getCurrentStepNumber(currentFieldIndex);
    
    if (stepNumber < currentStep) return 'completed';
    if (stepNumber === currentStep) return 'current';
    return 'future';
  };

  // Load analysis data from public endpoint
  const { data: analysis, isLoading, error } = useQuery({
    queryKey: ['/api/general-analysis/share', shareToken],
    queryFn: async () => {
      const response = await fetch(`/api/general-analysis/share/${shareToken}`);
      if (!response.ok) throw new Error('Failed to load analysis');
      return response.json();
    },
    enabled: !!shareToken
  });

  useEffect(() => {
    if (analysis) {
      setFormData(analysis.analysis || analysis);
    }
  }, [analysis]);

  const navigateField = (direction: 'next' | 'prev') => {
    if (direction === 'next' && currentFieldIndex < totalFields - 1) {
      setCurrentFieldIndex(currentFieldIndex + 1);
    } else if (direction === 'prev' && currentFieldIndex > 0) {
      setCurrentFieldIndex(currentFieldIndex - 1);
    }
  };

  const getFieldValue = (fieldName: string) => {
    if (!formData?.steps) return '';
    
    const stepData = formData.steps.find(s => s.step === currentField?.step);
    const fieldData = stepData?.fields[fieldName];
    
    if (!fieldData) return '';
    
    if (isValidFieldStructure(fieldData)) {
      return fieldData.value || '';
    }
    
    return fieldData || '';
  };

  const hasFieldAnalysis = (fieldName: string): boolean => {
    if (!formData?.steps) return false;
    
    const stepData = formData.steps.find(s => s.step === currentField?.step);
    const fieldData = stepData?.fields[fieldName];
    
    return isValidFieldStructure(fieldData) && fieldData.dataSource !== 'form_input' && fieldData.dataSource !== undefined;
  };

  const getFieldAnalysisData = (fieldName: string) => {
    if (!formData?.steps) return undefined;
    
    const stepData = formData.steps.find(s => s.step === currentField?.step);
    const fieldData = stepData?.fields[fieldName];
    
    if (!isValidFieldStructure(fieldData)) return undefined;
    
    return {
      sourceStatus: {
        source: String(fieldData.dataSource || 'unknown'),
        status: fieldData.confidence ? `${Math.round(fieldData.confidence * 100)}% confidence` : 'unknown',
        confidence: fieldData.confidence
      },
      analysisPrompt: fieldData.metadata?.analysisPrompt ? {
        prompt: fieldData.metadata.analysisPrompt,
        variables: {}
      } : undefined,
      sourceEvidence: fieldData.metadata?.sourceQuotes?.map((quote: any) => ({
        quote: quote.quote || '',
        speaker: quote.speaker,
        timestamp: quote.timestamp,
        confidence: quote.confidence,
        reason: quote.reason
      })) || [],
      aiModelDetails: fieldData.metadata?.aiModel ? {
        model: fieldData.metadata.aiModel,
        provider: fieldData.metadata.aiProvider || 'unknown',
        timestamp: fieldData.metadata?.analysisTimestamp
      } : undefined
    };
  };

  const renderFieldValue = () => {
    if (!currentField) return null;
    
    const value = getFieldValue(currentField.fieldName);

    // Special rendering for complex field types
    if (currentField.type === 'list') {
      return <DynamicListDisplay value={Array.isArray(value) ? value : []} placeholder={currentField.placeholder || 'No items added'} />;
    }

    if (currentField.fieldName === 'timeAllocation') {
      return <TimeAllocationDisplay value={value} />;
    }

    if (currentField.fieldName === 'impactScores') {
      return <ImpactScoresDisplay value={value} />;
    }

    if (currentField.type === 'multiselect' && currentField.options) {
      const selectedValues = Array.isArray(value) ? value : [];
      return (
        <div className="flex flex-wrap gap-2">
          {selectedValues.length > 0 ? (
            selectedValues.map((val, index) => (
              <Badge key={index} variant="secondary">
                {val}
              </Badge>
            ))
          ) : (
            <span className="text-gray-500 italic">No selections</span>
          )}
        </div>
      );
    }

    if (currentField.type === 'select' && currentField.options) {
      return (
        <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
          {value || <span className="text-gray-500 italic">Not selected</span>}
        </div>
      );
    }

    if (currentField.type === 'textarea') {
      return (
        <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-lg whitespace-pre-wrap">
          {value || <span className="text-gray-500 italic">No content</span>}
        </div>
      );
    }

    // Default text display
    return (
      <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
        {value || <span className="text-gray-500 italic">No content</span>}
      </div>
    );
  };

  if (isLoading || isLoadingFields) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-white dark:from-gray-900 dark:to-gray-800 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600 dark:text-gray-400">Loading analysis...</p>
        </div>
      </div>
    );
  }

  if (error || fieldError) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-white dark:from-gray-900 dark:to-gray-800 flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="p-6">
            <div className="flex items-center gap-2 text-red-600 mb-2">
              <AlertCircle className="h-5 w-5" />
              <span className="font-medium">Unable to load analysis</span>
            </div>
            <p className="text-gray-600 dark:text-gray-400">
              {error?.message || fieldError?.message || 'The analysis could not be loaded. The share link may be invalid or expired.'}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const progress = totalFields > 0 ? ((currentFieldIndex + 1) / totalFields) * 100 : 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-white dark:from-gray-900 dark:to-gray-800">
      {/* Header with logo */}
      <div className="border-b bg-white dark:bg-gray-900 shadow-sm">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 className="h-6 w-6 text-blue-600" />
            <span className="text-lg font-semibold">Analysis Report</span>
          </div>
          <Badge variant="outline">Read-Only View</Badge>
        </div>
      </div>

      {/* Main content */}
      <div className="max-w-4xl mx-auto p-4 sm:p-6 lg:p-8">
        {/* Progress Steps */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            {STEP_TITLES.map((title, index) => {
              const stepNumber = index + 1;
              const status = getStepStatus(stepNumber);
              
              return (
                <div
                  key={stepNumber}
                  className="flex flex-col items-center flex-1"
                >
                  <div className="flex items-center w-full">
                    {index > 0 && (
                      <div
                        className={`flex-1 h-0.5 ${
                          status === 'completed' ? 'bg-green-500' :
                          status === 'current' ? 'bg-blue-500' :
                          'bg-gray-300 dark:bg-gray-600'
                        }`}
                      />
                    )}
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                        status === 'completed' ? 'bg-green-500 text-white' :
                        status === 'current' ? 'bg-blue-500 text-white' :
                        'bg-gray-300 dark:bg-gray-600 text-gray-500 dark:text-gray-400'
                      }`}
                    >
                      {status === 'completed' ? (
                        <CheckCircle2 className="w-5 h-5" />
                      ) : (
                        stepNumber
                      )}
                    </div>
                    {index < STEP_TITLES.length - 1 && (
                      <div
                        className={`flex-1 h-0.5 ${
                          getStepStatus(stepNumber + 1) === 'completed' || getStepStatus(stepNumber + 1) === 'current'
                            ? (getStepStatus(stepNumber + 1) === 'completed' ? 'bg-green-500' : 'bg-blue-500')
                            : 'bg-gray-300 dark:bg-gray-600'
                        }`}
                      />
                    )}
                  </div>
                  <span className="text-xs text-gray-600 dark:text-gray-400 mt-1 text-center hidden sm:block">
                    {title}
                  </span>
                </div>
              );
            })}
          </div>
          
          {/* Progress Bar */}
          <Progress value={progress} className="h-2" />
          <div className="text-sm text-gray-600 dark:text-gray-400 mt-2 text-center">
            Field {currentFieldIndex + 1} of {totalFields}
          </div>
        </div>

        {/* Field Display Card */}
        <Card className="shadow-lg">
          <CardContent className="p-6 sm:p-8">
            {currentField && (
              <div className="space-y-6">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <Label className="text-lg font-medium">
                      {currentField.label}
                    </Label>
                    {hasFieldAnalysis(currentField.fieldName) && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setSelectedAnalysisField(currentField.fieldName);
                          setAnalysisModalOpen(true);
                        }}
                        className="text-yellow-600 hover:text-yellow-700"
                        data-testid="button-show-analysis"
                      >
                        <Brain className="w-4 h-4 mr-1" />
                        AI Analysis
                      </Button>
                    )}
                  </div>
                  
                  {currentField.helper && (
                    <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                      {currentField.helper}
                    </p>
                  )}

                  {renderFieldValue()}
                </div>

                {/* Navigation */}
                <div className="flex justify-between items-center pt-4 border-t">
                  <Button
                    variant="outline"
                    onClick={() => navigateField('prev')}
                    disabled={currentFieldIndex === 0}
                    data-testid="button-previous"
                  >
                    <ChevronLeft className="w-4 h-4 mr-2" />
                    Previous
                  </Button>

                  <Button
                    onClick={() => navigateField('next')}
                    disabled={currentFieldIndex === totalFields - 1}
                    className="bg-blue-500 hover:bg-blue-600"
                    data-testid="button-next"
                  >
                    Next
                    <ChevronRight className="w-4 h-4 ml-2" />
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Field Analysis Modal */}
        {selectedAnalysisField && (
          <FieldAnalysisModal
            fieldName={selectedAnalysisField}
            fieldLabel={currentField?.label || ''}
            isOpen={analysisModalOpen}
            onClose={() => {
              setAnalysisModalOpen(false);
              setSelectedAnalysisField(null);
            }}
            analysisData={getFieldAnalysisData(selectedAnalysisField)}
          />
        )}
      </div>
    </div>
  );
}