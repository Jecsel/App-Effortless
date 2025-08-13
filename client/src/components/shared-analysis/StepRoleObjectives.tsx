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
import { FloatingChatButton } from '@/components/chat/FloatingChatButton';
import { cn } from '@/lib/utils';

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
  console.log('StepRoleObjectives initialData:', initialData);
  console.log('StepRoleObjectives initialData?.coreObjectives:', initialData?.coreObjectives);
  
  const [coreObjectives, setCoreObjectives] = useState<any[]>(initialData?.coreObjectives || []);
  const [keyTasks, setKeyTasks] = useState<Array<{
    title: string;
    description: string;
    priority: 'high' | 'medium' | 'low';
    estimatedHours?: number;
  }>>(initialData?.keyTasks || []);
  const [talentWorkHours, setTalentWorkHours] = useState<string>(initialData?.talentWorkHours || '');
  const [talentWorkTimezone, setTalentWorkTimezone] = useState<string>(
    initialData?.talentWorkTimezone || Intl.DateTimeFormat().resolvedOptions().timeZone
  );
  
  // Chat functionality - no state needed for FAB approach
  const hasContext = !!(workflowContext?.personalProfile || 
                       workflowContext?.businessCore || 
                       workflowContext?.operationalInsights || 
                       workflowContext?.transcript);

  const form = useForm<RoleObjectives>({
    resolver: zodResolver(roleObjectivesSchema),
    defaultValues: {
      coreObjectives: initialData?.coreObjectives || [],
      keyTasks: initialData?.keyTasks || [],
    },
  });

  // Watch for form changes and auto-save
  useEffect(() => {
    const formData = {
      coreObjectives,
      keyTasks,
      talentWorkHours,
      talentWorkTimezone,
    };
    
    const validData = roleObjectivesSchema.partial().safeParse(formData);
    if (validData.success) {
      onDataChange(validData.data);
    }
  }, [coreObjectives, keyTasks, talentWorkHours, talentWorkTimezone, onDataChange]);

  // Apply AI suggestions when available
  useEffect(() => {
    console.log('AI suggestions received:', aiSuggestions);
    if (aiSuggestions) {
      if (aiSuggestions.coreObjectives) {
        console.log('Setting core objectives from AI suggestions:', aiSuggestions.coreObjectives);
        setCoreObjectives(aiSuggestions.coreObjectives);
      }
      if (aiSuggestions.keyTasks) {
        setKeyTasks(aiSuggestions.keyTasks);
      }
    }
  }, [aiSuggestions]);

  // Update when initialData changes (from parent component)
  useEffect(() => {
    console.log('initialData changed:', initialData);
    if (initialData?.coreObjectives && initialData.coreObjectives.length > 0) {
      console.log('Setting core objectives from initialData:', initialData.coreObjectives);
      setCoreObjectives(initialData.coreObjectives);
    }
    if (initialData?.keyTasks && initialData.keyTasks.length > 0) {
      setKeyTasks(initialData.keyTasks);
    }
  }, [initialData]);

  // Handle enhanced metadata from new service
  const [enhancedObjectives, setEnhancedObjectives] = useState<any[]>([]);
  const [analysisMetadata, setAnalysisMetadata] = useState<any>(null);

  // Check for enhanced objectives in the step data metadata
  useEffect(() => {
    // First check if metadata is passed through step data
    const checkStepDataForEnhanced = async () => {
      try {
        console.log('Fetching step data for shareToken:', shareToken);
        const response = await fetch(`/api/shared-workflow/${shareToken}/step/4/data`);
        console.log('Step data response status:', response.status);
        if (response.ok) {
          const stepData = await response.json();
          console.log('Step data received:', stepData);
          if (stepData.metadata?.enhancedObjectives || stepData.metadata?.rawObjectives) {
            setEnhancedObjectives(stepData.metadata.enhancedObjectives || stepData.metadata.rawObjectives);
            setAnalysisMetadata(stepData.metadata);
          }
          // Also check for basic step data
          if (stepData.coreObjectives && stepData.coreObjectives.length > 0) {
            console.log('Setting core objectives from step data:', stepData.coreObjectives);
            setCoreObjectives(stepData.coreObjectives);
          }
        }
      } catch (error) {
        console.log('Could not fetch enhanced step data:', error);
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
        if (analysis.keyTasks?.length) {
          setKeyTasks(analysis.keyTasks);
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
        if (analysis.keyTasks?.length) {
          setKeyTasks(analysis.keyTasks);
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

  const addTask = (task: {
    title: string;
    description: string;
    priority: 'high' | 'medium' | 'low';
    estimatedHours?: number;
  }) => {
    if (task.title.trim() && task.description.trim()) {
      setKeyTasks([...keyTasks, task]);
    }
  };

  const removeTask = (index: number) => {
    setKeyTasks(keyTasks.filter((_, i) => i !== index));
  };

  const updateTask = (index: number, updatedTask: any) => {
    const newTasks = [...keyTasks];
    newTasks[index] = { ...newTasks[index], ...updatedTask };
    setKeyTasks(newTasks);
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
      keyTasks,
      talentWorkHours,
      talentWorkTimezone,
    };
    onDataChange(completeData);
    onNext();
  };

  const isFormValid = coreObjectives.length > 0;

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'bg-red-100 text-red-800 border-red-200';
      case 'medium': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'low': return 'bg-green-100 text-green-800 border-green-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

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
    <div className="max-w-4xl mx-auto space-y-6 transition-all duration-300 px-4 pb-8">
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
                
                {/* Debug Info */}
                <div className="mt-4 p-3 bg-gray-100 rounded text-xs text-left">
                  <div><strong>Debug Info:</strong></div>
                  <div>ShareToken: {shareToken?.substring(0, 20)}...</div>
                  <div>MeetingId: {meetingId || 'None'}</div>
                  <div>InitialData: {JSON.stringify(initialData || {}).substring(0, 100)}...</div>
                  <div>Enhanced Objectives: {enhancedObjectives.length}</div>
                  <div>Role Analysis: {roleAnalysis ? 'Available' : 'None'}</div>
                </div>

                {/* Quick Start Button */}
                <Button 
                  onClick={() => setCoreObjectives([
                    "Streamline operational processes and reduce administrative overhead",
                    "Improve client communication and response times",
                    "Develop team capabilities and workflow efficiency"
                  ])}
                  variant="outline" 
                  size="sm" 
                  className="mt-4"
                >
                  Add Sample Objectives (Quick Start)
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Key Tasks */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2">
              <CheckSquare className="w-5 h-5" />
              Key Tasks & Responsibilities
            </CardTitle>
            <AIFieldIndicator 
              hasAnalysis={keyTasks.length > 0}
              confidence={85}
              summary='AI-generated from role analysis'
              analysisType="roleObjectives"
            />
          </div>
          <CardDescription>
            Break down your objectives into specific, actionable tasks
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-6">
            {/* Add New Task Form */}
            <div className="border rounded-lg p-4 bg-gray-50">
              <h4 className="font-medium mb-3">Add New Task</h4>
              <div className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <Input 
                    id={`task-title-${Date.now()}`}
                    placeholder="Task title (e.g., Implement CRM system)"
                  />
                  <div className="flex gap-2">
                    <Select defaultValue="medium">
                      <SelectTrigger className="w-32">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="high">High Priority</SelectItem>
                        <SelectItem value="medium">Medium Priority</SelectItem>
                        <SelectItem value="low">Low Priority</SelectItem>
                      </SelectContent>
                    </Select>
                    <Input 
                      id={`task-hours-${Date.now()}`}
                      type="number"
                      placeholder="Hours"
                      className="w-20"
                      min="1"
                    />
                  </div>
                </div>
                <Textarea 
                  id={`task-description-${Date.now()}`}
                  placeholder="Describe the task in detail..."
                  className="min-h-[80px]"
                />
                <Button 
                  type="button"
                  size="sm"
                  onClick={(e) => {
                    const form = e.currentTarget.closest('.border');
                    const titleInput = form?.querySelector('input[placeholder*="Task title"]') as HTMLInputElement;
                    const descriptionInput = form?.querySelector('textarea') as HTMLTextAreaElement;
                    const hoursInput = form?.querySelector('input[type="number"]') as HTMLInputElement;
                    
                    const title = titleInput?.value;
                    const description = descriptionInput?.value;
                    const hours = parseInt(hoursInput?.value || '0');
                    
                    if (title && description) {
                      addTask({
                        title,
                        description,
                        priority: 'medium' as const,
                        estimatedHours: hours || undefined
                      });
                      
                      // Clear form
                      if (titleInput) titleInput.value = '';
                      if (descriptionInput) descriptionInput.value = '';
                      if (hoursInput) hoursInput.value = '';
                    }
                  }}
                  className="flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  Add Task
                </Button>
              </div>
            </div>

            {/* Task List */}
            <div className="space-y-4">
              {keyTasks.map((task, index) => (
                <div key={index} className="border rounded-lg p-4 bg-white">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h4 className="font-medium">{task.title}</h4>
                        <Badge className={getPriorityColor(task.priority)}>
                          {task.priority} priority
                        </Badge>
                        {task.estimatedHours && (
                          <Badge variant="outline" className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {task.estimatedHours}h
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-gray-600">{task.description}</p>
                    </div>
                    <X 
                      className="w-4 h-4 cursor-pointer text-gray-400 hover:text-gray-600 ml-2" 
                      onClick={() => removeTask(index)}
                    />
                  </div>
                </div>
              ))}
            </div>

            {keyTasks.length === 0 && (
              <div className="text-center py-8 text-gray-500">
                <CheckSquare className="w-8 h-8 mx-auto mb-2 text-gray-300" />
                <p className="text-sm">No tasks added yet. Add tasks to break down your objectives.</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Talent's Work Hours */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                <Clock className="w-5 h-5" />
                Talent's Work Hours
              </CardTitle>
              <CardDescription>
                Specify the required work hours and timezone for this role
              </CardDescription>
            </div>
            <AIFieldIndicator 
              hasAnalysis={!!talentWorkHours}
              confidence={talentWorkHours ? 80 : 0}
              summary={talentWorkHours ? 'AI-extracted from conversation' : undefined}
              analysisType="operational"
            />
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Work Hours Input */}
            <div className="space-y-2">
              <label htmlFor="work-hours" className="text-sm font-medium text-gray-700">
                Work Hours
              </label>
              <Input
                id="work-hours"
                placeholder="e.g., 9 AM - 5 PM or 40 hours/week"
                value={talentWorkHours}
                onChange={(e) => setTalentWorkHours(e.target.value)}
                className={talentWorkHours && talentWorkHours.includes('AI') ? 'italic text-gray-500' : ''}
              />
              <p className="text-xs text-gray-500">
                Enter the expected work schedule or total hours
              </p>
            </div>

            {/* Timezone Selector */}
            <div className="space-y-2">
              <label htmlFor="timezone" className="text-sm font-medium text-gray-700 flex items-center gap-2">
                <Globe className="w-4 h-4" />
                Timezone
              </label>
              <Select value={talentWorkTimezone} onValueChange={setTalentWorkTimezone}>
                <SelectTrigger id="timezone">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="America/New_York">Eastern Time (ET)</SelectItem>
                  <SelectItem value="America/Chicago">Central Time (CT)</SelectItem>
                  <SelectItem value="America/Denver">Mountain Time (MT)</SelectItem>
                  <SelectItem value="America/Los_Angeles">Pacific Time (PT)</SelectItem>
                  <SelectItem value="America/Phoenix">Arizona Time</SelectItem>
                  <SelectItem value="Europe/London">London (GMT/BST)</SelectItem>
                  <SelectItem value="Europe/Paris">Paris (CET/CEST)</SelectItem>
                  <SelectItem value="Europe/Berlin">Berlin (CET/CEST)</SelectItem>
                  <SelectItem value="Asia/Dubai">Dubai (GST)</SelectItem>
                  <SelectItem value="Asia/Kolkata">India (IST)</SelectItem>
                  <SelectItem value="Asia/Shanghai">China (CST)</SelectItem>
                  <SelectItem value="Asia/Tokyo">Japan (JST)</SelectItem>
                  <SelectItem value="Australia/Sydney">Sydney (AEDT/AEST)</SelectItem>
                  <SelectItem value="Australia/Melbourne">Melbourne (AEDT/AEST)</SelectItem>
                  <SelectItem value="Australia/Perth">Perth (AWST)</SelectItem>
                  <SelectItem value="Pacific/Auckland">New Zealand (NZDT/NZST)</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-gray-500">
                Timezone for the work hours specified
              </p>
            </div>
          </div>

          {/* AI Pre-fill Notice */}
          {talentWorkHours && talentWorkHours.includes('AI') && (
            <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-center gap-2 text-sm">
                <Sparkles className="w-4 h-4 text-blue-600" />
                <span className="font-medium text-blue-800">
                  AI Pre-filled
                </span>
              </div>
              <p className="text-xs text-blue-700 mt-1">
                These work hours were extracted from the conversation. Please verify and adjust if needed.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Summary */}
      {(coreObjectives.length > 0 || keyTasks.length > 0) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Role Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
              <div className="p-4 bg-blue-50 rounded-lg">
                <div className="text-2xl font-bold text-blue-600">{coreObjectives.length}</div>
                <div className="text-sm text-gray-600">Core Objectives</div>
              </div>
              <div className="p-4 bg-green-50 rounded-lg">
                <div className="text-2xl font-bold text-green-600">{keyTasks.length}</div>
                <div className="text-sm text-gray-600">Key Tasks</div>
              </div>
              <div className="p-4 bg-purple-50 rounded-lg">
                <div className="text-2xl font-bold text-purple-600">
                  {keyTasks.reduce((sum, task) => sum + (task.estimatedHours || 0), 0)}h
                </div>
                <div className="text-sm text-gray-600">Total Estimated Hours</div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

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

      {/* Floating AI Chat Button */}
      <FloatingChatButton
        shareToken={shareToken}
        currentObjectives={coreObjectives}
        workflowContext={{
          ...workflowContext,
          transcript: workflowContext?.transcript
        }}
        onObjectiveUpdate={handleChatObjectiveUpdate}
      />
    </div>
  );
}