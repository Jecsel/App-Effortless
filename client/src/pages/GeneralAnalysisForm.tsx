/**
 * Progressive form page for viewing and editing general analysis data
 * Shows one field at a time in a typeform-style interface
 */

import { useState, useEffect, useRef } from 'react';
import { useParams } from 'wouter';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  ChevronLeft, 
  ChevronRight, 
  Save,
  AlertCircle,
  Check,
  Plus,
  X,
  Loader2,
  CheckCircle2,
  Circle
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { GeneralAnalysisStructure } from '@shared/types/generalAnalysisStructure';
import { StandardFieldStructure } from '@shared/types/analysisFieldStructure';

// Step titles for the progress indicator
const STEP_TITLES = [
  'Personal Profile',
  'Business Profile',
  'Operational Insights',
  'Core Role Objectives',
  'Key Tasks'
];

// Define all fields with their metadata
const FIELD_DEFINITIONS = [
  // Step 1: Personal Profile (9 fields)
  { step: 1, fieldName: 'fullName', label: 'What is your full name?', type: 'text', placeholder: 'Enter your full name', helper: 'Your complete legal name' },
  { step: 1, fieldName: 'email', label: 'What is your email address?', type: 'email', placeholder: 'your@email.com', helper: 'We will use this for important communications' },
  { step: 1, fieldName: 'mobile', label: 'What is your mobile phone number?', type: 'tel', placeholder: '+1 (555) 123-4567', helper: 'Include country code for international numbers' },
  { step: 1, fieldName: 'birthday', label: 'When is your birthday?', type: 'date', placeholder: 'MM/DD/YYYY', helper: 'We use this to personalize your experience' },
  { step: 1, fieldName: 'personality', label: 'How would you describe your personality?', type: 'textarea', placeholder: 'Tell us about yourself...', helper: 'Describe your key personality traits and work style' },
  { step: 1, fieldName: 'passions', label: 'What are you passionate about?', type: 'list', placeholder: 'Add a passion...', helper: 'List your interests and what drives you' },
  { step: 1, fieldName: 'techComfortLevel', label: 'How comfortable are you with technology?', type: 'select', options: ['beginner', 'intermediate', 'advanced', 'expert'], helper: 'Select your technology proficiency level' },
  { step: 1, fieldName: 'freeTimeActivities', label: 'What do you like to do in your free time?', type: 'list', placeholder: 'Add an activity...', helper: 'List your hobbies and activities' },
  { step: 1, fieldName: 'currentReading', label: 'What are you currently reading or learning?', type: 'text', placeholder: 'Books, courses, topics...', helper: 'Share what you are currently studying or reading' },
  
  // Step 2: Business Details (8 fields)
  { step: 2, fieldName: 'website', label: 'What is your business website?', type: 'url', placeholder: 'https://www.example.com', helper: 'Your main business website URL' },
  { step: 2, fieldName: 'socialPages', label: 'What are your social media pages?', type: 'list', placeholder: 'Add a social media URL...', helper: 'List all your business social media profiles' },
  { step: 2, fieldName: 'industryType', label: 'What industry are you in?', type: 'text', placeholder: 'e.g., Technology, Healthcare, Retail...', helper: 'Your primary business industry or sector' },
  { step: 2, fieldName: 'businessDescription', label: 'How would you describe your business?', type: 'textarea', placeholder: 'Describe what your business does...', helper: 'Provide a brief description of your business and its core offerings' },
  { step: 2, fieldName: 'primaryClientTypes', label: 'Who are your primary clients?', type: 'list', placeholder: 'Add a client type...', helper: 'Describe your target customers or client segments' },
  { step: 2, fieldName: 'coreCompanyValues', label: 'What are your core company values?', type: 'list', placeholder: 'Add a core value...', helper: 'List the principles that guide your business' },
  { step: 2, fieldName: 'businessRunningLength', label: 'How long has your business been running?', type: 'text', placeholder: 'e.g., 5 years, Since 2018...', helper: 'When was your business established?' },
  { step: 2, fieldName: 'currentSoftwareTools', label: 'What software tools do you currently use?', type: 'list', placeholder: 'Add a software tool...', helper: 'List all the software and tools your business uses' },
  
  // Step 3: Operational Insights (14 fields)
  { step: 3, fieldName: 'currentChallenges', label: 'What are your current business challenges?', type: 'list', placeholder: 'Add a challenge...', helper: 'List the main obstacles your business is facing' },
  { step: 3, fieldName: 'goals12Months', label: 'What are your goals for the next 12 months?', type: 'list', placeholder: 'Add a goal...', helper: 'Define your business objectives for the coming year' },
  { step: 3, fieldName: 'timeAllocationData', label: 'How do you allocate your time?', type: 'allocation', helper: 'Percentage of time spent on different activities (must total 100%)' },
  { step: 3, fieldName: 'teamStructureData', label: 'What is your team structure?', type: 'textarea', placeholder: 'Describe your team and organizational structure...', helper: 'Include number of employees, departments, and reporting structure' },
  { step: 3, fieldName: 'busyImpactData', label: 'How does being busy impact your business?', type: 'impact', helper: 'Rate the impact on different areas of your business (1-10 scale)' },
  { step: 3, fieldName: 'currentTools', label: 'What tools are you currently using for operations?', type: 'list', placeholder: 'Add a tool...', helper: 'List operational and management tools' },
  { step: 3, fieldName: 'processImprovements', label: 'What processes need improvement?', type: 'list', placeholder: 'Add a process...', helper: 'Identify areas where efficiency could be improved' },
  { step: 3, fieldName: 'efficiencyMetrics', label: 'What efficiency metrics do you track?', type: 'list', placeholder: 'Add a metric...', helper: 'List KPIs and metrics you monitor' },
  { step: 3, fieldName: 'workflowOptimization', label: 'Which workflows need optimization?', type: 'list', placeholder: 'Add a workflow...', helper: 'Identify workflows that could be streamlined' },
  { step: 3, fieldName: 'technologyGaps', label: 'What technology gaps do you have?', type: 'list', placeholder: 'Add a gap...', helper: 'Areas where technology could help but is missing' },
  { step: 3, fieldName: 'resourceConstraints', label: 'What resource constraints do you face?', type: 'list', placeholder: 'Add a constraint...', helper: 'Limitations in budget, time, personnel, etc.' },
  { step: 3, fieldName: 'performanceBottlenecks', label: 'Where are your performance bottlenecks?', type: 'list', placeholder: 'Add a bottleneck...', helper: 'Identify what slows down your operations' },
];

interface DynamicListInputProps {
  value: string[];
  onChange: (value: string[]) => void;
  placeholder: string;
}

function DynamicListInput({ value = [], onChange, placeholder }: DynamicListInputProps) {
  const [newItem, setNewItem] = useState('');

  const handleAdd = () => {
    if (newItem.trim()) {
      onChange([...value, newItem.trim()]);
      setNewItem('');
    }
  };

  const handleRemove = (index: number) => {
    onChange(value.filter((_, i) => i !== index));
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAdd();
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Input
          value={newItem}
          onChange={(e) => setNewItem(e.target.value)}
          onKeyPress={handleKeyPress}
          placeholder={placeholder}
          className="flex-1"
          data-testid="input-list-item"
        />
        <Button
          type="button"
          onClick={handleAdd}
          disabled={!newItem.trim()}
          className="bg-blue-500 hover:bg-blue-600"
          data-testid="button-add-item"
        >
          <Plus className="w-4 h-4" />
        </Button>
      </div>
      
      {value.length > 0 && (
        <div className="space-y-2">
          {value.map((item, index) => (
            <div
              key={index}
              className="flex items-center gap-2 bg-gray-50 dark:bg-gray-800 p-3 rounded-lg group"
              data-testid={`list-item-${index}`}
            >
              <span className="flex-1">{item}</span>
              <Button
                type="button"
                onClick={() => handleRemove(index)}
                variant="ghost"
                size="sm"
                className="opacity-0 group-hover:opacity-100 transition-opacity"
                data-testid={`button-remove-item-${index}`}
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface TimeAllocationInputProps {
  value: any;
  onChange: (value: any) => void;
}

function TimeAllocationInput({ value = {}, onChange }: TimeAllocationInputProps) {
  const categories = [
    { key: 'adminWork', label: 'Admin Work' },
    { key: 'clientWork', label: 'Client Work' },
    { key: 'businessDevelopment', label: 'Business Development' },
    { key: 'other', label: 'Other' }
  ];

  const handleChange = (key: string, newValue: string) => {
    const numValue = parseInt(newValue) || 0;
    onChange({
      ...value,
      [key]: Math.min(100, Math.max(0, numValue))
    });
  };

  const total = categories.reduce((sum, cat) => sum + (value[cat.key] || 0), 0);

  return (
    <div className="space-y-4">
      {categories.map(cat => (
        <div key={cat.key} className="space-y-2">
          <Label className="text-sm font-medium">{cat.label}</Label>
          <div className="flex items-center gap-3">
            <Input
              type="number"
              value={value[cat.key] || 0}
              onChange={(e) => handleChange(cat.key, e.target.value)}
              min="0"
              max="100"
              className="w-24"
              data-testid={`input-allocation-${cat.key}`}
            />
            <span className="text-sm text-gray-500">%</span>
            <div className="flex-1 bg-gray-200 dark:bg-gray-700 rounded-full h-2 overflow-hidden">
              <div
                className="bg-blue-500 h-full transition-all duration-300"
                style={{ width: `${value[cat.key] || 0}%` }}
              />
            </div>
          </div>
        </div>
      ))}
      
      <div className={`text-sm font-medium ${total === 100 ? 'text-green-600' : 'text-red-600'}`}>
        Total: {total}% {total !== 100 && '(must equal 100%)'}
      </div>
    </div>
  );
}

interface ImpactScoresInputProps {
  value: any;
  onChange: (value: any) => void;
}

function ImpactScoresInput({ value = {}, onChange }: ImpactScoresInputProps) {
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

  const handleScoreChange = (key: string, newValue: string) => {
    const numValue = parseInt(newValue) || 0;
    onChange({
      ...value,
      [key]: Math.min(10, Math.max(1, numValue))
    });
  };

  const handleNotesChange = (key: string, notes: string) => {
    onChange({
      ...value,
      [key]: notes
    });
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {metrics.map(metric => (
        <div key={metric.key} className="space-y-2 sm:space-y-3 p-3 sm:p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
          <Label className="text-sm font-medium">{metric.label}</Label>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
            <Input
              type="number"
              value={value[metric.key] || 5}
              onChange={(e) => handleScoreChange(metric.key, e.target.value)}
              min="1"
              max="10"
              className="w-16 sm:w-20"
              data-testid={`input-impact-${metric.key}`}
            />
            <div className="flex gap-0.5 sm:gap-1 flex-wrap">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => (
                <div
                  key={n}
                  className={`w-5 h-5 sm:w-6 sm:h-6 rounded-full cursor-pointer transition-all ${
                    n <= (value[metric.key] || 5)
                      ? 'bg-blue-500'
                      : 'bg-gray-300 dark:bg-gray-600'
                  }`}
                  onClick={() => handleScoreChange(metric.key, n.toString())}
                />
              ))}
            </div>
          </div>
          <Input
            placeholder="Optional notes..."
            value={value[metric.notes] || ''}
            onChange={(e) => handleNotesChange(metric.notes, e.target.value)}
            className="text-sm"
            data-testid={`input-notes-${metric.notes}`}
          />
        </div>
      ))}
    </div>
  );
}

export default function GeneralAnalysisForm() {
  const params = useParams();
  const meetingId = params.meetingId;
  const { toast } = useToast();
  
  const [currentFieldIndex, setCurrentFieldIndex] = useState(0);
  const [formData, setFormData] = useState<GeneralAnalysisStructure | null>(null);
  const [pendingChanges, setPendingChanges] = useState<any>({});
  const [isSaving, setIsSaving] = useState(false);

  const currentField = FIELD_DEFINITIONS[currentFieldIndex];
  const totalFields = FIELD_DEFINITIONS.length;
  
  // Function to get the current step number based on field index
  const getCurrentStepNumber = (fieldIndex: number): number => {
    if (fieldIndex < 9) return 1; // Fields 1-9: Step 1
    if (fieldIndex < 17) return 2; // Fields 10-17: Step 2
    return 3; // Fields 18-31: Step 3
  };
  
  // Function to get step status
  const getStepStatus = (stepNumber: number): 'completed' | 'current' | 'future' => {
    const currentStep = getCurrentStepNumber(currentFieldIndex);
    
    if (stepNumber < currentStep) return 'completed';
    if (stepNumber === currentStep) return 'current';
    if (stepNumber > 3) return 'future'; // Steps 4 and 5 are always future during field editing
    return 'future';
  };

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
    mutationFn: async ({ stepNumber, fieldName, value }: any) => {
      if (!analysis?.submissionId) {
        throw new Error('No submission ID available');
      }
      
      const currentStepData = formData?.steps.find(s => s.step === stepNumber);
      const updatedFields = {
        ...currentStepData?.fields,
        [fieldName]: value
      };

      return apiRequest(`/api/general-analysis/${analysis.submissionId}/step/${stepNumber}`, {
        method: 'PATCH',
        data: { fields: updatedFields }
      });
    },
    onSuccess: (_, variables) => {
      const newPendingChanges = { ...pendingChanges };
      delete newPendingChanges[`${variables.stepNumber}-${variables.fieldName}`];
      setPendingChanges(newPendingChanges);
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

  const getFieldValue = () => {
    if (!formData || !currentField) return null;
    
    const step = formData.steps.find(s => s.step === currentField.step);
    if (!step) return null;
    
    const field = step.fields[currentField.fieldName];
    
    // Check if we have pending changes for this field
    const pendingKey = `${currentField.step}-${currentField.fieldName}`;
    if (pendingChanges[pendingKey] !== undefined) {
      return pendingChanges[pendingKey];
    }
    
    // Handle StandardFieldStructure
    if (field && typeof field === 'object' && 'value' in field) {
      return (field as StandardFieldStructure).value;
    }
    
    return field;
  };

  const handleFieldChange = (value: any) => {
    if (!currentField) return;
    
    const pendingKey = `${currentField.step}-${currentField.fieldName}`;
    setPendingChanges({
      ...pendingChanges,
      [pendingKey]: value
    });
  };

  const saveCurrentField = async () => {
    if (!currentField || !formData) return;
    
    const pendingKey = `${currentField.step}-${currentField.fieldName}`;
    const pendingValue = pendingChanges[pendingKey];
    
    if (pendingValue === undefined) return;
    
    setIsSaving(true);
    
    // Update local state
    const updatedData = { ...formData };
    const stepIndex = updatedData.steps.findIndex(s => s.step === currentField.step);
    
    if (stepIndex >= 0) {
      const existingField = updatedData.steps[stepIndex].fields[currentField.fieldName];
      
      if (existingField && typeof existingField === 'object' && 'value' in existingField) {
        updatedData.steps[stepIndex].fields[currentField.fieldName] = {
          ...(existingField as StandardFieldStructure),
          value: pendingValue,
          dataSource: 'form_input',
          lastModified: new Date().toISOString()
        };
      } else {
        updatedData.steps[stepIndex].fields[currentField.fieldName] = pendingValue;
      }
    }
    
    setFormData(updatedData);
    
    // Save to backend
    await saveMutation.mutateAsync({
      stepNumber: currentField.step,
      fieldName: currentField.fieldName,
      value: pendingValue
    });
    
    setIsSaving(false);
  };

  const handleNext = async () => {
    await saveCurrentField();
    if (currentFieldIndex < totalFields - 1) {
      setCurrentFieldIndex(currentFieldIndex + 1);
    }
  };

  const handlePrevious = () => {
    if (currentFieldIndex > 0) {
      setCurrentFieldIndex(currentFieldIndex - 1);
    }
  };

  const handleApprove = async () => {
    await saveCurrentField();
    toast({
      title: "Analysis Approved",
      description: "All fields have been reviewed and saved successfully.",
    });
  };

  const renderFieldInput = () => {
    if (!currentField) return null;
    
    const value = getFieldValue();
    
    switch (currentField.type) {
      case 'text':
      case 'email':
      case 'tel':
      case 'url':
      case 'date':
        return (
          <Input
            type={currentField.type}
            value={value || ''}
            onChange={(e) => handleFieldChange(e.target.value)}
            placeholder={currentField.placeholder}
            className="text-base sm:text-lg"
            data-testid={`input-${currentField.fieldName}`}
          />
        );
      
      case 'textarea':
        return (
          <Textarea
            value={value || ''}
            onChange={(e) => handleFieldChange(e.target.value)}
            placeholder={currentField.placeholder}
            className="min-h-[120px] sm:min-h-[150px] text-base sm:text-lg"
            data-testid={`textarea-${currentField.fieldName}`}
          />
        );
      
      case 'select':
        return (
          <Select value={value || ''} onValueChange={handleFieldChange}>
            <SelectTrigger className="text-base sm:text-lg" data-testid={`select-${currentField.fieldName}`}>
              <SelectValue placeholder="Select an option..." />
            </SelectTrigger>
            <SelectContent>
              {currentField.options?.map((option: string) => (
                <SelectItem key={option} value={option}>
                  {option.charAt(0).toUpperCase() + option.slice(1)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        );
      
      case 'list':
        return (
          <DynamicListInput
            value={Array.isArray(value) ? value : []}
            onChange={handleFieldChange}
            placeholder={currentField.placeholder || ''}
          />
        );
      
      case 'allocation':
        return (
          <TimeAllocationInput
            value={value || {}}
            onChange={handleFieldChange}
          />
        );
      
      case 'impact':
        return (
          <ImpactScoresInput
            value={value || {}}
            onChange={handleFieldChange}
          />
        );
      
      default:
        return (
          <Input
            value={value || ''}
            onChange={(e) => handleFieldChange(e.target.value)}
            placeholder={currentField.placeholder}
            className="text-base sm:text-lg"
            data-testid={`input-default-${currentField.fieldName}`}
          />
        );
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-3">
          <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-500" />
          <p className="text-muted-foreground">Loading analysis data...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <Alert variant="destructive" className="max-w-md">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Failed to load analysis: {error.message}
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Progress Header */}
      <div className="border-b bg-white dark:bg-gray-900 sticky top-0 z-10 shadow-sm">
        <div className="container mx-auto px-3 py-3 sm:px-4 sm:py-4 lg:px-6">
          {/* Title Row */}
          <div className="flex items-center justify-between mb-3 sm:mb-4">
            <h1 className="text-base sm:text-lg md:text-xl lg:text-2xl font-semibold truncate">General Analysis Form</h1>
            <div className="flex items-center gap-2 sm:gap-3">
              <span className="hidden sm:inline text-xs sm:text-sm text-muted-foreground">
                Meeting {meetingId}
              </span>
              {/* Field Counter */}
              <Badge variant="outline" className="text-xs sm:text-sm font-semibold px-2 sm:px-3">
                {currentFieldIndex + 1} / {totalFields}
              </Badge>
            </div>
          </div>
          
          {/* Step Progress Indicator */}
          <div className="relative hidden sm:block">
            {/* Progress Line */}
            <div className="absolute top-4 sm:top-5 left-0 w-full h-0.5 bg-gray-200 dark:bg-gray-700">
              <div 
                className="h-full bg-blue-500 transition-all duration-300"
                style={{ 
                  width: `${((getCurrentStepNumber(currentFieldIndex) - 1) / (STEP_TITLES.length - 1)) * 100}%` 
                }}
              />
            </div>
            
            {/* Step Indicators */}
            <div className="relative flex justify-between">
              {STEP_TITLES.map((title, index) => {
                const stepNumber = index + 1;
                const status = getStepStatus(stepNumber);
                
                return (
                  <div 
                    key={stepNumber}
                    className="flex flex-col items-center"
                    data-testid={`step-indicator-${stepNumber}`}
                  >
                    {/* Step Circle */}
                    <div className="relative">
                      {status === 'completed' && (
                        <CheckCircle2 className="w-8 h-8 sm:w-10 sm:h-10 text-green-600 bg-white dark:bg-gray-900 rounded-full" />
                      )}
                      {status === 'current' && (
                        <div className="w-8 h-8 sm:w-10 sm:h-10 bg-blue-500 text-white rounded-full flex items-center justify-center text-sm sm:text-base font-semibold shadow-lg shadow-blue-200 dark:shadow-blue-900">
                          {stepNumber}
                        </div>
                      )}
                      {status === 'future' && (
                        <div className="w-8 h-8 sm:w-10 sm:h-10 bg-gray-200 dark:bg-gray-700 text-gray-500 dark:text-gray-400 rounded-full flex items-center justify-center">
                          <Circle className="w-6 h-6 sm:w-8 sm:h-8" />
                        </div>
                      )}
                    </div>
                    
                    {/* Step Title - hidden on mobile */}
                    <div className="mt-2 text-center hidden md:block">
                      <span className={`text-xs font-medium ${
                        status === 'current' 
                          ? 'text-blue-600 dark:text-blue-400' 
                          : status === 'completed'
                          ? 'text-green-600 dark:text-green-400'
                          : 'text-gray-500 dark:text-gray-400'
                      }`}>
                        {title}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          
          {/* Mobile Step Indicator - Simplified */}
          <div className="sm:hidden">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
                {STEP_TITLES[getCurrentStepNumber(currentFieldIndex) - 1]}
              </span>
              <span className="text-xs text-gray-500">
                Step {getCurrentStepNumber(currentFieldIndex)} of {3}
              </span>
            </div>
          </div>
          
          {/* Linear Progress Bar for current step */}
          <div className="mt-3 sm:mt-4">
            <Progress 
              value={(currentFieldIndex + 1) / totalFields * 100} 
              className="h-1" 
            />
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-8">
        <div className="w-full max-w-2xl">
          <Card className="border-0 shadow-none sm:shadow-sm">
            <CardContent className="p-4 sm:p-6 md:p-8 lg:p-12">
              <div className="space-y-6 sm:space-y-8">
                {/* Field Number and Label */}
                <div className="flex items-start gap-3 sm:gap-4">
                  <div className="flex-shrink-0">
                    <div className="w-10 h-10 sm:w-12 sm:h-12 bg-blue-500 text-white rounded-full flex items-center justify-center font-semibold text-sm sm:text-lg">
                      {currentFieldIndex + 1}
                    </div>
                  </div>
                  <div className="flex-1">
                    <h2 className="text-xl sm:text-2xl md:text-3xl font-semibold mb-2">
                      {currentField?.label}
                    </h2>
                    {currentField?.helper && (
                      <p className="text-sm sm:text-base text-muted-foreground">
                        {currentField.helper}
                      </p>
                    )}
                  </div>
                </div>

                {/* Field Input */}
                <div className="sm:pl-14 md:pl-16">
                  {renderFieldInput()}
                </div>

                {/* Navigation Buttons */}
                <div className="flex flex-col sm:flex-row gap-3 sm:justify-between pt-4 sm:pt-6 border-t">
                  <Button
                    onClick={handlePrevious}
                    disabled={currentFieldIndex === 0}
                    variant="outline"
                    size="default"
                    className="w-full sm:w-auto"
                    data-testid="button-previous"
                  >
                    <ChevronLeft className="w-4 h-4 mr-2" />
                    Previous
                  </Button>
                  
                  <div className="flex gap-3 flex-col sm:flex-row">
                    {isSaving && (
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Saving...
                      </div>
                    )}
                    
                    {currentFieldIndex === totalFields - 1 ? (
                      <Button
                        onClick={handleApprove}
                        size="default"
                        className="bg-green-600 hover:bg-green-700 text-white w-full sm:w-auto"
                        disabled={isSaving}
                        data-testid="button-approve"
                      >
                        <Check className="w-4 h-4 mr-2" />
                        Approve & Complete
                      </Button>
                    ) : (
                      <Button
                        onClick={handleNext}
                        size="default"
                        className="bg-blue-500 hover:bg-blue-600 text-white w-full sm:w-auto"
                        disabled={isSaving}
                        data-testid="button-next"
                      >
                        Next
                        <ChevronRight className="w-4 h-4 ml-2" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}