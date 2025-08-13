// Step 5: Key Tasks & Responsibilities Component
import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Plus, X, Clock, MapPin, Briefcase } from 'lucide-react';
import { AIFieldIndicator } from '@/components/ui/ai-field-indicator';
import { FieldVersionButton } from '@/components/ui/field-version-button';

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

export function StepKeyTasks({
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
  const [keyTasks, setKeyTasks] = useState<KeyTask[]>(initialData.keyTasks || []);
  const [talentWorkHours, setTalentWorkHours] = useState(initialData.talentWorkHours || '');
  const [talentWorkTimezone, setTalentWorkTimezone] = useState(initialData.talentWorkTimezone || '');
  const [newTask, setNewTask] = useState<Partial<KeyTask>>({
    title: '',
    description: '',
    impactRating: 5,
    effortRating: 5
  });

  // Update parent component when data changes
  useEffect(() => {
    onDataChange({
      keyTasks,
      talentWorkHours,
      talentWorkTimezone
    });
  }, [keyTasks, talentWorkHours, talentWorkTimezone, onDataChange]);

  // Update data when initialData changes
  useEffect(() => {
    if (initialData.keyTasks) setKeyTasks(initialData.keyTasks);
    if (initialData.talentWorkHours) setTalentWorkHours(initialData.talentWorkHours);
    if (initialData.talentWorkTimezone) setTalentWorkTimezone(initialData.talentWorkTimezone);
  }, [initialData]);

  const addTask = () => {
    if (newTask.title && newTask.description && newTask.impactRating && newTask.effortRating) {
      const task: KeyTask = {
        title: newTask.title,
        description: newTask.description,
        impactRating: newTask.impactRating,
        effortRating: newTask.effortRating,
        estimatedHours: newTask.estimatedHours
      };
      
      setKeyTasks([...keyTasks, task]);
      setNewTask({ title: '', description: '', impactRating: 5, effortRating: 5 });
    }
  };

  const removeTask = (index: number) => {
    setKeyTasks(keyTasks.filter((_, i) => i !== index));
  };

  const updateTask = (index: number, updatedTask: KeyTask) => {
    const updated = [...keyTasks];
    updated[index] = updatedTask;
    setKeyTasks(updated);
  };

  // Calculate delegation score (high impact + low effort = best for delegation)
  const getDelegationScore = (task: KeyTask) => task.impactRating - task.effortRating;
  
  // Color coding based on delegation readiness
  const getDelegationColor = (score: number) => {
    if (score >= 3) return 'bg-green-100 text-green-800 border-green-200'; // High impact, low effort
    if (score >= 0) return 'bg-yellow-100 text-yellow-800 border-yellow-200'; // Balanced
    return 'bg-red-100 text-red-800 border-red-200'; // Low impact, high effort
  };

  // Auto-sort tasks by delegation score (best delegation candidates first)
  const sortedTasks = [...keyTasks].sort((a, b) => {
    const scoreA = getDelegationScore(a);
    const scoreB = getDelegationScore(b);
    // Primary sort: delegation score (highest first)
    if (scoreB !== scoreA) return scoreB - scoreA;
    // Secondary sort: impact rating (highest first)
    return b.impactRating - a.impactRating;
  });

  const canProceed = keyTasks.length > 0;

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
          onClick={onNext} 
          disabled={!canProceed}
          className={!canProceed ? 'opacity-50 cursor-not-allowed' : ''}
        >
          Continue to Review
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
}