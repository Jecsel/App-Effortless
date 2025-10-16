// Step 5: Key Tasks & Responsibilities Component
import { useState, useEffect, useMemo, useCallback, memo, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Plus, X, Clock, MapPin, Briefcase, Loader2, Edit, TrendingUp, ChevronRight, Target, Filter, Search, Zap, Globe, Check } from 'lucide-react';
import { AIFieldIndicator } from '@/components/ui/ai-field-indicator';
import { FieldVersionButton } from '@/components/ui/field-version-button';
import { TaskEditModal } from './TaskEditModal';
import { useDebounce } from '@/hooks/useDebounce';
import { 
  sortedTimezones, 
  detectUserTimezone, 
  getTimezoneOption, 
  formatTimezoneDisplay,
  getCurrentTimeInTimezone
} from '@/data/timezones';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { AIAnalysisProgressModal } from './AIAnalysisProgressModal';
import * as Sentry from '@sentry/react';
import { CoreOutcome } from '@shared/types';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { CheckCircle2, AlertTriangle, RefreshCw } from 'lucide-react';

// Core Role Outcomes types and validation (temporary until shared types are available)
interface CoreRoleOutcomes {
  Communication: CoreOutcome;
  Bookkeeping: CoreOutcome;
  'Operations/Compliance': CoreOutcome;
  'Systems/Processes': CoreOutcome;
}

const CORE_ROLE_CATEGORIES = ['Communication', 'Bookkeeping', 'Operations/Compliance', 'Systems/Processes'] as const;
const TASK_FORMAT_PATTERN = /^[A-Z][a-z]+\s+[A-Z][a-zA-Z\s]*\s+(in|using|with|via|through)\s+[A-Z][a-zA-Z\s]*\s+(within|every|by|at)\s+[A-Za-z0-9\s]+$/;

function validateTaskFormat(task: string): boolean {
  return TASK_FORMAT_PATTERN.test(task);
}

function createDefaultCoreOutcomes(): CoreRoleOutcomes {
  return {
    Communication: {
      outcomeName: 'Communication',
      successExplanation: 'Clear and timely communication with clients and prospects, maintaining professional relationships and quick response times.',
      tasks: []
    },
    Bookkeeping: {
      outcomeName: 'Bookkeeping',
      successExplanation: 'Accurate and up-to-date financial records with timely processing of invoices and expense tracking.',
      tasks: []
    },
    'Operations/Compliance': {
      outcomeName: 'Operations/Compliance',
      successExplanation: 'Smooth daily operations with compliance requirements met and processes followed consistently.',
      tasks: []
    },
    'Systems/Processes': {
      outcomeName: 'Systems/Processes',
      successExplanation: 'Well-maintained systems and documented processes that support business efficiency and scalability.',
      tasks: []
    }
  };
}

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
  coreOutcomes?: CoreRoleOutcomes; // Updated to use CoreRoleOutcomes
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
  isInVideoContext?: boolean;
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
  aiSuggestions,
  isInVideoContext = false
}: StepKeyTasksProps) {
  // Modal state management
  const [isAnalysisModalOpen, setIsAnalysisModalOpen] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [analysisStage, setAnalysisStage] = useState<'initializing' | 'analyzing' | 'extracting' | 'finalizing' | 'complete'>('initializing');
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  
  const [keyTasks, setKeyTasks] = useState<KeyTask[]>(initialData.keyTasks || []);
  const [coreOutcomes, setCoreOutcomes] = useState<CoreRoleOutcomes>(
    initialData.coreOutcomes || createDefaultCoreOutcomes()
  );
  // Local state for grouped outcomes (when in array format)
  const [localGroupedOutcomes, setLocalGroupedOutcomes] = useState<any[]>([]);
  const [talentWorkHours, setTalentWorkHours] = useState(initialData.talentWorkHours || '');
  const [talentWorkTimezone, setTalentWorkTimezone] = useState(initialData.talentWorkTimezone || '');
  
  // TaskSync state
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'success' | 'error'>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [tasksSynced, setTasksSynced] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<KeyTask | null>(null);
  const [selectedTaskIndex, setSelectedTaskIndex] = useState<number | null>(null);
  
  const { toast } = useToast();
  const [filterType, setFilterType] = useState<'all' | 'delegate' | 'keep'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearchQuery = useDebounce(searchQuery, 300);
  const [timezoneOpen, setTimezoneOpen] = useState(false);
  const [currentTimeInZone, setCurrentTimeInZone] = useState<string>('');
  const [newTaskInputs, setNewTaskInputs] = useState<Record<string, string>>({});
  const [addingTaskCategories, setAddingTaskCategories] = useState<Set<string>>(new Set());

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


  // Track if we've auto-triggered analysis to avoid infinite loops
  const hasAutoTriggered = useRef(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  // Fetch Step 4 data to get outcome-grouped information
  const { data: step4Data, isLoading: step4Loading } = useQuery({
    queryKey: shareToken 
      ? [`/api/shared-workflow/${shareToken}/step/4/data`]
      : [`/api/shared-workflow/meeting/${meetingId}/step/4/data`],
    enabled: !!(shareToken || meetingId),
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Transform Step 4 data to outcomes array
  const transformStep4ToOutcomes = (step4: any) => {
    if (!step4?.stepData) return [];
    
    const stepData = step4.stepData;
    
    // Check for coreObjectives array (from Step 4 API)
    if (stepData.coreObjectives && Array.isArray(stepData.coreObjectives)) {
      const grouped = stepData.coreObjectives.reduce((acc: any, task: any) => {
        if (!task.outcome) return acc;
        
        if (!acc[task.outcome]) {
          acc[task.outcome] = {
            outcomeName: task.outcome,
            successExplanation: task.outcomeExplanation || '',
            tasks: []
          };
        }
        
        acc[task.outcome].tasks.push(task.title);
        return acc;
      }, {});
      
      return Object.values(grouped);
    }
    
    return [];
  };

  // Transform keyTasks with outcome information into coreOutcomes array
  const transformTasksToOutcomes = (tasks: any[]) => {
    if (!tasks || tasks.length === 0) return [];
    
    // Check if tasks have outcome information
    const tasksWithOutcomes = tasks.filter(task => task.outcome && task.outcomeExplanation);
    if (tasksWithOutcomes.length > 0) {
      // Group tasks by outcome
      const outcomeGroups: Record<string, any> = {};
      tasksWithOutcomes.forEach(task => {
        const outcomeName = task.outcome;
        if (!outcomeGroups[outcomeName]) {
          outcomeGroups[outcomeName] = {
            outcomeName: outcomeName,
            successExplanation: task.outcomeExplanation,
            tasks: []
          };
        }
        outcomeGroups[outcomeName].tasks.push(task.title);
      });
      return Object.values(outcomeGroups);
    }
    
    // If tasks don't have outcome information, create default groupings based on task content
    const defaultGroups: Record<string, any> = {
      'Service Delivery': {
        outcomeName: 'Service Delivery',
        successExplanation: 'Maximizing lead response efficiency, systematically managing pricing and quoting processes for business growth.',
        tasks: []
      },
      'Client Communication': {
        outcomeName: 'Client Communication',
        successExplanation: 'Clear and timely client communication maintaining professional relationships with quick response times.',
        tasks: []
      },
      'Business Operations': {
        outcomeName: 'Business Operations',
        successExplanation: 'Streamlined operations with efficient processes that support business scalability and growth.',
        tasks: []
      }
    };
    
    // Categorize tasks based on keywords
    tasks.forEach(task => {
      const title = task.title?.toLowerCase() || '';
      const description = task.description?.toLowerCase() || '';
      const combined = title + ' ' + description;
      
      if (combined.includes('quote') || combined.includes('price') || combined.includes('sheet') || combined.includes('excel')) {
        defaultGroups['Service Delivery'].tasks.push(task.title);
      } else if (combined.includes('lead') || combined.includes('respond') || combined.includes('facebook') || combined.includes('messenger') || combined.includes('communication')) {
        defaultGroups['Client Communication'].tasks.push(task.title);
      } else {
        defaultGroups['Business Operations'].tasks.push(task.title);
      }
    });
    
    // Filter out empty groups and return
    return Object.values(defaultGroups).filter(group => group.tasks.length > 0);
  };

  // Update local grouped outcomes when initial data changes
  useEffect(() => {
    if (Array.isArray(initialData.coreOutcomes)) {
      setLocalGroupedOutcomes(initialData.coreOutcomes);
    }
  }, [initialData.coreOutcomes]);

  // Memoized outcomes to render with clear precedence
  const outcomesToRender = useMemo(() => {
    let outcomes: any[] = [];
    
    // Always try to transform keyTasks first if they exist
    if (initialData.keyTasks && initialData.keyTasks.length > 0) {
      const transformedOutcomes = transformTasksToOutcomes(initialData.keyTasks);
      if (transformedOutcomes.length > 0) {
        console.log('📊 Using Step 5 keyTasks transformed outcomes:', transformedOutcomes.length, 'outcomes');
        outcomes = transformedOutcomes;
      }
    }
    // Precedence 2: localGroupedOutcomes if available
    else if (localGroupedOutcomes.length > 0) {
      console.log('📊 Using localGroupedOutcomes (array format)');
      outcomes = localGroupedOutcomes;
    }
    // Precedence 3: initialData.coreOutcomes (if array) → render as-is
    else if (initialData.coreOutcomes && Array.isArray(initialData.coreOutcomes)) {
      console.log('📊 Using initialData.coreOutcomes (array format)');
      outcomes = initialData.coreOutcomes;
    }
    // Precedence 4: Step 4 data → transform
    else if (step4Data) {
      const step4Outcomes = transformStep4ToOutcomes(step4Data);
      if (step4Outcomes.length > 0) {
        console.log('📊 Using Step 4 transformed outcomes:', step4Outcomes.length, 'outcomes');
        outcomes = step4Outcomes;
      }
    }
    
    // Return outcomes without destructive modifications
    // Only apply display formatting, not data filtering
    const displayOutcomes = outcomes.map(outcome => ({
      ...outcome,
      // Keep full success explanation
      successExplanation: outcome.successExplanation || 'How these tasks ensure success: Tasks directly support this outcome.',
      // Keep all tasks, don't filter or truncate
      tasks: Array.isArray(outcome.tasks) 
        ? outcome.tasks.filter((t: any) => t && t.length > 0)
        : []
    }));
    
    console.log('📊 Display outcomes:', displayOutcomes.length, 'outcomes with task counts:', 
      displayOutcomes.map(o => o.tasks.length).join(', '));
    
    return displayOutcomes;
  }, [localGroupedOutcomes, initialData.coreOutcomes, step4Data, initialData.keyTasks]);

  // Update data when initialData changes (without triggering saves)
  useEffect(() => {
    console.log('🔍 StepKeyTasks Debug:', {
      hasKeyTasks: !!initialData.keyTasks,
      keyTasksCount: initialData.keyTasks?.length,
      firstTask: initialData.keyTasks?.[0],
      hasCoreOutcomes: !!initialData.coreOutcomes,
      coreOutcomesType: typeof initialData.coreOutcomes,
      isArrayCoreOutcomes: Array.isArray(initialData.coreOutcomes)
    });
    
    if (initialData.keyTasks) {
      // Convert any legacy tasks to new format
      const convertedTasks = initialData.keyTasks.map(convertLegacyTask);
      setKeyTasks(convertedTasks);
    }
    
    if (initialData.coreOutcomes) {
      // Check if coreOutcomes is an array (AI-generated) or object (manual categories)
      if (!Array.isArray(initialData.coreOutcomes)) {
        setCoreOutcomes(initialData.coreOutcomes);
      }
      // For array format, the component uses outcomesToRender computed from initialData
    } else {
      // Always ensure we have the default structure
      setCoreOutcomes(createDefaultCoreOutcomes());
    }
    if (initialData.talentWorkHours !== undefined) {
      setTalentWorkHours(initialData.talentWorkHours);
    }
    if (initialData.talentWorkTimezone !== undefined) {
      // Fix bad timezone values that might have been saved
      let timezone = initialData.talentWorkTimezone;
      if (timezone === 'Australian Eastern Time (implied)' || 
          timezone === 'Australian Eastern Time') {
        timezone = 'Australia/Sydney';
      } else if (timezone === 'New Zealand Time') {
        timezone = 'Pacific/Auckland';
      }
      setTalentWorkTimezone(timezone);
    }
  }, [initialData, convertLegacyTask]);

  // Auto-trigger key task generation when Step 5 loads with approved objectives but no key tasks
  useEffect(() => {
    // Check if Step 4 data is loaded and ready
    if (!step4Data || step4Loading || isLoading) return;
    
    // Check if we've already auto-triggered to avoid infinite loops
    if (hasAutoTriggered.current) return;
    
    // Check if there are approved objectives in Step 4
    const stepData = (step4Data as any)?.stepData;
    const coreObjectives = stepData?.coreObjectives;
    
    if (!coreObjectives || !Array.isArray(coreObjectives)) return;
    
    const hasApprovedObjectives = coreObjectives.some((obj: any) => {
      // Handle both string and object formats
      if (typeof obj === 'string') return false; // String format doesn't have approval
      return obj.isApproved === true;
    });
    
    // Check if key tasks are already generated
    const hasKeyTasks = initialData.keyTasks && initialData.keyTasks.length > 0;
    const hasCoreOutcomes = initialData.coreOutcomes && 
      (Array.isArray(initialData.coreOutcomes) ? initialData.coreOutcomes.length > 0 : 
       Object.keys(initialData.coreOutcomes).some(key => (initialData.coreOutcomes as any)[key].tasks?.length > 0));
    
    // If there are approved objectives but no key tasks or outcomes, auto-trigger generation
    if (hasApprovedObjectives && !hasKeyTasks && !hasCoreOutcomes) {
      console.log('🚀 Auto-triggering key task generation: Approved objectives found, no key tasks present');
      
      // Mark that we've auto-triggered to prevent loops
      hasAutoTriggered.current = true;
      
      // Show the analysis modal (skip if in video context)
      if (!isInVideoContext) {
        setIsAnalysisModalOpen(true);
        setAnalysisStage('initializing');
        setAnalysisProgress(0);
        setAnalysisError(null);
      }
      
      // Log to Sentry
      Sentry.captureMessage('[APP.EVA] Key Tasks - Auto-triggered generation', {
        level: 'info',
        tags: {
          component: 'StepKeyTasks',
          action: 'auto_trigger',
          trigger_type: 'approved_objectives_no_tasks'
        },
        extra: {
          approvedObjectivesCount: coreObjectives.filter((obj: any) => obj.isApproved).length,
          totalObjectives: coreObjectives.length
        }
      });
      
      // Trigger the AI analysis
      setTimeout(() => {
        onAiAnalyze();
      }, 100);
    }
  }, [step4Data, step4Loading, initialData.keyTasks, initialData.coreOutcomes, isLoading, onAiAnalyze]);

  // Auto-detect timezone on component mount if not set or fix bad values
  useEffect(() => {
    if (!talentWorkTimezone) {
      const detectedTimezone = detectUserTimezone();
      console.log('🌍 Auto-detected timezone:', detectedTimezone);
      setTalentWorkTimezone(detectedTimezone);
      // Notify parent component of the change
      onDataChange({
        keyTasks,
        coreOutcomes,
        talentWorkHours,
        talentWorkTimezone: detectedTimezone
      });
    } else if (
      talentWorkTimezone === 'Australian Eastern Time (implied)' || 
      talentWorkTimezone === 'Australian Eastern Time'
    ) {
      // Fix bad timezone value that was previously saved
      const correctedTimezone = 'Australia/Sydney';
      console.log('🔧 Fixing bad timezone value:', talentWorkTimezone, '->', correctedTimezone);
      setTalentWorkTimezone(correctedTimezone);
      // Update the parent to save the corrected value
      onDataChange({
        keyTasks,
        coreOutcomes,
        talentWorkHours,
        talentWorkTimezone: correctedTimezone
      });
    }
  }, [talentWorkTimezone]); // Watch for timezone changes

  // Update current time display when timezone changes
  useEffect(() => {
    if (talentWorkTimezone) {
      const updateTime = () => {
        const time = getCurrentTimeInTimezone(talentWorkTimezone);
        setCurrentTimeInZone(time);
      };
      
      updateTime();
      const interval = setInterval(updateTime, 60000); // Update every minute
      
      return () => clearInterval(interval);
    }
  }, [talentWorkTimezone]);

  // Auto-trigger AI analysis when no tasks are found
  const hasTriggeredAnalysisRef = useRef(false);
  useEffect(() => {
    // Only auto-trigger if:
    // 1. No tasks exist
    // 2. Not currently loading
    // 3. AI analyze callback is available
    // 4. Haven't already triggered in this session
    if (
      keyTasks.length === 0 && 
      !isLoading && 
      onAiAnalyze && 
      !hasTriggeredAnalysisRef.current
    ) {
      // Add a small delay to ensure the component is fully mounted
      const timeoutId = setTimeout(() => {
        console.log('🤖 Auto-triggering AI analysis for key tasks...');
        hasTriggeredAnalysisRef.current = true;
        
        // Show progress modal (skip if in video context)
        if (!isInVideoContext) {
          setIsAnalysisModalOpen(true);
          setAnalysisStage('initializing');
          setAnalysisProgress(0);
          setAnalysisError(null);
        }
        
        // Log to Sentry
        Sentry.captureMessage('[APP.EVA] Key Tasks - Modal triggered (auto)', {
          level: 'info',
          tags: {
            component: 'StepKeyTasks',
            action: 'modal_triggered',
            trigger_type: 'auto'
          }
        });
        
        onAiAnalyze();
      }, 2000); // 2 second delay to allow user to see the UI first

      return () => clearTimeout(timeoutId);
    }
  }, [keyTasks.length, isLoading, onAiAnalyze]);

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
      coreOutcomes,
      talentWorkHours,
      talentWorkTimezone
    });
  }, [selectedTaskIndex, keyTasks, coreOutcomes, talentWorkHours, talentWorkTimezone, onDataChange]);

  const handleDeleteTask = useCallback(() => {
    if (selectedTaskIndex !== null) {
      const newTasks = keyTasks.filter((_, i) => i !== selectedTaskIndex);
      setKeyTasks(newTasks);
      onDataChange({
        keyTasks: newTasks,
        coreOutcomes,
        talentWorkHours,
        talentWorkTimezone
      });
    }
  }, [selectedTaskIndex, keyTasks, coreOutcomes, talentWorkHours, talentWorkTimezone, onDataChange]);

  // Memoized calculation functions for better performance
  const getDelegationScore = useCallback((task: KeyTask) => task.impactRating - task.effortRating, []);
  
  const getDelegationColor = useCallback((score: number) => {
    if (score >= 4) return 'bg-emerald-100 text-emerald-800 border-emerald-300'; // Excellent delegation candidate
    if (score >= 1) return 'bg-green-100 text-green-800 border-green-200'; // Good delegation candidate
    if (score === 0) return 'bg-yellow-100 text-yellow-800 border-yellow-200'; // Consider for delegation
    return 'bg-gray-100 text-gray-700 border-gray-200'; // Keep on your plate
  }, []);
  
  const getDelegationRecommendation = useCallback((score: number) => {
    if (score >= 4) return 'Excellent to delegate';
    if (score >= 1) return 'Good to delegate';
    if (score === 0) return 'Consider delegating';
    return 'Keep on plate';
  }, []);
  
  const getPriorityColor = useCallback((impact: number) => {
    if (impact >= 8) return 'bg-green-100 text-green-700 border-green-200';
    if (impact >= 5) return 'bg-yellow-100 text-yellow-700 border-yellow-200';
    return 'bg-blue-100 text-blue-700 border-blue-200';
  }, []);
  
  const getPriorityLabel = useCallback((impact: number) => {
    if (impact >= 8) return 'High';
    if (impact >= 5) return 'Medium';
    return 'Low';
  }, []);

  // Render task card function
  const renderTaskCard = useCallback((task: KeyTask, index: number) => {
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
        className={`group relative border-2 rounded-lg p-4 hover:shadow-md cursor-pointer transition-all ${
          delegationScore >= 4 ? 'border-emerald-200 bg-emerald-50/30' :
          delegationScore >= 1 ? 'border-green-200 bg-green-50/30' :
          delegationScore === 0 ? 'border-yellow-200 bg-yellow-50/30' :
          'border-gray-200 bg-white'
        }`}
        onClick={() => openEditModal(task, originalIndex)}
      >
        {/* Delegation Indicator Strip */}
        {delegationScore >= 1 && (
          <div className={`absolute -left-0.5 top-4 bottom-4 w-1 rounded-r ${
            delegationScore >= 4 ? 'bg-emerald-500' :
            'bg-green-500'
          }`} />
        )}
        
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-2">
              <h4 className="font-semibold text-gray-900">
                {task.title}
              </h4>
            </div>
            <p className="text-sm text-gray-700 leading-relaxed">
              {task.description}
            </p>
            
            {/* Task Meta Info */}
            <div className="flex items-center gap-4 mt-3">
              {task.estimatedHours && (
                <div className="flex items-center gap-1 text-xs text-gray-500">
                  <Clock className="w-3 h-3" />
                  <span>{task.estimatedHours} hrs/week</span>
                </div>
              )}
              
              {/* Delegation Recommendation Text */}
              <div className="flex items-center gap-1 text-xs font-medium">
                <Target className={`w-3 h-3 ${
                  delegationScore >= 4 ? 'text-emerald-600' :
                  delegationScore >= 1 ? 'text-green-600' :
                  delegationScore === 0 ? 'text-yellow-600' :
                  'text-gray-500'
                }`} />
                <span className={
                  delegationScore >= 4 ? 'text-emerald-700' :
                  delegationScore >= 1 ? 'text-green-700' :
                  delegationScore === 0 ? 'text-yellow-700' :
                  'text-gray-600'
                }>
                  {getDelegationRecommendation(delegationScore)}
                </span>
              </div>
            </div>
          </div>
          
          <div className="flex flex-col items-end gap-2">
            {/* Priority and Score Badges */}
            <div className="flex items-center gap-2">
              {task.priority ? (
                <Badge className={`border ${
                  task.priority === 'high' 
                    ? 'bg-red-100 text-red-700 border-red-200' 
                    : task.priority === 'medium'
                    ? 'bg-yellow-100 text-yellow-700 border-yellow-200'
                    : 'bg-green-100 text-green-700 border-green-200'
                }`}>
                  {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}
                </Badge>
              ) : (
                <Badge className={`${getPriorityColor(task.impactRating)} border`}>
                  {getPriorityLabel(task.impactRating)}
                </Badge>
              )}
              
              <Badge className={`${getDelegationColor(delegationScore)} border font-semibold`}>
                {delegationScore > 0 ? '+' : ''}{delegationScore}
              </Badge>
            </div>
            
            {/* Impact/Effort Meters */}
            <div className="flex flex-col gap-1 text-xs mt-1">
              <div className="flex items-center gap-2">
                <span className="text-gray-500 w-10">Impact</span>
                <div className="flex items-center gap-1">
                  <div className="w-20 h-2 bg-gray-200 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-blue-500 transition-all"
                      style={{ width: `${(task.impactRating / 10) * 100}%` }}
                    />
                  </div>
                  <span className="text-gray-700 font-medium w-4">{task.impactRating}</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-gray-500 w-10">Effort</span>
                <div className="flex items-center gap-1">
                  <div className="w-20 h-2 bg-gray-200 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-orange-500 transition-all"
                      style={{ width: `${(task.effortRating / 10) * 100}%` }}
                    />
                  </div>
                  <span className="text-gray-700 font-medium w-4">{task.effortRating}</span>
                </div>
              </div>
            </div>
            
            {/* Edit indicator */}
            <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-gray-600 transition-colors mt-auto" />
          </div>
        </div>
      </div>
    );
  }, [keyTasks, getDelegationScore, getDelegationRecommendation, getPriorityColor, getPriorityLabel, getDelegationColor, openEditModal]);

  // Handle progress updates based on isLoading prop
  useEffect(() => {
    if (isLoading === false && isAnalysisModalOpen && analysisStage !== 'initializing') {
      // Analysis complete
      if (analysisProgress > 10) {
        setAnalysisStage('complete');
        setAnalysisProgress(100);
        
        // Save key tasks after AI generation completes
        console.log('💾 Saving AI-generated key tasks to backend...');
        
        // Log to Sentry for monitoring
        Sentry.captureMessage('[APP.EVA] Key Tasks AI Generation Complete - Saving', {
          level: 'info',
          tags: {
            component: 'StepKeyTasks',
            action: 'ai_generation_save',
            stage: 'complete'
          },
          extra: {
            keyTasksCount: keyTasks.length,
            hasCoreOutcomes: !!coreOutcomes,
            hasGroupedOutcomes: localGroupedOutcomes.length > 0
          }
        });
        
        // Trigger save by calling onDataChange with current data
        const saveData = {
          keyTasks,
          coreOutcomes: localGroupedOutcomes.length > 0 ? localGroupedOutcomes as any : coreOutcomes,
          talentWorkHours,
          talentWorkTimezone
        };
        
        onDataChange(saveData);
        console.log('✅ Key tasks saved after AI generation');
        
        // Close modal after a short delay
        setTimeout(() => {
          setIsAnalysisModalOpen(false);
          setAnalysisProgress(0);
          setAnalysisStage('initializing');
        }, 1500);
      }
    } else if (isLoading === true && isAnalysisModalOpen) {
      // Update progress based on stage
      const progressInterval = setInterval(() => {
        setAnalysisProgress(prev => {
          if (prev >= 90) {
            clearInterval(progressInterval);
            return 90;
          }
          return prev + Math.random() * 15;
        });
        
        // Update stage based on progress
        setAnalysisStage(prev => {
          if (analysisProgress > 60 && prev !== 'finalizing') return 'finalizing';
          if (analysisProgress > 30 && prev !== 'extracting') return 'extracting';
          if (analysisProgress > 10 && prev !== 'analyzing') return 'analyzing';
          return prev;
        });
      }, 1000);
      
      return () => clearInterval(progressInterval);
    }
  }, [isLoading, isAnalysisModalOpen, analysisStage, analysisProgress]);

  // Memoized filtering and sorting
  const filteredAndSortedTasks = useMemo(() => {
    let filtered = [...keyTasks];
    
    // Apply search filter with debounced query
    if (debouncedSearchQuery) {
      filtered = filtered.filter(task => 
        task.title.toLowerCase().includes(debouncedSearchQuery.toLowerCase()) ||
        task.description.toLowerCase().includes(debouncedSearchQuery.toLowerCase())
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
  }, [keyTasks, debouncedSearchQuery, filterType, getDelegationScore]);

  // Core Role Outcomes handlers
  const handleAddTaskToCategory = useCallback((category: keyof CoreRoleOutcomes, task: string) => {
    if (!validateTaskFormat(task)) {
      alert('Task must follow "Verb Noun Tool Frequency" format (e.g., "Respond to Leads in Facebook Messenger Within 5 Minutes")');
      return;
    }

    const newCoreOutcomes = {
      ...coreOutcomes,
      [category]: {
        ...coreOutcomes[category],
        tasks: [...coreOutcomes[category].tasks, task]
      }
    };
    
    setCoreOutcomes(newCoreOutcomes);
    onDataChange({
      keyTasks,
      coreOutcomes: newCoreOutcomes,
      talentWorkHours,
      talentWorkTimezone
    });
  }, [coreOutcomes, keyTasks, talentWorkHours, talentWorkTimezone, onDataChange]);

  const handleRemoveTaskFromCategory = useCallback((category: keyof CoreRoleOutcomes, taskIndex: number) => {
    const newCoreOutcomes = {
      ...coreOutcomes,
      [category]: {
        ...coreOutcomes[category],
        tasks: coreOutcomes[category].tasks.filter((_: string, index: number) => index !== taskIndex)
      }
    };
    
    setCoreOutcomes(newCoreOutcomes);
    onDataChange({
      keyTasks,
      coreOutcomes: newCoreOutcomes,
      talentWorkHours,
      talentWorkTimezone
    });
  }, [coreOutcomes, keyTasks, talentWorkHours, talentWorkTimezone, onDataChange]);

  const handleUpdateSuccessExplanation = useCallback((category: keyof CoreRoleOutcomes, explanation: string) => {
    const newCoreOutcomes = {
      ...coreOutcomes,
      [category]: {
        ...coreOutcomes[category],
        successExplanation: explanation
      }
    };
    
    setCoreOutcomes(newCoreOutcomes);
    onDataChange({
      keyTasks,
      coreOutcomes: newCoreOutcomes,
      talentWorkHours,
      talentWorkTimezone
    });
  }, [coreOutcomes, keyTasks, talentWorkHours, talentWorkTimezone, onDataChange]);

  // Check if we have tasks in any category for proceed validation
  const canProceed = useMemo(() => {
    // Check grouped outcomes from memoized data first
    if (outcomesToRender.length > 0) {
      return outcomesToRender.some((outcome: any) => outcome.tasks && outcome.tasks.length > 0);
    }
    
    // Fallback to predefined categories when no grouped outcomes available
    return CORE_ROLE_CATEGORIES.some(category => 
      coreOutcomes[category as keyof CoreRoleOutcomes].tasks.length > 0
    );
  }, [outcomesToRender, coreOutcomes]);
  
  // Handle TaskSync sync
  const handleSyncTasks = useCallback(async () => {
    if (!canProceed) {
      toast({
        title: "No tasks to sync",
        description: "Please ensure you have tasks before syncing.",
        variant: "destructive"
      });
      return;
    }
    
    setIsSyncing(true);
    setSyncStatus('syncing');
    setSyncError(null);
    
    try {
      const response = await apiRequest(`/api/shared-workflow/${shareToken}/sync-tasks`, {
        method: 'POST'
      });
      
      if (response.success && response.syncStatus) {
        if (response.syncStatus.success) {
          setSyncStatus('success');
          setTasksSynced(true);
          toast({
            title: "Tasks synced successfully!",
            description: `${response.syncStatus.taskCount} tasks have been synced to TaskSync.`,
          });
          
          // Update the workflow data after successful sync
          onDataChange({
            keyTasks: outcomesToRender.length > 0 ? 
              outcomesToRender.flatMap((outcome: any) => outcome.tasks || []) : 
              keyTasks,
            coreOutcomes,
            talentWorkHours,
            talentWorkTimezone
          });
        } else {
          setSyncStatus('error');
          setSyncError(response.syncStatus.error || 'Failed to sync tasks');
          toast({
            title: "Sync failed",
            description: response.syncStatus.error || "Failed to sync tasks to TaskSync. You can retry or continue.",
            variant: "destructive"
          });
        }
      } else {
        throw new Error('Unexpected response format');
      }
    } catch (error: any) {
      setSyncStatus('error');
      setSyncError(error.message || 'Failed to sync tasks');
      toast({
        title: "Sync error", 
        description: "Unable to sync tasks. Please check your connection and try again.",
        variant: "destructive"
      });
    } finally {
      setIsSyncing(false);
    }
  }, [canProceed, shareToken, outcomesToRender, keyTasks, coreOutcomes, talentWorkHours, talentWorkTimezone, onDataChange, toast]);

  // Optimistic navigation with loading state
  const handleNext = useCallback(() => {
    setIsTransitioning(true);
    onNext();
    // Reset after transition (will be cleared when component unmounts)
    setTimeout(() => setIsTransitioning(false), 2000);
  }, [onNext]);

  // Handlers for grouped outcomes (new hierarchical display)
  const handleRemoveTaskFromOutcome = useCallback((outcomeIndex: number, taskIndex: number) => {
    // Create a copy of the outcomes and remove the task
    const updatedOutcomes = outcomesToRender.map((outcome: any, index: number) => {
      if (index === outcomeIndex) {
        return {
          ...outcome,
          tasks: outcome.tasks.filter((_: string, tIndex: number) => tIndex !== taskIndex)
        };
      }
      return outcome;
    });

    // Update local state
    setLocalGroupedOutcomes(updatedOutcomes);
    
    // Show saving indicator
    setSaveStatus('saving');
    
    // Log save operation
    console.log('💾 Saving after task removal');
    Sentry.captureMessage('[APP.EVA] Key Task Removed - Saving', {
      level: 'info',
      tags: {
        component: 'StepKeyTasks',
        action: 'task_removed',
        outcomeIndex: outcomeIndex.toString(),
        taskIndex: taskIndex.toString()
      }
    });

    // Update the parent component with the modified outcomes
    // Store as array format for AI-generated outcomes
    onDataChange({
      keyTasks,
      coreOutcomes: updatedOutcomes as any, // Maintain array format for grouped outcomes
      talentWorkHours,
      talentWorkTimezone
    });
    
    // Show saved status
    setSaveStatus('saved');
    setTimeout(() => {
      setSaveStatus('idle');
    }, 2000);
  }, [outcomesToRender, keyTasks, talentWorkHours, talentWorkTimezone, onDataChange]);

  const handleEditTaskInOutcome = useCallback((outcomeIndex: number, taskIndex: number) => {
    // Get the task to edit
    const outcome = outcomesToRender[outcomeIndex];
    const taskToEdit = outcome.tasks[taskIndex];
    
    // For now, show an alert with the task - in future this could open a modal
    const newTaskText = prompt('Edit task:', taskToEdit);
    
    if (newTaskText && newTaskText !== taskToEdit) {
      // Create a copy of the outcomes and update the task
      const updatedOutcomes = outcomesToRender.map((outcome: any, index: number) => {
        if (index === outcomeIndex) {
          const updatedTasks = [...outcome.tasks];
          updatedTasks[taskIndex] = newTaskText;
          return {
            ...outcome,
            tasks: updatedTasks
          };
        }
        return outcome;
      });

      // Update local state
      setLocalGroupedOutcomes(updatedOutcomes);

      // Update the parent component
      onDataChange({
        keyTasks,
        coreOutcomes: updatedOutcomes as any, // Maintain array format for grouped outcomes
        talentWorkHours,
        talentWorkTimezone
      });
    }
  }, [outcomesToRender, keyTasks, talentWorkHours, talentWorkTimezone, onDataChange]);

  // State moved to top-level declarations above

  // Migration function to move legacy tasks to Core Role Outcomes
  const migrateLegacyTasks = useCallback(() => {
    if (keyTasks.length > 0 && !CORE_ROLE_CATEGORIES.some(cat => coreOutcomes[cat as keyof CoreRoleOutcomes].tasks.length > 0)) {
      const newCoreOutcomes = { ...coreOutcomes };
      
      keyTasks.forEach((task) => {
        // Categorize tasks based on their content
        let category: keyof CoreRoleOutcomes;
        const title = task.title.toLowerCase();
        const description = task.description.toLowerCase();
        
        if (title.includes('quote') || title.includes('estimate') || title.includes('project') || description.includes('project') || title.includes('schedule') || title.includes('timeline')) {
          category = 'Operations/Compliance';
        } else if (title.includes('accounting') || title.includes('invoice') || title.includes('financial') || title.includes('expense') || description.includes('financial')) {
          category = 'Bookkeeping';
        } else if (title.includes('communication') || title.includes('client') || title.includes('lead') || title.includes('response') || description.includes('communication') || description.includes('client')) {
          category = 'Communication';
        } else {
          category = 'Systems/Processes';
        }
        
        // Convert task to proper format
        const taskText = task.title;
        if (!newCoreOutcomes[category].tasks.includes(taskText)) {
          newCoreOutcomes[category].tasks.push(taskText);
        }
      });
      
      setCoreOutcomes(newCoreOutcomes);
      // Clear legacy tasks after migration
      setKeyTasks([]);
    }
  }, [keyTasks, coreOutcomes, setCoreOutcomes, setKeyTasks]);

  // Auto-migrate legacy tasks on component mount
  useEffect(() => {
    migrateLegacyTasks();
  }, [migrateLegacyTasks]);

  // Category UI Component
  const renderCategorySection = useCallback((category: keyof CoreRoleOutcomes) => {
    const outcome = coreOutcomes[category];
    const newTask = newTaskInputs[category] || '';
    const isAddingTask = addingTaskCategories.has(category);

    return (
      <Card key={category} className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <div className={`w-4 h-4 rounded ${
              category === 'Communication' ? 'bg-blue-500' :
              category === 'Bookkeeping' ? 'bg-green-500' :
              category === 'Operations/Compliance' ? 'bg-orange-500' :
              'bg-purple-500'
            }`} />
            {category}
            <Badge variant="outline" className="ml-auto">
              {outcome.tasks.length} task{outcome.tasks.length !== 1 ? 's' : ''}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Success Explanation */}
          <div>
            <Label htmlFor={`${category}-explanation`} className="text-sm font-medium">
              Success Definition
            </Label>
            <Textarea
              id={`${category}-explanation`}
              value={outcome.successExplanation}
              onChange={(e) => handleUpdateSuccessExplanation(category, e.target.value)}
              placeholder="Describe what success looks like for this category..."
              className="mt-1"
              rows={2}
              data-testid={`textarea-success-${category.toLowerCase().replace('/', '-')}`}
            />
          </div>

          {/* Tasks List */}
          <div>
            <Label className="text-sm font-medium">Tasks (Verb Noun Tool Frequency format)</Label>
            <div className="space-y-2 mt-2">
              {outcome.tasks.map((task: string, taskIndex: number) => (
                <div key={taskIndex} className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg group">
                  <div className="flex-1">
                    <span className={`text-sm ${validateTaskFormat(task) ? 'text-gray-900' : 'text-red-600'}`}>
                      {task}
                    </span>
                    {!validateTaskFormat(task) && (
                      <div className="text-xs text-red-500 mt-1">
                        ⚠ Task should follow "Verb Noun Tool Frequency" format
                      </div>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemoveTaskFromCategory(category, taskIndex)}
                    className="opacity-0 group-hover:opacity-100 transition-opacity"
                    data-testid={`button-remove-task-${category.toLowerCase().replace('/', '-')}-${taskIndex}`}
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              ))}
              
              {/* Add Task Form */}
              {isAddingTask ? (
                <div className="flex gap-2">
                  <Input
                    value={newTask}
                    onChange={(e) => setNewTaskInputs(prev => ({ ...prev, [category]: e.target.value }))}
                    placeholder="e.g., Respond to Leads in Facebook Messenger Within 5 Minutes"
                    className="flex-1"
                    data-testid={`input-new-task-${category.toLowerCase().replace('/', '-')}`}
                  />
                  <Button
                    onClick={() => {
                      if (newTask.trim()) {
                        handleAddTaskToCategory(category, newTask.trim());
                        setNewTaskInputs(prev => ({ ...prev, [category]: '' }));
                        setAddingTaskCategories(prev => {
                          const next = new Set(prev);
                          next.delete(category);
                          return next;
                        });
                      }
                    }}
                    size="sm"
                    data-testid={`button-save-task-${category.toLowerCase().replace('/', '-')}`}
                  >
                    <Check className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setNewTaskInputs(prev => ({ ...prev, [category]: '' }));
                      setAddingTaskCategories(prev => {
                        const next = new Set(prev);
                        next.delete(category);
                        return next;
                      });
                    }}
                    size="sm"
                    data-testid={`button-cancel-task-${category.toLowerCase().replace('/', '-')}`}
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              ) : (
                <Button
                  variant="ghost"
                  onClick={() => setAddingTaskCategories(prev => new Set(prev).add(category))}
                  className="w-full justify-start text-gray-500 border-2 border-dashed border-gray-300 hover:border-gray-400"
                  data-testid={`button-add-task-${category.toLowerCase().replace('/', '-')}`}
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Add task to {category}
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }, [coreOutcomes, handleAddTaskToCategory, handleRemoveTaskFromCategory, handleUpdateSuccessExplanation, newTaskInputs, addingTaskCategories, setNewTaskInputs, setAddingTaskCategories]);

  return (
    <>
      {/* AI Analysis Progress Modal - Disabled for plain text workflow */}
      {/* <AIAnalysisProgressModal
        isOpen={isAnalysisModalOpen}
        onClose={() => {
          setIsAnalysisModalOpen(false);
          setAnalysisError(null);
        }}
        analysisProgress={analysisProgress}
        analysisStage={analysisStage}
        analysisType="keyTasks"
      /> */}
      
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
            <Button onClick={() => {
              // Show progress modal (skip if in video context)
              if (!isInVideoContext) {
                setIsAnalysisModalOpen(true);
                setAnalysisStage('initializing');
                setAnalysisProgress(0);
                setAnalysisError(null);
              }
              
              // Log to Sentry
              Sentry.captureMessage('[APP.EVA] Key Tasks - Modal triggered (manual)', {
                level: 'info',
                tags: {
                  component: 'StepKeyTasks',
                  action: 'modal_triggered',
                  trigger_type: 'manual'
                }
              });
              
              onAiAnalyze();
            }} disabled={isLoading} className="ml-4">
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
          {/* Core Role Outcomes - AI Generated */}
          <div className="mb-8">
            <div className="mb-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Core Role Objectives & Key Tasks</h3>
              <p className="text-sm text-gray-600 mb-4">
                Your primary business objectives, each with specific tasks that directly contribute to achieving them. Tasks are organized by the outcome they support.
              </p>
            </div>
            
            {/* Re-analyze button - only in development */}
            {import.meta.env.MODE === 'development' && (
              <div className="flex justify-center mb-4">
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => {
                  if (!isInVideoContext) {
                    setIsAnalysisModalOpen(true);
                    setAnalysisStage('initializing');
                    setAnalysisProgress(0);
                    setAnalysisError(null);
                  }
                  onAiAnalyze();
                }}
                disabled={isLoading}
                className="gap-2"
              >
                <Loader2 className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                Re-analyze Key Tasks
              </Button>
              </div>
            )}
            
            {/* Render grouped outcomes with loading state */}
            <div className="space-y-8">
              {step4Loading && outcomesToRender.length === 0 && (
                <div className="flex items-center justify-center py-8" data-testid="loading-outcomes">
                  <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                  <span className="ml-2 text-gray-600">Loading outcome data...</span>
                </div>
              )}
              {outcomesToRender.length > 0 ? (
                <div className="space-y-6" data-testid="group-outcomes-container">
                  {outcomesToRender.map((outcome: any, index: number) => (
                    <div key={index} className="bg-white border rounded-lg p-6" data-testid={`group-outcome-${index}`}>
                      {/* Core Role Objective Header */}
                      <div className="mb-4">
                        <h4 className="text-lg font-semibold text-gray-900 flex items-start gap-2 mb-2">
                          <Target className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
                          <span>{outcome.outcomeName || outcome.title}</span>
                        </h4>
                        {outcome.successExplanation && (
                          <p className="text-sm text-gray-600 ml-7 leading-relaxed">
                            {outcome.successExplanation}
                          </p>
                        )}
                      </div>
                      
                      {/* Tasks as Bulleted List */}
                      <div className="ml-7">
                        {outcome.tasks && outcome.tasks.length > 0 ? (
                          <ul className="space-y-2">
                            {outcome.tasks.map((task: string, taskIndex: number) => (
                              <li 
                                key={taskIndex}
                                className="flex items-start gap-2 group"
                                data-testid={`group-outcome-task-${index}-${taskIndex}`}
                              >
                                <span className="text-blue-600 mt-1.5 flex-shrink-0">•</span>
                                <div className="flex-1 flex items-start justify-between">
                                  <span className="text-gray-700 leading-relaxed">
                                    {typeof task === 'object' && task && 'text' in task ? (task as any).text : task}
                                  </span>
                                  {/* Subtle edit/remove buttons on hover */}
                                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity ml-2">
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="h-6 w-6 p-0 text-gray-400 hover:text-gray-600"
                                      onClick={() => handleEditTaskInOutcome(index, taskIndex)}
                                    >
                                      <Edit className="w-3 h-3" />
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="h-6 w-6 p-0 text-gray-400 hover:text-red-600"
                                      onClick={() => handleRemoveTaskFromOutcome(index, taskIndex)}
                                    >
                                      <X className="w-3 h-3" />
                                    </Button>
                                  </div>
                                </div>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-gray-500 italic">
                            No tasks defined for this outcome
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                // Fallback to individual task cards when no grouped outcomes available
                <>
                  {keyTasks.length > 0 ? (
                    <>
                      {/* Task filtering and search */}
                      <div className="flex flex-col sm:flex-row gap-4 mb-6">
                        <div className="flex-1">
                          <div className="relative">
                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                            <Input
                              placeholder="Search tasks..."
                              value={searchQuery}
                              onChange={(e) => setSearchQuery(e.target.value)}
                              className="pl-10"
                              data-testid="search-tasks"
                            />
                          </div>
                        </div>
                        <Select value={filterType} onValueChange={(value: 'all' | 'delegate' | 'keep') => setFilterType(value)}>
                          <SelectTrigger className="w-full sm:w-48" data-testid="filter-tasks">
                            <SelectValue placeholder="Filter tasks" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all" data-testid="filter-all">All Tasks</SelectItem>
                            <SelectItem value="delegate" data-testid="filter-delegate">Good to Delegate</SelectItem>
                            <SelectItem value="keep" data-testid="filter-keep">Keep Yourself</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Individual Task Cards */}
                      <div className="grid gap-4">
                        {filteredAndSortedTasks.map((task, index) => (
                          <div key={index}>
                            {renderTaskCard(task, index)}
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="text-center py-12 text-gray-500">
                      <Briefcase className="w-12 h-12 mx-auto mb-3 opacity-50" />
                      <p className="text-lg font-medium mb-2">No Tasks Added Yet</p>
                      <p className="text-sm max-w-md mx-auto">
                        Start building your role by adding key tasks and responsibilities. Use AI analysis to automatically extract tasks from your meeting data.
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
      </CardContent>
    </Card>

    {/* Work Schedule Section */}
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clock className="w-5 h-5" />
          Work Schedule
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <Label htmlFor="work-hours">Work Hours per Week</Label>
            <Input
              id="work-hours"
              placeholder="e.g., 20 hours"
              value={talentWorkHours}
              onChange={(e) => {
                setTalentWorkHours(e.target.value);
                onDataChange({
                  keyTasks,
                  coreOutcomes,
                  talentWorkHours: e.target.value,
                  talentWorkTimezone
                });
              }}
              data-testid="input-work-hours"
            />
          </div>
          <div>
            <Label htmlFor="work-timezone">Work Timezone</Label>
            <Popover open={timezoneOpen} onOpenChange={setTimezoneOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-expanded={timezoneOpen}
                  className="justify-between"
                  data-testid="select-timezone"
                >
                  {talentWorkTimezone ? (
                    <span className="flex items-center gap-2">
                      <Globe className="w-4 h-4" />
                      {(() => {
                        const option = getTimezoneOption(talentWorkTimezone);
                        return option ? formatTimezoneDisplay(option) : talentWorkTimezone;
                      })()}
                      {currentTimeInZone && (
                        <span className="text-xs text-gray-500 ml-2">
                          ({currentTimeInZone})
                        </span>
                      )}
                    </span>
                  ) : (
                    "Select timezone..."
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-80 p-0">
                <Command>
                  <CommandInput placeholder="Search timezone..." />
                  <CommandEmpty>No timezone found.</CommandEmpty>
                  <CommandGroup className="max-h-60 overflow-auto">
                    {sortedTimezones.map((option) => (
                      <CommandItem
                        key={option.value}
                        value={option.label}
                        onSelect={() => {
                          setTalentWorkTimezone(option.value);
                          onDataChange({
                            keyTasks,
                            coreOutcomes,
                            talentWorkHours,
                            talentWorkTimezone: option.value
                          });
                          setTimezoneOpen(false);
                        }}
                      >
                        <Check
                          className={cn(
                            "mr-2 h-4 w-4",
                            talentWorkTimezone === option.value ? "opacity-100" : "opacity-0"
                          )}
                        />
                        {option.label}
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

    {/* Sync Status Alert */}
    {syncStatus === 'success' && (
      <Alert className="mb-4 border-green-200 bg-green-50">
        <CheckCircle2 className="h-4 w-4 text-green-600" />
        <AlertDescription className="text-green-800">
          Tasks successfully synced to TaskSync! You can now proceed to the final review.
        </AlertDescription>
      </Alert>
    )}
    
    {syncStatus === 'error' && (
      <Alert className="mb-4 border-yellow-200 bg-yellow-50">
        <AlertTriangle className="h-4 w-4 text-yellow-600" />
        <AlertDescription className="text-yellow-800">
          {syncError || 'Failed to sync tasks. You can retry or continue without syncing.'}
        </AlertDescription>
      </Alert>
    )}
    
    {/* Navigation */}
    <div className="flex justify-between items-center pt-6">
      <Button variant="outline" onClick={onBack} data-testid="button-back">
        Back
      </Button>
      
      <div className="flex gap-2">
        {!tasksSynced && (
          <Button
            onClick={handleSyncTasks}
            disabled={!canProceed || isSyncing}
            variant="default"
            data-testid="button-sync-tasks"
          >
            {isSyncing ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Syncing Tasks...
              </>
            ) : syncStatus === 'error' ? (
              <>
                <RefreshCw className="w-4 h-4 mr-2" />
                Retry Sync
              </>
            ) : (
              <>
                <Zap className="w-4 h-4 mr-2" />
                Approve & Sync Tasks
              </>
            )}
          </Button>
        )}
        
        <Button 
          onClick={handleNext} 
          disabled={!tasksSynced || isTransitioning}
          variant={tasksSynced ? "default" : "outline"}
          data-testid="button-next"
        >
          {isTransitioning ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Processing...
            </>
          ) : (
            <>
              {tasksSynced ? 'Continue to Final Review' : 'Next (Sync Required)'}
            </>
          )}
        </Button>
      </div>
    </div>
      </div>

      {/* Task Edit Modal */}
      <TaskEditModal
        isOpen={isModalOpen}
        task={selectedTask}
        onClose={closeModal}
        onSave={handleSaveTask}
        onDelete={handleDeleteTask}
      />
    </>
  );
});