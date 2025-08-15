// Step 5: Key Tasks & Responsibilities Component
import { useState, useEffect, useMemo, useCallback, memo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Plus, X, Clock, MapPin, Briefcase, Loader2, Edit, TrendingUp, ChevronRight, Target, Filter, Search, Zap } from 'lucide-react';
import { AIFieldIndicator } from '@/components/ui/ai-field-indicator';
import { FieldVersionButton } from '@/components/ui/field-version-button';
import { TaskEditModal } from './TaskEditModal';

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
  const [keyTasks, setKeyTasks] = useState<KeyTask[]>(initialData.keyTasks || []);
  const [talentWorkHours, setTalentWorkHours] = useState(initialData.talentWorkHours || '');
  const [talentWorkTimezone, setTalentWorkTimezone] = useState(initialData.talentWorkTimezone || '');
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<KeyTask | null>(null);
  const [selectedTaskIndex, setSelectedTaskIndex] = useState<number | null>(null);
  const [filterType, setFilterType] = useState<'all' | 'delegate' | 'keep'>('all');
  const [searchQuery, setSearchQuery] = useState('');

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

  // Update data when initialData changes (without triggering saves)
  useEffect(() => {
    if (initialData.keyTasks) {
      // Convert any legacy tasks to new format
      const convertedTasks = initialData.keyTasks.map(convertLegacyTask);
      setKeyTasks(convertedTasks);
    }
    if (initialData.talentWorkHours !== undefined) {
      setTalentWorkHours(initialData.talentWorkHours);
    }
    if (initialData.talentWorkTimezone !== undefined) {
      setTalentWorkTimezone(initialData.talentWorkTimezone);
    }
  }, [initialData, convertLegacyTask]);

  // Modal handlers
  const openEditModal = useCallback((task: KeyTask, index: number) => {
    setSelectedTask(task);
    setSelectedTaskIndex(index);
    setIsModalOpen(true);
  }, []);

  const openNewTaskModal = useCallback(() => {
    setSelectedTask(null);
    setSelectedTaskIndex(null);
    setIsModalOpen(true);
  }, []);

  const closeModal = useCallback(() => {
    setIsModalOpen(false);
    setSelectedTask(null);
    setSelectedTaskIndex(null);
  }, []);

  const handleSaveTask = useCallback((task: KeyTask) => {
    let newTasks: KeyTask[];
    
    if (selectedTaskIndex !== null) {
      // Edit existing task
      newTasks = [...keyTasks];
      newTasks[selectedTaskIndex] = task;
    } else {
      // Add new task
      newTasks = [...keyTasks, task];
    }
    
    setKeyTasks(newTasks);
    onDataChange({
      keyTasks: newTasks,
      talentWorkHours,
      talentWorkTimezone
    });
  }, [selectedTaskIndex, keyTasks, talentWorkHours, talentWorkTimezone, onDataChange]);

  const handleDeleteTask = useCallback(() => {
    if (selectedTaskIndex !== null) {
      const newTasks = keyTasks.filter((_, i) => i !== selectedTaskIndex);
      setKeyTasks(newTasks);
      onDataChange({
        keyTasks: newTasks,
        talentWorkHours,
        talentWorkTimezone
      });
    }
  }, [selectedTaskIndex, keyTasks, talentWorkHours, talentWorkTimezone, onDataChange]);

  // Memoized calculation functions for better performance
  const getDelegationScore = useCallback((task: KeyTask) => task.impactRating - task.effortRating, []);
  
  const getDelegationColor = useCallback((score: number) => {
    if (score >= 3) return 'bg-green-100 text-green-800 border-green-200'; // High impact, low effort
    if (score >= 0) return 'bg-yellow-100 text-yellow-800 border-yellow-200'; // Balanced
    return 'bg-red-100 text-red-800 border-red-200'; // Low impact, high effort
  }, []);
  
  const getPriorityColor = useCallback((impact: number) => {
    if (impact >= 8) return 'bg-green-100 text-green-700';
    if (impact >= 5) return 'bg-yellow-100 text-yellow-700';
    return 'bg-blue-100 text-blue-700';
  }, []);
  
  const getPriorityLabel = useCallback((impact: number) => {
    if (impact >= 8) return 'High';
    if (impact >= 5) return 'Medium';
    return 'Low';
  }, []);

  // Memoized filtering and sorting
  const filteredAndSortedTasks = useMemo(() => {
    let filtered = [...keyTasks];
    
    // Apply search filter
    if (searchQuery) {
      filtered = filtered.filter(task => 
        task.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        task.description.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    
    // Apply delegation filter
    if (filterType !== 'all') {
      filtered = filtered.filter(task => {
        const score = getDelegationScore(task);
        if (filterType === 'delegate') return score >= 1;
        return score < 1;
      });
    }
    
    // Sort by delegation score and impact
    return filtered.sort((a, b) => {
      const scoreA = getDelegationScore(a);
      const scoreB = getDelegationScore(b);
      // Primary sort: delegation score (highest first)
      if (scoreB !== scoreA) return scoreB - scoreA;
      // Secondary sort: impact rating (highest first)
      return b.impactRating - a.impactRating;
    });
  }, [keyTasks, searchQuery, filterType, getDelegationScore]);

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
        <CardHeader>
          <div className="flex items-center justify-between mb-4">
            <CardTitle className="flex items-center gap-2">
              <Briefcase className="w-5 h-5" />
              Key Tasks & Responsibilities
            </CardTitle>
            <div className="flex items-center gap-2">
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
              <Button onClick={openNewTaskModal}>
                <Plus className="w-4 h-4 mr-2" />
                Add Task
              </Button>
            </div>
          </div>
          
          {/* Search and Filter Bar */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <Input
                placeholder="Search tasks..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={filterType} onValueChange={(value: any) => setFilterType(value)}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Filter tasks" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Tasks</SelectItem>
                <SelectItem value="delegate">Ready to Delegate</SelectItem>
                <SelectItem value="keep">Keep on Plate</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        
        <CardContent>
          {/* Task List */}
          {filteredAndSortedTasks.length > 0 ? (
            <div className="space-y-2">
              {filterType === 'all' && searchQuery === '' && (
                <p className="text-sm text-gray-600 mb-3">
                  Tasks ordered by delegation readiness (best candidates first)
                </p>
              )}
              
              {filteredAndSortedTasks.map((task, index) => {
                const originalIndex = keyTasks.findIndex(t => 
                  t.title === task.title && 
                  t.description === task.description && 
                  t.impactRating === task.impactRating &&
                  t.effortRating === task.effortRating
                );
                const delegationScore = getDelegationScore(task);
                
                return (
                  <div
                    key={`task-${index}-${task.title}`}
                    className="group border rounded-lg p-4 hover:bg-gray-50 cursor-pointer transition-colors"
                    onClick={() => openEditModal(task, originalIndex)}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1 min-w-0">
                        <h4 className="font-medium text-gray-900 truncate">
                          {task.title}
                        </h4>
                        <p className="text-sm text-gray-600 mt-1 line-clamp-1">
                          {task.description}
                        </p>
                      </div>
                      
                      <div className="flex items-center gap-2 ml-4">
                        {/* Priority Badge */}
                        <Badge className={getPriorityColor(task.impactRating)}>
                          {getPriorityLabel(task.impactRating)}
                        </Badge>
                        
                        {/* Delegation Score */}
                        <Badge className={getDelegationColor(delegationScore)}>
                          <Target className="w-3 h-3 mr-1" />
                          {delegationScore > 0 ? '+' : ''}{delegationScore}
                        </Badge>
                        
                        {/* Impact/Effort Quick View */}
                        <div className="hidden md:flex items-center gap-3 text-xs">
                          <div className="flex items-center gap-1">
                            <TrendingUp className="w-3 h-3 text-blue-600" />
                            <span className="text-gray-600">{task.impactRating}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Zap className="w-3 h-3 text-orange-600" />
                            <span className="text-gray-600">{task.effortRating}</span>
                          </div>
                        </div>
                        
                        {/* Edit indicator on hover */}
                        <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-gray-600 transition-colors" />
                      </div>
                    </div>
                    
                    {task.estimatedHours && (
                      <div className="flex items-center gap-1 mt-2 text-xs text-gray-500">
                        <Clock className="w-3 h-3" />
                        <span>{task.estimatedHours} hrs/week</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-12 text-gray-500">
              <Briefcase className="w-12 h-12 mx-auto mb-3 opacity-50" />
              {keyTasks.length === 0 ? (
                <>
                  <p className="font-medium">No tasks added yet</p>
                  <p className="text-sm mt-1">Click "Add Task" to get started or use AI analysis</p>
                </>
              ) : searchQuery || filterType !== 'all' ? (
                <>
                  <p className="font-medium">No tasks match your criteria</p>
                  <p className="text-sm mt-1">Try adjusting your search or filters</p>
                </>
              ) : null}
            </div>
          )}
          
          {/* Task Summary Stats */}
          {keyTasks.length > 0 && (
            <div className="mt-6 pt-4 border-t flex items-center justify-between text-sm text-gray-600">
              <div>
                {filteredAndSortedTasks.length} of {keyTasks.length} tasks
              </div>
              <div className="flex items-center gap-4">
                <span>
                  Ready to delegate: {keyTasks.filter(t => getDelegationScore(t) >= 1).length}
                </span>
                <span>
                  Total hours: {keyTasks.reduce((sum, t) => sum + (t.estimatedHours || 0), 0)} hrs/week
                </span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
      
      {/* Task Edit Modal */}
      <TaskEditModal
        isOpen={isModalOpen}
        onClose={closeModal}
        task={selectedTask}
        onSave={handleSaveTask}
        onDelete={selectedTaskIndex !== null ? handleDeleteTask : undefined}
        isNew={selectedTaskIndex === null}
      />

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