import { useState, useEffect } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { TierOneGateway } from './tier-one-gateway';
import { AISuggestionCard, AISuggestionsGrid, type AISuggestion } from './ai-suggestion-card';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Loader2, Brain, Sparkles, CheckCircle, ArrowLeft, Edit3, Save, X } from 'lucide-react';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';

interface TwoTierFormSystemProps {
  meetingId: number;
  meetingTitle?: string;
  onComplete: (formData: any) => void;
  initialData?: any;
}

interface TierOneData {
  fullName: string;
  email: string;
  mobile: string;
  website?: string;
  industry: string;
}

interface IndustryDetection {
  suggested: string;
  confidence: number;
  alternatives: string[];
  reasoning: string;
}

interface SmartExtractionResult {
  highConfidenceFields: AISuggestion[];
  mediumConfidenceFields: AISuggestion[];
  lowConfidenceFields: AISuggestion[];
  extractionSummary: {
    totalFields: number;
    autoFilled: number;
    suggested: number;
    manual: number;
  };
}

export function TwoTierFormSystem({ 
  meetingId, 
  meetingTitle, 
  onComplete, 
  initialData 
}: TwoTierFormSystemProps) {
  // State management
  const [currentTier, setCurrentTier] = useState<1 | 2>(1);
  const [tierOneData, setTierOneData] = useState<TierOneData | null>(null);
  const [industryDetection, setIndustryDetection] = useState<IndustryDetection | undefined>(undefined);
  const [isProcessingAI, setIsProcessingAI] = useState(false);
  const [processingProgress, setProcessingProgress] = useState(0);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [appliedSuggestions, setAppliedSuggestions] = useState<string[]>([]);
  const [editingField, setEditingField] = useState<string | null>(null);
  const [editValue, setEditValue] = useState<string>('');
  
  const { toast } = useToast();

  // Helper to safely get AI suggestions data
  const getAIData = () => {
    return (smartFieldsData as any)?.data || smartFieldsMutation.data?.data || null;
  };

  // Handle field editing
  const handleStartEdit = (field: string, currentValue: string) => {
    setEditingField(field);
    setEditValue(currentValue);
  };

  const handleSaveEdit = (field: string) => {
    setFormData(prev => ({ ...prev, [field]: editValue }));
    setEditingField(null);
    setEditValue('');
    toast({
      title: "Field Updated",
      description: "Your changes have been saved.",
    });
  };

  const handleCancelEdit = () => {
    setEditingField(null);
    setEditValue('');
  };

  // Industry detection mutation
  const industryDetectionMutation = useMutation({
    mutationFn: async (data: { contactName?: string; meetingTitle?: string }) => {
      return await apiRequest(`/api/industry-detection/detect/${meetingId}`, {
        method: 'POST',
        data
      });
    },
    onSuccess: (response: any) => {
      if (response?.data) {
        setIndustryDetection(response.data);
      }
    },
    onError: (error) => {
      console.error('Industry detection failed:', error);
      toast({
        title: "Industry Detection Failed",
        description: "We'll help you select your industry manually.",
        variant: "default"
      });
    }
  });

  // Smart field extraction mutation  
  const smartFieldsMutation = useMutation({
    mutationFn: async (data: { contactData: any; meetingTitle?: string }) => {
      return await apiRequest(`/api/smart-fields/extract/${meetingId}`, {
        method: 'POST',
        data
      });
    },
    onSuccess: (response: any) => {
      if (response?.data) {
        const result = response.data as SmartExtractionResult;
        
        // Auto-apply high confidence fields
        const autoAppliedFields: Record<string, any> = {};
        const newAppliedFields: string[] = [];
        
        result.highConfidenceFields.forEach(suggestion => {
          autoAppliedFields[suggestion.field] = suggestion.value;
          newAppliedFields.push(suggestion.field);
        });
        
        setFormData(prev => ({ ...prev, ...autoAppliedFields }));
        setAppliedSuggestions(prev => [...prev, ...newAppliedFields]);
        
        // Complete the processing with progress bar reaching 100%
        setProcessingProgress(100);
        setTimeout(() => {
          setIsProcessingAI(false);
          console.log('AI Processing completed, data available:', !!response?.data);
        }, 800);
        
        toast({
          title: "AI Analysis Complete!",
          description: `${result.extractionSummary.autoFilled} fields auto-filled, ${result.extractionSummary.suggested} suggestions ready for review.`,
        });
      } else {
        setIsProcessingAI(false);
      }
    },
    onError: (error) => {
      console.error('Smart fields extraction failed:', error);
      setIsProcessingAI(false);
      toast({
        title: "AI Analysis Failed",
        description: "You can still complete the form manually.",
        variant: "destructive"
      });
    }
  });

  // Get smart fields data after extraction
  const { data: smartFieldsData } = useQuery({
    queryKey: [`/api/smart-fields/extract/${meetingId}`, tierOneData],
    enabled: !!tierOneData && currentTier === 2 && !isProcessingAI,
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  });

  // Auto-detect industry when component mounts
  useEffect(() => {
    if (meetingId && !industryDetection && !industryDetectionMutation.isPending) {
      industryDetectionMutation.mutate({
        contactName: initialData?.fullName,
        meetingTitle: meetingTitle
      });
    }
  }, [meetingId, industryDetection, industryDetectionMutation, initialData?.fullName, meetingTitle]);

  // Handle Tier 1 completion
  const handleTierOneComplete = (data: TierOneData) => {
    setTierOneData(data);
    setFormData(prev => ({ ...prev, ...data }));
    setCurrentTier(2);
    setIsProcessingAI(true);
    setProcessingProgress(0);

    // Start AI processing with progress simulation
    const progressInterval = setInterval(() => {
      setProcessingProgress(prev => {
        if (prev >= 90) {
          clearInterval(progressInterval);
          return 90;
        }
        return prev + Math.random() * 10;
      });
    }, 500);

    // Trigger smart fields extraction
    smartFieldsMutation.mutate({
      contactData: data,
      meetingTitle: meetingTitle
    });
  };

  // Handle AI suggestion application
  const handleApplySuggestion = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (!appliedSuggestions.includes(field)) {
      setAppliedSuggestions(prev => [...prev, field]);
    }
    
    toast({
      title: "Applied!",
      description: `${field} has been updated with AI suggestion.`,
    });
  };

  // Handle suggestion editing
  const handleEditSuggestion = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (!appliedSuggestions.includes(field)) {
      setAppliedSuggestions(prev => [...prev, field]);
    }
    
    toast({
      title: "Updated!",
      description: `${field} has been updated with your changes.`,
    });
  };

  // Handle suggestion skipping
  const handleSkipSuggestion = (field: string) => {
    setAppliedSuggestions(prev => prev.filter(f => f !== field));
    
    toast({
      title: "Skipped",
      description: "You can manually fill this field later if needed.",
    });
  };

  // Complete the form
  const handleCompleteForm = () => {
    const completeData = {
      ...formData,
      ...tierOneData,
      appliedSuggestions,
      extractionSummary: getAIData()?.extractionSummary
    };
    
    onComplete(completeData);
  };

  // Calculate completion progress
  const completionProgress = () => {
    if (currentTier === 1) return 25;
    
    const totalPossibleFields = getAIData()?.extractionSummary?.totalFields || 8;
    const completedFields = appliedSuggestions.length;
    return Math.min(95, 25 + ((completedFields / totalPossibleFields) * 75));
  };

  if (currentTier === 1) {
    return (
      <div className="w-full max-w-4xl mx-auto p-4">
        {/* Progress Header - Mobile Optimized */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <h1 className="text-xl md:text-2xl font-bold text-gray-900">
              Smart Contact Setup
            </h1>
            <Badge variant="outline" className="bg-blue-50 text-blue-700">
              Step 1 of 2
            </Badge>
          </div>
          <Progress value={25} className="h-2" />
          <p className="text-sm text-gray-600 mt-2">
            Quick setup with AI assistance
          </p>
        </div>

        {/* Tier One Gateway */}
        <TierOneGateway
          onContinue={handleTierOneComplete}
          initialData={initialData}
          industryDetection={industryDetection}
          isDetectingIndustry={industryDetectionMutation.isPending}
        />
      </div>
    );
  }

  return (
    <div className="w-full max-w-6xl mx-auto p-4">
      {/* Progress Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <h1 className="text-xl md:text-2xl font-bold text-gray-900">
            AI-Powered Profile Builder
          </h1>
          <Badge variant="outline" className="bg-purple-50 text-purple-700">
            Step 2 of 2
          </Badge>
        </div>
        <Progress value={completionProgress()} className="h-2" />
        <div className="flex items-center justify-between text-sm text-gray-600 mt-2">
          <span>{appliedSuggestions.length} fields completed</span>
          <span>{Math.round(completionProgress())}% complete</span>
        </div>
      </div>

      {/* AI Processing State */}
      {isProcessingAI && (
        <Card className="mb-6 border-purple-200 bg-gradient-to-r from-purple-50 to-blue-50">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="relative">
                <Brain className="h-8 w-8 text-purple-600 animate-pulse" />
                <Sparkles className="h-4 w-4 text-blue-500 absolute -top-1 -right-1 animate-bounce" />
              </div>
              <div>
                <CardTitle className="text-lg">Building Your Business Profile</CardTitle>
                <p className="text-sm text-gray-600">
                  Advanced AI is analyzing your meeting conversation...
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Progress value={processingProgress} className="h-3 mb-2" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-500" />
                <span>Found your business type</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-500" />
                <span>Detected current challenges</span>
              </div>
              <div className="flex items-center gap-2">
                {processingProgress > 70 ? (
                  <CheckCircle className="h-4 w-4 text-green-500" />
                ) : (
                  <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
                )}
                <span>Extracting business insights</span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Smart Fields Results */}
      {(!isProcessingAI && getAIData()) && (
        <>
          {/* Editable Fields Section */}
          {(getAIData()?.highConfidenceFields?.length > 0) && (
            <Card className="mb-6 border-blue-200 bg-blue-50/30">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Edit3 className="h-5 w-5 text-blue-600" />
                    <CardTitle className="text-lg text-blue-800">
                      Review & Edit Fields ({getAIData()?.highConfidenceFields?.length || 0} fields)
                    </CardTitle>
                  </div>
                  <Badge variant="outline" className="bg-blue-100 text-blue-700 text-xs">
                    Click to edit
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {(getAIData()?.highConfidenceFields || []).map((field: AISuggestion) => {
                    const currentValue = formData[field.field] || field.value;
                    const isEditing = editingField === field.field;
                    const isLongText = currentValue.length > 100;
                    
                    return (
                      <div key={field.field} className="bg-white rounded-lg p-4 border border-blue-200">
                        <div className="flex items-center justify-between mb-2">
                          <Label className="font-medium text-sm text-gray-900">{field.label}</Label>
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="bg-green-100 text-green-700 text-xs">
                              {field.confidence}% AI
                            </Badge>
                            {!isEditing && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleStartEdit(field.field, currentValue)}
                                className="h-7 px-2 text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                              >
                                <Edit3 className="h-3 w-3 mr-1" />
                                Edit
                              </Button>
                            )}
                          </div>
                        </div>
                        
                        {isEditing ? (
                          <div className="space-y-3">
                            {isLongText ? (
                              <Textarea
                                value={editValue}
                                onChange={(e) => setEditValue(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Escape') handleCancelEdit();
                                  if (e.key === 'Enter' && e.ctrlKey) handleSaveEdit(field.field);
                                }}
                                className="min-h-[100px] text-sm"
                                placeholder={`Enter ${field.label.toLowerCase()}...`}
                                autoFocus
                              />
                            ) : (
                              <Input
                                value={editValue}
                                onChange={(e) => setEditValue(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Escape') handleCancelEdit();
                                  if (e.key === 'Enter') handleSaveEdit(field.field);
                                }}
                                className="text-sm"
                                placeholder={`Enter ${field.label.toLowerCase()}...`}
                                autoFocus
                              />
                            )}
                            <div className="flex gap-2 items-center">
                              <Button
                                size="sm"
                                onClick={() => handleSaveEdit(field.field)}
                                className="bg-green-600 hover:bg-green-700 text-white h-8"
                              >
                                <Save className="h-3 w-3 mr-1" />
                                Save
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={handleCancelEdit}
                                className="h-8"
                              >
                                <X className="h-3 w-3 mr-1" />
                                Cancel
                              </Button>
                              <span className="text-xs text-gray-500 ml-2">
                                {isLongText ? 'Ctrl+Enter to save, Esc to cancel' : 'Enter to save, Esc to cancel'}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div className="text-sm text-gray-700 bg-gray-50 rounded p-3 border">
                            {currentValue}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {/* AI Suggestions Grid */}
          {(getAIData()?.mediumConfidenceFields?.length > 0) && (
            <AISuggestionsGrid
              suggestions={getAIData()?.mediumConfidenceFields || []}
              onApply={handleApplySuggestion}
              onEdit={handleEditSuggestion}
              onSkip={handleSkipSuggestion}
              className="mb-6"
            />
          )}

          {/* Completion Actions */}
          <Card className="bg-gradient-to-r from-blue-50 to-purple-50">
            <CardContent className="p-6">
              <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-1">
                    Ready to Continue?
                  </h3>
                  <p className="text-sm text-gray-600">
                    {appliedSuggestions.length} fields completed • 
                    {getAIData()?.extractionSummary?.manual || 0} remaining manual fields
                  </p>
                </div>
                
                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    onClick={() => setCurrentTier(1)}
                    className="min-w-[120px]"
                  >
                    <ArrowLeft className="h-4 w-4 mr-2" />
                    Back to Step 1
                  </Button>
                  
                  <Button
                    onClick={handleCompleteForm}
                    className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white min-w-[140px]"
                    size="lg"
                  >
                    <CheckCircle className="h-4 w-4 mr-2" />
                    Complete Setup
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}