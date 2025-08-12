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
  priority: 'high' | 'medium' | 'low';
  estimatedHours?: number;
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
    priority: 'medium'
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
    if (newTask.title && newTask.description) {
      const task: KeyTask = {
        title: newTask.title,
        description: newTask.description,
        priority: newTask.priority as 'high' | 'medium' | 'low',
        estimatedHours: newTask.estimatedHours
      };
      
      setKeyTasks([...keyTasks, task]);
      setNewTask({ title: '', description: '', priority: 'medium' });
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

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'bg-red-100 text-red-800 border-red-200';
      case 'medium': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'low': return 'bg-green-100 text-green-800 border-green-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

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
            currentValue={keyTasks}
            onVersionRestored={() => {
              // The component will handle the actual restoration via the modal
              // We can trigger a refresh here if needed
            }}
          />
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Existing Tasks */}
          {keyTasks.length > 0 && (
            <div className="space-y-3">
              {keyTasks.map((task, index) => (
                <div key={index} className="border rounded-lg p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <Input
                      placeholder="Task title"
                      value={task.title}
                      onChange={(e) => updateTask(index, { ...task, title: e.target.value })}
                      className="font-medium"
                    />
                    <div className="flex items-center gap-2 ml-4">
                      <Badge className={getPriorityColor(task.priority)}>
                        {task.priority}
                      </Badge>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeTask(index)}
                        className="text-red-600 hover:text-red-800"
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                  
                  <Textarea
                    placeholder="Task description and responsibilities"
                    value={task.description}
                    onChange={(e) => updateTask(index, { ...task, description: e.target.value })}
                    rows={2}
                  />
                  
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                      <Label>Priority:</Label>
                      <Select
                        value={task.priority}
                        onValueChange={(value) => updateTask(index, { ...task, priority: value as 'high' | 'medium' | 'low' })}
                      >
                        <SelectTrigger className="w-32">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="high">High</SelectItem>
                          <SelectItem value="medium">Medium</SelectItem>
                          <SelectItem value="low">Low</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    
                    <div className="flex items-center gap-2">
                      <Label>Hours/week:</Label>
                      <Input
                        type="number"
                        placeholder="10"
                        value={task.estimatedHours || ''}
                        onChange={(e) => updateTask(index, { ...task, estimatedHours: e.target.value ? parseInt(e.target.value) : undefined })}
                        className="w-24"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Add New Task */}
          <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 space-y-3">
            <h4 className="font-medium text-gray-700">Add New Task</h4>
            
            <Input
              placeholder="Task title (e.g., 'Weekly team meetings')"
              value={newTask.title}
              onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
            />
            
            <Textarea
              placeholder="Describe the task and responsibilities"
              value={newTask.description}
              onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
              rows={2}
            />
            
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Label>Priority:</Label>
                <Select
                  value={newTask.priority}
                  onValueChange={(value) => setNewTask({ ...newTask, priority: value as 'high' | 'medium' | 'low' })}
                >
                  <SelectTrigger className="w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="low">Low</SelectItem>
                  </SelectContent>
                </Select>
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
              
              <Button onClick={addTask} disabled={!newTask.title || !newTask.description}>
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