// Step 4: Role Objectives component for 6-step shared analysis workflow
import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Loader2, Sparkles, Plus, X, Target, CheckSquare, Clock, Globe } from 'lucide-react';
import { FormFieldWithAI, RoleObjectivesAnalysisField } from '@/components/ui/form-field-with-ai';
import { AIFieldIndicator } from '@/components/ui/ai-field-indicator';
import { roleObjectivesSchema, RoleObjectives } from '../../../../shared/types/sharedAnalysisWorkflow';
import { ObjectivesChatSidebar, ObjectivesChatToggle } from '@/components/chat/ObjectivesChatSidebar';
import { cn } from '@/lib/utils';
import { Step4Logger } from '@/utils/debugLogger';

interface StepRoleObjectivesProps {
  shareToken: string;
  meetingId?: number;
  initialData?: Partial<RoleObjectives>;
  onDataChange: (data: Partial<RoleObjectives>) => void;
  onNext: () => void;
  onBack: () => void;
  onAiAnalyze?: () => void;
  isLoading?: boolean;
  aiSuggestions?: Partial<RoleObjectives>;
  // Context from previous workflow steps for AI chat
  workflowContext?: {
    personalProfile?: any;
    businessCore?: any; 
    operationalInsights?: any;
    transcript?: string;
  };
}

export function StepRoleObjectives({
  shareToken,
  meetingId,
  initialData,
  onDataChange,
  onNext,
  onBack,
  onAiAnalyze,
  isLoading = false,
  aiSuggestions,
  workflowContext
}: StepRoleObjectivesProps) {
  Step4Logger.log('COMPONENT_INIT', {
    shareToken,
    meetingId,
    hasInitialData: !!initialData,
    initialObjectivesCount: initialData?.coreObjectives?.length || 0,
    hasWorkflowContext: !!workflowContext,
    isLoading
  });

  const [coreObjectives, setCoreObjectives] = useState<any[]>(() => {
    const objectives = initialData?.coreObjectives || [];
    Step4Logger.log('INITIAL_STATE_SET', {
      objectivesCount: objectives.length,
      objectives: objectives.slice(0, 3) // Log first 3 for debugging
    });
    return objectives;
  });
  
  // AI Chat Sidebar state
  const [isChatOpen, setIsChatOpen] = useState(true);
  // Always show chat - context will be built from database if not passed
  const hasContext = true; // Always available since we can fetch context from submission data

  const form = useForm<RoleObjectives>({
    resolver: zodResolver(roleObjectivesSchema),
    defaultValues: {
      coreObjectives: initialData?.coreObjectives || [],
    },
  });

  // Watch for form changes and auto-save
  useEffect(() => {
    const formData = {
      coreObjectives,
    };
    
    Step4Logger.log('AUTO_SAVE_TRIGGERED', {
      objectivesCount: coreObjectives.length,
      formData,
      trigger: 'coreObjectives_change'
    });
    
    const validData = roleObjectivesSchema.partial().safeParse(formData);
    Step4Logger.logValidation(formData, validData);
    
    if (validData.success) {
      Step4Logger.log('AUTO_SAVE_SUCCESS', {
        validatedData: validData.data
      });
      onDataChange(validData.data);
    } else {
      Step4Logger.log('AUTO_SAVE_VALIDATION_FAILED', {
        formData,
        errors: validData.error?.errors
      }, validData.error);
    }
  }, [coreObjectives, onDataChange]);

  // Apply AI suggestions when available
  useEffect(() => {
    if (aiSuggestions) {
      Step4Logger.log('AI_SUGGESTIONS_RECEIVED', {
        hasCoreObjectives: !!aiSuggestions.coreObjectives,
        objectivesCount: aiSuggestions.coreObjectives?.length || 0,
        suggestionsKeys: Object.keys(aiSuggestions)
      });

      if (aiSuggestions.coreObjectives) {
        const previousObjectives = coreObjectives;
        setCoreObjectives(aiSuggestions.coreObjectives);
        Step4Logger.logStateChange(
          { coreObjectives: previousObjectives },
          { coreObjectives: aiSuggestions.coreObjectives },
          'AI_SUGGESTIONS_APPLIED'
        );
      }
    }
  }, [aiSuggestions, coreObjectives]);

  // Handle enhanced metadata from new service
  const [enhancedObjectives, setEnhancedObjectives] = useState<any[]>([]);
  const [analysisMetadata, setAnalysisMetadata] = useState<any>(null);

  // Check for enhanced objectives in the step data metadata
  useEffect(() => {
    // First check if metadata is passed through step data
    const checkStepDataForEnhanced = async () => {
      try {
        Step4Logger.logApiCall('GET', `/api/shared-workflow/${shareToken}/step/4/data`, null);
        
        const response = await fetch(`/api/shared-workflow/${shareToken}/step/4/data`);
        
        Step4Logger.logApiCall('GET', `/api/shared-workflow/${shareToken}/step/4/data`, null, {
          status: response.status,
          statusText: response.statusText,
          ok: response.ok
        });

        if (response.ok) {
          const stepData = await response.json();
          Step4Logger.log('ENHANCED_STEP_DATA_FETCHED', {
            hasMetadata: !!stepData.metadata,
            hasEnhancedObjectives: !!stepData.metadata?.enhancedObjectives,
            hasRawObjectives: !!stepData.metadata?.rawObjectives,
            metadataKeys: stepData.metadata ? Object.keys(stepData.metadata) : []
          });

          if (stepData.metadata?.enhancedObjectives || stepData.metadata?.rawObjectives) {
            const objectives = stepData.metadata.enhancedObjectives || stepData.metadata.rawObjectives;
            setEnhancedObjectives(objectives);
            setAnalysisMetadata(stepData.metadata);
            
            Step4Logger.log('ENHANCED_OBJECTIVES_SET', {
              objectivesCount: objectives.length,
              metadataKeys: Object.keys(stepData.metadata)
            });
          }
        } else {
          Step4Logger.log('ENHANCED_STEP_DATA_FETCH_FAILED', {
            status: response.status,
            statusText: response.statusText
          });
        }
      } catch (error) {
        Step4Logger.log('ENHANCED_STEP_DATA_ERROR', null, error);
      }
    };

    checkStepDataForEnhanced();
  }, [shareToken]);

  useEffect(() => {
    // Check if we have enhanced objectives in aiSuggestions metadata
    if (aiSuggestions && (aiSuggestions as any).metadata?.rawObjectives) {
      setEnhancedObjectives((aiSuggestions as any).metadata.rawObjectives);
      setAnalysisMetadata((aiSuggestions as any).metadata);
    }
  }, [aiSuggestions]);

  // Auto-population with role objectives analysis
  const [roleAnalysis, setRoleAnalysis] = useState<any>(null);

  useEffect(() => {
    if (meetingId && !roleAnalysis) {
      fetchRoleObjectives();
    }
  }, [meetingId]);

  const fetchRoleObjectives = async () => {
    try {
      if (!meetingId) {
        console.log('No meetingId provided for role objectives');
        return;
      }

      // Fetch workflow step data to get enhanced objectives
      const response = await fetch(`/api/shared-workflow/meeting/${meetingId}/step/4/data`);
      if (!response.ok) {
        console.error('Failed to fetch workflow step data');
        return;
      }

      const stepDataResponse = await response.json();
      console.log('Workflow step data:', stepDataResponse);

      // Check for enhanced objectives in the response
      if (stepDataResponse.success && stepDataResponse.enhancedMetadata?.enhancedObjectives?.length > 0) {
        const enhancedObjs = stepDataResponse.enhancedMetadata.enhancedObjectives;
        const analysis = {
          coreObjectives: enhancedObjs.map((obj: any) => obj.objective),
          keyTasks: enhancedObjs.flatMap((obj: any) => 
            obj.dependencies?.map((dep: string) => ({
              title: dep,
              description: `Supporting task for: ${obj.objective}`,
              priority: 'medium' as const,
              estimatedHours: 10
            })) || []
          ).slice(0, 5),
          confidence: stepDataResponse.enhancedMetadata.confidence || 0.82,
          source: stepDataResponse.enhancedMetadata.source || 'AI Analysis',
          rawObjectives: enhancedObjs
        };
        
        setRoleAnalysis(analysis);
        setEnhancedObjectives(enhancedObjs);
        setAnalysisMetadata(stepDataResponse.enhancedMetadata);
        
        // Auto-populate fields with enhanced objectives
        if (analysis.coreObjectives?.length) {
          setCoreObjectives(analysis.coreObjectives);
        }
      } else if (stepDataResponse.success && stepDataResponse.stepData?.coreObjectives?.length > 0) {
        // Use regular objectives if no enhanced ones available
        const analysis = {
          coreObjectives: stepDataResponse.stepData.coreObjectives,
          keyTasks: stepDataResponse.stepData.keyTasks || [],
          confidence: 0.75,
          source: 'Workflow Data'
        };
        
        setRoleAnalysis(analysis);
        
        if (analysis.coreObjectives?.length) {
          setCoreObjectives(analysis.coreObjectives);
        }
      } else {
        // No objectives found - this will trigger AI analysis on the backend
        console.log('No objectives found in workflow data');
      }
    } catch (error) {
      console.error('Error fetching role objectives:', error);
    }
  };

  const addObjective = (objective: string) => {
    if (objective.trim()) {
      // Check if objective already exists (either as string or object)
      const exists = coreObjectives.some(obj => 
        typeof obj === 'string' ? obj === objective.trim() : obj.objective === objective.trim()
      );
      if (!exists) {
        setCoreObjectives([...coreObjectives, objective.trim()]);
      }
    }
  };

  const removeObjective = (index: number) => {
    setCoreObjectives(coreObjectives.filter((_, i) => i !== index));
  };



  // Handle objective updates from AI chat
  const handleChatObjectiveUpdate = (updatedObjectives: any[]) => {
    setCoreObjectives(updatedObjectives);
  };

  const handleAiAnalyze = () => {
    if (onAiAnalyze) {
      onAiAnalyze();
    }
  };

  const onSubmit = () => {
    const completeData = {
      coreObjectives,
    };
    onDataChange(completeData);
    onNext();
  };

  const isFormValid = coreObjectives.length > 0;



  // Key Priority display component (new structured format)
  const KeyPriorityCard = ({ objective, index }: { objective: any; index: number }) => {
    const priority = objective.priorityStructure;
    if (!priority) return null;

    return (
      <Card className="border-blue-200 bg-blue-50/30 mb-6">
        <CardHeader className="pb-4">
          <div className="flex items-start justify-between">
            <CardTitle className="text-lg font-bold text-blue-900 flex items-center gap-2">
              <span className="bg-blue-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm font-bold">
                {index + 1}
              </span>
              {priority.keyPriority}
            </CardTitle>
            <Button
              variant="ghost" 
              size="sm"
              onClick={() => removeObjective(index)}
              className="text-red-600 hover:text-red-800 h-6 w-6 p-0"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Core Responsibilities */}
          <div>
            <h4 className="text-base font-bold text-gray-900 mb-3 flex items-center gap-2">
              <CheckSquare className="h-4 w-4 text-blue-600" />
              Responsibilities:
            </h4>
            <ul className="space-y-3">
              {priority.coreResponsibilities.map((responsibility: string, i: number) => (
                <li key={i} className="text-sm text-gray-700 flex items-start gap-3 leading-relaxed">
                  <span className="text-blue-600 font-bold text-base mt-0.5 min-w-[6px]">•</span>
                  <span className="flex-1">{responsibility}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Success Metrics */}
          <div>
            <h4 className="text-base font-bold text-gray-900 mb-3 flex items-center gap-2">
              <Target className="h-4 w-4 text-green-600" />
              Success Measurement:
            </h4>
            <ul className="space-y-3">
              {priority.successMetrics.map((metric: string, i: number) => (
                <li key={i} className="text-sm text-gray-700 flex items-start gap-3 leading-relaxed">
                  <span className="text-green-600 font-bold text-base mt-0.5 min-w-[6px]">•</span>
                  <span className="flex-1">{metric}</span>
                </li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>
    );
  };

  // Enhanced objective display component (legacy format)
  const EnhancedObjectiveCard = ({ objective, index }: { objective: any; index: number }) => (
    <Card className="border-blue-200 bg-blue-50/30">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <CardTitle className="text-sm font-medium text-blue-900 flex items-center gap-2">
            <Target className="h-4 w-4" />
            {objective.objective}
            {objective.confidence && (
              <Badge variant="secondary" className="text-xs">
                {Math.round(objective.confidence * 100)}% confidence
              </Badge>
            )}
          </CardTitle>
          <Button
            variant="ghost" 
            size="sm"
            onClick={() => removeObjective(index)}
            className="text-red-600 hover:text-red-800 h-6 w-6 p-0"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          <div>
            <span className="text-xs font-semibold text-green-700">Metric: </span>
            <span className="text-sm text-gray-700">{objective.metric}</span>
          </div>
          
          {/* Timeline hidden as requested */}
          
          {objective.dependencies && objective.dependencies.length > 0 && (
            <div>
              <span className="text-xs font-semibold text-orange-700">Dependencies: </span>
              <ul className="text-sm text-gray-700 ml-4 mt-1">
                {objective.dependencies.map((dep: string, i: number) => (
                  <li key={i} className="flex items-start gap-1">
                    <span className="text-orange-600">•</span>
                    {dep}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className={cn(
      "max-w-4xl mx-auto space-y-6 transition-all duration-300",
      isChatOpen ? "pr-4 lg:pr-24 xl:pr-32" : "pr-4"
    )}>
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold text-gray-900">Role Objectives & Tasks</h2>
        <p className="text-gray-600">
          Based on your analysis, let's define clear objectives and actionable tasks for your role.
        </p>
      </div>

      {/* Core Objectives */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Target className="w-5 h-5" />
                  Core Role Objectives
                </CardTitle>
                <AIFieldIndicator 
                  hasAnalysis={coreObjectives.length > 0}
                  confidence={88}
                  summary='AI-generated from comprehensive analysis'
                  analysisType="roleObjectives"
                />
              </div>
              <CardDescription>
                What are the main objectives you need to achieve in your role?
              </CardDescription>
            </div>
            {onAiAnalyze && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleAiAnalyze}
                disabled={isLoading}
                className="flex items-center gap-2"
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                AI Generate
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {/* Enhanced Analysis Notice */}
          {((roleAnalysis?.source === 'AI Sales Analysis' && roleAnalysis?.rawObjectives?.length > 0) || 
            (enhancedObjectives.length > 0 && analysisMetadata?.source)) && (
            <div className="mb-4 p-3 bg-gradient-to-r from-green-50 to-blue-50 border border-green-200 rounded-lg">
              <div className="flex items-center gap-2 text-sm">
                <Sparkles className="w-4 h-4 text-green-600" />
                <span className="font-medium text-green-800">
                  Enhanced AI Analysis Active
                </span>
              </div>
              <p className="text-xs text-green-700 mt-1">
                {(enhancedObjectives.length || roleAnalysis?.rawObjectives?.length || 0)} detailed SMART objectives found with measurable metrics, 
                timelines, and dependencies from {analysisMetadata?.source || roleAnalysis?.source || 'multi-source analysis'}.
              </p>
            </div>
          )}
          
          <div className="space-y-4">
            <div className="flex gap-2">
              <Input 
                placeholder="Add a core objective (e.g., Reduce admin time by 50%)"
                onKeyPress={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addObjective(e.currentTarget.value);
                    e.currentTarget.value = '';
                  }
                }}
              />
              <Button 
                type="button" 
                variant="outline" 
                size="sm"
                onClick={(e) => {
                  const input = e.currentTarget.parentElement?.querySelector('input');
                  if (input) {
                    addObjective(input.value);
                    input.value = '';
                  }
                }}
              >
                <Plus className="w-4 h-4" />
              </Button>
            </div>
            
            <div className="space-y-3">
              {coreObjectives.map((objective, index) => {
                // Find the corresponding detailed objective from enhanced metadata or sales analysis
                const detailedObjective = enhancedObjectives.find((obj: any) => 
                  obj.objective === objective
                ) || roleAnalysis?.rawObjectives?.find((obj: any) => 
                  obj.objective === objective
                );
                
                // Check if this is an enhanced objective object or just a string
                const isEnhancedFormat = typeof objective === 'object' && objective.objective;
                const objectiveData = isEnhancedFormat ? objective : detailedObjective;
                
                // Check if we have the new priority structure format
                if (objectiveData?.priorityStructure) {
                  return <KeyPriorityCard key={index} objective={objectiveData} index={index} />;
                }
                
                // Check if we have enhanced objective data
                if (objectiveData && (objectiveData.metric || objectiveData.measurableMetric)) {
                  return <EnhancedObjectiveCard key={index} objective={objectiveData} index={index} />;
                }
                
                // Default simple objective display
                const objectiveText = isEnhancedFormat ? objective.objective : objective;
                return (
                  <div key={index} className="border rounded-lg bg-blue-50 border-blue-200">
                    <div className="flex items-start justify-between p-4">
                      <div className="flex items-start gap-3 flex-1">
                        <Target className="w-5 h-5 text-blue-600 mt-0.5" />
                        <div className="flex-1">
                          <div className="text-sm font-medium text-blue-800">{objectiveText}</div>
                        </div>
                      </div>
                      <X 
                        className="w-4 h-4 cursor-pointer text-blue-600 hover:text-blue-800 ml-2" 
                        onClick={() => removeObjective(index)}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            
            {coreObjectives.length === 0 && (
              <div className="text-center py-8 text-gray-500">
                <Badge variant="destructive" className="mb-2">Required</Badge>
                <p className="text-sm">Add at least one core objective</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>


      {/* Navigation */}
      <div className="flex justify-between pt-6 border-t">
        <Button variant="outline" onClick={onBack}>
          Back to Operations
        </Button>
        
        <Button 
          onClick={onSubmit}
          disabled={!isFormValid}
          className="px-8"
        >
          Continue to Summary
        </Button>
      </div>

      {/* AI Chat Toggle Button (when sidebar is closed) */}
      {!isChatOpen && hasContext && (
        <ObjectivesChatToggle 
          onToggle={() => setIsChatOpen(true)} 
          hasContext={hasContext}
        />
      )}

      {/* AI Chat Sidebar */}
      <ObjectivesChatSidebar
        shareToken={shareToken}
        currentObjectives={coreObjectives}
        workflowContext={{
          ...workflowContext,
          transcript: workflowContext?.transcript
        }}
        isOpen={isChatOpen}
        onToggle={() => setIsChatOpen(!isChatOpen)}
        onObjectiveUpdate={handleChatObjectiveUpdate}
      />
    </div>
  );
}