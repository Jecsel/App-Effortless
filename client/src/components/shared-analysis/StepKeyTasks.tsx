// Step 5: Key Tasks & Responsibilities Component
import { useState, useEffect, useMemo, useCallback, memo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Plus, X, Clock, MapPin, Briefcase, Loader2 } from 'lucide-react';
import { AIFieldIndicator } from '@/components/ui/ai-field-indicator';
import { FieldVersionButton } from '@/components/ui/field-version-button';
import { Step5Logger } from '@/utils/debugLogger';

interface KeyTask {
  title: string;
  description: string;
  impactRating: number; // 1-10: How important for achieving objectives
  effortRating: number; // 1-10: How difficult to train someone
  estimatedHours?: number;
  // Legacy support - will be removed in future versions
  priority?: 'high' | 'medium' | 'low';
}

interface KeyTasksData {
  keyTasks: KeyTask[];
  talentWorkHours: string;
  talentWorkTimezone: string;
}

interface StepKeyTasksProps {
  shareToken: string;
  meetingId?: number;
  initialData?: Partial<KeyTasksData>;
  onDataChange: (data: Partial<KeyTasksData>) => void;
  onNext: () => void;
  onBack: () => void;
  onAiAnalyze: () => void;
  isLoading?: boolean;
  aiSuggestions?: any;
}

export const StepKeyTasks = memo(function StepKeyTasks({
  shareToken,
  meetingId,
  initialData = {},
  onDataChange,
  onNext,
  onBack,
  onAiAnalyze,
  isLoading = false,
  aiSuggestions
}: StepKeyTasksProps) {
  Step5Logger.log('COMPONENT_INIT', {
    shareToken,
    meetingId,
    hasInitialData: !!Object.keys(initialData).length,
    initialTasksCount: initialData.keyTasks?.length || 0,
    initialWorkHours: initialData.talentWorkHours || 'none',
    initialTimezone: initialData.talentWorkTimezone || 'none',
    isLoading
  });

  const [keyTasks, setKeyTasks] = useState<KeyTask[]>(() => {
    const tasks = initialData.keyTasks || [];
    Step5Logger.log('INITIAL_TASKS_SET', {
      tasksCount: tasks.length,
      tasks: tasks.slice(0, 3).map(t => ({ title: t.title, impactRating: t.impactRating, effortRating: t.effortRating }))
    });
    return tasks;
  });
  
  const [talentWorkHours, setTalentWorkHours] = useState(() => {
    const hours = initialData.talentWorkHours || '';
    Step5Logger.log('INITIAL_WORK_HOURS_SET', { workHours: hours });
    return hours;
  });
  
  const [talentWorkTimezone, setTalentWorkTimezone] = useState(() => {
    const timezone = initialData.talentWorkTimezone || '';
    Step5Logger.log('INITIAL_TIMEZONE_SET', { timezone });
    return timezone;
  });
  
  const [newTask, setNewTask] = useState<Partial<KeyTask>>({
    title: '',
    description: '',
    impactRating: 5,
    effortRating: 5
  });
  const [isTransitioning, setIsTransitioning] = useState(false);

  // Update parent component when data changes
  useEffect(() => {
    const formData = {
      keyTasks,
      talentWorkHours,
      talentWorkTimezone
    };

    Step5Logger.log('AUTO_SAVE_TRIGGERED', {
      tasksCount: keyTasks.length,
      workHours: talentWorkHours,
      timezone: talentWorkTimezone,
      trigger: 'data_change',
      formData
    });

    try {
      onDataChange(formData);
      Step5Logger.log('AUTO_SAVE_SUCCESS', {
        tasksCount: keyTasks.length,
        hasWorkHours: !!talentWorkHours,
        hasTimezone: !!talentWorkTimezone
      });
    } catch (error) {
      Step5Logger.log('AUTO_SAVE_ERROR', formData, error as Error);
    }
  }, [keyTasks, talentWorkHours, talentWorkTimezone, onDataChange]);

  // Convert legacy task format to new format
  const convertLegacyTask = useCallback((task: any): KeyTask => {
    // If task already has impactRating/effortRating, return as is
    if (task.impactRating !== undefined && task.effortRating !== undefined) {
      return task as KeyTask;
    }
    
    // Convert priority-based format to impact/effort ratings
    const priority = task.priority || 'medium';
    const impactRating = priority === 'high' ? 8 : priority === 'medium' ? 6 : 4;
    const effortRating = 4; // Default low effort for good delegation candidates
    
    return {
      title: task.title || '',
      description: task.description || '',
      impactRating,
      effortRating,
      estimatedHours: task.estimatedHours || 10,
      priority: task.priority // Keep for backward compatibility
    };
  }, []);

  // Update data when initialData changes
  useEffect(() => {
    Step5Logger.log('INITIAL_DATA_CHANGED', {
      hasNewTasks: !!initialData.keyTasks,
      newTasksCount: initialData.keyTasks?.length || 0,
      hasNewWorkHours: !!initialData.talentWorkHours,
      hasNewTimezone: !!initialData.talentWorkTimezone,
      initialData
    });

    if (initialData.keyTasks) {
      // Convert any legacy tasks to new format
      const convertedTasks = initialData.keyTasks.map(convertLegacyTask);
      const previousTasks = keyTasks;
      setKeyTasks(convertedTasks);
      
      Step5Logger.logStateChange(
        { keyTasks: previousTasks },
        { keyTasks: convertedTasks },
        'INITIAL_DATA_TASKS_UPDATE'
      );
    }
    if (initialData.talentWorkHours) {
      const previousHours = talentWorkHours;
      setTalentWorkHours(initialData.talentWorkHours);
      Step5Logger.logStateChange(
        { talentWorkHours: previousHours },
        { talentWorkHours: initialData.talentWorkHours },
        'INITIAL_DATA_HOURS_UPDATE'
      );
    }
    if (initialData.talentWorkTimezone) {
      const previousTimezone = talentWorkTimezone;
      setTalentWorkTimezone(initialData.talentWorkTimezone);
      Step5Logger.logStateChange(
        { talentWorkTimezone: previousTimezone },
        { talentWorkTimezone: initialData.talentWorkTimezone },
        'INITIAL_DATA_TIMEZONE_UPDATE'
      );
    }
  }, [initialData, convertLegacyTask, keyTasks, talentWorkHours, talentWorkTimezone]);

  // Memoized functions for better performance
  const addTask = useCallback(() => {
    Step5Logger.logUserAction('ADD_TASK_ATTEMPTED', 'add_task_button', newTask);

    if (newTask.title && newTask.description && newTask.impactRating && newTask.effortRating) {
      const task: KeyTask = {
        title: newTask.title,
        description: newTask.description,
        impactRating: newTask.impactRating,
        effortRating: newTask.effortRating,
        estimatedHours: newTask.estimatedHours
      };
      
      setKeyTasks(prev => {
        const newTasks = [...prev, task];
        Step5Logger.logStateChange(
          { keyTasks: prev },
          { keyTasks: newTasks },
          'TASK_ADDED'
        );
        return newTasks;
      });
      
      setNewTask({ title: '', description: '', impactRating: 5, effortRating: 5 });
      Step5Logger.log('TASK_ADDED_SUCCESS', { 
        taskAdded: task,
        newTasksCount: keyTasks.length + 1
      });
    } else {
      Step5Logger.log('TASK_ADD_VALIDATION_FAILED', {
        newTask,
        missingFields: {
          title: !newTask.title,
          description: !newTask.description,
          impactRating: !newTask.impactRating,
          effortRating: !newTask.effortRating
        }
      });
    }
  }, [newTask, keyTasks.length]);

  const removeTask = useCallback((index: number) => {
    Step5Logger.logUserAction('REMOVE_TASK', 'remove_task_button', { 
      index,
      taskToRemove: keyTasks[index]
    });

    setKeyTasks(prev => {
      const newTasks = prev.filter((_, i) => i !== index);
      Step5Logger.logStateChange(
        { keyTasks: prev },
        { keyTasks: newTasks },
        'TASK_REMOVED'
      );
      return newTasks;
    });
  }, [keyTasks]);

  const updateTask = useCallback((index: number, updatedTask: KeyTask) => {
    setKeyTasks(prev => {
      const updated = [...prev];
      updated[index] = updatedTask;
      return updated;
    });
  }, []);

  // Memoized calculation functions for better performance
  const getDelegationScore = useCallback((task: KeyTask) => task.impactRating - task.effortRating, []);
  
  const getDelegationColor = useCallback((score: number) => {
    if (score >= 3) return 'bg-green-100 text-green-800 border-green-200'; // High impact, low effort
    if (score >= 0) return 'bg-yellow-100 text-yellow-800 border-yellow-200'; // Balanced
    return 'bg-red-100 text-red-800 border-red-200'; // Low impact, high effort
  }, []);

  // Memoized sorting to prevent recalculation on every render
  const sortedTasks = useMemo(() => {
    return [...keyTasks].sort((a, b) => {
      const scoreA = getDelegationScore(a);
      const scoreB = getDelegationScore(b);
      // Primary sort: delegation score (highest first)
      if (scoreB !== scoreA) return scoreB - scoreA;
      // Secondary sort: impact rating (highest first)
      return b.impactRating - a.impactRating;
    });
  }, [keyTasks, getDelegationScore]);

  const canProceed = useMemo(() => keyTasks.length > 0, [keyTasks]);

  // Optimistic navigation with loading state
  const handleNext = useCallback(() => {
    setIsTransitioning(true);
    onNext();
    // Reset after transition (will be cleared when component unmounts)
    setTimeout(() => setIsTransitioning(false), 2000);
  }, [onNext]);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold text-gray-900">Key Tasks & Responsibilities</h2>
        <p className="text-gray-600">
          Define the specific tasks, work arrangements, and operational details for this role.
        </p>
      </div>

      {/* AI Analysis Button */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-medium">AI Task Analysis</h3>
              <p className="text-sm text-gray-600">
                Extract key tasks and work details from meeting discussions
              </p>
            </div>
            <Button onClick={onAiAnalyze} disabled={isLoading} className="ml-4">
              {isLoading ? 'Analyzing...' : 'AI Analyze Tasks'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Key Tasks Section */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Briefcase className="w-5 h-5" />
            Key Tasks & Responsibilities
          </CardTitle>
          <FieldVersionButton
            fieldPath="keyTasks"
            fieldName="Key Tasks"
            shareToken={shareToken}
            currentValue={JSON.stringify(keyTasks)}
            onVersionRestored={() => {
              // The component will handle the actual restoration via the modal
              // We can trigger a refresh here if needed
            }}
          />
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Existing Tasks - Auto-sorted by delegation score */}
          {keyTasks.length > 0 && (
            <div className="space-y-3">
              <div className="text-sm text-gray-600 mb-2">
                Tasks ordered by delegation readiness (best candidates first)
              </div>
              {sortedTasks.map((task, sortedIndex) => {
                const originalIndex = keyTasks.findIndex(t => t === task);
                const delegationScore = getDelegationScore(task);
                return (
                  <div key={originalIndex} className="border rounded-lg p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <Input
                        placeholder="Task title (e.g., 'Upload Payroll into Xero')"
                        value={task.title}
                        onChange={(e) => updateTask(originalIndex, { ...task, title: e.target.value })}
                        className="font-medium"
                      />
                      <div className="flex items-center gap-2 ml-4">
                        <div className="flex items-center gap-1 text-xs">
                          <span className="font-medium">Impact:</span>
                          <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded">{task.impactRating}</span>
                          <span className="font-medium">Effort:</span>
                          <span className="bg-orange-100 text-orange-800 px-2 py-1 rounded">{task.effortRating}</span>
                        </div>
                        <Badge className={getDelegationColor(delegationScore)}>
                          Score: {delegationScore > 0 ? '+' : ''}{delegationScore}
                        </Badge>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => removeTask(originalIndex)}
                          className="text-red-600 hover:text-red-800"
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                    
                    <Textarea
                      placeholder="Task description and responsibilities"
                      value={task.description}
                      onChange={(e) => updateTask(originalIndex, { ...task, description: e.target.value })}
                      rows={2}
                    />
                    
                    <div className="flex items-center gap-4 flex-wrap">
                      <div className="flex items-center gap-2">
                        <Label>Impact (1-10):</Label>
                        <Input
                          type="number"
                          min="1"
                          max="10"
                          placeholder="8"
                          value={task.impactRating || ''}
                          onChange={(e) => updateTask(originalIndex, { ...task, impactRating: e.target.value ? parseInt(e.target.value) : 5 })}
                          className="w-16"
                        />
                      </div>
                      
                      <div className="flex items-center gap-2">
                        <Label>Effort (1-10):</Label>
                        <Input
                          type="number"
                          min="1"
                          max="10"
                          placeholder="3"
                          value={task.effortRating || ''}
                          onChange={(e) => updateTask(originalIndex, { ...task, effortRating: e.target.value ? parseInt(e.target.value) : 5 })}
                          className="w-16"
                        />
                      </div>
                      
                      <div className="flex items-center gap-2">
                        <Label>Hours/week:</Label>
                        <Input
                          type="number"
                          placeholder="10"
                          value={task.estimatedHours || ''}
                          onChange={(e) => updateTask(originalIndex, { ...task, estimatedHours: e.target.value ? parseInt(e.target.value) : undefined })}
                          className="w-24"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Add New Task */}
          <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 space-y-3">
            <h4 className="font-medium text-gray-700">Add New Task</h4>
            
            <Input
              placeholder="Task title: Use 'Verb + Noun + Tool' format (e.g., 'Upload Payroll into Xero')"
              value={newTask.title}
              onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
            />
            
            <Textarea
              placeholder="Describe the task and responsibilities"
              value={newTask.description}
              onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
              rows={2}
            />
            
            <div className="flex items-center gap-4 flex-wrap">
              <div className="flex items-center gap-2">
                <Label>Impact (1-10):</Label>
                <Input
                  type="number"
                  min="1"
                  max="10"
                  placeholder="8"
                  value={newTask.impactRating || ''}
                  onChange={(e) => setNewTask({ ...newTask, impactRating: e.target.value ? parseInt(e.target.value) : 5 })}
                  className="w-16"
                />
                <span className="text-xs text-gray-500">Importance</span>
              </div>
              
              <div className="flex items-center gap-2">
                <Label>Effort (1-10):</Label>
                <Input
                  type="number"
                  min="1"
                  max="10"
                  placeholder="3"
                  value={newTask.effortRating || ''}
                  onChange={(e) => setNewTask({ ...newTask, effortRating: e.target.value ? parseInt(e.target.value) : 5 })}
                  className="w-16"
                />
                <span className="text-xs text-gray-500">Training difficulty</span>
              </div>
              
              <div className="flex items-center gap-2">
                <Label>Hours/week:</Label>
                <Input
                  type="number"
                  placeholder="10"
                  value={newTask.estimatedHours || ''}
                  onChange={(e) => setNewTask({ ...newTask, estimatedHours: e.target.value ? parseInt(e.target.value) : undefined })}
                  className="w-24"
                />
              </div>
              
              <Button onClick={addTask} disabled={!newTask.title || !newTask.description || !newTask.impactRating || !newTask.effortRating}>
                <Plus className="w-4 h-4 mr-2" />
                Add Task
              </Button>
            </div>
          </div>

          {keyTasks.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              <Briefcase className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No tasks added yet. Add your first task above or use AI analysis.</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Work Schedule Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="w-5 h-5" />
            Work Schedule & Location
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="workHours">Work Hours</Label>
              <Input
                id="workHours"
                placeholder="e.g., 9 AM - 5 PM, 40 hours/week"
                value={talentWorkHours}
                onChange={(e) => setTalentWorkHours(e.target.value)}
              />
              <p className="text-xs text-gray-500">
                Specify expected working hours or total hours per week
              </p>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="timezone">Timezone</Label>
              <Input
                id="timezone"
                placeholder="e.g., America/New_York, EST, GMT+1"
                value={talentWorkTimezone}
                onChange={(e) => setTalentWorkTimezone(e.target.value)}
              />
              <p className="text-xs text-gray-500">
                Preferred timezone for work coordination
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Navigation */}
      <div className="flex justify-between pt-6">
        <Button variant="outline" onClick={onBack}>
          Back to Objectives
        </Button>
        <Button 
          onClick={handleNext} 
          disabled={!canProceed || isTransitioning}
          className={(!canProceed || isTransitioning) ? 'opacity-50 cursor-not-allowed' : ''}
        >
          {isTransitioning ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Loading...
            </>
          ) : (
            'Continue to Review'
          )}
        </Button>
      </div>

      {/* Validation Message */}
      {!canProceed && (
        <div className="text-center text-sm text-amber-600 bg-amber-50 p-3 rounded-lg">
          Please add at least one key task to continue to the final review.
        </div>
      )}
    </div>
  );
});