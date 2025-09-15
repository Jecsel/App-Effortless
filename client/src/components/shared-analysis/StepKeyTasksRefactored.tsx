// Step 5: Refactored Key Tasks & Responsibilities Component
import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Plus,
  Loader2,
  Clock,
  Target,
  TrendingUp,
  ChevronRight,
  Sparkles,
  RefreshCw,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Users,
  Brain,
  BarChart3,
  Globe
} from 'lucide-react';
import { TaskEditModal } from './TaskEditModal';
import { TaskRefinementDialog } from './TaskRefinementDialog';
import { AIAnalysisProgressModal } from './AIAnalysisProgressModal';
import { cn } from '@/lib/utils';
import * as Sentry from '@sentry/react';
import { 
  sortedTimezones, 
  detectUserTimezone, 
  getCurrentTimeInTimezone
} from '@/data/timezones';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandInput, CommandEmpty, CommandGroup, CommandItem } from '@/components/ui/command';

interface KeyTask {
  id: string;
  title: string;
  description: string;
  impactRating: number; // 1-10
  effortRating: number; // 1-10
  estimatedHours?: number;
  category?: 'operations' | 'customer' | 'marketing' | 'admin' | 'technical';
  isComplete?: boolean;
}

interface KeyTasksData {
  keyTasks: KeyTask[];
  talentWorkHours: string;
  talentWorkTimezone: string;
}

interface StepKeyTasksRefactoredProps {
  shareToken: string;
  meetingId?: number;
  initialData?: Partial<KeyTasksData>;
  onDataChange: (data: Partial<KeyTasksData>) => void;
  onNext: () => void;
  onBack: () => void;
  onAiAnalyze?: () => void;
  isLoading?: boolean;
  aiSuggestions?: any;
}

const TASK_CATEGORIES = {
  operations: { label: 'Operations', icon: '⚙️', color: 'bg-blue-50 border-blue-200 text-blue-700' },
  customer: { label: 'Customer', icon: '👥', color: 'bg-purple-50 border-purple-200 text-purple-700' },
  marketing: { label: 'Marketing', icon: '📣', color: 'bg-pink-50 border-pink-200 text-pink-700' },
  admin: { label: 'Admin', icon: '📋', color: 'bg-yellow-50 border-yellow-200 text-yellow-700' },
  technical: { label: 'Technical', icon: '💻', color: 'bg-green-50 border-green-200 text-green-700' },
};

export function StepKeyTasksRefactored({
  shareToken,
  meetingId,
  initialData = {},
  onDataChange,
  onNext,
  onBack,
  onAiAnalyze,
  isLoading = false,
  aiSuggestions
}: StepKeyTasksRefactoredProps) {
  const [tasks, setTasks] = useState<KeyTask[]>([]);
  const [talentWorkHours, setTalentWorkHours] = useState(initialData.talentWorkHours || '40 hours/week');
  const [talentWorkTimezone, setTalentWorkTimezone] = useState(initialData.talentWorkTimezone || '');
  const [currentTimeInZone, setCurrentTimeInZone] = useState('');
  
  // Modal states
  const [isAnalysisModalOpen, setIsAnalysisModalOpen] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [analysisStage, setAnalysisStage] = useState<'initializing' | 'analyzing' | 'extracting' | 'finalizing' | 'complete'>('initializing');
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<KeyTask | null>(null);
  const [selectedTaskIndex, setSelectedTaskIndex] = useState<number | null>(null);
  const [isRefinementOpen, setIsRefinementOpen] = useState(false);
  const [timezoneOpen, setTimezoneOpen] = useState(false);
  
  // View states
  const [activeTab, setActiveTab] = useState<'all' | 'delegate' | 'keep'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  
  const hasTriggeredAnalysisRef = useRef(false);

  // Initialize data
  useEffect(() => {
    if (initialData.keyTasks) {
      const formattedTasks = initialData.keyTasks.map((task: any, index) => ({
        id: `task-${index}`,
        title: task.title || '',
        description: task.description || '',
        impactRating: task.impactRating || 5,
        effortRating: task.effortRating || 5,
        estimatedHours: task.estimatedHours,
        category: task.category || 'operations' as KeyTask['category'],
        isComplete: false
      }));
      setTasks(formattedTasks);
    }
  }, [initialData]);

  // Auto-detect timezone
  useEffect(() => {
    if (!talentWorkTimezone) {
      const detected = detectUserTimezone();
      setTalentWorkTimezone(detected);
      onDataChange({
        keyTasks: tasks,
        talentWorkHours,
        talentWorkTimezone: detected
      });
    }
  }, []);

  // Update current time display
  useEffect(() => {
    if (talentWorkTimezone) {
      const updateTime = () => {
        const time = getCurrentTimeInTimezone(talentWorkTimezone);
        setCurrentTimeInZone(time);
      };
      
      updateTime();
      const interval = setInterval(updateTime, 60000);
      return () => clearInterval(interval);
    }
  }, [talentWorkTimezone]);

  // Note: Auto-trigger effect is defined after handleRegenerate below

  // Handle analysis progress
  useEffect(() => {
    if (isLoading && isAnalysisModalOpen) {
      const interval = setInterval(() => {
        setAnalysisProgress(prev => Math.min(90, prev + Math.random() * 15));
        setAnalysisStage(prev => {
          if (analysisProgress > 60) return 'finalizing';
          if (analysisProgress > 30) return 'extracting';
          if (analysisProgress > 10) return 'analyzing';
          return prev;
        });
      }, 1000);
      return () => clearInterval(interval);
    } else if (!isLoading && isAnalysisModalOpen) {
      setAnalysisStage('complete');
      setAnalysisProgress(100);
      setTimeout(() => {
        setIsAnalysisModalOpen(false);
        setAnalysisProgress(0);
        setAnalysisStage('initializing');
      }, 1500);
    }
  }, [isLoading, isAnalysisModalOpen, analysisProgress]);

  // Apply AI suggestions
  useEffect(() => {
    if (aiSuggestions?.keyTasks && Array.isArray(aiSuggestions.keyTasks)) {
      const newTasks = aiSuggestions.keyTasks.map((task: any, index: number) => ({
        id: `task-${Date.now()}-${index}`,
        title: task.title || '',
        description: task.description || '',
        impactRating: task.impactRating || 5,
        effortRating: task.effortRating || 5,
        estimatedHours: task.estimatedHours,
        category: inferCategory(task.title + ' ' + task.description),
        isComplete: false
      }));
      
      setTasks(newTasks);
      saveTasks(newTasks);
    }
  }, [aiSuggestions]);

  const inferCategory = (text: string): KeyTask['category'] => {
    const lower = text.toLowerCase();
    if (lower.includes('customer') || lower.includes('client') || lower.includes('sales')) return 'customer';
    if (lower.includes('market') || lower.includes('social') || lower.includes('content')) return 'marketing';
    if (lower.includes('admin') || lower.includes('document') || lower.includes('report')) return 'admin';
    if (lower.includes('tech') || lower.includes('system') || lower.includes('software')) return 'technical';
    return 'operations';
  };

  const getDelegationScore = (task: KeyTask) => task.impactRating - task.effortRating;
  
  const getDelegationRecommendation = (score: number) => {
    if (score >= 4) return { text: 'Excellent to delegate', color: 'text-emerald-600' };
    if (score >= 1) return { text: 'Good to delegate', color: 'text-green-600' };
    if (score === 0) return { text: 'Consider delegating', color: 'text-yellow-600' };
    return { text: 'Keep on your plate', color: 'text-gray-600' };
  };

  const saveTasks = useCallback((tasksToSave: KeyTask[]) => {
    const formattedTasks = tasksToSave.map(task => ({
      title: task.title,
      description: task.description,
      impactRating: task.impactRating,
      effortRating: task.effortRating,
      estimatedHours: task.estimatedHours,
      category: task.category
    }));
    
    onDataChange({
      keyTasks: formattedTasks as any,
      talentWorkHours,
      talentWorkTimezone
    });
  }, [talentWorkHours, talentWorkTimezone, onDataChange]);

  const handleRegenerate = useCallback(() => {
    setIsAnalysisModalOpen(true);
    setAnalysisStage('initializing');
    setAnalysisProgress(0);
    
    Sentry.captureMessage('[REFACTORED] Key Tasks - Analysis triggered', {
      level: 'info',
      tags: {
        component: 'StepKeyTasksRefactored',
        action: 'regenerate_analysis'
      }
    });
    
    if (onAiAnalyze) {
      onAiAnalyze();
    }
  }, [onAiAnalyze]);

  // Auto-trigger analysis if no tasks (moved here after handleRegenerate is defined)
  useEffect(() => {
    if (tasks.length === 0 && !isLoading && onAiAnalyze && !hasTriggeredAnalysisRef.current) {
      const timer = setTimeout(() => {
        hasTriggeredAnalysisRef.current = true;
        if (onAiAnalyze) {
          handleRegenerate();
        }
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [tasks.length, isLoading, onAiAnalyze, handleRegenerate]);

  const handleAddTask = useCallback(() => {
    setSelectedTask(null);
    setSelectedTaskIndex(null);
    setIsEditModalOpen(true);
  }, []);

  const handleEditTask = useCallback((task: KeyTask, index: number) => {
    setSelectedTask(task);
    setSelectedTaskIndex(index);
    setIsEditModalOpen(true);
  }, []);

  const handleSaveTask = useCallback((task: KeyTask) => {
    let newTasks: KeyTask[];
    
    if (selectedTaskIndex !== null) {
      newTasks = [...tasks];
      newTasks[selectedTaskIndex] = { ...task, id: tasks[selectedTaskIndex].id };
    } else {
      newTasks = [...tasks, { ...task, id: `task-${Date.now()}` }];
    }
    
    setTasks(newTasks);
    saveTasks(newTasks);
    setIsEditModalOpen(false);
  }, [selectedTaskIndex, tasks, saveTasks]);

  const handleDeleteTask = useCallback((index: number) => {
    const newTasks = tasks.filter((_, i) => i !== index);
    setTasks(newTasks);
    saveTasks(newTasks);
  }, [tasks, saveTasks]);

  const handleRefineTask = useCallback((task: KeyTask, index: number) => {
    setSelectedTask(task);
    setSelectedTaskIndex(index);
    setIsRefinementOpen(true);
  }, []);

  const handleAcceptRefinement = useCallback((refinedTask: any) => {
    if (selectedTaskIndex !== null) {
      const newTasks = [...tasks];
      newTasks[selectedTaskIndex] = {
        ...newTasks[selectedTaskIndex],
        title: refinedTask.title,
        description: refinedTask.description,
        impactRating: refinedTask.impactRating || newTasks[selectedTaskIndex].impactRating,
        effortRating: refinedTask.effortRating || newTasks[selectedTaskIndex].effortRating,
        estimatedHours: refinedTask.estimatedHours || newTasks[selectedTaskIndex].estimatedHours
      };
      setTasks(newTasks);
      saveTasks(newTasks);
    }
    setIsRefinementOpen(false);
  }, [selectedTaskIndex, tasks, saveTasks]);

  // Filter and sort tasks
  const filteredTasks = useMemo(() => {
    let filtered = [...tasks];
    
    // Apply search filter
    if (searchQuery) {
      filtered = filtered.filter(task =>
        task.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        task.description.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    
    // Apply tab filter
    if (activeTab === 'delegate') {
      filtered = filtered.filter(task => getDelegationScore(task) >= 1);
    } else if (activeTab === 'keep') {
      filtered = filtered.filter(task => getDelegationScore(task) < 1);
    }
    
    // Sort by delegation score (highest first)
    return filtered.sort((a, b) => getDelegationScore(b) - getDelegationScore(a));
  }, [tasks, searchQuery, activeTab]);

  // Calculate statistics
  const stats = useMemo(() => {
    const totalTasks = tasks.length;
    const delegateTasks = tasks.filter(task => getDelegationScore(task) >= 1).length;
    const totalHours = tasks.reduce((sum, task) => sum + (task.estimatedHours || 0), 0);
    const delegateHours = tasks
      .filter(task => getDelegationScore(task) >= 1)
      .reduce((sum, task) => sum + (task.estimatedHours || 0), 0);
    
    return {
      totalTasks,
      delegateTasks,
      keepTasks: totalTasks - delegateTasks,
      totalHours,
      delegateHours,
      keepHours: totalHours - delegateHours,
      delegationPercentage: totalTasks > 0 ? (delegateTasks / totalTasks) * 100 : 0
    };
  }, [tasks]);

  const canProceed = tasks.length >= 3;

  return (
    <>
      <AIAnalysisProgressModal
        isOpen={isAnalysisModalOpen}
        onClose={() => setIsAnalysisModalOpen(false)}
        analysisProgress={analysisProgress}
        analysisStage={analysisStage}
      />

      {isEditModalOpen && (
        <TaskEditModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          task={selectedTask}
          onSave={(task: any) => handleSaveTask(task as KeyTask)}
          onDelete={selectedTaskIndex !== null ? () => {
            handleDeleteTask(selectedTaskIndex);
            setIsEditModalOpen(false);
          } : undefined}
        />
      )}

      {selectedTask && isRefinementOpen && (
        <TaskRefinementDialog
          open={isRefinementOpen}
          onOpenChange={setIsRefinementOpen}
          task={{
            title: selectedTask.title,
            description: selectedTask.description,
            category: selectedTask.category || 'operations',
            impactRating: selectedTask.impactRating,
            effortRating: selectedTask.effortRating,
            estimatedHours: selectedTask.estimatedHours
          }}
          taskIndex={selectedTaskIndex!}
          shareToken={shareToken}
          meetingId={meetingId}
          onAcceptRefinement={handleAcceptRefinement}
        />
      )}

      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <h2 className="text-3xl font-bold text-gray-900">Key Tasks & Responsibilities</h2>
          <p className="text-gray-600 max-w-2xl mx-auto">
            Define and prioritize tasks for your virtual assistant. 
            Use our delegation scoring to identify what to delegate vs. keep on your plate.
          </p>
        </div>

        {/* Statistics Dashboard */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="border-0 shadow-sm bg-gradient-to-br from-blue-50 to-blue-100">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-blue-600">Total Tasks</p>
                  <p className="text-2xl font-bold text-gray-900">{stats.totalTasks}</p>
                  <p className="text-xs text-gray-600 mt-1">{stats.totalHours} hours/week</p>
                </div>
                <BarChart3 className="w-8 h-8 text-blue-500" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-sm bg-gradient-to-br from-green-50 to-green-100">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-green-600">To Delegate</p>
                  <p className="text-2xl font-bold text-gray-900">{stats.delegateTasks}</p>
                  <p className="text-xs text-gray-600 mt-1">{stats.delegateHours} hours/week</p>
                </div>
                <Users className="w-8 h-8 text-green-500" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-sm bg-gradient-to-br from-purple-50 to-purple-100">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-purple-600">Delegation Score</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {stats.delegationPercentage.toFixed(0)}%
                  </p>
                  <Progress 
                    value={stats.delegationPercentage} 
                    className="h-2 mt-2"
                  />
                </div>
                <TrendingUp className="w-8 h-8 text-purple-500" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Work Schedule */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="w-5 h-5" />
              Work Schedule
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="work-hours">Work Hours</Label>
                <Input
                  id="work-hours"
                  value={talentWorkHours}
                  onChange={(e) => {
                    setTalentWorkHours(e.target.value);
                    saveTasks(tasks);
                  }}
                  placeholder="e.g., 40 hours/week or 9 AM - 5 PM"
                />
              </div>
              
              <div>
                <Label htmlFor="timezone">Timezone</Label>
                <Popover open={timezoneOpen} onOpenChange={setTimezoneOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-expanded={timezoneOpen}
                      className="w-full justify-between"
                    >
                      <div className="flex items-center gap-2">
                        <Globe className="w-4 h-4" />
                        <span>{talentWorkTimezone || 'Select timezone...'}</span>
                      </div>
                      {currentTimeInZone && (
                        <span className="text-xs text-gray-500">{currentTimeInZone}</span>
                      )}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-full p-0">
                    <Command>
                      <CommandInput placeholder="Search timezone..." />
                      <CommandEmpty>No timezone found.</CommandEmpty>
                      <CommandGroup className="max-h-64 overflow-auto">
                        {sortedTimezones.map((tz) => (
                          <CommandItem
                            key={tz.value}
                            value={tz.value}
                            onSelect={(value) => {
                              setTalentWorkTimezone(value);
                              setTimezoneOpen(false);
                              saveTasks(tasks);
                            }}
                          >
                            {tz.label}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Tasks Management */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Tasks & Responsibilities</CardTitle>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  onClick={handleRegenerate}
                  disabled={isLoading || !onAiAnalyze}
                >
                  <RefreshCw className={cn("w-4 h-4 mr-2", isLoading && "animate-spin")} />
                  Regenerate
                </Button>
                <Button onClick={handleAddTask}>
                  <Plus className="w-4 h-4 mr-2" />
                  Add Task
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {/* Search and Tabs */}
            <div className="space-y-4 mb-6">
              <Input
                placeholder="Search tasks..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="max-w-sm"
              />
              
              <Tabs value={activeTab} onValueChange={(value: any) => setActiveTab(value)}>
                <TabsList className="grid w-full max-w-md grid-cols-3">
                  <TabsTrigger value="all">
                    All Tasks ({stats.totalTasks})
                  </TabsTrigger>
                  <TabsTrigger value="delegate">
                    Delegate ({stats.delegateTasks})
                  </TabsTrigger>
                  <TabsTrigger value="keep">
                    Keep ({stats.keepTasks})
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            {/* Tasks List */}
            {filteredTasks.length === 0 ? (
              <div className="text-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600">
                  {tasks.length === 0 
                    ? "Analyzing your requirements to generate tasks..." 
                    : "No tasks match your filter"}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredTasks.map((task, index) => {
                  const score = getDelegationScore(task);
                  const recommendation = getDelegationRecommendation(score);
                  const category = TASK_CATEGORIES[task.category || 'operations'];
                  
                  return (
                    <Card 
                      key={task.id}
                      className={cn(
                        "border transition-all hover:shadow-md",
                        score >= 4 && "border-emerald-200 bg-emerald-50/30",
                        score >= 1 && score < 4 && "border-green-200 bg-green-50/30",
                        score === 0 && "border-yellow-200 bg-yellow-50/30",
                        score < 0 && "border-gray-200"
                      )}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-start gap-4">
                          {/* Category Icon */}
                          <div className={cn(
                            "p-2 rounded-lg border",
                            category.color
                          )}>
                            <span className="text-xl">{category.icon}</span>
                          </div>
                          
                          {/* Task Content */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2 mb-2">
                              <h4 className="font-semibold text-gray-900">{task.title}</h4>
                              <Badge variant="secondary" className="text-xs">
                                {category.label}
                              </Badge>
                            </div>
                            
                            <p className="text-sm text-gray-700 mb-3">{task.description}</p>
                            
                            {/* Metrics */}
                            <div className="flex items-center gap-6 text-sm">
                              <div className="flex items-center gap-2">
                                <span className="text-gray-500">Impact:</span>
                                <div className="flex items-center gap-1">
                                  <div className="w-24 h-2 bg-gray-200 rounded-full overflow-hidden">
                                    <div 
                                      className="h-full bg-blue-500 transition-all"
                                      style={{ width: `${(task.impactRating / 10) * 100}%` }}
                                    />
                                  </div>
                                  <span className="font-medium">{task.impactRating}/10</span>
                                </div>
                              </div>
                              
                              <div className="flex items-center gap-2">
                                <span className="text-gray-500">Effort:</span>
                                <div className="flex items-center gap-1">
                                  <div className="w-24 h-2 bg-gray-200 rounded-full overflow-hidden">
                                    <div 
                                      className="h-full bg-orange-500 transition-all"
                                      style={{ width: `${(task.effortRating / 10) * 100}%` }}
                                    />
                                  </div>
                                  <span className="font-medium">{task.effortRating}/10</span>
                                </div>
                              </div>
                              
                              {task.estimatedHours && (
                                <div className="flex items-center gap-1 text-gray-600">
                                  <Clock className="w-4 h-4" />
                                  <span>{task.estimatedHours} hrs/week</span>
                                </div>
                              )}
                            </div>
                            
                            {/* Delegation Recommendation */}
                            <div className="flex items-center justify-between mt-3">
                              <div className="flex items-center gap-2">
                                <Target className={cn("w-4 h-4", recommendation.color)} />
                                <span className={cn("font-medium text-sm", recommendation.color)}>
                                  {recommendation.text}
                                </span>
                                <Badge 
                                  variant="outline" 
                                  className={cn(
                                    "text-xs font-bold",
                                    score >= 4 && "border-emerald-500 text-emerald-700",
                                    score >= 1 && score < 4 && "border-green-500 text-green-700",
                                    score === 0 && "border-yellow-500 text-yellow-700",
                                    score < 0 && "border-gray-500 text-gray-700"
                                  )}
                                >
                                  Score: {score > 0 ? '+' : ''}{score}
                                </Badge>
                              </div>
                              
                              {/* Actions */}
                              <div className="flex items-center gap-2">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleRefineTask(task, index)}
                                >
                                  <Sparkles className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleEditTask(task, index)}
                                >
                                  <Edit2 className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleDeleteTask(index)}
                                  className="text-red-600 hover:text-red-700"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Guidance */}
        {tasks.length > 0 && tasks.length < 3 && (
          <Alert className="border-yellow-200 bg-yellow-50">
            <AlertCircle className="w-4 h-4 text-yellow-600" />
            <AlertDescription>
              Add at least 3 key tasks to proceed. Use the AI analysis to generate tasks from your meeting or add them manually.
            </AlertDescription>
          </Alert>
        )}

        {/* Navigation */}
        <div className="flex justify-between pt-4">
          <Button variant="outline" onClick={onBack} disabled={isLoading}>
            Back
          </Button>
          
          <Button 
            onClick={onNext}
            disabled={!canProceed || isLoading}
            className="min-w-[120px]"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                Continue
                <ChevronRight className="w-4 h-4 ml-2" />
              </>
            )}
          </Button>
        </div>
      </div>
    </>
  );
}