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
  Circle,
  Brain
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { GeneralAnalysisStructure } from '@shared/types/generalAnalysisStructure';
import { StandardFieldStructure, isValidFieldStructure } from '@shared/types/analysisFieldStructure';
import { FieldAnalysisModal } from '@/components/FieldAnalysisModal';
import { SearchableMultiSelect } from '@/components/SearchableMultiSelect';
import { 
  transformApiToCamelCase, 
  transformFieldDefinitionsToCamelCase,
  transformFieldForSave 
} from '@/utils/dataTransformers';
import { getApiFieldName } from '@/utils/fieldNameMappings';

// Step titles for the progress indicator
const STEP_TITLES = [
  'Personal Profile',
  'Business Profile',
  'Operational Insights',
  'Core Role Objectives',
  'Key Tasks'
];

// Option types for select fields
interface SelectOption {
  value: string;
  label: string;
  description?: string;
  category?: string;
  badge?: string;
  recommended?: boolean;
}

interface CategoryOption {
  category: string;
  items: SelectOption[];
}

// Type definition for field structure
interface FieldDefinition {
  step: number;
  fieldName: string;
  label: string;
  type: 'text' | 'email' | 'tel' | 'date' | 'url' | 'textarea' | 'select' | 
        'list' | 'allocation' | 'impact' | 'multiSelect' | 'impactScores' | 
        'multi-select-searchable';
  placeholder?: string;
  helper?: string;
  searchPlaceholder?: string;
  options?: string[] | SelectOption[] | CategoryOption[];
  required?: boolean;
  validation?: {
    min?: number;
    max?: number;
    minLength?: number;
    maxLength?: number;
    pattern?: string;
  };
}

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

interface TimeAllocationData {
  adminWork?: number;
  clientWork?: number;
  businessDevelopment?: number;
  other?: number;
}

interface TimeAllocationInputProps {
  value: TimeAllocationData;
  onChange: (value: TimeAllocationData) => void;
}

function TimeAllocationInput({ value = {}, onChange }: TimeAllocationInputProps) {
  const categories: Array<{ key: keyof TimeAllocationData; label: string }> = [
    { key: 'adminWork', label: 'Admin Work' },
    { key: 'clientWork', label: 'Client Work' },
    { key: 'businessDevelopment', label: 'Business Development' },
    { key: 'other', label: 'Other' }
  ];

  const handleChange = (key: keyof TimeAllocationData, newValue: string) => {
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

interface ImpactScoresData {
  quoteResponseScore?: number;
  jobUpdateScore?: number;
  communicationScore?: number;
  projectCompletionScore?: number;
  resourceUtilizationScore?: number;
  customerSatisfactionScore?: number;
  revenueImpactScore?: number;
  teamStressScore?: number;
  quoteResponseNotes?: string;
  jobUpdateNotes?: string;
  communicationNotes?: string;
  projectCompletionNotes?: string;
  resourceUtilizationNotes?: string;
  customerSatisfactionNotes?: string;
  revenueImpactNotes?: string;
  teamStressNotes?: string;
}

interface ImpactScoresInputProps {
  value: ImpactScoresData;
  onChange: (value: ImpactScoresData) => void;
}

function ImpactScoresInput({ value = {}, onChange }: ImpactScoresInputProps) {
  const metrics: Array<{ key: keyof ImpactScoresData; label: string; notes: keyof ImpactScoresData }> = [
    { key: 'quoteResponseScore', label: 'Quote Response Speed', notes: 'quoteResponseNotes' },
    { key: 'jobUpdateScore', label: 'Job Updates', notes: 'jobUpdateNotes' },
    { key: 'communicationScore', label: 'Communication Quality', notes: 'communicationNotes' },
    { key: 'projectCompletionScore', label: 'Project Completion', notes: 'projectCompletionNotes' },
    { key: 'resourceUtilizationScore', label: 'Resource Utilization', notes: 'resourceUtilizationNotes' },
    { key: 'customerSatisfactionScore', label: 'Customer Satisfaction', notes: 'customerSatisfactionNotes' },
    { key: 'revenueImpactScore', label: 'Revenue Impact', notes: 'revenueImpactNotes' },
    { key: 'teamStressScore', label: 'Team Stress Level', notes: 'teamStressNotes' }
  ];

  const handleScoreChange = (key: keyof ImpactScoresData, newValue: string) => {
    const numValue = parseInt(newValue) || 0;
    onChange({
      ...value,
      [key]: Math.min(10, Math.max(1, numValue))
    });
  };

  const handleNotesChange = (key: keyof ImpactScoresData, notes: string) => {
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

interface GeneralAnalysisFormProps {
  submissionId?: number;
  meetingId?: number;
}

export default function GeneralAnalysisForm({ submissionId: propSubmissionId, meetingId: propMeetingId }: GeneralAnalysisFormProps = {}) {
  const params = useParams();
  // Use prop values if provided, otherwise fall back to params
  const submissionId = propSubmissionId || (params.submissionId ? parseInt(params.submissionId) : undefined);
  const meetingId = propMeetingId || (params.meetingId ? parseInt(params.meetingId) : undefined);
  const { toast } = useToast();
  
  const [currentFieldIndex, setCurrentFieldIndex] = useState(0);
  const [formData, setFormData] = useState<GeneralAnalysisStructure | null>(null);
  const [pendingChanges, setPendingChanges] = useState<any>({});
  const [selectedAnalysisField, setSelectedAnalysisField] = useState<string | null>(null);
  const [analysisModalOpen, setAnalysisModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [fetchedPrompt, setFetchedPrompt] = useState<string | null>(null);

  // Fetch field definitions from API
  const { data: fieldDefinitionsResponse, isLoading: isLoadingFields, error: fieldError } = useQuery({
    queryKey: ['/api/general-analysis/field-definitions'],
    queryFn: async () => {
      const response = await apiRequest('/api/general-analysis/field-definitions', {
        method: 'GET'
      });
      // Transform field definitions to use camelCase field names
      if (response?.fields) {
        response.fields = transformFieldDefinitionsToCamelCase(response.fields);
      }
      return response;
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
    if (stepNumber > 3) return 'future'; // Steps 4 and 5 are always future during field editing
    return 'future';
  };

  // Load analysis data from either submission ID or meeting ID
  const { data: analysis, isLoading, error } = useQuery({
    queryKey: submissionId 
      ? ['/api/general-analysis/submission', submissionId]
      : ['/api/general-analysis/meeting', meetingId],
    queryFn: async () => {
      // If we have a submission ID, fetch by submission
      if (submissionId) {
        return apiRequest(`/api/general-analysis/submission/${submissionId}`, {
          method: 'GET'
        });
      }
      // Otherwise, fetch by meeting ID
      else if (meetingId) {
        const response = await apiRequest(`/api/general-analysis/meeting/${meetingId}`, {
          method: 'GET'
        });
        // The meeting endpoint returns the full submission data with id field
        // We use the id field as the submissionId for updates
        return response;
      }
      throw new Error('Either submissionId or meetingId must be provided');
    },
    enabled: !!(submissionId || meetingId)
  });


  // Save mutation
  const saveMutation = useMutation({
    mutationFn: async ({ stepNumber, fieldName, value }: any) => {
      // Use the submission ID from the analysis data (which could come from either endpoint)
      const currentSubmissionId = analysis?.id || analysis?.submissionId || submissionId;
      if (!currentSubmissionId) {
        throw new Error('No submission ID available');
      }

      // Transform field name back to API format before saving
      const { fieldName: apiFieldName, value: transformedValue } = transformFieldForSave(
        stepNumber,
        fieldName,
        value
      );

      return apiRequest(`/api/general-analysis/submission/${currentSubmissionId}/field`, {
        method: 'PATCH',
        data: { 
          step: stepNumber,
          fieldName: apiFieldName,
          value: transformedValue
        }
      });
    },
    onSuccess: (_, variables) => {
      const newPendingChanges = { ...pendingChanges };
      delete newPendingChanges[`${variables.stepNumber}-${variables.fieldName}`];
      setPendingChanges(newPendingChanges);
      queryClient.invalidateQueries({ queryKey: ['/api/general-analysis/submission', submissionId] });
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
      // Transform the API data to use camelCase field names
      const transformedData = transformApiToCamelCase(analysis);
      
      // Debug logging to verify transformation
      console.log('=== Data Transformation Debug ===');
      console.log('Original API data (personalDetails):', analysis.personal_details);
      console.log('Transformed data (personalDetails):', transformedData.personalDetails);
      
      // Check specific field transformation
      if (transformedData.personalDetails) {
        console.log('Full Name field (should be camelCase):', transformedData.personalDetails.fullName);
        console.log('All personal detail keys:', Object.keys(transformedData.personalDetails));
      }
      
      const submissionData = transformedData.analysis || transformedData;
      
      // Ensure we have the expected structure with 5 steps
      // The transformApiToCamelCase already handles field name transformations
      if (!submissionData.steps) {
        submissionData.steps = [
          { step: 1, title: 'Personal Details', fields: submissionData.personalDetails || {} },
          { step: 2, title: 'Business Details', fields: submissionData.businessDetails || {} },
          { step: 3, title: 'Operation Details', fields: submissionData.operationDetails || {} },
          { step: 4, title: 'Core Role Objectives', fields: submissionData.coreRoleObjectives || {} },
          { step: 5, title: 'Key Tasks', fields: submissionData.keyTasks || {} }
        ];
      }
      
      setFormData(submissionData);
    }
  }, [analysis]);

  // Fetch the actual analysis prompt when modal opens
  useEffect(() => {
    const fetchPrompt = async () => {
      if (analysisModalOpen && selectedAnalysisField && currentField) {
        try {
          // Determine the category based on the step
          const category = `step${currentField.step}`;
          
          // Fetch the prompt from the database using apiRequest for proper authentication
          const data = await apiRequest(`/api/general-analysis/prompts/${category}/${currentField.fieldName}`, {
            method: 'GET'
          });
          
          if (data) {
            setFetchedPrompt(data.prompt || data.promptTemplate);
          } else {
            console.log('No prompt found for field:', currentField.fieldName);
            setFetchedPrompt(null);
          }
        } catch (error) {
          // If the fetch fails, it's likely the prompt doesn't exist
          console.log('No prompt found for field:', currentField.fieldName);
          setFetchedPrompt(null);
        }
      }
    };
    
    fetchPrompt();
  }, [analysisModalOpen, selectedAnalysisField, currentField]);

  const getFieldValue = () => {
    if (!currentField) return null;
    
    // Check if we have pending changes for this field FIRST
    const pendingKey = `${currentField.step}-${currentField.fieldName}`;
    if (pendingChanges[pendingKey] !== undefined) {
      return pendingChanges[pendingKey];
    }
    
    // If no formData yet (new form), return null
    if (!formData) {
      return null;
    }
    
    // Debug logging
    console.log('=== Getting Field Value ===');
    console.log('Current field:', currentField);
    console.log('Field name (camelCase):', currentField.fieldName);
    
    // Get field data from the correct detail object based on step
    let field;
    if (formData.personalDetails || formData.businessDetails || formData.operationDetails) {
      switch (currentField.step) {
        case 1:
          console.log('Looking in personalDetails for:', currentField.fieldName);
          console.log('Available keys in personalDetails:', formData.personalDetails ? Object.keys(formData.personalDetails) : 'No personalDetails');
          field = formData.personalDetails?.[currentField.fieldName];
          break;
        case 2:
          console.log('Looking in businessDetails for:', currentField.fieldName);
          console.log('Available keys in businessDetails:', formData.businessDetails ? Object.keys(formData.businessDetails) : 'No businessDetails');
          field = formData.businessDetails?.[currentField.fieldName];
          break;
        case 3:
          console.log('Looking in operationDetails for:', currentField.fieldName);
          console.log('Available keys in operationDetails:', formData.operationDetails ? Object.keys(formData.operationDetails) : 'No operationDetails');
          field = formData.operationDetails?.[currentField.fieldName];
          break;
        default:
          // For steps 4 and 5, try to find in steps array
          const step = formData.steps?.find(s => s.step === currentField.step);
          field = step?.fields?.[currentField.fieldName];
      }
      
      console.log('Found field data:', field);
    } else {
      // Fallback to old structure for backward compatibility
      const step = formData.steps?.find(s => s.step === currentField.step);
      field = step?.fields?.[currentField.fieldName];
    }
    
    // Handle both StandardFieldStructure and direct values for backward compatibility
    // First check if it's a valid StandardFieldStructure
    if (isValidFieldStructure(field)) {
      return field.value;
    }
    
    // Also handle partial structures that have 'value' property but might not be fully valid
    if (field && typeof field === 'object' && field !== null && 'value' in field) {
      return field.value;
    }
    
    // Return the field directly if it's a direct value (backward compatibility)
    return field;
  };

  const handleFieldChange = (value: any) => {
    if (!currentField) return;
    
    const pendingKey = `${currentField.step}-${currentField.fieldName}`;
    setPendingChanges(prev => ({
      ...prev,
      [pendingKey]: value
    }));
  };

  const saveCurrentField = async () => {
    if (!currentField || !formData) return;
    
    const pendingKey = `${currentField.step}-${currentField.fieldName}`;
    const pendingValue = pendingChanges[pendingKey];
    
    if (pendingValue === undefined) return;
    
    setIsSaving(true);
    
    // Update local state
    const updatedData = { ...formData };
    
    // Get the existing field to preserve its structure
    let existingField;
    if (formData.personalDetails || formData.businessDetails || formData.operationDetails) {
      switch (currentField.step) {
        case 1:
          existingField = formData.personalDetails?.[currentField.fieldName];
          break;
        case 2:
          existingField = formData.businessDetails?.[currentField.fieldName];
          break;
        case 3:
          existingField = formData.operationDetails?.[currentField.fieldName];
          break;
        default:
          // For steps 4 and 5, get from steps array
          const step = formData.steps?.find(s => s.step === currentField.step);
          existingField = step?.fields?.[currentField.fieldName];
      }
    } else {
      // Old structure fallback
      const step = formData.steps?.find(s => s.step === currentField.step);
      existingField = step?.fields?.[currentField.fieldName];
    }
    
    // Create updated field preserving structure if it exists
    let updatedField;
    if (isValidFieldStructure(existingField)) {
      // Preserve the full StandardFieldStructure and just update the value
      updatedField = {
        ...existingField,
        value: pendingValue,
        dataSource: 'form_input' as const,
        metadata: {
          ...existingField.metadata,
          lastModified: {
            timestamp: new Date().toISOString(),
            modifiedBy: 'user',
            changeReason: 'Manual edit' as const
          }
        }
      };
    } else if (existingField && typeof existingField === 'object' && 'value' in existingField) {
      // Partial structure - preserve what we have
      updatedField = {
        ...existingField,
        value: pendingValue,
        dataSource: 'form_input',
        lastModified: new Date().toISOString()
      };
    } else {
      // No existing structure - just save the value
      updatedField = pendingValue;
    }
    
    // Update the field in the appropriate location
    if (updatedData.personalDetails || updatedData.businessDetails || updatedData.operationDetails) {
      switch (currentField.step) {
        case 1:
          if (!updatedData.personalDetails) updatedData.personalDetails = {};
          updatedData.personalDetails[currentField.fieldName] = updatedField;
          break;
        case 2:
          if (!updatedData.businessDetails) updatedData.businessDetails = {};
          updatedData.businessDetails[currentField.fieldName] = updatedField;
          break;
        case 3:
          if (!updatedData.operationDetails) updatedData.operationDetails = {};
          updatedData.operationDetails[currentField.fieldName] = updatedField;
          break;
        default:
          // For steps 4 and 5, update in steps array
          const stepIndex = updatedData.steps.findIndex(s => s.step === currentField.step);
          if (stepIndex >= 0) {
            updatedData.steps[stepIndex].fields[currentField.fieldName] = updatedField;
          }
      }
    } else {
      // Old structure fallback
      const stepIndex = updatedData.steps.findIndex(s => s.step === currentField.step);
      if (stepIndex >= 0) {
        updatedData.steps[stepIndex].fields[currentField.fieldName] = updatedField;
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

  // Helper function to get AI evidence for a field
  const getAIEvidence = (fieldName: string): Array<{ quote: string; speaker?: string; timestamp?: string }> => {
    // This would connect to real transcript evidence
    // For now, return sample data based on field type
    const sampleEvidence: Record<string, Array<{ quote: string; speaker?: string; timestamp?: string }>> = {
      passions: [
        { quote: "I'm really passionate about sustainable technology and helping businesses reduce their carbon footprint", speaker: "Participant", timestamp: "00:05:45" },
        { quote: "I also love mentoring young entrepreneurs", speaker: "Participant", timestamp: "00:06:10" }
      ],
      currentChallenges: [
        { quote: "Our biggest challenge is managing the rapid growth we've experienced", speaker: "Participant", timestamp: "00:12:30" },
        { quote: "We're struggling to keep up with customer demand", speaker: "Participant", timestamp: "00:13:15" }
      ],
      personality: [
        { quote: "I tend to be very detail-oriented and analytical in my approach", speaker: "Participant", timestamp: "00:03:20" }
      ]
    };
    
    return sampleEvidence[fieldName] || [];
  };
  
  // Helper function to determine the data source and generate appropriate analysis data
  const getFieldAnalysisData = (fieldName: string, fieldLabel: string) => {
    // Get the current step's field data
    const currentStep = currentField?.step || 1;
    
    // Determine the section name based on the step number
    let sectionName: 'personalDetails' | 'businessDetails' | 'operationDetails' | 'coreRoleObjectives' | 'keyTasks';
    switch (currentStep) {
      case 1:
        sectionName = 'personalDetails';
        break;
      case 2:
        sectionName = 'businessDetails';
        break;
      case 3:
        sectionName = 'operationDetails';
        break;
      case 4:
        sectionName = 'coreRoleObjectives';
        break;
      case 5:
        sectionName = 'keyTasks';
        break;
      default:
        sectionName = 'personalDetails';
    }
    
    // Convert camelCase fieldName to Title Case for backend data lookup
    const apiFieldName = getApiFieldName(fieldName, sectionName);
    
    // Get field data from the correct detail object based on step
    let field;
    if (formData) {
      // Check if we have the new structure with separate detail objects
      if (formData.personalDetails || formData.businessDetails || formData.operationDetails) {
        switch (currentStep) {
          case 1:
            field = formData.personalDetails?.[apiFieldName];
            break;
          case 2:
            field = formData.businessDetails?.[apiFieldName];
            break;
          case 3:
            field = formData.operationDetails?.[apiFieldName];
            break;
          default:
            // For steps 4 and 5, try to find in steps array
            const step = formData.steps?.find(s => s.step === currentStep);
            field = step?.fields?.[apiFieldName];
        }
      } else {
        // Fallback to old structure for backward compatibility
        const step = formData.steps?.find(s => s.step === currentStep);
        field = step?.fields?.[apiFieldName];
      }
    }
    
    // Check for pending changes
    const pendingKey = `${currentStep}-${fieldName}`;
    const hasPendingChanges = pendingChanges[pendingKey] !== undefined;
    
    // If user has edited this field, show manual data source with change info
    if (hasPendingChanges) {
      const previousValue = isValidFieldStructure(field) ? field.value : field;
      const newValue = pendingChanges[pendingKey];
      
      return {
        sourceStatus: {
          source: 'Manual Edit',
          status: 'User Modified',
          confidence: 100
        },
        analysisPrompt: {
          prompt: `User manually edited this field.`,
          variables: {
            fieldName: fieldName,
            changeType: 'Manual Edit',
            timestamp: new Date().toISOString()
          }
        },
        sourceEvidence: [
          {
            quote: previousValue !== undefined && previousValue !== null
              ? `Changed from: "${previousValue}" to: "${newValue}"`
              : `New value entered: "${newValue}"`,
            speaker: 'User',
            timestamp: new Date().toISOString()
          }
        ],
        aiModelDetails: {
          model: 'N/A - Manual Entry',
          provider: 'User Input',
          temperature: 0,
          timestamp: new Date().toISOString()
        }
      };
    }
    
    // Check if field has StandardFieldStructure with metadata
    if (isValidFieldStructure(field)) {
      const standardField = field as StandardFieldStructure;
      const metadata = standardField.metadata || {};
      
      // Determine the actual data source
      let sourceType = 'Unknown';
      let status = 'Unknown';
      let confidence = standardField.confidence || 0;
      
      if (standardField.dataSource === 'ai_analysis') {
        sourceType = 'AI Analysis';
        status = standardField.value ? 'Extracted' : 'No Data Found';
        
        // Build source evidence from metadata
        const sourceEvidence = metadata.sourceQuotes?.map(quote => ({
          quote: quote.quote,
          speaker: quote.speaker || 'Unknown',
          timestamp: quote.timestamp || '',
          confidence: quote.confidence,
          reason: quote.reason
        })) || [];
        
        // Don't add placeholder if we have actual sourceQuotes
        // Only show a message if truly no evidence was found
        if (sourceEvidence.length === 0 && !standardField.value && !metadata.sourceQuotes) {
          // Leave empty - no misleading placeholders
        }
        
        return {
          sourceStatus: {
            source: sourceType,
            status: status,
            confidence: confidence
          },
          analysisPrompt: {
            prompt: fetchedPrompt || metadata.analysisPrompt || `Extract ${fieldLabel} from the transcript.`,
            variables: {
              fieldName: fieldName,
              model: metadata.aiModel || 'Unknown',
              provider: metadata.aiProvider || 'Unknown'
            }
          },
          sourceEvidence: sourceEvidence,
          aiModelDetails: {
            model: metadata.aiModel || 'Unknown Model',
            provider: metadata.aiProvider || 'Unknown Provider',
            temperature: 0.3,
            timestamp: metadata.analysisTimestamp || standardField.lastModified || ''
          }
        };
        
      } else if (standardField.dataSource === 'ghl_crm') {
        sourceType = 'GoHighLevel CRM';
        status = 'Synced';
        confidence = 100;
        
        const ghlData = metadata.ghlData;
        
        return {
          sourceStatus: {
            source: sourceType,
            status: status,
            confidence: confidence
          },
          analysisPrompt: {
            prompt: `Data imported from GoHighLevel CRM.`,
            variables: {
              fieldName: fieldName,
              contactId: ghlData?.contactId || 'Unknown',
              fieldId: ghlData?.fieldId || fieldName,
              syncedAt: ghlData?.syncedAt || metadata.lastModified?.timestamp || ''
            }
          },
          sourceEvidence: metadata.sourceQuotes?.map(quote => ({
            quote: quote.quote,
            speaker: quote.speaker || 'GoHighLevel CRM',
            timestamp: quote.timestamp || ghlData?.syncedAt || metadata.lastModified?.timestamp || '',
            confidence: quote.confidence,
            reason: quote.reason
          })) || [],
          aiModelDetails: {
            model: 'N/A - CRM Integration',
            provider: 'GoHighLevel',
            temperature: 0,
            timestamp: ghlData?.syncedAt || metadata.lastModified?.timestamp || ''
          }
        };
        
      } else if (standardField.dataSource === 'sales_analysis') {
        sourceType = 'Sales Analysis';
        status = standardField.value ? 'Extracted' : 'No Data Found';
        confidence = standardField.confidence || 85;
        
        // Build source evidence from metadata
        const sourceEvidence = metadata.sourceQuotes?.map(quote => ({
          quote: typeof quote === 'string' ? quote : quote.quote,
          speaker: quote.speaker || 'Participant',
          timestamp: quote.timestamp || '',
          confidence: quote.confidence || confidence,
          reason: quote.reason || 'Sales analysis extraction'
        })) || [];
        
        // If we have metadata.evidence (from our API), use that too
        if (metadata.evidence && Array.isArray(metadata.evidence)) {
          metadata.evidence.forEach(e => {
            sourceEvidence.push({
              quote: typeof e === 'string' ? e : e.quote || e,
              speaker: e.speaker || 'Participant',
              timestamp: e.timestamp || '',
              confidence: metadata.confidence || confidence,
              reason: 'Sales analysis extraction'
            });
          });
        }
        
        return {
          sourceStatus: {
            source: sourceType,
            status: status,
            confidence: confidence
          },
          analysisPrompt: {
            prompt: fetchedPrompt || metadata.analysisPrompt || `Extracted ${fieldLabel} from sales analysis.`,
            variables: {
              fieldName: fieldName,
              model: metadata.aiModel || metadata.analysisDetails?.model || 'Sales Analysis Model',
              provider: metadata.aiProvider || metadata.analysisDetails?.provider || 'Internal',
              analysisTimestamp: metadata.analysisTimestamp || metadata.analysisDetails?.timestamp || ''
            }
          },
          sourceEvidence: sourceEvidence,
          aiModelDetails: {
            model: metadata.aiModel || metadata.analysisDetails?.model || 'Sales Analysis',
            provider: metadata.aiProvider || metadata.analysisDetails?.provider || 'Internal System',
            temperature: 0.3,
            timestamp: metadata.analysisTimestamp || metadata.analysisDetails?.timestamp || standardField.lastModified || ''
          }
        };
        
      } else if (standardField.dataSource === 'form_input') {
        sourceType = 'Form Input';
        status = 'User Entered';
        confidence = 100;
        
        return {
          sourceStatus: {
            source: sourceType,
            status: status,
            confidence: confidence
          },
          analysisPrompt: {
            prompt: `Field value entered through form input.`,
            variables: {
              fieldName: fieldName,
              modifiedBy: metadata.lastModified?.modifiedBy || 'User',
              changeReason: metadata.lastModified?.changeReason || 'Manual entry'
            }
          },
          sourceEvidence: metadata.sourceQuotes?.map(quote => ({
            quote: quote.quote,
            speaker: quote.speaker || metadata.lastModified?.modifiedBy || 'User',
            timestamp: quote.timestamp || metadata.lastModified?.timestamp || '',
            confidence: quote.confidence,
            reason: quote.reason
          })) || [],
          aiModelDetails: {
            model: 'N/A - Manual Entry',
            provider: 'User Input',
            temperature: 0,
            timestamp: metadata.lastModified?.timestamp || ''
          }
        };
        
      } else if (standardField.dataSource === 'imported' || standardField.dataSource === 'prefilled') {
        sourceType = standardField.dataSource === 'imported' ? 'Imported Data' : 'Prefilled Data';
        status = 'Loaded';
        confidence = standardField.confidence || 100;
        
        return {
          sourceStatus: {
            source: sourceType,
            status: status,
            confidence: confidence
          },
          analysisPrompt: {
            prompt: `Data ${standardField.dataSource} from external source.`,
            variables: {
              fieldName: fieldName,
              dataSource: standardField.dataSource,
              summary: standardField.summary || ''
            }
          },
          sourceEvidence: [
            {
              quote: standardField.summary || `Value: "${standardField.value || 'Empty'}"`,
              speaker: 'System',
              timestamp: metadata.lastModified?.timestamp || ''
            }
          ],
          aiModelDetails: {
            model: 'N/A - Data Import',
            provider: 'System',
            temperature: 0,
            timestamp: metadata.lastModified?.timestamp || ''
          }
        };
      }
    }
    
    // Fallback for non-StandardFieldStructure fields or unknown data sources
    const fieldValue = field;
    
    return {
      sourceStatus: {
        source: 'Direct Input',
        status: 'Stored',
        confidence: 100
      },
      analysisPrompt: {
        prompt: `This field was stored directly. No analysis prompt available.`,
        variables: {
          fieldName: fieldName,
          fieldType: currentField?.type || 'Unknown'
        }
      },
      sourceEvidence: [],
      aiModelDetails: {
        model: 'N/A',
        provider: 'Direct Storage',
        temperature: 0,
        timestamp: new Date().toISOString()
      }
    };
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
      case 'number':
        return (
          <Input
            type={currentField.type}
            value={value || ''}
            onChange={(e) => handleFieldChange(e.target.value)}
            placeholder={currentField.placeholder}
            className="text-base sm:text-lg"
            required={currentField.required}
            min={currentField.validation?.min}
            max={currentField.validation?.max}
            pattern={currentField.validation?.pattern}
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
            <SelectTrigger className="text-base sm:text-lg" data-testid={`input-${currentField.fieldName}`}>
              <SelectValue placeholder={currentField.placeholder || "Select an option..."} />
            </SelectTrigger>
            <SelectContent>
              {currentField.options?.map((option) => {
                if (typeof option === 'string') {
                  return (
                    <SelectItem key={option} value={option}>
                      {option.charAt(0).toUpperCase() + option.slice(1)}
                    </SelectItem>
                  );
                } else if ('value' in option && 'label' in option) {
                  // It's a SelectOption
                  const selectOpt = option as SelectOption;
                  return (
                    <SelectItem key={selectOpt.value} value={selectOpt.value}>
                      {selectOpt.label}
                    </SelectItem>
                  );
                } else {
                  // It's a CategoryOption - shouldn't happen in select, but handle gracefully
                  return null;
                }
              })}
            </SelectContent>
          </Select>
        );
      
      case 'multi-select-searchable':
        const searchableValues = Array.isArray(value) ? value : value ? [value] : [];
        
        // Handle both flat array and categorized structure
        let searchableOptions: SelectOption[] = [];
        
        if (Array.isArray(currentField.options)) {
          // Type guard to check if it's a CategoryOption
          const isCategoryOption = (opt: any): opt is CategoryOption => {
            return typeof opt === 'object' && 'category' in opt && 'items' in opt;
          };
          
          // Check if it's a categorized structure (array of category objects)
          const firstOption = currentField.options[0];
          if (firstOption && isCategoryOption(firstOption)) {
            // Flatten categorized structure
            searchableOptions = (currentField.options as CategoryOption[]).flatMap((categoryGroup) => 
              categoryGroup.items.map((item) => ({
                value: item.value,
                label: item.label,
                description: item.description,
                category: categoryGroup.category,
                badge: item.badge,
                recommended: item.recommended
              }))
            );
          } else {
            // Handle flat array structure (strings or SelectOption objects)
            searchableOptions = currentField.options.map((opt) => {
              if (typeof opt === 'string') {
                return {
                  value: opt,
                  label: opt.charAt(0).toUpperCase() + opt.slice(1)
                };
              } else {
                // It's already a SelectOption
                const selectOpt = opt as SelectOption;
                return {
                  value: selectOpt.value,
                  label: selectOpt.label,
                  description: selectOpt.description,
                  category: selectOpt.category,
                  badge: selectOpt.badge,
                  recommended: selectOpt.recommended
                };
              }
            });
          }
        }
        
        // Determine item label based on field
        const itemLabel = currentField.fieldName === 'softwareToolsUsed' ? 'tool' :
                         currentField.fieldName === 'primaryClientTypes' ? 'client type' :
                         'item';
        
        return (
          <SearchableMultiSelect
            options={searchableOptions}
            value={searchableValues}
            onChange={handleFieldChange}
            placeholder={currentField.placeholder || "Search and select..."}
            searchPlaceholder={currentField.searchPlaceholder || "Search options..."}
            className="text-base sm:text-lg"
            itemLabel={itemLabel}
          />
        );
      
      case 'multi-select':
        const selectedValues = Array.isArray(value) ? value : value ? [value] : [];
        return (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {currentField.options?.map((option: string | {label: string; value: string}) => {
                const optionValue = typeof option === 'string' ? option : option.value;
                const optionLabel = typeof option === 'string' 
                  ? option.charAt(0).toUpperCase() + option.slice(1)
                  : option.label;
                const isChecked = selectedValues.includes(optionValue);
                
                return (
                  <label 
                    key={optionValue} 
                    className="flex items-start space-x-2 cursor-pointer hover:bg-gray-50 p-2 rounded"
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={(e) => {
                        let newValues: string[];
                        if (e.target.checked) {
                          newValues = [...selectedValues, optionValue];
                        } else {
                          newValues = selectedValues.filter(v => v !== optionValue);
                        }
                        handleFieldChange(newValues);
                      }}
                      className="mt-1"
                      data-testid={`checkbox-${currentField.fieldName}-${optionValue}`}
                    />
                    <span className="text-sm sm:text-base">{optionLabel}</span>
                  </label>
                );
              })}
            </div>
            {selectedValues.length > 0 && (
              <div className="text-sm text-muted-foreground">
                {selectedValues.length} selected
              </div>
            )}
          </div>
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

  // Show loading state if either query is loading
  if (isLoadingFields || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-3">
          <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-500" />
          <p className="text-muted-foreground">
            {isLoadingFields ? 'Loading form configuration...' : 'Loading analysis data...'}
          </p>
        </div>
      </div>
    );
  }

  // Show error state if either query has an error
  if (fieldError || error) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <Alert variant="destructive" className="max-w-md">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            {fieldError ? `Failed to load form configuration: ${(fieldError as any)?.message || 'Unknown error'}` : `Failed to load analysis: ${(error as any)?.message || 'Unknown error'}`}
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  // Check if we have field definitions
  if (!fieldDefinitions || fieldDefinitions.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <Alert className="max-w-md">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            No field definitions available. Please contact support.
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
                Meeting {analysis?.meetingId}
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
                    <div className="flex items-center gap-3 mb-2">
                      <h2 className="text-xl sm:text-2xl md:text-3xl font-semibold">
                        {currentField?.label}
                      </h2>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="p-2 hover:bg-yellow-50 dark:hover:bg-yellow-900/20"
                        onClick={() => {
                          setSelectedAnalysisField(currentField?.fieldName || null);
                          setAnalysisModalOpen(true);
                        }}
                        data-testid={`button-brain-${currentField?.fieldName}`}
                      >
                        <Brain className="w-5 h-5 text-yellow-600" />
                      </Button>
                    </div>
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
      
      {/* Field Analysis Modal */}
      {selectedAnalysisField && currentField && (
        <FieldAnalysisModal
          fieldName={selectedAnalysisField}
          fieldLabel={currentField.label}
          isOpen={analysisModalOpen}
          onClose={() => {
            setAnalysisModalOpen(false);
            setSelectedAnalysisField(null);
          }}
          analysisData={getFieldAnalysisData(currentField.fieldName, currentField.label)}
        />
      )}
    </div>
  );
}