/**
 * Progressive form page for viewing and editing general analysis data
 * Shows values and metadata (confidence scores, source quotes) in an editable interface
 */

import { useState, useEffect } from 'react';
import { useParams } from 'wouter';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { 
  ChevronLeft, 
  ChevronRight, 
  Save, 
  Brain,
  Info,
  AlertCircle,
  CheckCircle2,
  Clock,
  User,
  Building2,
  Settings,
  Target,
  ListChecks,
  ChevronDown
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { GeneralAnalysisStructure, AnalysisStep } from '@shared/types/generalAnalysisStructure';
import { StandardFieldStructure } from '@shared/types/analysisFieldStructure';
import { format } from 'date-fns';

const STEP_TITLES = {
  1: 'Personal Profile',
  2: 'Business Core', 
  3: 'Operational Insights',
  4: 'Core Role Objectives',
  5: 'Key Tasks'
};

const STEP_ICONS = {
  1: User,
  2: Building2,
  3: Settings,
  4: Target,
  5: ListChecks
};

const STEP_DESCRIPTIONS = {
  1: 'Personal characteristics, interests, and preferences',
  2: 'Business details, industry, and core information',
  3: 'Operational challenges, goals, and time allocation',
  4: 'Strategic objectives for virtual assistant role',
  5: 'Specific tasks mapped to role outcomes'
};

interface FieldEditorProps {
  fieldName: string;
  field: StandardFieldStructure | any;
  onChange: (value: any) => void;
}

function FieldEditor({ fieldName, field, onChange }: FieldEditorProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState('');
  const [showMetadata, setShowMetadata] = useState(false);

  const standardField = field as StandardFieldStructure;
  const hasMetadata = standardField?.metadata?.sourceQuotes && standardField.metadata.sourceQuotes.length > 0;

  const handleEdit = () => {
    const currentValue = standardField?.value || field;
    if (Array.isArray(currentValue)) {
      setEditValue(currentValue.join('\n'));
    } else if (typeof currentValue === 'object') {
      setEditValue(JSON.stringify(currentValue, null, 2));
    } else {
      setEditValue(String(currentValue || ''));
    }
    setIsEditing(true);
  };

  const handleSave = () => {
    let newValue: any = editValue;
    
    // Try to parse as array if contains newlines
    if (editValue.includes('\n')) {
      newValue = editValue.split('\n').filter(line => line.trim());
    } 
    // Try to parse as JSON if it looks like JSON
    else if (editValue.trim().startsWith('{') || editValue.trim().startsWith('[')) {
      try {
        newValue = JSON.parse(editValue);
      } catch (e) {
        // Keep as string if parsing fails
      }
    }

    if (standardField?.value !== undefined) {
      onChange({
        ...standardField,
        value: newValue,
        dataSource: 'form_input',
        lastModified: new Date().toISOString()
      });
    } else {
      onChange(newValue);
    }
    
    setIsEditing(false);
  };

  const displayValue = () => {
    const value = standardField?.value || field;
    if (!value) return <span className="text-muted-foreground">Not provided</span>;
    
    if (Array.isArray(value)) {
      return (
        <ul className="list-disc list-inside space-y-1">
          {value.map((item, idx) => (
            <li key={idx} className="text-sm">{String(item)}</li>
          ))}
        </ul>
      );
    } else if (typeof value === 'object') {
      return (
        <pre className="text-xs bg-muted p-2 rounded overflow-x-auto">
          {JSON.stringify(value, null, 2)}
        </pre>
      );
    } else {
      return <span className="text-sm">{String(value)}</span>;
    }
  };

  return (
    <div className="space-y-3 border-l-2 border-muted pl-4">
      <div className="flex items-start justify-between">
        <Label className="text-sm font-medium capitalize">
          {fieldName.replace(/([A-Z])/g, ' $1').trim()}
        </Label>
        <div className="flex items-center gap-2">
          {standardField?.confidence && (
            <Badge variant={standardField.confidence > 75 ? 'default' : 'secondary'} className="text-xs">
              {standardField.confidence}%
            </Badge>
          )}
          {standardField?.dataSource && (
            <Badge variant="outline" className="text-xs">
              {standardField.dataSource}
            </Badge>
          )}
          {!isEditing && (
            <Button 
              size="sm" 
              variant="ghost"
              onClick={handleEdit}
              className="h-7 px-2"
            >
              Edit
            </Button>
          )}
        </div>
      </div>

      {isEditing ? (
        <div className="space-y-2">
          {editValue.split('\n').length > 1 || editValue.length > 100 ? (
            <Textarea
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              className="min-h-[100px] text-sm"
              placeholder="Enter value..."
            />
          ) : (
            <Input
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              className="text-sm"
              placeholder="Enter value..."
            />
          )}
          <div className="flex gap-2">
            <Button size="sm" onClick={handleSave}>Save</Button>
            <Button size="sm" variant="outline" onClick={() => setIsEditing(false)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {displayValue()}
          
          {standardField?.summary && (
            <p className="text-xs text-muted-foreground italic">{standardField.summary}</p>
          )}
          
          {hasMetadata && (
            <Collapsible open={showMetadata} onOpenChange={setShowMetadata}>
              <CollapsibleTrigger className="text-xs text-blue-600 hover:underline flex items-center gap-1">
                <Brain className="w-3 h-3" />
                {showMetadata ? 'Hide' : 'View'} {standardField.metadata?.sourceQuotes?.length || 0} source quote(s)
                <ChevronDown className={`w-3 h-3 transition-transform ${showMetadata ? 'rotate-180' : ''}`} />
              </CollapsibleTrigger>
              <CollapsibleContent className="mt-2 space-y-2">
                {standardField.metadata?.sourceQuotes?.map((quote: any, idx: number) => (
                  <div key={idx} className="bg-muted/50 p-3 rounded-md text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-medium">{quote.speaker}</span>
                      <span className="text-muted-foreground">{quote.timestamp}</span>
                    </div>
                    <p className="italic text-muted-foreground">"{quote.quote}"</p>
                    {quote.reason && (
                      <p className="text-muted-foreground mt-1">
                        <span className="font-medium">Reasoning:</span> {quote.reason}
                      </p>
                    )}
                  </div>
                ))}
              </CollapsibleContent>
            </Collapsible>
          )}
        </div>
      )}
    </div>
  );
}

export default function GeneralAnalysisForm() {
  const params = useParams();
  const meetingId = params.meetingId;
  const { toast } = useToast();
  
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState<GeneralAnalysisStructure | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Load analysis data
  const { data: analysis, isLoading, error } = useQuery({
    queryKey: ['/api/general-analysis/meeting', meetingId],
    queryFn: async () => {
      const response = await fetch(`/api/general-analysis/meeting/${meetingId}`);
      if (!response.ok) throw new Error('Failed to load analysis');
      return response.json();
    },
    enabled: !!meetingId
  });

  // Save mutation
  const saveMutation = useMutation({
    mutationFn: async (stepData: { stepNumber: number; fields: any }) => {
      if (!analysis?.submissionId) {
        throw new Error('No submission ID available');
      }
      return apiRequest(`/api/general-analysis/${analysis.submissionId}/step/${stepData.stepNumber}`, {
        method: 'PATCH',
        data: { fields: stepData.fields }
      });
    },
    onSuccess: () => {
      toast({
        title: "Changes saved",
        description: `Step ${currentStep} has been updated successfully.`
      });
      setHasUnsavedChanges(false);
      queryClient.invalidateQueries({ queryKey: ['/api/general-analysis/meeting', meetingId] });
    },
    onError: (error) => {
      toast({
        title: "Save failed",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  useEffect(() => {
    if (analysis) {
      setFormData(analysis);
    }
  }, [analysis]);

  const handleFieldChange = (stepNumber: number, fieldName: string, value: any) => {
    if (!formData) return;
    
    const updatedData = { ...formData };
    const stepIndex = updatedData.steps.findIndex(s => s.step === stepNumber);
    
    if (stepIndex >= 0) {
      updatedData.steps[stepIndex] = {
        ...updatedData.steps[stepIndex],
        fields: {
          ...updatedData.steps[stepIndex].fields,
          [fieldName]: value
        }
      };
    }
    
    setFormData(updatedData);
    setHasUnsavedChanges(true);
  };

  const handleSave = () => {
    if (!formData) return;
    
    const currentStepData = formData.steps.find(s => s.step === currentStep);
    if (currentStepData) {
      saveMutation.mutate({
        stepNumber: currentStep,
        fields: currentStepData.fields
      });
    }
  };

  const handleStepChange = async (newStep: number) => {
    // Automatically save changes when navigating between steps
    if (hasUnsavedChanges) {
      handleSave();
    }
    setCurrentStep(newStep);
    setHasUnsavedChanges(false);
  };

  const getCurrentStepData = (): AnalysisStep | null => {
    if (!formData) return null;
    return formData.steps.find(s => s.step === currentStep) || null;
  };

  const getCompletedFieldsCount = (): number => {
    if (!formData) return 0;
    let completed = 0;
    
    // Count completed fields for steps 1-3 only
    formData.steps.forEach(step => {
      if (step.step <= 3 && step.fields) {
        Object.values(step.fields).forEach(field => {
          const value = (field as StandardFieldStructure)?.value || field;
          if (value && value !== '' && (Array.isArray(value) ? value.length > 0 : true)) {
            completed++;
          }
        });
      }
    });
    
    return completed;
  };

  const getTotalFieldsCount = (): number => {
    if (!formData) return 31; // Default total for steps 1-3
    let total = 0;
    
    // Count all fields for steps 1-3
    formData.steps.forEach(step => {
      if (step.step <= 3 && step.fields) {
        total += Object.keys(step.fields).length;
      }
    });
    
    return total || 31; // Return 31 as default if no fields found
  };

  const StepIcon = STEP_ICONS[currentStep as keyof typeof STEP_ICONS];
  const currentStepData = getCurrentStepData();

  if (isLoading) {
    return (
      <div className="container mx-auto py-8">
        <Card>
          <CardContent className="flex items-center justify-center py-12">
            <div className="text-center space-y-3">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
              <p className="text-muted-foreground">Loading analysis data...</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto py-8">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Failed to load analysis: {error.message}
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 max-w-6xl">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">General Analysis Form</h1>
        <p className="text-muted-foreground">
          Review and edit analysis data for Meeting {meetingId}
        </p>
      </div>

      {/* Progress Bar */}
      <div className="mb-8">
        <p className="text-sm text-muted-foreground mb-4 text-center">Review and edit analysis data for Meeting</p>
        
        <div className="relative">
          {/* Connecting Lines */}
          <div className="absolute top-5 left-0 right-0 flex items-center px-12">
            {[1, 2, 3, 4].map(index => (
              <div 
                key={index}
                className={`flex-1 h-0.5 ${
                  index < currentStep ? 'bg-primary' : 'bg-muted'
                }`}
              />
            ))}
          </div>
          
          <div className="flex items-center justify-between relative">
            {[1, 2, 3, 4, 5].map((step, index) => (
              <div key={step} className="relative flex flex-col items-center flex-1">
                {/* Step Circle */}
                <button
                  onClick={() => handleStepChange(step)}
                  className={`relative z-10 w-10 h-10 rounded-full flex items-center justify-center font-semibold transition-all ${
                    currentStep === step 
                      ? 'bg-primary text-primary-foreground ring-4 ring-primary/20' 
                      : step < currentStep 
                        ? 'bg-primary text-primary-foreground' 
                        : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {step < currentStep ? (
                    <CheckCircle2 className="w-5 h-5" />
                  ) : (
                    step
                  )}
                </button>
                
                {/* Step Label */}
                <span className={`text-xs mt-2 text-center ${
                  currentStep === step 
                    ? 'text-primary font-medium' 
                    : step < currentStep 
                      ? 'text-foreground' 
                      : 'text-muted-foreground'
                }`}>
                  {STEP_TITLES[step as keyof typeof STEP_TITLES]}
                </span>
              </div>
            ))}
          </div>
        </div>
        
        {/* Field Progress Counter */}
        {currentStep <= 3 && (
          <div className="mt-4 text-center">
            <span className="text-xs text-muted-foreground">
              Fields Progress: {getCompletedFieldsCount()} / {getTotalFieldsCount()}
            </span>
          </div>
        )}
      </div>

      {/* Main Content */}
      <Card className="mb-6">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <StepIcon className="w-6 h-6 text-primary" />
              <div>
                <CardTitle>
                  Step {currentStep}: {STEP_TITLES[currentStep as keyof typeof STEP_TITLES]}
                </CardTitle>
                <CardDescription>
                  {STEP_DESCRIPTIONS[currentStep as keyof typeof STEP_DESCRIPTIONS]}
                </CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {currentStepData?.isComplete ? (
                <Badge className="flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  Complete
                </Badge>
              ) : (
                <Badge variant="secondary" className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  In Progress
                </Badge>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Error Display */}
          {currentStepData?.errors && currentStepData.errors.length > 0 && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                <div className="space-y-1">
                  {currentStepData.errors.map((error, idx) => (
                    <div key={idx}>{error}</div>
                  ))}
                </div>
              </AlertDescription>
            </Alert>
          )}

          {/* Fields */}
          {currentStep <= 3 ? (
            currentStepData?.fields && Object.keys(currentStepData.fields).length > 0 ? (
              <div className="space-y-6">
                {Object.entries(currentStepData.fields).map(([fieldName, fieldValue]) => (
                  <FieldEditor
                    key={fieldName}
                    fieldName={fieldName}
                    field={fieldValue}
                    onChange={(value) => handleFieldChange(currentStep, fieldName, value)}
                  />
                ))}
              </div>
            ) : (
              <Alert>
                <Info className="h-4 w-4" />
                <AlertDescription>
                  No data available for this step yet. Run the analysis to populate fields.
                </AlertDescription>
              </Alert>
            )
          ) : (
            <Alert>
              <Info className="h-4 w-4" />
              <AlertDescription>
                {currentStep === 4 
                  ? 'Core Role Objectives will be generated after completing Steps 1-3.'
                  : 'Key Tasks will be generated after Core Role Objectives are created.'}
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Navigation */}
      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          onClick={() => handleStepChange(currentStep - 1)}
          disabled={currentStep === 1}
        >
          <ChevronLeft className="w-4 h-4 mr-1" />
          Previous
        </Button>

        <Button
          onClick={() => {
            // Save changes before navigating if on last step
            if (currentStep === 5 && hasUnsavedChanges) {
              handleSave();
            } else {
              handleStepChange(currentStep + 1);
            }
          }}
          disabled={currentStep === 5}
        >
          Approve
          <ChevronRight className="w-4 h-4 ml-1" />
        </Button>
      </div>

      {/* Metadata Info */}
      {formData && (
        <Card className="mt-8 border-dashed">
          <CardHeader>
            <CardTitle className="text-sm font-medium">Analysis Metadata</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">AI Model:</span>
                <p className="font-medium">{formData.aiModel}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Provider:</span>
                <p className="font-medium">{formData.aiProvider}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Analyzed:</span>
                <p className="font-medium">{format(new Date(formData.analyzedAt), 'PPp')}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Participants:</span>
                <p className="font-medium">{formData.participants.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}