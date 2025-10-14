import React, { useState, useEffect, useCallback, useMemo, useRef, startTransition } from 'react';
import { useParams } from 'wouter';
import { useSharedWorkflow } from '@/hooks/useSharedWorkflow';
import { useLocalStorageBackup } from '@/hooks/useLocalStorageBackup';
import { useConnectionStatus } from '@/hooks/useConnectionStatus';
import { useSaveQueue } from '@/hooks/useSaveQueue';
import { useOptimizedSave } from '@/hooks/useOptimizedSave';
import { useProgressiveSave } from '@/hooks/useProgressiveSave';
import { TypeformProgressBar } from './TypeformProgressBar';
import { TypeformStepWrapper } from './TypeformStepWrapper';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SmartIndustryMultiSelector } from '@/components/ui/smart-industry-multi-selector';
import { SmartClientTypeSelector } from '@/components/ui/smart-client-type-selector';
import { SmartSoftwareSelector } from '@/components/ui/smart-software-selector';
import { SmartChallengeSelector } from '@/components/ui/smart-challenge-selector';
import { TimeAllocationSection } from './TimeAllocationSection';
import { BusyImpactRatingsGroup } from './BusyImpactRatingsGroup';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import RefinementDialog from './RefinementDialog';
import { TaskRefinementDialog } from './TaskRefinementDialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Plus, X, Loader2, CheckCircle, Heart, Pencil, Check, RefreshCw, Sparkles } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { AIAnalysisProgressModal } from './AIAnalysisProgressModal';
import { AIFieldIndicator } from '@/components/ui/ai-field-indicator';
import { useToast } from '@/hooks/use-toast';
import * as Sentry from '@sentry/react';
import { apiRequest } from '@/lib/queryClient';

interface TypeformQuestion {
  id: string;
  section: string;
  fieldPath: string;
  question: string;
  description?: string;
  type: 'text' | 'email' | 'textarea' | 'select' | 'multi-input' | 'industry-selector' | 'number' | 'objectives' | 'tasks' | 'rating-group';
  required: boolean;
  placeholder?: string;
  options?: { value: string; label: string }[];
  validation?: (value: any) => string | undefined;
  aiAnalysisField?: string;
  hint?: string;
  // For rating-group type
  fields?: Array<{
    id: string;
    fieldPath: string;
    responseKey: string;
  }>;
}

interface TypeformAnalysisWorkflowProps {
  shareToken: string;
  meetingId?: number;
  mode?: 'typeform';
}

export function TypeformAnalysisWorkflow({ shareToken, meetingId }: TypeformAnalysisWorkflowProps) {
  const { toast } = useToast();
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [responses, setResponses] = useState<Record<string, any>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [aiInsights, setAiInsights] = useState<Record<string, any>>({});
  const [aiMetadata, setAiMetadata] = useState<Record<string, any>>({});
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState<{
    stage: 'initializing' | 'analyzing' | 'complete';
    currentStep: number;
    totalSteps: number;
    message: string;
  }>({
    stage: 'initializing',
    currentStep: 0,
    totalSteps: 4,
    message: ''
  });
  const [isCompleting, setIsCompleting] = useState(false);
  const [showThankYou, setShowThankYou] = useState(false);
  const [dataInitialized, setDataInitialized] = useState(false);
  const [saveTimer, setSaveTimer] = useState<NodeJS.Timeout | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [useOptimizedMode, setUseOptimizedMode] = useState(true); // Toggle for optimized vs immediate saves
  const [lastSavedResponses, setLastSavedResponses] = useState<Record<string, any>>({});
  const [analysisType, setAnalysisType] = useState<'roleObjectives' | 'keyTasks'>('roleObjectives'); // Explicit analysis type tracking
  
  // Re-analysis state for objectives
  const [isReAnalyzing, setIsReAnalyzing] = useState(false);
  const [showVersionComparison, setShowVersionComparison] = useState(false);
  const [alternativeObjectives, setAlternativeObjectives] = useState<any[]>([]);
  
  // Re-analysis state for tasks
  const [showTasksVersionComparison, setShowTasksVersionComparison] = useState(false);
  const [alternativeTasks, setAlternativeTasks] = useState<any[]>([]);
  const [selectedTaskVersions, setSelectedTaskVersions] = useState<Record<number, 'current' | 'alternative'>>({});
  const [currentTaskPage, setCurrentTaskPage] = useState(0);
  const TASKS_PER_PAGE = 4;
  
  // Progress tracking for apply updates
  const [isApplyingBatch, setIsApplyingBatch] = useState(false);
  
  // Refinement state for individual objectives
  const [isRefining, setIsRefining] = useState(false);
  const [isRefinementDialogOpen, setIsRefinementDialogOpen] = useState(false);
  const [refinementObjective, setRefinementObjective] = useState<any>(null);
  const [refinementObjectiveIndex, setRefinementObjectiveIndex] = useState<number>(0);
  const [selectedVersions, setSelectedVersions] = useState<Record<number, 'current' | 'alternative'>>({});
  
  // Refinement state for individual tasks
  const [isTaskRefinementDialogOpen, setIsTaskRefinementDialogOpen] = useState(false);
  const [refinementTask, setRefinementTask] = useState<any>(null);
  const [refinementTaskIndex, setRefinementTaskIndex] = useState<number>(0);
  
  // State for editing Core Responsibilities and Success Metrics
  const [editingStates, setEditingStates] = useState<Record<string, { editingResponsibilities: boolean; editingMetrics: boolean }>>({});
  
  // Track which steps have been marked as complete
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set());
  
  // State for single field re-analysis
  const [isReAnalyzingField, setIsReAnalyzingField] = useState(false);
  const [showPromptDialog, setShowPromptDialog] = useState(false);
  const [lastAnalysisPrompt, setLastAnalysisPrompt] = useState<{
    fieldName: string;
    prompt: string;
    aiModel?: string;
    aiProvider?: string;
    confidence?: number;
  } | null>(null);
  
  const workflow = useSharedWorkflow({ shareToken, meetingId });
  const {
    workflowState,
    workflowData,
    ghlContactId, // Extract GHL contact ID
    isInitialized,
    isInitializing,
    updateStepData,
    getStepData,
    analyzeStep,
    completeWorkflow,
    markStepComplete
  } = workflow;
  
  console.log('TypeformAnalysisWorkflow initialized with shareToken:', shareToken);
  console.log('Workflow isInitialized:', isInitialized);
  
  // Initialize localStorage backup
  const { 
    saveToLocalStorage, 
    loadFromLocalStorage, 
    clearLocalStorage,
    hasBackup,
    getBackupAge 
  } = useLocalStorageBackup(shareToken);
  
  // Initialize connection monitoring
  const { isOnline, connectionQuality } = useConnectionStatus();
  
  // Initialize save queue for offline support
  const { 
    queueSave, 
    processQueue, 
    hasQueuedItems, 
    queueLength 
  } = useSaveQueue({
    onSave: async (stepNum: number, data: any) => {
      await updateStepData(stepNum, data);
    },
    isOnline,
    connectionQuality
  });
  
  // Initialize optimized save for batching changes
  const {
    queueOptimizedSave,
    flushPendingChanges,
    pendingChangesCount,
    isSavingBatch
  } = useOptimizedSave({
    onSave: async (stepNum: number, changes: any) => {
      if (isOnline) {
        await updateStepData(stepNum, changes);
      } else {
        queueSave(stepNum, changes);
      }
    },
    maxBatchSize: 5,
    batchDelay: 2000,
    getMetadata: () => ({
      lastQuestionIndex: currentQuestionIndex,
      lastQuestionId: currentQuestion?.id,
      lastSection: currentQuestion?.section,
      timestamp: new Date().toISOString()
    })
  });
  
  // Initialize progressive save strategy
  const {
    trackChange,
    forceSave: forceProgressiveSave,
    changeCount
  } = useProgressiveSave({
    onSave: async () => {
      await flushPendingChanges();
    },
    changeThreshold: 5,
    timeInterval: 30000, // 30 seconds
    enabled: isOnline
  });
  
  // Define all questions in sequence
  const questions: TypeformQuestion[] = useMemo(() => {
    // Get the participant's name for dynamic descriptions
    const participantName = responses.step1?.fullName?.trim() || '';
    
    return [
    // Personal Profile Section (Step 1)
    {
      id: 'fullName',
      section: 'Personal Profile',
      fieldPath: 'step1.fullName',
      question: "What's your full name?",
      type: 'text',
      required: true,
      placeholder: 'Enter your full name',
      hint: "We'll use this to personalize your experience"
    },
    {
      id: 'email',
      section: 'Personal Profile',
      fieldPath: 'step1.email',
      question: "What's your email address?",
      type: 'email',
      required: true,
      placeholder: 'your@email.com',
      validation: (value: string) => {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(value)) return 'Please enter a valid email address';
        return undefined;
      }
    },
    {
      id: 'mobile',
      section: 'Personal Profile',
      fieldPath: 'step1.mobile',
      question: "What's your phone number?",
      type: 'text',
      required: false,
      placeholder: 'Enter your phone number',
      hint: "We'll use this to contact you if needed"
    },
    {
      id: 'birthday',
      section: 'Personal Profile',
      fieldPath: 'step1.birthday',
      question: "What's your date of birth?",
      type: 'text',
      required: false,
      placeholder: 'DD/MM/YYYY',
      hint: 'Optional - helps us personalize your experience'
    },
    {
      id: 'passions',
      section: 'Personal Profile',
      fieldPath: 'step1.passions',
      question: 'What are you passionate about?',
      description: 'Tell us about your interests and what drives you',
      type: 'textarea',
      required: false,
      placeholder: 'Share your passions and interests...',
      aiAnalysisField: 'passions'
    },
    {
      id: 'personality',
      section: 'Personal Profile',
      fieldPath: 'step1.personality',
      question: 'How would you describe your personality and communication style?',
      type: 'textarea',
      required: false,
      placeholder: 'Describe your personality and how you communicate...',
      aiAnalysisField: 'personality'
    },
    {
      id: 'techComfort',
      section: 'Personal Profile',
      fieldPath: 'step1.techComfortLevel',
      question: 'How comfortable are you with technology?',
      type: 'select',
      required: false,
      options: [
        { value: 'Beginner - Need help with basics', label: 'Beginner - Need help with basics' },
        { value: 'Intermediate - Can handle most tasks', label: 'Intermediate - Can handle most tasks' },
        { value: 'Advanced - Very comfortable', label: 'Advanced - Very comfortable' },
        { value: 'Expert - Can troubleshoot anything', label: 'Expert - Can troubleshoot anything' }
      ]
    },
    {
      id: 'currentReading',
      section: 'Personal Profile',
      fieldPath: 'step1.currentReading',
      question: 'What are you currently reading or learning about?',
      type: 'textarea',
      required: false,
      placeholder: 'Share what you\'re currently reading or learning...',
      aiAnalysisField: 'currentReading'
    },
    {
      id: 'freeTime',
      section: 'Personal Profile',
      fieldPath: 'step1.freeTime',
      question: 'How do you spend your free time?',
      type: 'textarea',
      required: false,
      placeholder: 'Tell us about your free time activities...',
      aiAnalysisField: 'freeTime'
    },
    
    // Business Profile Section (Step 2)
    {
      id: 'industryType',
      section: 'Business Profile',
      fieldPath: 'step2.industryType',
      question: 'What industry is your business in?',
      type: 'industry-selector',
      required: true,
      aiAnalysisField: 'industryType'
    },
    {
      id: 'businessDescription',
      section: 'Business Profile',
      fieldPath: 'step2.businessDescription',
      question: 'Describe your business',
      description: 'Tell us what your business does and how it operates',
      type: 'textarea',
      required: false,
      placeholder: 'Describe your business...',
      aiAnalysisField: 'businessDescription'
    },
    {
      id: 'businessRunningLength',
      section: 'Business Profile',
      fieldPath: 'step2.businessRunningLength',
      question: 'How long has your business been running?',
      type: 'textarea',
      required: false,
      placeholder: 'e.g., 3 years, 6 months',
      aiAnalysisField: 'businessRunningLength'
    },
    {
      id: 'website',
      section: 'Business Profile',
      fieldPath: 'step2.website',
      question: 'What is your business website?',
      description: 'Optional - Leave blank if you don\'t have one',
      type: 'text',
      required: false,
      placeholder: 'https://www.yourbusiness.com'
    },
    {
      id: 'socialPages',
      section: 'Business Profile',
      fieldPath: 'step2.socialPages',
      question: 'What are your business social media pages?',
      description: 'Add your social media links (optional)',
      type: 'multi-input',
      required: false,
      placeholder: 'Add social media link'
    },
    {
      id: 'primaryClientTypes',
      section: 'Business Profile',
      fieldPath: 'step2.primaryClientTypes',
      question: 'Who are your primary clients?',
      type: 'multi-input',
      required: false,
      placeholder: 'Add client type',
      aiAnalysisField: 'primaryClientTypes'
    },
    {
      id: 'coreCompanyValues',
      section: 'Business Profile',
      fieldPath: 'step2.coreCompanyValues',
      question: 'Do you have any Company value or Core Decision-making Drivers?',
      type: 'textarea',
      required: false,
      placeholder: 'Enter your company values or core decision-making drivers',
      aiAnalysisField: 'coreCompanyValues'
    },
    {
      id: 'currentSoftwareTools',
      section: 'Business Profile',
      fieldPath: 'step2.currentSoftwareTools',
      question: 'What software tools do you currently use?',
      type: 'multi-input',
      required: false,
      placeholder: 'Add software tool'
    },
    
    // Operational Insights Section (Step 3)
    {
      id: 'currentChallenges',
      section: 'Operational Insights',
      fieldPath: 'step3.currentChallenges',
      question: 'What are your current business challenges?',
      description: 'List the main challenges you\'re facing',
      type: 'textarea',
      required: true,
      placeholder: 'Describe your business challenges...',
      aiAnalysisField: 'currentChallenges'
    },
    {
      id: 'adminWork',
      section: 'Operational Insights',
      fieldPath: 'step3.timeAllocation.adminWork',
      question: 'What percentage of time do you spend on admin work?',
      type: 'number',
      required: false,
      placeholder: '25',
      hint: 'Enter a percentage (0-100)'
    },
    {
      id: 'clientWork',
      section: 'Operational Insights',
      fieldPath: 'step3.timeAllocation.clientWork',
      question: 'What percentage of time do you spend on client work?',
      type: 'number',
      required: false,
      placeholder: '50',
      hint: 'Enter a percentage (0-100)'
    },
    {
      id: 'businessDevelopment',
      section: 'Operational Insights',
      fieldPath: 'step3.timeAllocation.businessDevelopment',
      question: 'What percentage of time do you spend on business development?',
      type: 'number',
      required: false,
      placeholder: '15',
      hint: 'Enter a percentage (0-100)'
    },
    {
      id: 'other',
      section: 'Operational Insights',
      fieldPath: 'step3.timeAllocation.other',
      question: 'What percentage of time do you spend on other activities?',
      type: 'number',
      required: false,
      placeholder: '10',
      hint: 'Training, maintenance, misc (should total 100% with other allocations)'
    },
    {
      id: 'totalEmployees',
      section: 'Operational Insights',
      fieldPath: 'step3.teamStructure.totalEmployees',
      question: 'How many full-time employees do you have?',
      description: 'Include both office and on-site team members',
      type: 'number',
      required: false,
      placeholder: '1',
      hint: 'Enter the total number of full-time team members'
    },
    {
      id: 'teamDescription',
      section: 'Operational Insights',
      fieldPath: 'step3.teamStructure.teamDescription',
      question: 'Describe your team structure',
      description: 'Tell us about roles, specializations, and work arrangements',
      type: 'textarea',
      required: false,
      placeholder: 'Describe key roles, specializations, remote/hybrid arrangements...'
    },
    {
      id: 'busyImpactGroup',
      section: 'Operational Insights',
      fieldPath: 'step3.busyImpact',
      question: 'Rate Your Business Performance',
      description: 'Evaluate how being busy affects different aspects of your business',
      type: 'rating-group',
      required: false,
      hint: '1 = Terrible, 10 = Excellent',
      fields: [
        {
          id: 'quoteResponseScore',
          fieldPath: 'step3.busyImpact.quoteResponseScore',
          responseKey: 'quoteResponseScore'
        },
        {
          id: 'jobUpdateScore',
          fieldPath: 'step3.busyImpact.jobUpdateScore',
          responseKey: 'jobUpdateScore'
        },
        {
          id: 'communicationScore',
          fieldPath: 'step3.busyImpact.communicationScore',
          responseKey: 'communicationScore'
        },
        {
          id: 'projectCompletionScore',
          fieldPath: 'step3.busyImpact.projectCompletionScore',
          responseKey: 'projectCompletionScore'
        },
        {
          id: 'customerSatisfactionScore',
          fieldPath: 'step3.busyImpact.customerSatisfactionScore',
          responseKey: 'customerSatisfactionScore'
        },
        {
          id: 'revenueImpactScore',
          fieldPath: 'step3.busyImpact.revenueImpactScore',
          responseKey: 'revenueImpactScore'
        }
      ]
    },
    {
      id: 'goals12Months',
      section: 'Operational Insights',
      fieldPath: 'step3.goals12Months',
      question: 'What are your goals for the next 12 months?',
      type: 'textarea',
      required: false,
      placeholder: 'Describe your goals for the next 12 months...',
      aiAnalysisField: 'goals12Months'
    },
    
    // Core Role Objectives Section (Step 4)
    {
      id: 'objectives',
      section: 'Core Role Objectives',
      fieldPath: 'step4.objectives',
      question: 'Core Role Objectives',
      description: 'Define the key responsibilities and outcomes for this role',
      type: 'objectives',
      required: false,
      placeholder: 'Add an objective',
      aiAnalysisField: 'coreObjectives'
    },
    {
      id: 'keyTasks',
      section: 'Key Tasks',
      fieldPath: 'step4.keyTasks',
      question: 'Key Tasks',
      description: 'These are the comprehensive tasks and activities that will be delegated to your virtual assistant',
      type: 'tasks',
      required: false,
      placeholder: 'Add a task',
      aiAnalysisField: 'keyTasks'
    }
  ];
  }, [responses]);
  
  // Filter out Core Role Objectives and Key Tasks from regular question count
  // These are handled differently and shouldn't be counted as regular questions
  const countableQuestions = useMemo(() => {
    return questions.filter(q => 
      q.section !== 'Core Role Objectives' && q.section !== 'Key Tasks'
    );
  }, [questions]);
  
  // Group questions by section for progress tracking
  const sections = useMemo(() => {
    const sectionMap = new Map<string, TypeformQuestion[]>();
    // Use ALL questions to get ALL sections including Core Role Objectives and Key Tasks
    questions.forEach(q => {
      if (!sectionMap.has(q.section)) {
        sectionMap.set(q.section, []);
      }
      sectionMap.get(q.section)!.push(q);
    });
    
    return Array.from(sectionMap.entries()).map(([name, sectionQuestions], sectionIndex) => {
      // Calculate the starting question index for this section
      const sectionStartIndex = questions.findIndex(q => q.section === name);
      const sectionEndIndex = sectionStartIndex + sectionQuestions.length - 1;
      
      // A section is complete if we've moved past all its questions
      const isCompleted = currentQuestionIndex > sectionEndIndex;
      
      // For display purposes, show the count of countable questions for regular sections
      // But for Core Role Objectives and Key Tasks, show their actual count
      const questionsCount = (name === 'Core Role Objectives' || name === 'Key Tasks') 
        ? sectionQuestions.length 
        : sectionQuestions.filter(q => 
            q.section !== 'Core Role Objectives' && q.section !== 'Key Tasks'
          ).length;
      
      return {
        name,
        questions: questionsCount,
        completed: isCompleted
      };
    });
  }, [questions, currentQuestionIndex]);
  
  const currentQuestion = questions[currentQuestionIndex];
  
  // Check if we're on a time allocation field (adminWork, clientWork, businessDevelopment, other)
  const timeAllocationFieldIds = ['adminWork', 'clientWork', 'businessDevelopment', 'other'];
  const isTimeAllocationField = currentQuestion && timeAllocationFieldIds.includes(currentQuestion.id);
  const timeAllocationStartIndex = questions.findIndex(q => q.id === 'adminWork');
  
  // Function to check if all required fields for a step are complete
  const checkStepCompletion = useCallback((stepNumber: number, currentResponses: Record<string, any>) => {
    // Get all questions for this step
    const stepQuestions = questions.filter(q => q.fieldPath.startsWith(`step${stepNumber}.`));
    
    // Check if all required questions for this step have responses
    for (const question of stepQuestions) {
      if (question.required) {
        const response = getResponseByPath(question.fieldPath, currentResponses);
        
        // Check if response is empty
        if (response === undefined || response === null || response === '' || 
            (Array.isArray(response) && response.length === 0)) {
          return false; // Step is not complete
        }
      }
    }
    
    // All required fields are filled
    return true;
  }, [questions]);
  
  // Mark a step as complete if not already marked
  const markStepAsComplete = useCallback(async (stepNumber: number) => {
    if (!completedSteps.has(stepNumber)) {
      try {
        await markStepComplete(stepNumber);
        setCompletedSteps(prev => {
          const newSet = new Set(prev);
          newSet.add(stepNumber);
          return newSet;
        });
        console.log(`Step ${stepNumber} marked as complete`);
      } catch (error) {
        console.error(`Failed to mark step ${stepNumber} as complete:`, error);
      }
    }
  }, [completedSteps, markStepComplete]);
  
  // Helper Functions for AI Field Data Processing
  const getResponseByPath = useCallback((path: string, responses: Record<string, any>): any => {
    if (!path || !responses) return undefined;
    
    try {
      // Handle nested path like 'step1.fullName' or 'step3.timeAllocation.adminWork'
      const pathParts = path.split('.');
      let value = responses;
      
      for (const part of pathParts) {
        if (value && typeof value === 'object' && part in value) {
          value = value[part];
        } else {
          return undefined;
        }
      }
      
      return value;
    } catch (error) {
      console.warn('Error getting response by path:', error);
      return undefined;
    }
  }, []);
  
  const normalizeEvidence = useCallback((evidence: any): any[] => {
    if (!evidence) return [];
    
    // If already an array, return as is
    if (Array.isArray(evidence)) {
      return evidence.map(item => {
        if (typeof item === 'string') {
          return { quote: item };
        }
        return item;
      });
    }
    
    // If it's a string, convert to structured format
    if (typeof evidence === 'string') {
      return [{ quote: evidence }];
    }
    
    // If it's an object with evidence property
    if (evidence.evidence && Array.isArray(evidence.evidence)) {
      return evidence.evidence;
    }
    
    return [];
  }, []);
  
  const getAIFieldData = useCallback((question: TypeformQuestion) => {
    if (!question) {
      return {
        confidence: 0,
        evidence: [],
        summary: '',
        dataSource: 'unknown' as const,
        hasAnalysis: false,
        notAnalyzedReason: 'Question not found'
      };
    }
    
    // Determine the key to look for AI data
    let aiKey: string;
    
    // Special handling for objectives field - get enhanced metadata
    if (question.id === 'objectives') {
      // Try to get enhanced objectives metadata from aiMetadata
      const objectivesMetadata = aiMetadata?.objectives || aiMetadata?.coreObjectives;
      
      // Check if we have enhanced objectives metadata
      if (objectivesMetadata) {
        return {
          confidence: objectivesMetadata.confidence || 0.85,
          evidence: objectivesMetadata.evidence || objectivesMetadata.sourceQuotes || [],
          summary: objectivesMetadata.summary || 'AI analyzed all data from Steps 1-3 to generate SMART role objectives',
          dataSource: 'ai_analysis' as const,
          hasAnalysis: true,
          details: {
            analysisPrompt: objectivesMetadata.analysisPrompt || 'Database prompt not available - objectives may have been generated before prompt tracking was enabled',
            aiModel: objectivesMetadata.aiModel || 'claude-sonnet-4-20250514',
            aiProvider: objectivesMetadata.aiProvider || 'Anthropic',
            analysisTimestamp: objectivesMetadata.analysisTimestamp || new Date().toISOString(),
            sourceQuotes: objectivesMetadata.sourceQuotes || objectivesMetadata.evidence || []
          }
        };
      }
    }
    
    // Special handling for keyTasks field - get enhanced metadata
    if (question.id === 'keyTasks') {
      // Try to get key tasks metadata from aiMetadata
      const keyTasksMetadata = aiMetadata?.keyTasks || aiMetadata?.tasks;
      
      // Check if we have key tasks metadata
      if (keyTasksMetadata) {
        return {
          confidence: keyTasksMetadata.confidence || 0.82,
          evidence: keyTasksMetadata.evidence || keyTasksMetadata.sourceQuotes || [],
          summary: keyTasksMetadata.summary || 'AI analyzed all data from Steps 1-4 to generate comprehensive delegatable tasks',
          dataSource: 'ai_analysis' as const,
          hasAnalysis: true,
          details: {
            analysisPrompt: keyTasksMetadata.analysisPrompt || 'AI analyzed Core Role Objectives and all context to generate categorized tasks with impact/effort ratings',
            aiModel: keyTasksMetadata.aiModel || 'claude-sonnet-4-20250514',
            aiProvider: keyTasksMetadata.aiProvider || 'Anthropic',
            analysisTimestamp: keyTasksMetadata.analysisTimestamp || new Date().toISOString(),
            sourceQuotes: keyTasksMetadata.sourceQuotes || keyTasksMetadata.evidence || []
          }
        };
      }
    }
    
    // For team structure fields, use the consolidated metadata
    if (question.id === 'totalEmployees' || question.id === 'teamDescription') {
      aiKey = 'teamStructure';
    } else {
      aiKey = question.aiAnalysisField || question.id;
    }
    
    // Try different sources of AI metadata
    let aiData = null;
    
    // 1. Check direct aiMetadata[key]
    if (aiMetadata[aiKey]) {
      aiData = aiMetadata[aiKey];
    }
    // 2. Check aiMetadata.step?.fields[key] pattern
    else if (aiMetadata.step?.fields?.[aiKey]) {
      aiData = aiMetadata.step.fields[aiKey];
    }
    // 3. Check aiInsights[key] (legacy support)
    else if (aiInsights[aiKey]) {
      aiData = aiInsights[aiKey];
    }
    // 4. Try using the fieldPath last segment as key
    else if (question.fieldPath) {
      const fieldPathKey = question.fieldPath.split('.').pop();
      if (fieldPathKey && aiMetadata[fieldPathKey]) {
        aiData = aiMetadata[fieldPathKey];
      } else if (fieldPathKey && aiMetadata.step?.fields?.[fieldPathKey]) {
        aiData = aiMetadata.step.fields[fieldPathKey];
      }
    }
    
    // If we found AI data, process it
    if (aiData) {
      const confidence = aiData.confidence || 0;
      const rawEvidence = aiData.evidence || aiData.quotes || [];
      const evidence = normalizeEvidence(rawEvidence);
      
      return {
        confidence,
        evidence,
        summary: aiData.summary || aiData.analysis || '',
        dataSource: aiData.dataSource || 'ai_transcript' as const,
        analysisTimestamp: aiData.analysisTimestamp || aiData.timestamp,
        aiProvider: aiData.aiProvider || 'unknown',
        aiModel: aiData.aiModel || 'unknown',
        hasAnalysis: true,
        // Include the complete details field with sourceQuotes, analysisPrompt, etc.
        details: aiData.details || null
      };
    }
    
    // Check if field has a response value (manual entry)
    const fieldValue = getResponseByPath(question.fieldPath, responses);
    const hasValue = fieldValue !== undefined && fieldValue !== null && fieldValue !== '';
    
    // Determine appropriate data source and reason
    if (hasValue) {
      return {
        confidence: 0,
        evidence: [],
        summary: '',
        dataSource: 'manual_entry' as const,
        hasAnalysis: false,
        notAnalyzedReason: 'This field was filled in manually'
      };
    }
    
    return {
      confidence: 0,
      evidence: [],
      summary: '',
      dataSource: 'unknown' as const,
      hasAnalysis: false,
      notAnalyzedReason: 'No AI analysis available for this field'
    };
  }, [aiMetadata, aiInsights, responses, getResponseByPath, normalizeEvidence]);
  
  // Initialize workflow on mount
  useEffect(() => {
    if (!isInitialized && !isInitializing && shareToken) {
      // The hook will auto-initialize
    }
  }, [isInitialized, isInitializing, shareToken]);
  
  // Auto-resize task textareas when displaying tasks question
  useEffect(() => {
    // Skip auto-resize during batch updates to prevent performance issues
    if (currentQuestion?.type === 'tasks' && !isApplyingBatch) {
      // Function to resize all task textareas
      const resizeTextareas = () => {
        const textareas = document.querySelectorAll('textarea[data-testid^="task-"]');
        textareas.forEach((textarea: any) => {
          if (textarea) {
            // Always resize, even if empty
            textarea.style.height = 'auto';
            textarea.style.minHeight = '3rem';
            
            if (textarea.value) {
              // Calculate proper height based on content
              const scrollHeight = textarea.scrollHeight;
              const newHeight = Math.max(48, scrollHeight + 4); // Add small padding
              textarea.style.height = newHeight + 'px';
            } else {
              // Set minimum height for empty textareas
              textarea.style.height = '3rem';
            }
          }
        });
      };
      
      // Create observer to watch for DOM changes
      const observer = new MutationObserver(() => {
        resizeTextareas();
      });
      
      // Start observing the document for added nodes
      const targetNode = document.querySelector('[data-testid^="task-"]')?.parentElement?.parentElement;
      if (targetNode) {
        observer.observe(targetNode, { 
          childList: true, 
          subtree: true,
          characterData: true,
          attributes: true,
          attributeFilter: ['style']
        });
      }
      
      // Resize immediately
      resizeTextareas();
      
      // Also resize after delays to catch any async updates
      const timer1 = setTimeout(resizeTextareas, 100);
      const timer2 = setTimeout(resizeTextareas, 300);
      const timer3 = setTimeout(resizeTextareas, 600);
      
      return () => {
        observer.disconnect();
        clearTimeout(timer1);
        clearTimeout(timer2);
        clearTimeout(timer3);
      };
    }
  }, [currentQuestion?.type, isApplyingBatch]); // Only depend on question type, not responses
  
  // Load initial data from workflow
  useEffect(() => {
    const loadInitialData = async () => {
      if (!isInitialized || dataInitialized) return;
      
      console.log('Loading step data for typeform workflow...');
      const loadedResponses: Record<string, any> = {
        step1: {},
        step2: {},
        step3: {},
        step4: {},
        step5: {}
      };
      const loadedMetadata: Record<string, any> = {};
      
      try {
        // Fetch step 1 data with metadata
        const step1Response = await apiRequest(`/api/shared-workflow/${shareToken}/step/1/data`, {
          method: 'GET'
        });
        console.log('Step 1 API response:', step1Response);
        const step1Data = step1Response?.stepData;
        if (step1Data) {
          console.log('Step 1 data loaded:', step1Data);
          console.log('Full name from API:', step1Data.fullName);
          // Basic contact info - from GHL - Set all fields even if empty strings
          if (step1Data.fullName !== undefined && step1Data.fullName !== null) {
            loadedResponses.step1.fullName = step1Data.fullName;
            console.log('Setting fullName in loadedResponses.step1:', step1Data.fullName);
          }
          if (step1Data.email !== undefined && step1Data.email !== null) {
            loadedResponses.step1.email = step1Data.email;
          }
          if ((step1Data.mobile !== undefined && step1Data.mobile !== null) || 
              (step1Data.phone !== undefined && step1Data.phone !== null)) {
            loadedResponses.step1.mobile = step1Data.mobile || step1Data.phone;
          }
          if (step1Data.birthday !== undefined && step1Data.birthday !== null) {
            loadedResponses.step1.birthday = step1Data.birthday;
          }
          
          // Personal insights - from AI analysis - Set all fields even if empty strings
          if (step1Data.passions !== undefined && step1Data.passions !== null) {
            loadedResponses.step1.passions = step1Data.passions;
          }
          if (step1Data.personality !== undefined && step1Data.personality !== null) {
            loadedResponses.step1.personality = step1Data.personality;
          }
          
          // Map tech comfort level enum to form option values - Set even if empty
          if (step1Data.techComfortLevel !== undefined && step1Data.techComfortLevel !== null) {
            const techComfortMapping: Record<string, string> = {
              'beginner': 'Beginner - Need help with basics',
              'intermediate': 'Intermediate - Can handle most tasks', 
              'advanced': 'Advanced - Very comfortable',
              'expert': 'Expert - Can troubleshoot anything'
            };
            const mappedValue = techComfortMapping[step1Data.techComfortLevel];
            if (mappedValue) {
              loadedResponses.step1.techComfort = mappedValue;
            } else {
              // Set the raw value if no mapping exists
              loadedResponses.step1.techComfort = step1Data.techComfortLevel;
            }
          }
          
          if (step1Data.currentReading !== undefined && step1Data.currentReading !== null) {
            loadedResponses.step1.currentReading = step1Data.currentReading;
          }
          if (step1Data.freeTimeActivities !== undefined && step1Data.freeTimeActivities !== null) {
            loadedResponses.step1.freeTime = step1Data.freeTimeActivities;
          }
          
          // Load AI metadata from response
          if (step1Response?.aiMetadata) {
            console.log('Step 1 AI metadata received:', step1Response.aiMetadata);
            
            // Map Step 1 metadata fields for personal profile - using correct field names from API
            if (step1Response.aiMetadata.passions) {
              loadedMetadata.passions = {
                confidence: step1Response.aiMetadata.passions.confidence || 0.8,
                evidence: step1Response.aiMetadata.passions.details?.sourceQuotes || [],
                summary: step1Response.aiMetadata.passions.summary || 'AI-analyzed personal passions from discussion',
                dataSource: step1Response.aiMetadata.passions.dataSource || 'ai_transcript',
                hasAnalysis: true,
                details: step1Response.aiMetadata.passions.details
              };
            }
            
            if (step1Response.aiMetadata.personality) {
              loadedMetadata.personality = {
                confidence: step1Response.aiMetadata.personality.confidence || 0.8,
                evidence: step1Response.aiMetadata.personality.details?.sourceQuotes || [],
                summary: step1Response.aiMetadata.personality.summary || 'AI-analyzed personality traits',
                dataSource: step1Response.aiMetadata.personality.dataSource || 'ai_transcript',
                hasAnalysis: true,
                details: step1Response.aiMetadata.personality.details
              };
            }
            
            if (step1Response.aiMetadata.techComfortLevel) {
              loadedMetadata.techComfortLevel = {
                confidence: step1Response.aiMetadata.techComfortLevel.confidence || 0.8,
                evidence: step1Response.aiMetadata.techComfortLevel.details?.sourceQuotes || [],
                summary: step1Response.aiMetadata.techComfortLevel.summary || 'AI-assessed technology comfort level',
                dataSource: step1Response.aiMetadata.techComfortLevel.dataSource || 'ai_transcript',
                hasAnalysis: true,
                details: step1Response.aiMetadata.techComfortLevel.details
              };
            }
            
            if (step1Response.aiMetadata.freeTimeActivities) {
              loadedMetadata.freeTime = {
                confidence: step1Response.aiMetadata.freeTimeActivities.confidence || 0.7,
                evidence: step1Response.aiMetadata.freeTimeActivities.details?.sourceQuotes || [],
                summary: step1Response.aiMetadata.freeTimeActivities.summary || 'AI-extracted free time activities',
                dataSource: step1Response.aiMetadata.freeTimeActivities.dataSource || 'ai_transcript',
                hasAnalysis: true,
                details: step1Response.aiMetadata.freeTimeActivities.details
              };
            }
            
            if (step1Response.aiMetadata.currentReading) {
              loadedMetadata.currentReading = {
                confidence: step1Response.aiMetadata.currentReading.confidence || 0.7,
                evidence: step1Response.aiMetadata.currentReading.details?.sourceQuotes || [],
                summary: step1Response.aiMetadata.currentReading.summary || 'AI-extracted reading habits',
                dataSource: step1Response.aiMetadata.currentReading.dataSource || 'ai_transcript',
                hasAnalysis: true,
                details: step1Response.aiMetadata.currentReading.details
              };
            }
            
            // Load other metadata fields
            Object.keys(step1Response.aiMetadata).forEach(field => {
              if (!loadedMetadata[field]) {
                loadedMetadata[field] = step1Response.aiMetadata[field];
              }
            });
          }
        }
        
        // Fetch step 2 data with metadata
        const step2Response = await apiRequest(`/api/shared-workflow/${shareToken}/step/2/data`, {
          method: 'GET'
        });
        const step2Data = step2Response?.stepData;
        if (step2Data) {
          console.log('Step 2 data loaded:', step2Data);
          
          // Load AI metadata from response
          if (step2Response?.aiMetadata) {
            console.log('Step 2 AI metadata received:', step2Response.aiMetadata);
            
            // Map Step 2 metadata fields
            if (step2Response.aiMetadata.industryTypeAnalysis) {
              loadedMetadata.industryType = {
                confidence: step2Response.aiMetadata.industryTypeAnalysis.confidence || 0.9,
                evidence: step2Response.aiMetadata.industryTypeEvidence || [],
                summary: 'AI-analyzed industry classification',
                dataSource: 'ai_transcript',
                hasAnalysis: true
              };
            }
            
            if (step2Response.aiMetadata.businessDescriptionAnalysis) {
              loadedMetadata.businessDescription = {
                confidence: step2Response.aiMetadata.businessDescriptionAnalysis.confidence || 0.9,
                evidence: [],
                summary: 'AI-generated business description',
                dataSource: 'ai_transcript',
                hasAnalysis: true
              };
            }
            
            if (step2Response.aiMetadata.primaryClientTypesAnalysis || step2Response.aiMetadata.primaryClientTypesConfidence) {
              loadedMetadata.primaryClientTypes = {
                confidence: step2Response.aiMetadata.primaryClientTypesConfidence || 0.8,
                evidence: step2Response.aiMetadata.primaryClientTypesEvidence || [],
                summary: 'AI-extracted client types from discussion',
                dataSource: 'ai_transcript',
                hasAnalysis: true
              };
            }
            
            if (step2Response.aiMetadata.coreCompanyValuesAnalysis || step2Response.aiMetadata.coreCompanyValuesConfidence) {
              loadedMetadata.coreCompanyValues = {
                confidence: step2Response.aiMetadata.coreCompanyValuesConfidence || 0.8,
                evidence: step2Response.aiMetadata.coreCompanyValuesEvidence || [],
                summary: 'AI-analyzed company values',
                dataSource: 'ai_transcript',
                hasAnalysis: true
              };
            }
            
            if (step2Response.aiMetadata.currentSoftwareToolsAnalysis || step2Response.aiMetadata.currentSoftwareToolsConfidence) {
              loadedMetadata.currentSoftwareTools = {
                confidence: step2Response.aiMetadata.currentSoftwareToolsConfidence || 0.8,
                evidence: step2Response.aiMetadata.currentSoftwareToolsEvidence || [],
                summary: 'AI-extracted software tools from discussion',
                dataSource: 'ai_transcript',
                hasAnalysis: true
              };
            }
            
            // Add missing Step 2 field mappings for website, businessRunningLength, and socialPages
            if (step2Response.aiMetadata.websiteAnalysis) {
              loadedMetadata.website = {
                confidence: step2Response.aiMetadata.websiteAnalysis.confidence || 0.7,
                evidence: step2Response.aiMetadata.websiteAnalysis.sourceQuotes || [],
                summary: step2Response.aiMetadata.websiteAnalysis.summary || 'AI-analyzed website URL',
                dataSource: 'ai_transcript',
                hasAnalysis: true
              };
            }
            
            if (step2Response.aiMetadata.businessRunningLengthAnalysis) {
              loadedMetadata.businessRunningLength = {
                confidence: step2Response.aiMetadata.businessRunningLengthAnalysis.confidence || 0.8,
                evidence: step2Response.aiMetadata.businessRunningLengthAnalysis.sourceQuotes || [],
                summary: step2Response.aiMetadata.businessRunningLengthAnalysis.summary || 'AI-extracted business duration',
                dataSource: 'ai_transcript',
                hasAnalysis: true
              };
            }
            
            if (step2Response.aiMetadata.socialPagesAnalysis) {
              loadedMetadata.socialPages = {
                confidence: step2Response.aiMetadata.socialPagesAnalysis.confidence || 0.7,
                evidence: step2Response.aiMetadata.socialPagesAnalysis.sourceQuotes || [],
                summary: step2Response.aiMetadata.socialPagesAnalysis.summary || 'AI-analyzed social media presence',
                dataSource: 'ai_transcript',
                hasAnalysis: true
              };
            }
            
            // All 8 Step 2 fields are now explicitly mapped above
            // Removed generic loader that was creating incorrectly named keys
          }
          // Ensure industryType is always an array
          if (Array.isArray(step2Data.industryType)) {
            loadedResponses.step2.industryType = step2Data.industryType;
          } else if (typeof step2Data.industryType === 'string' && step2Data.industryType) {
            // If it's a string, convert to array
            loadedResponses.step2.industryType = [step2Data.industryType];
          } else {
            loadedResponses.step2.industryType = [];
          }
          loadedResponses.step2.businessDescription = step2Data.businessDescription || '';
          loadedResponses.step2.businessRunningLength = step2Data.businessRunningLength || '';
          loadedResponses.step2.website = step2Data.website || '';
          // Ensure all array fields are actually arrays
          loadedResponses.step2.socialPages = Array.isArray(step2Data.socialPages) ? step2Data.socialPages : [];
          loadedResponses.step2.primaryClientTypes = Array.isArray(step2Data.primaryClientTypes) ? step2Data.primaryClientTypes : [];
          loadedResponses.step2.coreCompanyValues = Array.isArray(step2Data.coreCompanyValues) ? step2Data.coreCompanyValues : [];
          loadedResponses.step2.currentSoftwareTools = Array.isArray(step2Data.currentSoftwareTools) ? step2Data.currentSoftwareTools : [];
        }
        
        // Fetch step 3 data with metadata
        const step3Response = await apiRequest(`/api/shared-workflow/${shareToken}/step/3/data`, {
          method: 'GET'
        });
        const step3Data = step3Response?.stepData;
        if (step3Data) {
          console.log('Step 3 data loaded:', step3Data);
          
          // Load AI metadata from response
          if (step3Response?.aiMetadata) {
            console.log('Step 3 AI metadata received:', step3Response.aiMetadata);
            
            // Map backend metadata fields to frontend expected field names
            if (step3Response.aiMetadata.currentChallengesAnalysis) {
              loadedMetadata.currentChallenges = {
                confidence: step3Response.aiMetadata.currentChallengesAnalysis.confidence || 0.8,
                evidence: step3Response.aiMetadata.currentChallengesEvidence || [],
                summary: 'AI-analyzed business challenges from meeting discussion',
                dataSource: 'ai_transcript',
                hasAnalysis: true
              };
            }
            
            if (step3Response.aiMetadata.goals12MonthsAnalysis) {
              loadedMetadata.goals12Months = {
                confidence: step3Response.aiMetadata.goals12MonthsAnalysis.confidence || 0.8,
                evidence: step3Response.aiMetadata.goals12MonthsEvidence || [],
                summary: 'AI-extracted goals from meeting discussion',
                dataSource: 'ai_transcript',
                hasAnalysis: true
              };
            }
            
            if (step3Response.aiMetadata.timeAllocationAnalysis) {
              loadedMetadata.timeAllocation = {
                confidence: step3Response.aiMetadata.timeAllocationAnalysis.confidence || 0.7,
                evidence: [],
                summary: 'AI-inferred time allocation from discussion',
                dataSource: 'ai_transcript',
                hasAnalysis: true
              };
              
              // Map individual time allocation fields for brain icons
              loadedMetadata.adminWork = {
                confidence: step3Response.aiMetadata.timeAllocationAnalysis.confidence || 0.7,
                evidence: [],
                summary: 'AI-analyzed admin work percentage',
                dataSource: 'ai_transcript',
                hasAnalysis: true
              };
              
              loadedMetadata.clientWork = {
                confidence: step3Response.aiMetadata.timeAllocationAnalysis.confidence || 0.7,
                evidence: [],
                summary: 'AI-analyzed client work percentage',
                dataSource: 'ai_transcript',
                hasAnalysis: true
              };
              
              loadedMetadata.businessDevelopment = {
                confidence: step3Response.aiMetadata.timeAllocationAnalysis.confidence || 0.7,
                evidence: [],
                summary: 'AI-analyzed business development percentage',
                dataSource: 'ai_transcript',
                hasAnalysis: true
              };
              
              loadedMetadata.other = {
                confidence: step3Response.aiMetadata.timeAllocationAnalysis.confidence || 0.7,
                evidence: [],
                summary: 'AI-analyzed other work percentage',
                dataSource: 'ai_transcript',
                hasAnalysis: true
              };
            }
            
            if (step3Response.aiMetadata.teamStructureAnalysis) {
              // Map consolidated team structure metadata for a single brain icon with full details
              const teamMeta = step3Response.aiMetadata.teamStructureAnalysis;
              loadedMetadata.teamStructure = {
                confidence: teamMeta.confidence || 0.85,
                evidence: teamMeta.sourceQuotes || teamMeta.evidence || [],
                summary: teamMeta.summary || 'AI-analyzed comprehensive team structure including employees, roles, and organization',
                dataSource: teamMeta.dataSource || 'ai_analysis',
                hasAnalysis: true,
                // Include full details for brain icon display
                details: {
                  analysisPrompt: teamMeta.analysisPrompt || 'Analyze this business meeting transcript to extract comprehensive team structure information',
                  sourceQuotes: teamMeta.sourceQuotes || [],
                  aiModel: teamMeta.aiModel || 'claude-3-5-sonnet-20241022',
                  aiProvider: teamMeta.aiProvider || 'Anthropic',
                  analysisTimestamp: teamMeta.analysisTimestamp || new Date().toISOString(),
                  logicSummary: teamMeta.logicSummary || 'Analyzed team composition, roles, work arrangements, and organizational structure',
                  breakdown: teamMeta.breakdown,
                  roleDetails: teamMeta.roleDetails,
                  workArrangements: teamMeta.workArrangements,
                  organizationalStructure: teamMeta.organizationalStructure,
                  capacityAndGrowth: teamMeta.capacityAndGrowth
                }
              };
              
              // Map to both sub-fields to maintain compatibility
              loadedMetadata.totalEmployees = loadedMetadata.teamStructure;
              loadedMetadata.teamDescription = loadedMetadata.teamStructure;
            }
            
            if (step3Response.aiMetadata.busyImpactAnalysis) {
              // Map busy impact metadata with full details
              const busyMeta = step3Response.aiMetadata.busyImpactAnalysis;
              loadedMetadata.busyImpact = {
                confidence: busyMeta.confidence || 0.75,
                evidence: busyMeta.sourceQuotes || busyMeta.evidence || [],
                summary: busyMeta.summary || 'AI-analyzed operational impact from being busy',
                dataSource: busyMeta.dataSource || 'ai_analysis',
                hasAnalysis: true,
                // Include full details for brain icon display
                details: {
                  analysisPrompt: busyMeta.analysisPrompt || 'Analyze how being busy affects business operations',
                  sourceQuotes: busyMeta.sourceQuotes || [],
                  aiModel: busyMeta.aiModel || 'claude-3-5-sonnet-20241022',
                  aiProvider: busyMeta.aiProvider || 'Anthropic',
                  analysisTimestamp: busyMeta.analysisTimestamp || new Date().toISOString(),
                  logicSummary: busyMeta.logicSummary || 'Analyzed operational impact of workload on business metrics'
                }
              };
              
              // Map all individual busy impact score fields for brain icons
              loadedMetadata.quoteResponseScore = {
                confidence: step3Response.aiMetadata.busyImpactAnalysis.confidence || 0.75,
                evidence: [],
                summary: 'AI-analyzed quote response time impact',
                dataSource: 'ai_transcript',
                hasAnalysis: true
              };
              
              loadedMetadata.jobUpdateScore = {
                confidence: step3Response.aiMetadata.busyImpactAnalysis.confidence || 0.75,
                evidence: [],
                summary: 'AI-analyzed job update frequency impact',
                dataSource: 'ai_transcript',
                hasAnalysis: true
              };
              
              loadedMetadata.communicationScore = {
                confidence: step3Response.aiMetadata.busyImpactAnalysis.confidence || 0.75,
                evidence: [],
                summary: 'AI-analyzed communication quality impact',
                dataSource: 'ai_transcript',
                hasAnalysis: true
              };
              
              loadedMetadata.projectCompletionScore = {
                confidence: step3Response.aiMetadata.busyImpactAnalysis.confidence || 0.75,
                evidence: [],
                summary: 'AI-analyzed project completion impact',
                dataSource: 'ai_transcript',
                hasAnalysis: true
              };
              
              loadedMetadata.customerSatisfactionScore = {
                confidence: step3Response.aiMetadata.busyImpactAnalysis.confidence || 0.75,
                evidence: [],
                summary: 'AI-analyzed customer satisfaction impact',
                dataSource: 'ai_transcript',
                hasAnalysis: true
              };
              
              loadedMetadata.revenueImpactScore = {
                confidence: step3Response.aiMetadata.busyImpactAnalysis.confidence || 0.75,
                evidence: [],
                summary: 'AI-analyzed revenue impact',
                dataSource: 'ai_transcript',
                hasAnalysis: true
              };
            }
            
            // Also load any other metadata fields that exist
            Object.keys(step3Response.aiMetadata).forEach(field => {
              if (!loadedMetadata[field]) {
                loadedMetadata[field] = step3Response.aiMetadata[field];
              }
            });
          }
          // Ensure array fields are actually arrays
          // Handle currentChallenges - convert array to string for textarea display
          if (Array.isArray(step3Data.currentChallenges)) {
            // Convert array to numbered list string for textarea
            if (step3Data.currentChallenges.length > 0) {
              const challengesText = step3Data.currentChallenges
                .map((c: any, i: number) => {
                  const challenge = typeof c === 'string' ? c : (c.challenge || c.value || c);
                  return `${i + 1}. ${challenge}`;
                })
                .join('\n');
              loadedResponses.step3.currentChallenges = challengesText;
            } else {
              // Empty array should become empty string for textarea
              loadedResponses.step3.currentChallenges = '';
            }
          } else if (typeof step3Data.currentChallenges === 'string') {
            // If it's already a string, use it directly
            loadedResponses.step3.currentChallenges = step3Data.currentChallenges;
          } else {
            // Default to empty string
            loadedResponses.step3.currentChallenges = '';
          }
          
          // Handle goals12Months - format for textarea display
          if (Array.isArray(step3Data.goals12Months) && step3Data.goals12Months.length > 0) {
            // Simple array of goals - format as numbered list
            const goalsText = step3Data.goals12Months
              .map((goal: string, i: number) => `${i + 1}. ${goal}`)
              .join('\n');
            loadedResponses.step3.goals12Months = goalsText;
          } else if (step3Data.goals12Months && typeof step3Data.goals12Months === 'object') {
            // Handle object format with transcriptGoals, industryBenchmarkGoals, and suggestedGoals
            let formattedGoals = '';
            
            if (Array.isArray(step3Data.goals12Months.transcriptGoals) && step3Data.goals12Months.transcriptGoals.length > 0) {
              formattedGoals += 'Goals from Discussion:\n';
              formattedGoals += step3Data.goals12Months.transcriptGoals.map((goal: string, i: number) => `${i + 1}. ${goal}`).join('\n');
              formattedGoals += '\n\n';
            }
            
            if (Array.isArray(step3Data.goals12Months.industryBenchmarkGoals) && step3Data.goals12Months.industryBenchmarkGoals.length > 0) {
              formattedGoals += 'Industry Benchmark Goals:\n';
              formattedGoals += step3Data.goals12Months.industryBenchmarkGoals.map((goal: string, i: number) => `${i + 1}. ${goal}`).join('\n');
              formattedGoals += '\n\n';
            }
            
            if (Array.isArray(step3Data.goals12Months.suggestedGoals) && step3Data.goals12Months.suggestedGoals.length > 0) {
              formattedGoals += 'Additional Suggested Goals:\n';
              formattedGoals += step3Data.goals12Months.suggestedGoals.map((goal: string, i: number) => `${i + 1}. ${goal}`).join('\n');
            }
            
            // Only set if we have formatted content, otherwise leave empty
            loadedResponses.step3.goals12Months = formattedGoals.trim() || '';
          } else if (typeof step3Data.goals12Months === 'string') {
            // Already a string, use as-is
            loadedResponses.step3.goals12Months = step3Data.goals12Months;
          } else {
            // No data - leave field empty (placeholder text will show)
            loadedResponses.step3.goals12Months = '';
          }
          
          // Store timeAllocation as nested object
          if (step3Data.timeAllocation) {
            loadedResponses.step3.timeAllocation = {
              adminWork: step3Data.timeAllocation.adminWork || '',
              clientWork: step3Data.timeAllocation.clientWork || '',
              businessDevelopment: step3Data.timeAllocation.businessDevelopment || '',
              other: step3Data.timeAllocation.other || ''
            };
          }
          
          // Handle team structure fields as nested object
          if (step3Data.teamStructure) {
            loadedResponses.step3.teamStructure = {
              totalEmployees: step3Data.teamStructure.totalEmployees || '',
              teamDescription: ''
            };
            
            // Convert roles array to teamDescription string if teamDescription is not present
            if (step3Data.teamStructure.teamDescription) {
              loadedResponses.step3.teamStructure.teamDescription = step3Data.teamStructure.teamDescription;
            } else if (step3Data.teamStructure.roles && Array.isArray(step3Data.teamStructure.roles) && step3Data.teamStructure.roles.length > 0) {
              // Format roles array as a readable description (remove duplicates)
              const uniqueRoles = Array.from(new Set(step3Data.teamStructure.roles));
              loadedResponses.step3.teamStructure.teamDescription = `Roles: ${uniqueRoles.join(', ')}`;
              if (step3Data.teamStructure.others || step3Data.teamStructure.otherTeamDetails) {
                loadedResponses.step3.teamStructure.teamDescription += `\nAdditional details: ${step3Data.teamStructure.others || step3Data.teamStructure.otherTeamDetails}`;
              }
            } else if (step3Data.teamStructure.otherTeamDetails) {
              // Use otherTeamDetails when roles array is empty or missing (this is where the actual data is)
              loadedResponses.step3.teamStructure.teamDescription = step3Data.teamStructure.otherTeamDetails;
            } else if (step3Data.teamStructure.others) {
              loadedResponses.step3.teamStructure.teamDescription = step3Data.teamStructure.others;
            } else {
              loadedResponses.step3.teamStructure.teamDescription = '';
            }
          }
          
          // Handle busy impact scores as nested object
          if (step3Data.busyImpact) {
            loadedResponses.step3.busyImpact = {
              quoteResponseScore: step3Data.busyImpact.quoteResponseScore || '',
              jobUpdateScore: step3Data.busyImpact.jobUpdateScore || '',
              communicationScore: step3Data.busyImpact.communicationScore || '',
              projectCompletionScore: step3Data.busyImpact.projectCompletionScore || '',
              customerSatisfactionScore: step3Data.busyImpact.customerSatisfactionScore || '',
              revenueImpactScore: step3Data.busyImpact.revenueImpactScore || ''
            };
          }
          
          // Load the 7 new operational fields
          if (step3Data.currentTools) {
            loadedResponses.step3.currentTools = Array.isArray(step3Data.currentTools) ? step3Data.currentTools : [];
          }
          if (step3Data.processImprovements) {
            loadedResponses.step3.processImprovements = Array.isArray(step3Data.processImprovements) ? step3Data.processImprovements : [];
          }
          if (step3Data.efficiencyMetrics) {
            loadedResponses.step3.efficiencyMetrics = Array.isArray(step3Data.efficiencyMetrics) ? step3Data.efficiencyMetrics : [];
          }
          if (step3Data.workflowOptimization) {
            loadedResponses.step3.workflowOptimization = Array.isArray(step3Data.workflowOptimization) ? step3Data.workflowOptimization : [];
          }
          if (step3Data.technologyGaps) {
            loadedResponses.step3.technologyGaps = Array.isArray(step3Data.technologyGaps) ? step3Data.technologyGaps : [];
          }
          if (step3Data.resourceConstraints) {
            loadedResponses.step3.resourceConstraints = Array.isArray(step3Data.resourceConstraints) ? step3Data.resourceConstraints : [];
          }
          if (step3Data.performanceBottlenecks) {
            loadedResponses.step3.performanceBottlenecks = Array.isArray(step3Data.performanceBottlenecks) ? step3Data.performanceBottlenecks : [];
          }
        }
        
        // Fetch step 4 data with metadata
        const step4Response = await apiRequest(`/api/shared-workflow/${shareToken}/step/4/data`, {
          method: 'GET'
        });
        const step4Data = step4Response?.stepData;
        if (step4Data) {
          console.log('Step 4 data loaded:', step4Data);
          
          // Load AI metadata from response
          if (step4Response?.aiMetadata) {
            console.log('Step 4 AI metadata received:', step4Response.aiMetadata);
            
            // Map Step 4 metadata for objectives and tasks
            if (step4Response.aiMetadata.enhancedObjectives || step4Response.aiMetadata.rawObjectives) {
              loadedMetadata.objectives = {
                confidence: step4Response.aiMetadata.confidence || 0.85,
                evidence: [],
                summary: 'AI-generated core role objectives based on challenges and goals',
                dataSource: 'ai_transcript',
                hasAnalysis: true
              };
              loadedMetadata.coreObjectives = loadedMetadata.objectives;
            }
            
            if (step4Response.aiMetadata.keyTasksAnalysis) {
              loadedMetadata.keyTasks = {
                confidence: step4Response.aiMetadata.keyTasksAnalysis.confidence || 0.85,
                evidence: [],
                summary: 'AI-generated key tasks based on objectives',
                dataSource: 'ai_transcript',
                hasAnalysis: true
              };
            }
            
            // Load other metadata fields
            Object.keys(step4Response.aiMetadata).forEach(field => {
              if (!loadedMetadata[field]) {
                loadedMetadata[field] = step4Response.aiMetadata[field];
              }
            });
          }
          
          // Handle objectives - can be either array or object with coreObjectives array
          if (Array.isArray(step4Data.objectives)) {
            loadedResponses.step4.objectives = step4Data.objectives;
          } else if (Array.isArray(step4Data.coreObjectives)) {
            loadedResponses.step4.objectives = step4Data.coreObjectives;
          } else {
            loadedResponses.step4.objectives = [];
          }
          
          // Also set at root level for backward compatibility and display
          if (Array.isArray(step4Data.coreObjectives)) {
            loadedResponses.step4.coreObjectives = step4Data.coreObjectives;
            // CRITICAL: Also set at root level for the display component to find them
            loadedResponses.coreObjectives = step4Data.coreObjectives;
            loadedResponses.objectives = step4Data.coreObjectives;
            console.log('📦 Set objectives at root level for display:', {
              count: step4Data.coreObjectives.length,
              objectives: step4Data.coreObjectives
            });
          } else if (Array.isArray(loadedResponses.step4.objectives)) {
            // If objectives were stored under step4.objectives, also set at root
            loadedResponses.coreObjectives = loadedResponses.step4.objectives;
            loadedResponses.objectives = loadedResponses.step4.objectives;
            console.log('📦 Mapped step4.objectives to root level:', {
              count: loadedResponses.step4.objectives.length
            });
          }
          
          // Handle keyTasks
          if (Array.isArray(step4Data.keyTasks)) {
            loadedResponses.step4.keyTasks = step4Data.keyTasks;
          } else {
            loadedResponses.step4.keyTasks = [];
          }
        }
        
        // Fetch step 5 data
        const step5Data = await getStepData(5);
        if (step5Data) {
          console.log('Step 5 data loaded:', step5Data);
          Object.keys(step5Data).forEach(key => {
            if (step5Data[key] !== undefined) {
              loadedResponses.step5[key] = step5Data[key];
            }
          });
        }
        
        console.log('Typeform initialized with all step data:', loadedResponses);
        console.log('AI metadata loaded:', loadedMetadata);
        
        // Log when data is initialized
        if (Object.keys(loadedResponses).length > 0) {
          console.log('TypeformAnalysisWorkflow data initialized successfully');
        }
        
        // Check for localStorage backup and restore if needed
        const backup = loadFromLocalStorage();
        if (backup && Object.keys(loadedResponses).length === 0) {
          // No server data, but we have a backup
          const backupAge = getBackupAge();
          const ageInMinutes = backupAge ? Math.floor(backupAge / 60000) : 0;
          
          const shouldRestore = confirm(
            `We found your previous progress from ${ageInMinutes} minutes ago. Would you like to restore it?`
          );
          
          if (shouldRestore) {
            setResponses(backup.responses);
            setCurrentQuestionIndex(backup.currentQuestionIndex);
            toast({
              title: 'Progress restored',
              description: 'Your previous responses have been restored from backup.',
            });
          } else {
            // User declined, clear the backup
            clearLocalStorage();
            setResponses(loadedResponses);
          }
        } else if (backup && Object.keys(backup.responses).length > Object.keys(loadedResponses).length) {
          // Backup has more data than server
          const shouldRestore = confirm(
            'We found a more recent version of your progress saved locally. Would you like to restore it?'
          );
          
          if (shouldRestore) {
            setResponses(backup.responses);
            setCurrentQuestionIndex(backup.currentQuestionIndex);
            toast({
              title: 'Progress restored',
              description: 'Your more recent progress has been restored.',
            });
          } else {
            clearLocalStorage();
            setResponses(loadedResponses);
          }
        } else {
          // Server data is more complete or backup doesn't exist
          console.log('Setting responses with loaded data:', loadedResponses);
          console.log('FullName in loadedResponses before setting:', loadedResponses.fullName);
          setResponses(loadedResponses);
          
          // Check for saved position even with server data
          if (backup && backup.currentQuestionIndex > 0) {
            const savedIndex = backup.currentQuestionIndex;
            const savedQuestion = questions[savedIndex];
            
            // Only resume if the backup is recent (< 2 hours) and valid
            const backupAge = getBackupAge();
            const ageInMinutes = backupAge ? Math.floor(backupAge / 60000) : 0;
            
            if (ageInMinutes < 120 && savedQuestion) {
              // Smooth resume to saved position
              setTimeout(() => {
                setCurrentQuestionIndex(savedIndex);
                toast({
                  title: "Resuming where you left off",
                  description: `Continuing from question ${savedIndex + 1} of ${countableQuestions.length}`,
                  duration: 3000
                });
              }, 500);
            } else if (backup) {
              clearLocalStorage(); // Clear outdated backup
            }
          } else if (backup) {
            clearLocalStorage(); // Clear outdated backup
          }
        }
        
        setAiMetadata(loadedMetadata);
        setDataInitialized(true);
      } catch (error) {
        console.error('Failed to load step data:', error);
        
        // Try to restore from backup on error
        const backup = loadFromLocalStorage();
        if (backup && backup.responses && typeof backup.currentQuestionIndex === 'number') {
          toast({
            title: 'Loading from backup',
            description: 'Unable to load from server, restoring your saved progress.',
            variant: 'default'
          });
          setResponses(backup.responses);
          setCurrentQuestionIndex(backup.currentQuestionIndex);
        } else {
          // No valid backup available, initialize with empty data
          setResponses({});
          setCurrentQuestionIndex(0);
          if (!backup) {
            console.log('No backup available to restore');
          } else {
            console.error('Backup data is invalid:', backup);
          }
        }
        
        // Even if loading fails, mark as initialized to prevent infinite loop
        setDataInitialized(true);
      }
    };
    
    loadInitialData();
  }, [isInitialized, dataInitialized, getStepData, loadFromLocalStorage, clearLocalStorage, getBackupAge, toast]);
  
  // Poll for Step 1 AI-analyzed data updates after clear and re-analyze
  useEffect(() => {
    if (!dataInitialized || !shareToken) return;
    
    // Check if we have basic GHL data but missing AI fields
    const hasGHLData = responses.step1?.fullName || responses.step1?.email || responses.step1?.mobile;
    const missingAIFields = !responses.step1?.passions && !responses.step1?.personality && !responses.step1?.techComfort;
    
    if (!hasGHLData || !missingAIFields) return;
    
    console.log('Starting polling for Step 1 AI data updates...');
    
    const pollForUpdates = async () => {
      try {
        const step1Response = await apiRequest(`/api/shared-workflow/${shareToken}/step/1/data`, {
          method: 'GET'
        });
        
        const step1Data = step1Response?.stepData;
        if (step1Data) {
          // Check if we have new AI-analyzed fields
          let hasNewData = false;
          const updates: Record<string, any> = {};
          
          // Check for new AI fields
          if (step1Data.passions && !responses.step1?.passions) {
            updates['step1.passions'] = step1Data.passions;
            hasNewData = true;
          }
          if (step1Data.personality && !responses.step1?.personality) {
            updates['step1.personality'] = step1Data.personality;
            hasNewData = true;
          }
          if (step1Data.techComfortLevel && !responses.step1?.techComfort) {
            const techComfortMapping: Record<string, string> = {
              'beginner': 'Beginner - Need help with basics',
              'intermediate': 'Intermediate - Can handle most tasks', 
              'advanced': 'Advanced - Very comfortable',
              'expert': 'Expert - Can troubleshoot anything'
            };
            const mappedValue = techComfortMapping[step1Data.techComfortLevel];
            if (mappedValue) {
              updates['step1.techComfort'] = mappedValue;
              hasNewData = true;
            }
          }
          if (step1Data.currentReading && !responses.step1?.currentReading) {
            updates['step1.currentReading'] = step1Data.currentReading;
            hasNewData = true;
          }
          if (step1Data.freeTimeActivities && !responses.step1?.freeTime) {
            updates['step1.freeTime'] = step1Data.freeTimeActivities;
            hasNewData = true;
          }
          
          // Apply updates if we found new data
          if (hasNewData) {
            console.log('Found new Step 1 AI data:', updates);
            setResponses(prev => {
              const newResponses = { ...prev };
              // Apply nested updates properly
              Object.entries(updates).forEach(([key, value]) => {
                if (key.startsWith('step1.')) {
                  const fieldName = key.substring(6); // Remove 'step1.' prefix
                  if (!newResponses.step1) newResponses.step1 = {};
                  newResponses.step1[fieldName] = value;
                }
              });
              return newResponses;
            });
            
            // Also update AI metadata if available
            if (step1Response?.aiMetadata) {
              const newMetadata: Record<string, any> = {};
              
              // Update metadata for newly loaded fields
              Object.keys(step1Response.aiMetadata).forEach(field => {
                if (updates[field] || updates[field === 'freeTimeActivities' ? 'freeTime' : field]) {
                  newMetadata[field === 'freeTimeActivities' ? 'freeTime' : field] = step1Response.aiMetadata[field];
                }
              });
              
              if (Object.keys(newMetadata).length > 0) {
                setAiMetadata(prev => ({ ...prev, ...newMetadata }));
              }
            }
            
            // Stop polling once we have the data
            return true;
          }
        }
        
        return false;
      } catch (error) {
        console.error('Error polling for Step 1 updates:', error);
        return false;
      }
    };
    
    // Poll every 3 seconds for up to 30 seconds
    let pollCount = 0;
    const maxPolls = 10;
    const pollInterval = setInterval(async () => {
      pollCount++;
      
      const foundData = await pollForUpdates();
      
      if (foundData || pollCount >= maxPolls) {
        clearInterval(pollInterval);
        if (pollCount >= maxPolls) {
          console.log('Stopped polling after maximum attempts');
        }
      }
    }, 3000);
    
    return () => {
      clearInterval(pollInterval);
    };
  }, [dataInitialized, shareToken, responses.step1?.fullName, responses.step1?.email, responses.step1?.mobile, 
      responses.step1?.passions, responses.step1?.personality, responses.step1?.techComfort, 
      responses.step1?.currentReading, responses.step1?.freeTime]);
  
  // Auto-save to localStorage whenever responses change
  useEffect(() => {
    if (dataInitialized && Object.keys(responses).length > 0) {
      const saved = saveToLocalStorage(responses, currentQuestionIndex);
      if (!saved) {
        console.warn('Failed to save progress to localStorage');
      }
    }
  }, [responses, currentQuestionIndex, dataInitialized, saveToLocalStorage]);
  
  // Save data when responses change
  const saveCurrentSection = useCallback(async () => {
    if (!currentQuestion) return;
    
    const sectionName = currentQuestion.section;
    const sectionQuestions = questions.filter(q => q.section === sectionName);
    const sectionData: Record<string, any> = {};
    
    // Build section data
    sectionQuestions.forEach(q => {
      const pathParts = q.fieldPath.split('.');
      const stepKey = pathParts[0];
      const fieldPath = pathParts.slice(1);
      
      if (!sectionData[stepKey]) {
        sectionData[stepKey] = {};
      }
      
      let target = sectionData[stepKey];
      for (let i = 0; i < fieldPath.length - 1; i++) {
        if (!target[fieldPath[i]]) {
          target[fieldPath[i]] = {};
        }
        target = target[fieldPath[i]];
      }
      
      // Special handling for objectives to avoid race conditions
      let value = responses[q.id];
      
      // For objectives, also check coreObjectives and objectives at root level
      // This handles the case where objectives were just generated and stored at root
      if (q.id === 'objectives') {
        value = value || responses.coreObjectives || responses.objectives || [];
        console.log('[SaveSection] Saving objectives:', { 
          qId: q.id, 
          value, 
          responsesObjectives: responses.objectives,
          responsesCoreObjectives: responses.coreObjectives,
          responsesQId: responses[q.id],
          hasRecruitmentIntelligence: !!responses.recruitmentIntelligence
        });
      }
      
      // Special handling for recruitment intelligence
      if (q.id === 'recruitmentIntelligence' || (q.id === 'objectives' && responses.recruitmentIntelligence)) {
        // Ensure recruitment intelligence is saved alongside objectives
        target['recruitmentIntelligence'] = responses.recruitmentIntelligence;
      }
      
      // Transform objectives to match backend schema
      if (q.id === 'objectives' && value !== undefined) {
        // Transform complex objectives structure to simple text/isApproved format
        const transformedObjectives = Array.isArray(value) ? value.map((obj: any) => {
          if (typeof obj === 'string') {
            return { text: obj, isApproved: true };
          }
          
          // Map complex objective to simple format
          const text = obj.objective || obj.text || '';
          const isApproved = obj.isApproved !== undefined ? obj.isApproved : true;
          
          // Fix invalid categories
          let category = obj.category || 'operational';
          const validCategories = ['operational', 'technical', 'communication', 'growth', 'efficiency'];
          if (!validCategories.includes(category)) {
            // Map invalid categories to valid ones
            if (category === 'challenges' || category === 'work-life') {
              category = 'operational';
            } else if (category === 'technology') {
              category = 'technical';
            } else {
              category = 'operational';
            }
          }
          
          return {
            text,
            isApproved,
            // Store the full objective data separately if needed
            fullObjective: {
              metric: obj.metric,
              timebound: obj.timebound,
              dependencies: obj.dependencies,
              priority: obj.priority,
              category,
              confidence: obj.confidence || 0.85,
              source: obj.source || 'user-input',
              // Include new recruitment intelligence fields if present
              justification: obj.justification,
              recruitmentChallenges: obj.recruitmentChallenges,
              roleStructure: obj.roleStructure,
              coreResponsibilities: obj.coreResponsibilities || obj.fullObjective?.coreResponsibilities,
              successMetrics: obj.successMetrics || obj.fullObjective?.successMetrics
            },
            // Also include these fields at the top level for easier access
            justification: obj.justification,
            recruitmentChallenges: obj.recruitmentChallenges,
            roleStructure: obj.roleStructure
          };
        }) : [];
        
        target[fieldPath[fieldPath.length - 1]] = transformedObjectives;
        // Also save as coreObjectives for compatibility
        target['coreObjectives'] = transformedObjectives;
        
        // CRITICAL: Also update root-level responses to ensure display works
        setResponses(prev => ({
          ...prev,
          objectives: transformedObjectives,
          coreObjectives: transformedObjectives
        }));
        
        console.log('[SaveSection] Updated root-level objectives for display:', {
          count: transformedObjectives.length
        });
      } else if (value !== undefined && value !== '') {
        target[fieldPath[fieldPath.length - 1]] = value;
      }
    });
    
    // Save to backend
    for (const [stepKey, data] of Object.entries(sectionData)) {
      await updateStepData(parseInt(stepKey.replace('step', '')), data);
    }
  }, [currentQuestion, questions, responses, updateStepData]);
  
  // Auto-save when moving between sections
  useEffect(() => {
    const currentSection = currentQuestion?.section;
    const prevQuestionIndex = currentQuestionIndex - 1;
    const prevQuestion = prevQuestionIndex >= 0 ? questions[prevQuestionIndex] : null;
    
    if (prevQuestion && prevQuestion.section !== currentSection) {
      saveCurrentSection();
    }
  }, [currentQuestionIndex]);
  
  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (saveTimer) {
        clearTimeout(saveTimer);
      }
    };
  }, [saveTimer]);
  
  // Trigger progressive analysis after Step 3
  const triggerProgressiveAnalysis = useCallback(async () => {
    setIsAnalyzing(true);
    setAnalysisType('roleObjectives'); // Set explicit type for role objectives
    
    // Show initial progress
    setAnalysisProgress({
      stage: 'initializing',
      currentStep: 1,
      totalSteps: 4,
      message: 'Preparing to analyze your responses...'
    });
    
    // Update progress after a short delay
    setTimeout(() => {
      setAnalysisProgress({
        stage: 'analyzing',
        currentStep: 2,
        totalSteps: 4,
        message: 'Analyzing your personal profile and business information...'
      });
    }, 800);
    
    setTimeout(() => {
      setAnalysisProgress({
        stage: 'analyzing',
        currentStep: 3,
        totalSteps: 4,
        message: 'Generating Core Role Objectives based on your goals and challenges...'
      });
    }, 1600);

    try {
      // Save current section data first
      await saveCurrentSection();
      
      // Call backend to generate Core Objectives
      const response = await fetch(`/api/shared-workflow/${shareToken}/generate-objectives`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          step1Data: responses.step1 || {},
          step2Data: responses.step2 || {}, 
          step3Data: responses.step3 || {}
        })
      });

      if (!response.ok) {
        throw new Error('Failed to generate objectives');
      }

      const result = await response.json();
      
      if (result.success && result.data) {
        // Update responses with generated objectives AND recruitment analysis
        // Store under both the aiAnalysisField name and regular field name
        const generatedObjectives = result.data.coreObjectives || [];
        const recruitmentAnalysis = result.data.recruitmentAnalysis || null;
        
        // Log for debugging
        console.log('[Progressive Analysis] Setting objectives in responses:', {
          count: generatedObjectives.length,
          objectives: generatedObjectives,
          hasRecruitmentAnalysis: !!recruitmentAnalysis
        });
        
        setResponses(prev => {
          const updated = {
            ...prev,
            coreObjectives: generatedObjectives,
            objectives: generatedObjectives,
            recruitmentIntelligence: recruitmentAnalysis
          };
          
          console.log('[Progressive Analysis] Updated responses:', {
            hasObjectives: !!updated.objectives,
            hasCoreObjectives: !!updated.coreObjectives,
            hasRecruitmentIntelligence: !!updated.recruitmentIntelligence,
            objectivesCount: updated.objectives?.length
          });
          
          return updated;
        });
        
        // Store the metadata for AI insights display
        if (result.metadata) {
          setAiMetadata(prev => ({
            ...prev,
            objectivesMetadata: {
              analysisPrompt: result.metadata.analysisPrompt,
              aiModel: result.metadata.aiModel,
              aiProvider: result.metadata.aiProvider,
              confidence: result.metadata.confidence || 0.85,
              source: result.metadata.source,
              analysisTimestamp: new Date().toISOString()
            }
          }));
        }
        
        // Log for debugging
        console.log('Generated objectives set in responses:', {
          coreObjectives: generatedObjectives,
          objectives: generatedObjectives,
          metadata: result.metadata
        });
        
        toast({
          title: 'Success',
          description: 'Core Role Objectives generated successfully!',
        });
        
        setAnalysisProgress({
          stage: 'complete',
          currentStep: 4,
          totalSteps: 4,
          message: 'Analysis complete! Advancing to Core Role Objectives...'
        });
        
        // Auto-advance to the Core Role Objectives question (find it dynamically)
        // Add a slight delay to ensure state is fully updated before navigation
        setTimeout(async () => {
          // Save the objectives explicitly before navigation
          const objectivesData = {
            objectives: generatedObjectives,
            coreObjectives: generatedObjectives
          };
          
          console.log('[Progressive Analysis] Saving objectives before navigation:', objectivesData);
          await updateStepData(4, objectivesData);
          
          // Now navigate to the objectives question
          const objectivesIndex = questions.findIndex(q => q.id === 'objectives');
          if (objectivesIndex >= 0) {
            setCurrentQuestionIndex(objectivesIndex);
          }
          setIsAnalyzing(false);
        }, 2500); // Show success state for 2.5 seconds before advancing
      }
    } catch (error) {
      console.error('Failed to generate objectives:', error);
      toast({
        title: 'Error',
        description: 'Failed to generate Core Role Objectives. Please try again.',
        variant: 'destructive'
      });
      setIsAnalyzing(false);
    }
  }, [shareToken, responses, saveCurrentSection, toast]);
  
  // Trigger Key Tasks generation after all Core Objectives are approved
  const triggerKeyTasksAnalysis = useCallback(async () => {
    setIsAnalyzing(true);
    setAnalysisType('keyTasks'); // Set explicit type for key tasks
    
    // Show initial progress
    setAnalysisProgress({
      stage: 'initializing',
      currentStep: 1,
      totalSteps: 4,
      message: 'Preparing to generate key tasks...'
    });
    
    // Update progress after a short delay
    setTimeout(() => {
      setAnalysisProgress({
        stage: 'analyzing',
        currentStep: 2,
        totalSteps: 4,
        message: 'Analyzing your approved objectives...'
      });
    }, 800);
    
    setTimeout(() => {
      setAnalysisProgress({
        stage: 'analyzing',
        currentStep: 3,
        totalSteps: 4,
        message: 'Generating key tasks based on your Core Role Objectives...'
      });
    }, 1600);

    try {
      // Save current section data first
      await saveCurrentSection();
      
      // Call backend to generate Key Tasks
      const response = await fetch(`/api/shared-workflow/${shareToken}/generate-tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          step1Data: responses.step1 || {},
          step2Data: responses.step2 || {}, 
          step3Data: responses.step3 || {},
          step4Data: { 
            coreObjectives: responses.coreObjectives || responses.objectives || [],
            objectives: responses.objectives || responses.coreObjectives || []
          }
        })
      });

      if (!response.ok) {
        throw new Error('Failed to generate key tasks');
      }

      const result = await response.json();
      
      if (result.success && result.data) {
        // Update responses with generated tasks and outcomes
        const generatedTasks = result.data.keyTasks || [];
        const coreOutcomes = result.data.coreOutcomes || [];
        
        setResponses(prev => ({
          ...prev,
          keyTasks: generatedTasks,
          coreOutcomes: coreOutcomes // Store the structured outcomes
        }));
        
        // Log for debugging
        console.log('Generated key tasks set in responses:', {
          keyTasks: generatedTasks,
          coreOutcomes: coreOutcomes
        });
        
        toast({
          title: 'Success',
          description: 'Key Tasks generated successfully!',
        });
        
        setAnalysisProgress({
          stage: 'complete',
          currentStep: 4,
          totalSteps: 4,
          message: 'Analysis complete! Advancing to Key Tasks...'
        });
        
        // Auto-advance to the Key Tasks question (find it dynamically)
        setTimeout(() => {
          const keyTasksIndex = questions.findIndex(q => q.id === 'keyTasks');
          if (keyTasksIndex >= 0) {
            setCurrentQuestionIndex(keyTasksIndex);
          }
          setIsAnalyzing(false);
        }, 2500); // Show success state for 2.5 seconds before advancing
      }
    } catch (error) {
      console.error('Failed to generate key tasks:', error);
      toast({
        title: 'Error',
        description: 'Failed to generate Key Tasks. Please try again.',
        variant: 'destructive'
      });
      setIsAnalyzing(false);
    }
  }, [shareToken, responses, saveCurrentSection, toast]);
  
  // Handle re-analyze objectives
  // Handler for re-analyzing a single field
  const handleReAnalyzeField = useCallback(async (fieldId: string, aiField: string) => {
    console.log('🔄 Re-analyzing field:', { fieldId, aiField });
    
    try {
      setIsReAnalyzingField(true);
      
      // Call the backend endpoint for single field re-analysis
      const response = await apiRequest('/api/shared-workflow/reanalyze-field', {
        method: 'POST',
        data: {
          shareToken,
          fieldName: aiField
        }
      });
      
      if (response.success && response.value) {
        // Find the question to get its fieldPath for nested updates
        const question = questions.find(q => q.id === fieldId);
        
        // Special handling for currentChallenges - extract text from challenges array
        let fieldValue = response.value;
        if (aiField === 'currentChallenges' && response.value.challenges) {
          // The backend returns {challenges: [text], confidence: ...}
          // We need to handle both populated and empty challenge arrays
          if (Array.isArray(response.value.challenges) && response.value.challenges.length > 0) {
            // If challenges were found, use the first one (which contains all challenges as formatted text)
            fieldValue = response.value.challenges[0];
          } else {
            // If no challenges were found, provide meaningful feedback
            const confidence = response.value.confidence || 0;
            if (confidence > 0.5) {
              // High confidence that there are truly no challenges mentioned
              fieldValue = 'No specific business challenges were discussed in this meeting.\n\nThe conversation focused on solutions and strategies rather than problems.';
            } else {
              // Low confidence - transcript may not contain enough context
              fieldValue = 'Unable to identify specific challenges from the meeting transcript.\n\nTry manually entering your current business challenges.';
            }
            
            // Show a toast to inform the user
            toast({
              title: 'Analysis Complete',
              description: 'No explicit challenges were found in the transcript. You may want to manually enter your current challenges.',
              variant: 'default'
            });
          }
        } else if (aiField === 'goals12Months' && (response.value.transcriptGoals || response.value.industryBenchmarkGoals || response.value.suggestedGoals)) {
          // The backend returns {transcriptGoals: [], industryBenchmarkGoals: [], suggestedGoals: []}
          // Format all goals into a readable text string for the textarea
          const goalsData = response.value;
          let formattedGoals = '';
          
          if (goalsData.transcriptGoals && goalsData.transcriptGoals.length > 0) {
            formattedGoals += 'Goals from Discussion:\n';
            formattedGoals += goalsData.transcriptGoals.map((goal: string, i: number) => `${i + 1}. ${goal}`).join('\n');
            formattedGoals += '\n\n';
          }
          
          if (goalsData.industryBenchmarkGoals && goalsData.industryBenchmarkGoals.length > 0) {
            formattedGoals += 'Industry Benchmark Goals:\n';
            formattedGoals += goalsData.industryBenchmarkGoals.map((goal: string, i: number) => `${i + 1}. ${goal}`).join('\n');
            formattedGoals += '\n\n';
          }
          
          if (goalsData.suggestedGoals && goalsData.suggestedGoals.length > 0) {
            formattedGoals += 'Additional Suggested Goals:\n';
            formattedGoals += goalsData.suggestedGoals.map((goal: string, i: number) => `${i + 1}. ${goal}`).join('\n');
          }
          
          fieldValue = formattedGoals.trim() || '';
        }
        
        // Update the field using the proper nested path
        if (question?.fieldPath) {
          const pathParts = question.fieldPath.split('.');
          setResponses(prev => {
            const newResponses = { ...prev };
            let target: any = newResponses;
            
            // Navigate to nested location
            for (let i = 0; i < pathParts.length - 1; i++) {
              const part = pathParts[i];
              if (!target[part]) {
                target[part] = {};
              }
              target = target[part];
            }
            
            // Set the final value
            target[pathParts[pathParts.length - 1]] = fieldValue;
            
            return newResponses;
          });
        } else {
          // Fallback to top-level update if no fieldPath
          setResponses(prev => ({
            ...prev,
            [fieldId]: fieldValue
          }));
        }
        
        // Update AI metadata (but don't show dialog for currentChallenges)
        if (response.metadata) {
          setAiMetadata(prev => ({
            ...prev,
            [`${aiField}Analysis`]: response.metadata
          }));
        }
        
        toast({
          title: 'Field Re-analyzed',
          description: `Successfully re-analyzed ${fieldId} field.`,
        });
      } else {
        throw new Error(response.message || 'Re-analysis failed');
      }
    } catch (error) {
      console.error('Field re-analysis failed:', error);
      toast({
        title: 'Error',
        description: `Failed to re-analyze ${fieldId}. Please try again.`,
        variant: 'destructive'
      });
    } finally {
      setIsReAnalyzingField(false);
    }
  }, [shareToken, toast, questions]);

  const handleReAnalyzeObjectives = useCallback(async () => {
    console.log('🚀 Re-analyze button clicked!', {
      shareToken,
      objectives: responses.coreObjectives || responses.objectives || []
    });
    
    try {
      setIsReAnalyzing(true);
      
      // Get current objectives to send to the API
      const currentObjectives = responses.coreObjectives || responses.objectives || [];
      const currentObjectiveTexts = currentObjectives.map((obj: any) => {
        const objectiveObj = typeof obj === 'string' ? { text: obj } : obj;
        return {
          text: objectiveObj.text || objectiveObj.objective || '',
          fullObjective: objectiveObj.fullObjective || objectiveObj.priorityStructure
        };
      });
      
      console.log('📤 Sending re-analyze request to API...', {
        endpoint: '/api/share-analysis/re-analyze-objectives',
        payload: { shareToken, currentObjectives: currentObjectiveTexts }
      });
      
      const response = await fetch('/api/share-analysis/re-analyze-objectives', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          shareToken,
          currentObjectives: currentObjectiveTexts
        }),
      });
      
      if (!response.ok) {
        throw new Error('Failed to re-analyze objectives');
      }
      
      const data = await response.json();
      console.log('📥 Re-analyze API response:', data);
      
      if (data.alternativeObjectives) {
        console.log('✅ Setting alternative objectives and showing comparison modal');
        setAlternativeObjectives(data.alternativeObjectives);
        setShowVersionComparison(true);
        
        // Initialize selected versions to all current
        const initialSelections: Record<number, 'current' | 'alternative'> = {};
        data.alternativeObjectives.forEach((_: any, index: number) => {
          initialSelections[index] = 'current';
        });
        setSelectedVersions(initialSelections);
      }
    } catch (error) {
      console.error('Re-analysis failed:', error);
      toast({
        title: 'Error',
        description: 'Failed to generate improved versions. Please try again.',
        variant: 'destructive'
      });
    } finally {
      setIsReAnalyzing(false);
    }
  }, [shareToken, responses, toast]);
  
  // Handle re-analyze key tasks
  const handleReAnalyzeTasks = useCallback(async () => {
    try {
      setIsReAnalyzing(true);
      
      // Get current tasks to send to the API
      const currentTasks = responses.keyTasks || [];
      
      const response = await fetch('/api/share-analysis/re-analyze-tasks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          shareToken,
          currentTasks
        }),
      });
      
      if (!response.ok) {
        throw new Error('Failed to re-analyze tasks');
      }
      
      const data = await response.json();
      
      if (data.alternativeTasks) {
        setAlternativeTasks(data.alternativeTasks);
        setShowTasksVersionComparison(true);
        setCurrentTaskPage(0); // Reset to first page
        
        // Initialize selected versions to all current
        const initialSelections: Record<number, 'current' | 'alternative'> = {};
        data.alternativeTasks.forEach((_: any, index: number) => {
          initialSelections[index] = 'current';
        });
        setSelectedTaskVersions(initialSelections);
      }
    } catch (error) {
      console.error('Task re-analysis failed:', error);
      toast({
        title: 'Error',
        description: 'Failed to generate improved task versions. Please try again.',
        variant: 'destructive'
      });
    } finally {
      setIsReAnalyzing(false);
    }
  }, [shareToken, responses, toast]);
  
  // Handle refining individual objective
  const handleRefineObjective = useCallback((objective: any, index: number) => {
    console.log('🔧 Opening refinement dialog for objective:', objective);
    setRefinementObjective(objective);
    setRefinementObjectiveIndex(index);
    setIsRefinementDialogOpen(true);
  }, []);
  
  // Handle accepting a refined objective
  const handleAcceptRefinement = useCallback((refinedObjective: any) => {
    console.log('✅ Accepting refined objective:', refinedObjective);
    
    // Update the objectives in responses
    const currentObjectives = responses.coreObjectives || responses.objectives || [];
    const updatedObjectives = currentObjectives.map((obj: any, idx: number) => {
      if (idx === refinementObjectiveIndex) {
        return {
          ...refinedObjective,
          isApproved: obj.isApproved // Preserve approval status
        };
      }
      return obj;
    });
    
    // Update responses with the refined objective
    setResponses(prev => ({
      ...prev,
      objectives: updatedObjectives,
      coreObjectives: updatedObjectives
    }));
    
    // Close dialog
    setIsRefinementDialogOpen(false);
    setRefinementObjective(null);
    
    toast({
      title: 'Success',
      description: 'Objective refined successfully!',
    });
  }, [refinementObjectiveIndex, responses, toast]);
  
  // Handle refining individual task
  const handleRefineTask = useCallback((task: any, index: number) => {
    console.log('🔧 Opening task refinement dialog for task:', task);
    setRefinementTask(task);
    setRefinementTaskIndex(index);
    setIsTaskRefinementDialogOpen(true);
  }, []);
  
  // Handle accepting a refined task
  const handleAcceptTaskRefinement = useCallback((refinedTask: any) => {
    console.log('✅ Accepting refined task:', refinedTask);
    
    // Update the tasks in responses
    const currentTasks = responses.keyTasks || [];
    const updatedTasks = currentTasks.map((task: any, idx: number) => {
      if (idx === refinementTaskIndex) {
        return refinedTask;
      }
      return task;
    });
    
    // Update responses with the refined task
    setResponses(prev => ({
      ...prev,
      keyTasks: updatedTasks
    }));
    
    // Close dialog
    setIsTaskRefinementDialogOpen(false);
    setRefinementTask(null);
    
    toast({
      title: 'Success',
      description: 'Task refined successfully!',
    });
  }, [refinementTaskIndex, responses, toast]);
  
  const handleNext = useCallback(async () => {
    if (!currentQuestion) return;
    
    // Flush any pending optimized saves before navigation
    if (useOptimizedMode && pendingChangesCount > 0) {
      await flushPendingChanges();
    }
    
    // Force progressive save if needed
    if (useOptimizedMode && changeCount > 0) {
      await forceProgressiveSave();
    }
    
    // Validate current response - use fieldPath if available
    const value = currentQuestion.fieldPath 
      ? getResponseByPath(currentQuestion.fieldPath, responses)
      : responses[currentQuestion.id];
    if (currentQuestion.required && (!value || value.length === 0)) {
      setErrors({ ...errors, [currentQuestion.id]: 'This field is required' });
      return;
    }
    
    if (currentQuestion.validation) {
      const error = currentQuestion.validation(value);
      if (error) {
        setErrors({ ...errors, [currentQuestion.id]: error });
        return;
      }
    }
    
    // Clear error for this field
    const newErrors = { ...errors };
    delete newErrors[currentQuestion.id];
    setErrors(newErrors);
    
    // Check if we just completed Step 3 (question 30, 0-based index)
    // goals12Months is the last question in Step 3
    // Count only questions before Core Role Objectives (exclude objectives and keyTasks)
    const regularQuestions = questions.filter(q => 
      q.section !== 'Core Role Objectives' && q.section !== 'Key Tasks'
    );
    const currentRegularIndex = regularQuestions.findIndex(q => q.id === currentQuestion.id);
    
    console.log('Current question:', currentQuestion.id, 'Regular index:', currentRegularIndex, 'Total index:', currentQuestionIndex);
    
    // Check if this is the last question in Step 3 (goals12Months)
    if (currentQuestion.id === 'goals12Months') {
      // Trigger progressive analysis to generate Core Objectives from Steps 1-3
      console.log('Step 3 complete! Triggering progressive analysis for Core Objectives...');
      await triggerProgressiveAnalysis();
    }
    
    // Check if we just completed Core Role Objectives
    if (currentQuestion.id === 'objectives') {
      // When the user clicks "Approve" on the objectives step, mark all objectives as approved
      // and trigger Key Tasks generation
      const objectives = responses.coreObjectives || responses.objectives || [];
      
      console.log('Objectives step - Approve clicked:', {
        currentIndex: currentQuestionIndex,
        questionId: currentQuestion.id,
        objectivesCount: objectives.length,
        objectivesData: objectives
      });
      
      if (objectives.length > 0) {
        // Mark all objectives as approved
        const approvedObjectives = objectives.map((obj: any) => ({
          ...obj,
          isApproved: true
        }));
        
        // Update the responses with approved objectives
        setResponses(prev => ({
          ...prev,
          objectives: approvedObjectives,
          coreObjectives: approvedObjectives
        }));
        
        console.log('All objectives marked as approved! Triggering Key Tasks generation...');
        // Trigger Key Tasks generation
        await triggerKeyTasksAnalysis();
        return; // Don't advance to next question yet, let the analysis complete
      } else {
        console.log('No objectives to approve, skipping Key Tasks generation');
      }
    }
    
    // Check and mark step completion before moving to next question
    // Check if we're leaving a step (moving from one step to another)
    if (currentQuestion) {
      const currentStepMatch = currentQuestion.fieldPath.match(/step(\d+)/);
      if (currentStepMatch) {
        const currentStep = parseInt(currentStepMatch[1]);
        
        // Check if the current step is complete
        if (checkStepCompletion(currentStep, responses)) {
          await markStepAsComplete(currentStep);
        }
      }
    }
    
    // Check if this is the last question in the entire form (including objectives and keyTasks)
    const isLastQuestion = currentQuestion.id === 'keyTasks';
    
    // Move to next question or complete
    if (!isLastQuestion) {
      let nextIndex = currentQuestionIndex + 1;
      
      // Skip sub-industry question if no industries are selected
      if (questions[nextIndex].id === 'subIndustryDetails') {
        const industries = responses['industryType'] || [];
        if (!industries || industries.length === 0) {
          nextIndex++; // Skip to the next question
        }
      }
      
      // If we're on the time allocation group (adminWork), validate and skip to totalEmployees
      if (isTimeAllocationField && currentQuestion.id === 'adminWork') {
        // Validate time allocation totals 100%
        const timeAllocation = {
          adminWork: parseInt(responses['adminWork'] || '0'),
          clientWork: parseInt(responses['clientWork'] || '0'),
          businessDevelopment: parseInt(responses['businessDevelopment'] || '0'),
          other: parseInt(responses['other'] || '0')
        };
        const total = timeAllocation.adminWork + timeAllocation.clientWork + timeAllocation.businessDevelopment + timeAllocation.other;
        
        if (total !== 100) {
          setErrors({ ...errors, timeAllocation: 'Percentages must total 100%' });
          return;
        }
        
        // Skip to the question after 'other' (which is totalEmployees)
        const otherIndex = questions.findIndex(q => q.id === 'other');
        nextIndex = otherIndex + 1;
      }
      
      // If we somehow end up on clientWork, businessDevelopment, or other directly, skip them
      if (timeAllocationFieldIds.slice(1).includes(questions[nextIndex]?.id || '')) {
        const otherIndex = questions.findIndex(q => q.id === 'other');
        nextIndex = otherIndex + 1;
      }
      
      setCurrentQuestionIndex(nextIndex);
    } else {
      // Complete the workflow
      await handleComplete();
    }
  }, [currentQuestion, responses, errors, currentQuestionIndex, questions, useOptimizedMode, pendingChangesCount, flushPendingChanges, changeCount, forceProgressiveSave, triggerProgressiveAnalysis, triggerKeyTasksAnalysis, isTimeAllocationField, timeAllocationFieldIds, checkStepCompletion, markStepAsComplete]);
  
  const handlePrevious = useCallback(async () => {
    // Flush any pending optimized saves before navigation
    if (useOptimizedMode && pendingChangesCount > 0) {
      await flushPendingChanges();
    }
    
    // Force progressive save if needed
    if (useOptimizedMode && changeCount > 0) {
      await forceProgressiveSave();
    }
    
    if (currentQuestionIndex > 0) {
      let prevIndex = currentQuestionIndex - 1;
      
      // Skip sub-industry question if coming back from next question and no industries are selected
      if (questions[prevIndex].id === 'subIndustryDetails') {
        const industries = responses['industryType'] || [];
        if (!industries || industries.length === 0) {
          prevIndex--; // Skip to the previous question
        }
      }
      
      // If we're coming back to a time allocation field from totalEmployees, go to adminWork
      if (currentQuestion?.id === 'totalEmployees') {
        const adminWorkIndex = questions.findIndex(q => q.id === 'adminWork');
        if (adminWorkIndex >= 0 && questions[prevIndex].id === 'other') {
          prevIndex = adminWorkIndex;
        }
      }
      
      // If we're navigating back and would land on clientWork, businessDevelopment, or other, go to adminWork instead
      if (timeAllocationFieldIds.slice(1).includes(questions[prevIndex]?.id || '')) {
        prevIndex = questions.findIndex(q => q.id === 'adminWork');
      }
      
      setCurrentQuestionIndex(prevIndex);
    }
  }, [currentQuestionIndex, responses, questions, useOptimizedMode, pendingChangesCount, flushPendingChanges, changeCount, forceProgressiveSave, currentQuestion, timeAllocationFieldIds]);
  
  const handleComplete = async () => {
    setIsCompleting(true);
    try {
      // Flush any pending optimized saves before completing
      if (useOptimizedMode && pendingChangesCount > 0) {
        await flushPendingChanges();
      }
      
      // Force progressive save if needed
      if (useOptimizedMode && changeCount > 0) {
        await forceProgressiveSave();
      }
      
      // Save final section
      await saveCurrentSection();
      
      // CRITICAL: Ensure Key Tasks data is saved and verified before marking Step 5 complete
      console.log('Ensuring Key Tasks data is saved...');
      const keyTasks = responses.keyTasks || [];
      const coreOutcomes = responses.coreOutcomes || [];
      
      // Verify we have Key Tasks data in memory
      if (!keyTasks.length && !coreOutcomes.length) {
        throw new Error('Key Tasks must be generated before completing the workflow.');
      }
      
      // Write-Read-Verify pattern: Save, then verify the save worked
      const maxSaveRetries = 3;
      let dataSaved = false;
      
      for (let saveAttempt = 0; saveAttempt < maxSaveRetries; saveAttempt++) {
        try {
          console.log(`Save attempt ${saveAttempt + 1}/${maxSaveRetries}: Saving Key Tasks data to backend...`);
          
          // Step 1: Write - Save the data
          await updateStepData(5, {
            keyTasks: keyTasks,
            coreOutcomes: coreOutcomes
          });
          console.log('Save request completed, verifying...');
          
          // Wait a moment for the save to process
          await new Promise(resolve => setTimeout(resolve, 1000));
          
          // Step 2: Read - Fetch the data back to verify it was saved
          console.log('Fetching Step 5 data to verify save...');
          const savedData = await getStepData(5);
          
          // Step 3: Verify - Check if the data was actually saved
          if (savedData && savedData.keyTasks && savedData.keyTasks.length > 0) {
            console.log(`✅ Save verified! Found ${savedData.keyTasks.length} Key Tasks in backend`);
            dataSaved = true;
            break;
          } else if (savedData && savedData.coreOutcomes && savedData.coreOutcomes.length > 0) {
            console.log(`✅ Save verified! Found ${savedData.coreOutcomes.length} Core Outcomes in backend`);
            dataSaved = true;
            break;
          } else {
            // Log verification failure for debugging
            const verificationError = {
              message: 'Key Tasks save verification failed',
              attempt: saveAttempt + 1,
              savedData,
              hasKeyTasks: savedData?.keyTasks?.length > 0,
              hasCoreOutcomes: savedData?.coreOutcomes?.length > 0,
              expectedKeyTasks: keyTasks.length,
              expectedCoreOutcomes: coreOutcomes.length
            };
            
            console.warn('Data fetch succeeded but no Key Tasks found, retrying...', verificationError);
            
            // Log to Sentry for production monitoring
            Sentry.captureMessage('Key Tasks save verification failed', {
              level: 'warning' as const,
              extra: verificationError
            });
            
            if (saveAttempt < maxSaveRetries - 1) {
              // Wait longer before next retry with progressive backoff
              const waitTime = 2000 * (saveAttempt + 1); // 2s, 4s, 6s
              console.log(`Waiting ${waitTime}ms before retry...`);
              await new Promise(resolve => setTimeout(resolve, waitTime));
            }
          }
        } catch (error) {
          console.error(`Save attempt ${saveAttempt + 1} failed:`, error);
          
          if (saveAttempt < maxSaveRetries - 1) {
            // Wait before retry
            const waitTime = 2000 * (saveAttempt + 1);
            console.log(`Waiting ${waitTime}ms before retry...`);
            await new Promise(resolve => setTimeout(resolve, waitTime));
          } else {
            // Last attempt failed
            console.error('All save attempts failed. Data in memory:', {
              keyTasksCount: keyTasks.length,
              coreOutcomesCount: coreOutcomes.length
            });
            throw new Error('Unable to save Key Tasks after multiple attempts. Please refresh the page and try again.');
          }
        }
      }
      
      // If data wasn't successfully saved and verified, don't proceed
      if (!dataSaved) {
        console.error('Failed to verify Key Tasks save after all retries');
        throw new Error('Unable to verify Key Tasks were saved. The data may not have been persisted correctly. Please try again.');
      }
      
      console.log('Key Tasks data successfully saved and verified');
      
      // Extra safety: Wait a moment to ensure backend is fully synced
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // CRITICAL: Ensure Step 5 is marked as complete before proceeding
      console.log('Validating Step 5 completion status...');
      const maxRetries = 5; // Increased from 3 to 5 retries
      let step5Marked = false;
      
      for (let retry = 0; retry < maxRetries; retry++) {
        if (completedSteps.has(5)) {
          console.log('Step 5 already marked as complete');
          step5Marked = true;
          break;
        }
        
        console.log(`Attempt ${retry + 1}/${maxRetries} to mark Step 5 as complete...`);
        try {
          await markStepComplete(5);
          setCompletedSteps(prev => {
            const newSet = new Set(prev);
            newSet.add(5);
            return newSet;
          });
          console.log('Step 5 successfully marked as complete');
          step5Marked = true;
          
          // Wait a bit for the backend to process
          await new Promise(resolve => setTimeout(resolve, 1500));
          break;
        } catch (error) {
          console.error(`Attempt ${retry + 1} failed to mark Step 5:`, error);
          
          // Try to fetch current state for debugging
          try {
            const currentData = await getStepData(5);
            console.log('Current Step 5 data state:', {
              hasData: !!currentData,
              keyTasksCount: currentData?.keyTasks?.length || 0,
              coreOutcomesCount: currentData?.coreOutcomes?.length || 0
            });
          } catch (fetchError) {
            console.error('Could not fetch Step 5 data for debugging:', fetchError);
          }
          
          if (retry === maxRetries - 1) {
            // Last retry failed - log comprehensive error information
            const errorContext = {
              message: 'Failed to mark Step 5 complete after verified save',
              hasKeyTasks: keyTasks && keyTasks.length > 0,
              keyTasksCount: keyTasks.length,
              hasCoreOutcomes: coreOutcomes && coreOutcomes.length > 0,
              coreOutcomesCount: coreOutcomes.length,
              dataSavedFlag: dataSaved,
              error: error instanceof Error ? error.message : String(error)
            };
            
            console.error('Final attempt failed. Context:', errorContext);
            
            // Log to Sentry for production monitoring
            Sentry.captureException(error, {
              extra: errorContext
            });
            
            throw new Error('Unable to mark Step 5 as complete even though Key Tasks were saved. This may be a temporary issue. Please refresh the page and try again.');
          }
          // Increased wait time between retries (progressive backoff)
          const waitTime = 1000 * (retry + 1); // 1s, 2s, 3s, 4s
          console.log(`Waiting ${waitTime}ms before retry ${retry + 2}...`);
          await new Promise(resolve => setTimeout(resolve, waitTime));
        }
      }
      
      // If Step 5 wasn't successfully marked, don't proceed
      if (!step5Marked) {
        throw new Error('Unable to complete Step 5. Please review and approve the Key Tasks before finishing.');
      }
      
      // Now mark other steps as complete
      console.log('Marking all other steps as complete...');
      const stepsToComplete = [2, 3, 4]; // Step 5 already handled above
      for (const stepNumber of stepsToComplete) {
        // Check if step has required fields filled
        const isStepComplete = checkStepCompletion(stepNumber, responses);
        
        // For Step 4 (Objectives), always mark as complete since it's auto-generated
        if (stepNumber === 4) {
          console.log(`Marking step ${stepNumber} as complete (auto-generated step)`);
          if (!completedSteps.has(stepNumber)) {
            try {
              await markStepComplete(stepNumber);
              setCompletedSteps(prev => {
                const newSet = new Set(prev);
                newSet.add(stepNumber);
                return newSet;
              });
              console.log(`Step ${stepNumber} successfully marked as complete`);
            } catch (error) {
              console.error(`Failed to mark step ${stepNumber} as complete:`, error);
              // Don't throw for step 4, just log the error
            }
          }
        } else if (isStepComplete) {
          await markStepAsComplete(stepNumber);
        } else {
          console.log(`Step ${stepNumber} is not fully complete, skipping`);
        }
      }
      
      // Final verification that Step 5 is marked (use the flag, not the state which may be stale)
      if (!step5Marked) {
        throw new Error('Step 5 verification failed. The workflow cannot be completed until Key Tasks are approved.');
      }
      
      // Wait a moment for all step completions to process
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Complete workflow
      console.log('All steps verified, completing workflow...');
      await completeWorkflow();
      
      // Clear localStorage backup on successful completion
      clearLocalStorage();
      
      setShowThankYou(true);
    } catch (error) {
      console.error('Failed to complete workflow:', error);
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to complete the analysis. Please try again.',
        variant: 'destructive'
      });
    } finally {
      setIsCompleting(false);
    }
  };
  
  // Save a single field to backend
  const saveFieldToBackend = useCallback(async (fieldId: string, value: any) => {
    if (!currentQuestion) return;
    
    const question = questions.find(q => q.id === fieldId);
    if (!question) return;
    
    // Extract step number from field path
    const stepMatch = question.fieldPath.match(/step(\d+)/);
    if (!stepMatch) return;
    
    const stepNum = parseInt(stepMatch[1]);
    const pathParts = question.fieldPath.split('.').slice(1);
    
    // Build minimal update object for this field only
    const updateData: any = {};
    let target = updateData;
    
    for (let i = 0; i < pathParts.length - 1; i++) {
      target[pathParts[i]] = {};
      target = target[pathParts[i]];
    }
    
    target[pathParts[pathParts.length - 1]] = value;
    
    // Add position metadata for tracking
    updateData._metadata = {
      lastQuestionIndex: currentQuestionIndex,
      lastQuestionId: currentQuestion.id,
      lastSection: currentQuestion.section,
      timestamp: new Date().toISOString()
    };
    
    // Use optimized mode for better performance
    if (useOptimizedMode) {
      // Queue for optimized batch saving
      queueOptimizedSave(question.fieldPath, value, stepNum);
      setLastSavedResponses(prev => ({ ...prev, [fieldId]: value }));
      trackChange(); // Track for progressive save
      return;
    }
    
    // Fallback to immediate save mode (original implementation)
    if (!isOnline) {
      // Queue the save for when connection returns
      queueSave(stepNum, updateData, fieldId);
      setLastSavedResponses(prev => ({ ...prev, [fieldId]: value }));
      return;
    }
    
    if (connectionQuality === 'slow') {
      // For slow connections, queue the save to be processed more carefully
      queueSave(stepNum, updateData, fieldId);
      setLastSavedResponses(prev => ({ ...prev, [fieldId]: value }));
      toast({
        title: 'Queued',
        description: 'Saving on slow connection...',
        duration: 1500,
      });
      return;
    }
    
    // Good connection - save directly
    setIsSaving(true);
    try {
      await updateStepData(stepNum, updateData);
      
      // Update last saved responses
      setLastSavedResponses(prev => ({ ...prev, [fieldId]: value }));
      
      // Show save success briefly
      toast({
        title: 'Saved',
        description: 'Your response has been saved',
        duration: 1000,
      });
    } catch (error) {
      console.error('Failed to save field:', error);
      
      // Fall back to queue on error
      queueSave(stepNum, updateData, fieldId);
      
      toast({
        title: 'Save queued',
        description: 'Unable to save now. Will retry automatically.',
        variant: 'default',
        duration: 3000,
      });
    } finally {
      setIsSaving(false);
    }
  }, [currentQuestion, questions, updateStepData, toast, isOnline, connectionQuality, queueSave, useOptimizedMode, queueOptimizedSave, trackChange]);
  
  const handleResponseChange = useCallback((value: any) => {
    // Update local state immediately
    // Special handling for objectives to sync both fields
    if (currentQuestion.id === 'objectives') {
      setResponses({ 
        ...responses, 
        objectives: value,
        coreObjectives: value  // Sync with backend field name
      });
    } else if (currentQuestion.fieldPath) {
      // Handle nested paths like 'step1.fullName'
      const pathParts = currentQuestion.fieldPath.split('.');
      const newResponses = { ...responses };
      
      // Navigate to the nested location and set the value
      let target: any = newResponses;
      for (let i = 0; i < pathParts.length - 1; i++) {
        if (!target[pathParts[i]]) {
          target[pathParts[i]] = {};
        }
        target = target[pathParts[i]];
      }
      target[pathParts[pathParts.length - 1]] = value;
      
      // Also set the flat field for backward compatibility
      newResponses[currentQuestion.id] = value;
      
      setResponses(newResponses);
    } else {
      setResponses({ ...responses, [currentQuestion.id]: value });
    }
    
    // Clear existing save timer
    if (saveTimer) {
      clearTimeout(saveTimer);
    }
    
    // Set new debounced save (2.5 seconds)
    const timer = setTimeout(() => {
      if (value !== lastSavedResponses[currentQuestion.id]) {
        saveFieldToBackend(currentQuestion.id, value);
      }
    }, 2500);
    
    setSaveTimer(timer);
  }, [responses, currentQuestion, saveTimer, lastSavedResponses, saveFieldToBackend]);
  
  const renderInput = () => {
    if (!currentQuestion) return null;
    
    // Use fieldPath if available, otherwise fall back to id
    const value = currentQuestion.fieldPath 
      ? getResponseByPath(currentQuestion.fieldPath, responses)
      : responses[currentQuestion.id];
    
    // Special handling for time allocation fields - show all 4 together
    if (isTimeAllocationField) {
      const timeAllocationData = {
        adminWork: parseInt(getResponseByPath('step3.timeAllocation.adminWork', responses) || responses['adminWork'] || '0'),
        clientWork: parseInt(getResponseByPath('step3.timeAllocation.clientWork', responses) || responses['clientWork'] || '0'),
        businessDevelopment: parseInt(getResponseByPath('step3.timeAllocation.businessDevelopment', responses) || responses['businessDevelopment'] || '0'),
        other: parseInt(getResponseByPath('step3.timeAllocation.other', responses) || responses['other'] || '0')
      };
      
      const handleTimeAllocationChange = (data: {
        adminWork: number;
        clientWork: number;
        businessDevelopment: number;
        other: number;
      }) => {
        // Update all 4 fields at once (both nested and flat for backward compatibility)
        const newResponses = { ...responses };
        
        // Ensure nested structure exists
        if (!newResponses.step3) newResponses.step3 = {};
        if (!newResponses.step3.timeAllocation) newResponses.step3.timeAllocation = {};
        
        // Update nested values
        newResponses.step3.timeAllocation.adminWork = data.adminWork.toString();
        newResponses.step3.timeAllocation.clientWork = data.clientWork.toString();
        newResponses.step3.timeAllocation.businessDevelopment = data.businessDevelopment.toString();
        newResponses.step3.timeAllocation.other = data.other.toString();
        
        // Also update flat values for backward compatibility
        newResponses.adminWork = data.adminWork.toString();
        newResponses.clientWork = data.clientWork.toString();
        newResponses.businessDevelopment = data.businessDevelopment.toString();
        newResponses.other = data.other.toString();
        
        setResponses(newResponses);
        
        // Save all fields to backend
        saveFieldToBackend('adminWork', data.adminWork.toString());
        saveFieldToBackend('clientWork', data.clientWork.toString());
        saveFieldToBackend('businessDevelopment', data.businessDevelopment.toString());
        saveFieldToBackend('other', data.other.toString());
      };
      
      const handleTimeValidationChange = (isValid: boolean) => {
        if (!isValid) {
          setErrors({ ...errors, timeAllocation: 'Percentages must total 100%' });
        } else {
          const newErrors = { ...errors };
          delete newErrors.timeAllocation;
          setErrors(newErrors);
        }
      };
      
      return (
        <TimeAllocationSection
          data={timeAllocationData}
          onChange={handleTimeAllocationChange}
          onValidationChange={handleTimeValidationChange}
          aiSuggestions={aiInsights.timeAllocation}
        />
      );
    }
    
    switch (currentQuestion.type) {
      case 'text':
      case 'email':
        return (
          <Input
            type={currentQuestion.type}
            value={value || ''}
            onChange={(e) => handleResponseChange(e.target.value)}
            placeholder={currentQuestion.placeholder}
            className="text-lg p-3"
            data-testid={`input-${currentQuestion.id}`}
          />
        );
        
      case 'number':
        return (
          <Input
            type="number"
            value={value || ''}
            onChange={(e) => handleResponseChange(e.target.value)}
            placeholder={currentQuestion.placeholder}
            min="0"
            max="100"
            className="text-lg p-3 max-w-[200px]"
            data-testid={`input-${currentQuestion.id}`}
          />
        );
        
      case 'textarea':
        return (
          <div className="space-y-2">
            <Textarea
              value={value || ''}
              onChange={(e) => handleResponseChange(e.target.value)}
              placeholder={currentQuestion.placeholder}
              rows={4}
              className="text-lg p-3 resize-none"
              data-testid={`textarea-${currentQuestion.id}`}
            />
            {/* Add re-analyze button for AI fields - only in development */}
            {currentQuestion.aiAnalysisField && import.meta.env.MODE === 'development' && (
              <Button
                onClick={() => handleReAnalyzeField(currentQuestion.id, currentQuestion.aiAnalysisField!)}
                disabled={isReAnalyzingField}
                variant="outline"
                size="sm"
                className="w-full"
                data-testid={`reanalyze-${currentQuestion.id}`}
              >
                {isReAnalyzingField ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Re-analyzing...
                  </>
                ) : (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Re-analyze (Test)
                  </>
                )}
              </Button>
            )}
          </div>
        );
        
      case 'select':
        return (
          <Select value={value || ''} onValueChange={handleResponseChange}>
            <SelectTrigger 
              className="text-lg p-3" 
              data-testid={`select-${currentQuestion.id}`}
            >
              <SelectValue placeholder="Select an option" />
            </SelectTrigger>
            <SelectContent>
              {currentQuestion.options?.map(option => (
                <SelectItem 
                  key={option.value} 
                  value={option.value}
                  data-testid={`option-${option.value}`}
                >
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        );
        
      case 'industry-selector':
        // Normalize the value to ensure it's always an array
        let normalizedValue = value || [];
        
        // Handle legacy JSON stringified data like '{"Building - Commercial"}'
        if (typeof normalizedValue === 'string') {
          // Try to parse JSON strings
          if (normalizedValue.startsWith('{') || normalizedValue.startsWith('[')) {
            try {
              const parsed = JSON.parse(normalizedValue);
              // If it's an object like {"0": "Building - Commercial"}, extract values
              if (typeof parsed === 'object' && !Array.isArray(parsed)) {
                normalizedValue = Object.values(parsed);
              } else {
                normalizedValue = parsed;
              }
            } catch (e) {
              // If JSON parsing fails, clean up the string manually
              // Remove curly braces and quotes, then create an array
              normalizedValue = normalizedValue
                .replace(/[{}"]/g, '') // Remove {, }, and quotes
                .split(',')
                .map((s: string) => s.trim())
                .filter((s: string) => s.length > 0);
            }
          } else {
            // Single string value, convert to array
            normalizedValue = [normalizedValue];
          }
        }
        
        // Ensure it's an array
        if (!Array.isArray(normalizedValue)) {
          normalizedValue = [];
        }
        
        return (
          <SmartIndustryMultiSelector
            value={normalizedValue}
            onChange={handleResponseChange}
            placeholder="Select industries"
            meetingId={meetingId}
          />
        );
        
      case 'multi-input':
        const items = value || [];
        
        // Special case for primary client types - use the SmartClientTypeSelector
        if (currentQuestion.id === 'primaryClientTypes') {
          const industries = responses['industryType'] || [];
          return (
            <SmartClientTypeSelector
              value={items}
              onChange={handleResponseChange}
              industries={industries}
              meetingId={meetingId}
              placeholder="Select client types..."
              disabled={false}
            />
          );
        }
        
        // Special case for software tools - use the SmartSoftwareSelector
        if (currentQuestion.id === 'currentSoftwareTools') {
          const industries = responses['industryType'] || [];
          return (
            <SmartSoftwareSelector
              value={items}
              onChange={handleResponseChange}
              industries={industries}
              placeholder="Select software tools..."
              disabled={false}
            />
          );
        }
        
        // Note: currentChallenges is now handled as a regular textarea, not a multi-input
        
        // Default multi-input for other fields
        return (
          <div className="space-y-3">
            {items.map((item: string, index: number) => (
              <div key={index} className="flex items-center gap-2">
                <Input
                  value={item}
                  onChange={(e) => {
                    const newItems = [...items];
                    newItems[index] = e.target.value;
                    handleResponseChange(newItems);
                  }}
                  placeholder={currentQuestion.placeholder}
                  className="text-lg p-3"
                  data-testid={`multi-input-${currentQuestion.id}-${index}`}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    const newItems = items.filter((_: any, i: number) => i !== index);
                    handleResponseChange(newItems);
                  }}
                  data-testid={`remove-${currentQuestion.id}-${index}`}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              onClick={() => handleResponseChange([...items, ''])}
              className="w-full"
              data-testid={`add-${currentQuestion.id}`}
            >
              <Plus className="w-4 h-4 mr-2" />
              {currentQuestion.placeholder}
            </Button>
          </div>
        );
        
      case 'objectives':
        // Use generated coreObjectives if available, otherwise use the value
        const objectives = responses.coreObjectives || value || [];
        return (
          <div className="space-y-4">
            {/* Add re-analyze button for objectives - only in development */}
            {objectives.length > 0 && import.meta.env.MODE === 'development' && (
              <Button
                onClick={handleReAnalyzeObjectives}
                disabled={isReAnalyzing}
                variant="outline"
                size="sm"
                className="w-full mb-4"
              >
                {isReAnalyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Re-analyzing...
                  </>
                ) : (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Generate Improved Versions
                  </>
                )}
              </Button>
            )}
            
            {objectives.map((obj: any, index: number) => {
              // Handle both text field (from backend) and objective field (legacy)
              const objective = typeof obj === 'string' ? { text: obj, id: index } : { ...obj, id: obj.id || index };
              const priorityStruct = objective.fullObjective || objective.priorityStructure;
              
              return (
                <div key={index} className="border-l-4 border-blue-500 pl-4 py-2">
                  <div className="space-y-2">
                    <div className="text-lg p-3 font-medium bg-gradient-to-r from-purple-50 to-indigo-50 rounded-lg border border-purple-200">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-gray-900 leading-relaxed flex-1" data-testid={`objective-${index}`}>
                          {objective.text || objective.objective || ''}
                        </p>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleRefineObjective(objective, index)}
                          disabled={isRefining}
                          className="border-purple-200 text-purple-700 hover:bg-purple-50 hover:text-purple-800 flex-shrink-0"
                          data-testid={`button-refine-objective-${index}`}
                        >
                          <Sparkles className="w-4 h-4 mr-1" />
                          Refine
                        </Button>
                      </div>
                    </div>
                    
                    {/* Show priority structure details if available */}
                    {priorityStruct && (
                      <div className="pl-2 space-y-4 text-sm">
                        {/* A. Role Justification Section */}
                        {(priorityStruct.justification || objective.justification) && (
                          <div className="bg-blue-50 rounded-lg p-3 border border-blue-200">
                            <p className="font-semibold text-blue-900 mb-2 flex items-center">
                              <span className="mr-2">📋</span> Why This Role Is Needed:
                            </p>
                            <div className="space-y-2 text-gray-700">
                              {(priorityStruct.justification?.transcriptEvidence || objective.justification?.transcriptEvidence) && (
                                <div>
                                  <span className="font-medium">Evidence from Discussion:</span>
                                  <ul className="ml-4 mt-1">
                                    {(priorityStruct.justification?.transcriptEvidence || objective.justification?.transcriptEvidence).map((evidence: string, i: number) => (
                                      <li key={i} className="text-xs">• {evidence}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                              {(priorityStruct.justification?.businessImpact || objective.justification?.businessImpact) && (
                                <p className="text-xs"><span className="font-medium">Business Impact:</span> {priorityStruct.justification?.businessImpact || objective.justification?.businessImpact}</p>
                              )}
                              {(priorityStruct.justification?.currentGap || objective.justification?.currentGap) && (
                                <p className="text-xs"><span className="font-medium">Current Gap:</span> {priorityStruct.justification?.currentGap || objective.justification?.currentGap}</p>
                              )}
                              {(priorityStruct.justification?.roiPotential || objective.justification?.roiPotential) && (
                                <p className="text-xs"><span className="font-medium">ROI Potential:</span> {priorityStruct.justification?.roiPotential || objective.justification?.roiPotential}</p>
                              )}
                            </div>
                          </div>
                        )}
                        
                        {/* B. Recruitment Challenges Section */}
                        {(priorityStruct.recruitmentChallenges || objective.recruitmentChallenges) && (
                          <div className="bg-amber-50 rounded-lg p-3 border border-amber-200">
                            <p className="font-semibold text-amber-900 mb-2 flex items-center">
                              <span className="mr-2">⚠️</span> Recruitment Challenges:
                            </p>
                            <div className="grid grid-cols-2 gap-2 text-xs text-gray-700">
                              {(priorityStruct.recruitmentChallenges?.marketAvailability || objective.recruitmentChallenges?.marketAvailability) && (
                                <p><span className="font-medium">Market Availability:</span> {priorityStruct.recruitmentChallenges?.marketAvailability || objective.recruitmentChallenges?.marketAvailability}</p>
                              )}
                              {(priorityStruct.recruitmentChallenges?.experienceLevel || objective.recruitmentChallenges?.experienceLevel) && (
                                <p><span className="font-medium">Experience:</span> {priorityStruct.recruitmentChallenges?.experienceLevel || objective.recruitmentChallenges?.experienceLevel}</p>
                              )}
                              {(priorityStruct.recruitmentChallenges?.compensationRange || objective.recruitmentChallenges?.compensationRange) && (
                                <p><span className="font-medium">Salary Range:</span> {priorityStruct.recruitmentChallenges?.compensationRange || objective.recruitmentChallenges?.compensationRange}</p>
                              )}
                              {(priorityStruct.recruitmentChallenges?.trainingTimeline || objective.recruitmentChallenges?.trainingTimeline) && (
                                <p><span className="font-medium">Training Time:</span> {priorityStruct.recruitmentChallenges?.trainingTimeline || objective.recruitmentChallenges?.trainingTimeline}</p>
                              )}
                            </div>
                            {(priorityStruct.recruitmentChallenges?.skillRequirements || objective.recruitmentChallenges?.skillRequirements) && (
                              <div className="mt-2">
                                <span className="font-medium text-xs">Required Skills:</span>
                                <div className="flex flex-wrap gap-1 mt-1">
                                  {(priorityStruct.recruitmentChallenges?.skillRequirements || objective.recruitmentChallenges?.skillRequirements).map((skill: string, i: number) => (
                                    <span key={i} className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded text-xs">{skill}</span>
                                  ))}
                                </div>
                              </div>
                            )}
                            {(priorityStruct.recruitmentChallenges?.competitionFactors || objective.recruitmentChallenges?.competitionFactors) && (
                              <p className="text-xs mt-2"><span className="font-medium">Competition:</span> {priorityStruct.recruitmentChallenges?.competitionFactors || objective.recruitmentChallenges?.competitionFactors}</p>
                            )}
                          </div>
                        )}
                        
                        {/* C. Role Structure Analysis Section */}
                        {(priorityStruct.roleStructure || objective.roleStructure) && (
                          <div className="bg-green-50 rounded-lg p-3 border border-green-200">
                            <p className="font-semibold text-green-900 mb-2 flex items-center">
                              <span className="mr-2">👥</span> Role Structure Analysis:
                            </p>
                            <div className="space-y-2 text-xs text-gray-700">
                              <div className="flex items-center gap-2">
                                <span className="font-medium">Recommendation:</span>
                                <span className={`px-2 py-1 rounded font-semibold ${
                                  (priorityStruct.roleStructure?.recommendation || objective.roleStructure?.recommendation) === 'SINGLE ROLE' ? 'bg-green-200 text-green-800' :
                                  (priorityStruct.roleStructure?.recommendation || objective.roleStructure?.recommendation) === 'SPLIT INTO 2-3 ROLES' ? 'bg-yellow-200 text-yellow-800' :
                                  'bg-blue-200 text-blue-800'
                                }`}>
                                  {priorityStruct.roleStructure?.recommendation || objective.roleStructure?.recommendation}
                                </span>
                              </div>
                              {(priorityStruct.roleStructure?.workloadAssessment || objective.roleStructure?.workloadAssessment) && (
                                <p><span className="font-medium">Workload:</span> {priorityStruct.roleStructure?.workloadAssessment || objective.roleStructure?.workloadAssessment}</p>
                              )}
                              {(priorityStruct.roleStructure?.skillDiversity || objective.roleStructure?.skillDiversity) && (
                                <p><span className="font-medium">Skill Diversity:</span> {priorityStruct.roleStructure?.skillDiversity || objective.roleStructure?.skillDiversity}</p>
                              )}
                              {(priorityStruct.roleStructure?.growthTrajectory || objective.roleStructure?.growthTrajectory) && (
                                <p><span className="font-medium">Growth Path:</span> {priorityStruct.roleStructure?.growthTrajectory || objective.roleStructure?.growthTrajectory}</p>
                              )}
                              {(priorityStruct.roleStructure?.budgetConsideration || objective.roleStructure?.budgetConsideration) && (
                                <p><span className="font-medium">Budget Note:</span> {priorityStruct.roleStructure?.budgetConsideration || objective.roleStructure?.budgetConsideration}</p>
                              )}
                              {(priorityStruct.roleStructure?.splitDetails || objective.roleStructure?.splitDetails) && (
                                <p className="mt-2 p-2 bg-green-100 rounded"><span className="font-medium">Details:</span> {priorityStruct.roleStructure?.splitDetails || objective.roleStructure?.splitDetails}</p>
                              )}
                            </div>
                          </div>
                        )}
                        
                        {/* D. Core Responsibilities Section (existing) */}
                        {priorityStruct.coreResponsibilities && priorityStruct.coreResponsibilities.length > 0 && (
                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <p className="font-medium text-gray-700">📝 Core Responsibilities:</p>
                            </div>
                            
                            {editingStates[`obj-${index}`]?.editingResponsibilities ? (
                              <div className="space-y-2">
                                {priorityStruct.coreResponsibilities.map((resp: string, idx: number) => (
                                  <div key={idx} className="flex items-center gap-2">
                                    <Input
                                      value={resp}
                                      onChange={(e) => {
                                        const newObjectives = [...objectives];
                                        const updatedPriorityStruct = {
                                          ...priorityStruct,
                                          coreResponsibilities: priorityStruct.coreResponsibilities.map((r: string, i: number) => 
                                            i === idx ? e.target.value : r
                                          )
                                        };
                                        if (typeof newObjectives[index] === 'string') {
                                          newObjectives[index] = { 
                                            text: newObjectives[index], 
                                            fullObjective: updatedPriorityStruct 
                                          };
                                        } else {
                                          newObjectives[index] = {
                                            ...objective,
                                            fullObjective: updatedPriorityStruct
                                          };
                                        }
                                        // handleResponseChange now automatically syncs both objectives and coreObjectives fields
                                        handleResponseChange(newObjectives);
                                      }}
                                      placeholder="Enter responsibility"
                                      className="text-sm"
                                      data-testid={`responsibility-input-${index}-${idx}`}
                                    />
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => {
                                        const newObjectives = [...objectives];
                                        const updatedPriorityStruct = {
                                          ...priorityStruct,
                                          coreResponsibilities: priorityStruct.coreResponsibilities.filter((_: string, i: number) => i !== idx)
                                        };
                                        if (typeof newObjectives[index] === 'string') {
                                          newObjectives[index] = { 
                                            text: newObjectives[index], 
                                            fullObjective: updatedPriorityStruct 
                                          };
                                        } else {
                                          newObjectives[index] = {
                                            ...objective,
                                            fullObjective: updatedPriorityStruct
                                          };
                                        }
                                        // handleResponseChange now automatically syncs both objectives and coreObjectives fields
                                        handleResponseChange(newObjectives);
                                      }}
                                      className="text-red-500 hover:text-red-700 h-6 w-6 p-0"
                                      data-testid={`remove-responsibility-${index}-${idx}`}
                                    >
                                      <X className="w-3 h-3" />
                                    </Button>
                                  </div>
                                ))}
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => {
                                    const newObjectives = [...objectives];
                                    const updatedPriorityStruct = {
                                      ...priorityStruct,
                                      coreResponsibilities: [...(priorityStruct.coreResponsibilities || []), '']
                                    };
                                    if (typeof newObjectives[index] === 'string') {
                                      newObjectives[index] = { 
                                        text: newObjectives[index], 
                                        fullObjective: updatedPriorityStruct 
                                      };
                                    } else {
                                      newObjectives[index] = {
                                        ...objective,
                                        fullObjective: updatedPriorityStruct
                                      };
                                    }
                                    // handleResponseChange now automatically syncs both objectives and coreObjectives fields
                                    handleResponseChange(newObjectives);
                                  }}
                                  className="w-full text-xs"
                                  data-testid={`add-responsibility-${index}`}
                                >
                                  <Plus className="w-3 h-3 mr-1" />
                                  Add Responsibility
                                </Button>
                              </div>
                            ) : (
                              <ul className="list-disc pl-5 text-gray-600">
                                {priorityStruct.coreResponsibilities.map((resp: string, idx: number) => (
                                  <li key={idx}>{resp}</li>
                                ))}
                              </ul>
                            )}
                          </div>
                        )}
                        
                        {/* E. Success Metrics Section */}
                        {priorityStruct.successMetrics && priorityStruct.successMetrics.length > 0 && (
                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <p className="font-medium text-gray-700">📊 Success Metrics:</p>
                            </div>
                            
                            {editingStates[`obj-${index}`]?.editingMetrics ? (
                              <div className="space-y-2">
                                {priorityStruct.successMetrics.map((metric: string, idx: number) => (
                                  <div key={idx} className="flex items-center gap-2">
                                    <Input
                                      value={metric}
                                      onChange={(e) => {
                                        const newObjectives = [...objectives];
                                        const updatedPriorityStruct = {
                                          ...priorityStruct,
                                          successMetrics: priorityStruct.successMetrics.map((m: string, i: number) => 
                                            i === idx ? e.target.value : m
                                          )
                                        };
                                        if (typeof newObjectives[index] === 'string') {
                                          newObjectives[index] = { 
                                            text: newObjectives[index], 
                                            fullObjective: updatedPriorityStruct 
                                          };
                                        } else {
                                          newObjectives[index] = {
                                            ...objective,
                                            fullObjective: updatedPriorityStruct
                                          };
                                        }
                                        // handleResponseChange now automatically syncs both objectives and coreObjectives fields
                                        handleResponseChange(newObjectives);
                                      }}
                                      placeholder="Enter success metric"
                                      className="text-sm"
                                      data-testid={`metric-input-${index}-${idx}`}
                                    />
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => {
                                        const newObjectives = [...objectives];
                                        const updatedPriorityStruct = {
                                          ...priorityStruct,
                                          successMetrics: priorityStruct.successMetrics.filter((_: string, i: number) => i !== idx)
                                        };
                                        if (typeof newObjectives[index] === 'string') {
                                          newObjectives[index] = { 
                                            text: newObjectives[index], 
                                            fullObjective: updatedPriorityStruct 
                                          };
                                        } else {
                                          newObjectives[index] = {
                                            ...objective,
                                            fullObjective: updatedPriorityStruct
                                          };
                                        }
                                        // handleResponseChange now automatically syncs both objectives and coreObjectives fields
                                        handleResponseChange(newObjectives);
                                      }}
                                      className="text-red-500 hover:text-red-700 h-6 w-6 p-0"
                                      data-testid={`remove-metric-${index}-${idx}`}
                                    >
                                      <X className="w-3 h-3" />
                                    </Button>
                                  </div>
                                ))}
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => {
                                    const newObjectives = [...objectives];
                                    const updatedPriorityStruct = {
                                      ...priorityStruct,
                                      successMetrics: [...(priorityStruct.successMetrics || []), '']
                                    };
                                    if (typeof newObjectives[index] === 'string') {
                                      newObjectives[index] = { 
                                        text: newObjectives[index], 
                                        fullObjective: updatedPriorityStruct 
                                      };
                                    } else {
                                      newObjectives[index] = {
                                        ...objective,
                                        fullObjective: updatedPriorityStruct
                                      };
                                    }
                                    // handleResponseChange now automatically syncs both objectives and coreObjectives fields
                                    handleResponseChange(newObjectives);
                                  }}
                                  className="w-full text-xs"
                                  data-testid={`add-metric-${index}`}
                                >
                                  <Plus className="w-3 h-3 mr-1" />
                                  Add Success Metric
                                </Button>
                              </div>
                            ) : (
                              <ul className="list-disc pl-5 text-gray-600">
                                {priorityStruct.successMetrics.map((metric: string, idx: number) => (
                                  <li key={idx}>{metric}</li>
                                ))}
                              </ul>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                    
                    {/* Show simple metrics if no priority structure */}
                    {!priorityStruct && objective.measurableMetrics && (
                      <p className="text-sm text-gray-600 pl-2">
                        Metrics: {objective.measurableMetrics}
                      </p>
                    )}
                    
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        const newObjectives = objectives.filter((_: any, i: number) => i !== index);
                        // handleResponseChange now automatically syncs both objectives and coreObjectives fields
                        handleResponseChange(newObjectives);
                      }}
                      className="text-red-500 hover:text-red-700"
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              );
            })}
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                const newObjectives = [...objectives, { objective: '' }];
                // handleResponseChange now automatically syncs both objectives and coreObjectives fields
                handleResponseChange(newObjectives);
              }}
              className="w-full"
              data-testid="add-objective"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Objective
            </Button>
          </div>
        );
        
      case 'tasks':
        // Check if we have coreOutcomes structure from AI
        const coreOutcomes = responses.coreOutcomes || [];
        const keyTasks = responses.keyTasks || value || [];
        
        // Get the Core Role Objectives to use as headers
        const roleObjectives = responses.coreObjectives || responses.objectives || [];
        
        // If we have coreOutcomes, use that structure
        if (coreOutcomes.length > 0 && coreOutcomes[0].outcomeName) {
          return (
            <div className="space-y-6">
              {/* Add re-analyze button for tasks - only in development */}
              {coreOutcomes.length > 0 && import.meta.env.MODE === 'development' && (
                <Button
                  onClick={handleReAnalyzeTasks}
                  disabled={isReAnalyzing}
                  variant="outline"
                  size="sm"
                  className="w-full mb-4"
                >
                  {isReAnalyzing ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Re-analyzing Key Tasks...
                    </>
                  ) : (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2" />
                      Re-analyze Key Tasks
                    </>
                  )}
                </Button>
              )}
              
              {coreOutcomes.map((outcome: any, outcomeIndex: number) => {
                const icon = outcomeIndex === 0 ? '🎯' : outcomeIndex === 1 ? '📈' : outcomeIndex === 2 ? '⚡' : '🔄';
                
                // Get the corresponding Core Role Objective to use as the header
                const objective = roleObjectives[outcomeIndex];
                let objectiveTitle = outcome.outcomeName;
                
                // Extract the objective text with category if available
                if (objective) {
                  if (typeof objective === 'string') {
                    objectiveTitle = objective;
                  } else if (objective.category) {
                    // Prioritize category-based format when available
                    const description = objective.objective || objective.description || objective.text || '';
                    objectiveTitle = description ? `${objective.category}: ${description}` : objective.category;
                  } else if (objective.objective) {
                    objectiveTitle = objective.objective;
                  } else if (objective.text) {
                    objectiveTitle = objective.text;
                  } else if (objective.title) {
                    objectiveTitle = objective.title;
                  } else if (objective.name) {
                    objectiveTitle = objective.name;
                  } else if (objective.objectiveTitle) {
                    objectiveTitle = objective.objectiveTitle;
                  }
                }
                
                return (
                  <div key={`outcome-${outcomeIndex}`} className="space-y-3">
                    <div className="mb-3">
                      <h3 className="font-semibold text-lg text-gray-900 flex items-center gap-2">
                        <span className="text-xl">{icon}</span>
                        {objectiveTitle}
                      </h3>
                      <p className="text-sm text-gray-600 mt-1 ml-7">{outcome.successExplanation}</p>
                    </div>
                    
                    <div className="ml-4 space-y-2">
                      <ul className="space-y-2">
                        {(outcome.tasks || []).map((task: string, taskIndex: number) => {
                          const globalIndex = coreOutcomes.slice(0, outcomeIndex).reduce((acc: number, o: any) => 
                            acc + (o.tasks?.length || 0), 0) + taskIndex;
                          
                          return (
                            <li key={`task-${globalIndex}`} className="flex items-start gap-2">
                              <span className="text-gray-400 mt-1">•</span>
                              <div className="flex-1">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex-1">
                                    <p className="text-base text-gray-800 leading-relaxed">
                                      {task}
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-1">
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => {
                                        // Handle refine task for coreOutcomes structure
                                        const taskObj = { title: task, originalIndex: globalIndex };
                                        handleRefineTask(taskObj, globalIndex);
                                      }}
                                      disabled={isRefining}
                                      className="text-purple-600 hover:text-purple-700 hover:bg-purple-50 h-7 px-2"
                                      data-testid={`button-refine-task-${globalIndex}`}
                                    >
                                      <Sparkles className="w-3 h-3" />
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => {
                                        // Remove task from coreOutcomes structure
                                        const newOutcomes = coreOutcomes.map((o: any, idx: number) => {
                                          if (idx === outcomeIndex) {
                                            return {
                                              ...o,
                                              tasks: o.tasks.filter((_: string, i: number) => i !== taskIndex)
                                            };
                                          }
                                          return o;
                                        });
                                        setResponses(prev => ({ ...prev, coreOutcomes: newOutcomes }));
                                      }}
                                      className="text-red-500 hover:text-red-700 hover:bg-red-50 h-7 px-2"
                                    >
                                      ×
                                    </Button>
                                  </div>
                                </div>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </div>
                );
              })}
              
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  const newOutcome = {
                    outcomeName: 'New Outcome',
                    successExplanation: 'How these tasks ensure success',
                    tasks: ['New Task Daily']
                  };
                  setResponses(prev => ({ ...prev, coreOutcomes: [...coreOutcomes, newOutcome] }));
                }}
                className="w-full mt-4"
                data-testid="add-task"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Outcome
              </Button>
            </div>
          );
        }
        
        // Fallback to old task display format if coreOutcomes not available
        const tasks = keyTasks;
        // Limit to first 16 tasks for display
        const displayTasks = tasks.slice(0, 16);
        
        // Group tasks by objective category
        const groupedTasks = displayTasks.reduce((groups: any, task: any, index: number) => {
          // Extract objective category from description
          let category = 'Other';
          if (task.description) {
            const match = task.description.match(/Part of ([^.]+) objectives/);
            if (match) {
              category = match[1];
            }
          }
          
          if (!groups[category]) {
            groups[category] = [];
          }
          groups[category].push({ ...task, originalIndex: index });
          return groups;
        }, {});
        
        // Define category order and colors with full class names for Tailwind
        const categoryConfig: { [key: string]: { borderColor: string, bgColor: string, icon: string, description: string } } = {
          'Communication': { 
            borderColor: 'border-blue-500', 
            bgColor: 'bg-blue-50',
            icon: '💬', 
            description: 'Client interactions and responses' 
          },
          'Bookkeeping': { 
            borderColor: 'border-green-500',
            bgColor: 'bg-green-50', 
            icon: '📊', 
            description: 'Financial management and invoicing' 
          },
          'Operations/Compliance': { 
            borderColor: 'border-purple-500',
            bgColor: 'bg-purple-50', 
            icon: '⚙️', 
            description: 'Scheduling and compliance management' 
          },
          'Administrative Support': {
            borderColor: 'border-indigo-500',
            bgColor: 'bg-indigo-50',
            icon: '📁',
            description: 'Administrative tasks and support'
          },
          'Systems/Processes': { 
            borderColor: 'border-orange-500',
            bgColor: 'bg-orange-50', 
            icon: '📋', 
            description: 'Documentation and process improvement' 
          },
          'Other': { 
            borderColor: 'border-gray-500',
            bgColor: 'bg-gray-50', 
            icon: '📌', 
            description: 'Key tasks and activities needed' 
          }
        };
        
        const categoryOrder = ['Communication', 'Bookkeeping', 'Operations/Compliance', 'Administrative Support', 'Systems/Processes', 'Other'];
        
        return (
          <div className="space-y-6">
            {/* Add re-analyze button for tasks - only in development */}
            {tasks.length > 0 && import.meta.env.MODE === 'development' && (
              <Button
                onClick={handleReAnalyzeTasks}
                disabled={isReAnalyzing}
                variant="outline"
                size="sm"
                className="w-full mb-4"
              >
                {isReAnalyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Re-analyzing Key Tasks...
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Re-analyze Key Tasks
                  </>
                )}
              </Button>
            )}
            {tasks.length > 16 && (
              <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="text-sm text-blue-700">
                  <span className="font-medium">Note:</span> Showing the first 16 key tasks out of {tasks.length} total. These are the primary tasks for delegation.
                </p>
              </div>
            )}
            {categoryOrder.map(category => {
              const categoryTasks = groupedTasks[category] || [];
              if (categoryTasks.length === 0 && category === 'Other') return null;
              
              const config = categoryConfig[category] || categoryConfig['Other'];
              
              return (
                <div key={category} className="space-y-3">
                  {categoryTasks.length > 0 && (
                    <>
                      {/* Skip header display for 'Other' category */}
                      {category !== 'Other' && (
                        <div className="mb-3">
                          <h3 className="font-semibold text-lg text-gray-900 flex items-center gap-2">
                            <span className="text-xl">{config.icon}</span>
                            {category}
                          </h3>
                          <p className="text-sm text-gray-600 mt-1 ml-7">{config.description}</p>
                        </div>
                      )}
                      
                      <div className="ml-4 space-y-2">
                        <ul className="space-y-2">
                          {categoryTasks.map((task: any, taskIndex: number) => {
                            const taskTitle = task.title || task.task || '';
                            const taskDescription = task.description || '';
                            
                            return (
                              <li key={`${category}-${taskIndex}`} className="flex items-start gap-2">
                                <span className="text-gray-400 mt-1">•</span>
                                <div className="flex-1">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="flex-1">
                                      <p className="text-base text-gray-800 leading-relaxed">
                                        {taskTitle}
                                        {taskDescription && (
                                          <span className="text-sm text-gray-600 ml-1">
                                            - {taskDescription}
                                          </span>
                                        )}
                                      </p>
                                      {(task.priority || task.impactRating || task.impact || task.effortRating || task.effort || task.estimatedHours) && (
                                        <div className="flex items-center gap-3 mt-1 text-xs text-gray-500">
                                          {task.priority && (
                                            <span className={`${
                                              task.priority === 'high' 
                                                ? 'text-red-600' 
                                                : task.priority === 'medium'
                                                ? 'text-yellow-600'
                                                : 'text-green-600'
                                            }`}>
                                              {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)} priority
                                            </span>
                                          )}
                                          {(task.impactRating || task.impact) && (
                                            <span>Impact: {task.impactRating || task.impact}/10</span>
                                          )}
                                          {(task.effortRating || task.effort) && (
                                            <span>Effort: {task.effortRating || task.effort}/10</span>
                                          )}
                                          {task.estimatedHours && (
                                            <span>{task.estimatedHours}h</span>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-1">
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => handleRefineTask(task, task.originalIndex)}
                                        disabled={isRefining}
                                        className="text-purple-600 hover:text-purple-700 hover:bg-purple-50 h-7 px-2"
                                        data-testid={`button-refine-task-${task.originalIndex}`}
                                      >
                                        <Sparkles className="w-3 h-3" />
                                      </Button>
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => {
                                          const newTasks = tasks.filter((_: any, i: number) => i !== task.originalIndex);
                                          handleResponseChange(newTasks);
                                        }}
                                        className="text-red-500 hover:text-red-700 hover:bg-red-50 h-7 px-2"
                                      >
                                        ×
                                      </Button>
                                    </div>
                                  </div>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
            
            <Button
              type="button"
              variant="outline"
              onClick={() => handleResponseChange([...tasks, { title: '', description: '', impactRating: 5, effortRating: 5 }])}
              className="w-full mt-4"
              data-testid="add-task"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Task
            </Button>
          </div>
        );
        
      case 'rating-group':
        // Handle busy impact ratings group
        const handleBrainClick = (fieldId: string) => {
          console.log('Brain clicked for field:', fieldId);
          // TODO: Implement AI metadata modal for specific field
        };
        
        return (
          <BusyImpactRatingsGroup
            responses={responses}
            onChange={(updates) => {
              // Update all changed fields at once
              setResponses(prev => ({ ...prev, ...updates }));
            }}
            aiMetadata={aiMetadata}
            shareToken={shareToken}
            onBrainClick={handleBrainClick}
          />
        );
        
      default:
        return null;
    }
  };
  
  // Show thank you page
  if (showThankYou) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="max-w-2xl w-full">
          <CardContent className="p-12 text-center space-y-8">
            <div className="space-y-4">
              <div className="flex justify-center">
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
                  <Heart className="w-8 h-8 text-green-600" />
                </div>
              </div>
              
              <h2 className="text-3xl font-bold text-gray-900">
                Thank You!
              </h2>
              
              <p className="text-lg text-gray-600 max-w-md mx-auto leading-relaxed">
                We really appreciate you taking the time to complete this analysis. 
                Your responses help us understand how to best support your business goals.
              </p>
            </div>

            <div className="pt-6">
              <Button 
                onClick={() => {
                  // Build dynamic redirect URL based on environment
                  const isDevelopment = window.location.hostname.includes('replit.dev');
                  const contactPath = ghlContactId ? `/contact/${ghlContactId}` : '/';
                  
                  let redirectUrl: string;
                  if (isDevelopment) {
                    redirectUrl = `https://6c4ba538-61ee-4f05-b8be-fde6a469dfcc-00-14y0txfdks7yg.spock.replit.dev${contactPath}`;
                  } else {
                    redirectUrl = `https://task-flow-sync.replit.app${contactPath}`;
                  }
                  
                  window.location.href = redirectUrl;
                }}
                className="px-8 py-3 bg-green-600 hover:bg-green-700 text-lg"
              >
                <CheckCircle className="w-5 h-5 mr-2" />
                Complete
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }
  
  // Show loading state
  if (!isInitialized) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-4">
          <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600" />
          <p className="text-gray-600">Loading your analysis...</p>
        </div>
      </div>
    );
  }
  
  return (
    <>
      {/* Status Indicators */}
      <div className="fixed top-20 right-4 z-50 space-y-2">
        {/* Save Status */}
        {(isSaving || isSavingBatch) && (
          <div className="bg-white border border-gray-200 rounded-lg shadow-lg px-4 py-2 flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
            <span className="text-sm text-gray-600">
              {isSavingBatch ? 'Saving batch...' : 'Saving...'}
            </span>
          </div>
        )}
        
        {/* Connection Status */}
        {!isOnline && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg shadow-lg px-4 py-2 flex items-center gap-2">
            <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
            <span className="text-sm text-yellow-800">Offline - Changes saved locally</span>
          </div>
        )}
        
        {isOnline && connectionQuality === 'slow' && (
          <div className="bg-orange-50 border border-orange-200 rounded-lg shadow-lg px-4 py-2 flex items-center gap-2">
            <div className="w-2 h-2 bg-orange-500 rounded-full animate-pulse" />
            <span className="text-sm text-orange-800">Slow connection</span>
          </div>
        )}
        
        {/* Optimized Save Status */}
        {useOptimizedMode && pendingChangesCount > 0 && (
          <div className="bg-green-50 border border-green-200 rounded-lg shadow-lg px-4 py-2 flex items-center gap-2">
            <div className="w-2 h-2 bg-green-500 rounded-full" />
            <span className="text-sm text-green-800">
              {pendingChangesCount} unsaved change{pendingChangesCount > 1 ? 's' : ''}
            </span>
          </div>
        )}
        
        {/* Progressive Save Status - Hidden to prevent flickering */}
        {/* Removed auto-save counter as it was causing visual flickering */}
        
        {/* Queue Status */}
        {hasQueuedItems && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg shadow-lg px-4 py-2 flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
            <span className="text-sm text-blue-800">
              {queueLength} change{queueLength > 1 ? 's' : ''} pending sync
            </span>
          </div>
        )}
      </div>
      
      {/* Progress Bar */}
      <TypeformProgressBar
        currentStep={currentQuestionIndex + 1}
        totalSteps={countableQuestions.length}
        sections={sections}
        className="pt-[70px]" // Account for progress bar height
      />
      
      {/* Add spacing to prevent content from hiding under fixed header */}
      <div className="h-20" />
      
      {/* Question Wrapper */}
      {currentQuestion && (
        <TypeformStepWrapper
          questionNumber={
            currentQuestion.id === 'objectives' ? countableQuestions.length + 1 : 
            currentQuestion.id === 'keyTasks' ? countableQuestions.length + 2 :
            Math.min(currentQuestionIndex + 1, countableQuestions.length)
          }
          totalQuestions={countableQuestions.length + 2}
          question={isTimeAllocationField ? 'How do you currently spend your working time?' : currentQuestion.question}
          description={isTimeAllocationField ? 'Allocate percentages across different work activities. Percentages must total 100%.' : currentQuestion.description}
          onNext={handleNext}
          onPrevious={handlePrevious}
          canGoNext={true}
          canGoPrevious={currentQuestionIndex > 0}
          isRequired={isTimeAllocationField ? false : currentQuestion.required}
          error={isTimeAllocationField ? errors['timeAllocation'] : errors[currentQuestion.id]}
          hint={isTimeAllocationField ? 'Adjust the sliders to reflect your current time allocation' : currentQuestion.hint}
          aiInsight={aiInsights[currentQuestion.id]}
          fieldName={currentQuestion.id}
          fieldValue={responses[currentQuestion.id]}
          aiMetadata={getAIFieldData(currentQuestion)}
          shareToken={shareToken}
        >
          {renderInput()}
        </TypeformStepWrapper>
      )}
      
      {/* AI Analysis Modal */}
      {isAnalyzing && (
        <AIAnalysisProgressModal
          isOpen={isAnalyzing}
          onClose={() => setIsAnalyzing(false)}
          analysisProgress={(analysisProgress.currentStep / analysisProgress.totalSteps) * 100}
          analysisStage={analysisProgress.stage === 'complete' ? 'complete' : 'analyzing'}
          analysisType={analysisType} // Use explicit analysisType state
        />
      )}
      
      {/* Objective Version Comparison Modal */}
      {showVersionComparison && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-lg shadow-xl max-w-5xl w-full mx-4 max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b">
              <h2 className="text-2xl font-semibold">Compare Objective Versions</h2>
              <p className="text-gray-600 mt-2">Select your preferred version for each objective</p>
            </div>
            
            <div className="p-6 space-y-6">
              {alternativeObjectives.map((altObj: any, index: number) => {
                const currentObj = (responses.coreObjectives || responses.objectives || [])[index];
                const current = typeof currentObj === 'string' ? { text: currentObj } : currentObj;
                const alternative = typeof altObj === 'string' ? { text: altObj } : altObj;
                
                return (
                  <div key={index} className="border rounded-lg p-4 space-y-4">
                    <h3 className="font-medium text-lg">Objective {index + 1}</h3>
                    
                    <div className="grid grid-cols-2 gap-4">
                      {/* Current Version */}
                      <div 
                        className={`p-4 border rounded-lg cursor-pointer transition-all ${
                          selectedVersions[index] === 'current' 
                            ? 'border-blue-500 bg-blue-50' 
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                        onClick={() => setSelectedVersions({ ...selectedVersions, [index]: 'current' })}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-medium text-sm text-blue-600">Current Version</span>
                          {selectedVersions[index] === 'current' && (
                            <CheckCircle className="w-5 h-5 text-blue-600" />
                          )}
                        </div>
                        <p className="text-gray-800 font-medium">{current.text || current.objective || ''}</p>
                        {current.fullObjective && (
                          <div className="mt-3 space-y-3">
                            <div>
                              <p className="text-xs font-semibold text-gray-700 mb-1">📋 Core Responsibilities:</p>
                              <ul className="text-xs text-gray-600 space-y-1">
                                {current.fullObjective.coreResponsibilities?.slice(0, 5).map((resp: string, idx: number) => (
                                  <li key={idx} className="flex items-start">
                                    <span className="text-gray-400 mr-1">{idx + 1}.</span>
                                    <span className="flex-1">{resp}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                            <div>
                              <p className="text-xs font-semibold text-gray-700 mb-1">📊 Success Metrics:</p>
                              <ul className="text-xs text-gray-600 space-y-1">
                                {current.fullObjective.successMetrics?.slice(0, 5).map((metric: string, idx: number) => (
                                  <li key={idx} className="flex items-start">
                                    <span className="text-gray-400 mr-1">{idx + 1}.</span>
                                    <span className="flex-1">{metric}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        )}
                      </div>
                      
                      {/* Improved Version */}
                      <div 
                        className={`p-4 border rounded-lg cursor-pointer transition-all ${
                          selectedVersions[index] === 'alternative' 
                            ? 'border-green-500 bg-green-50' 
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                        onClick={() => setSelectedVersions({ ...selectedVersions, [index]: 'alternative' })}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-medium text-sm text-green-600">Improved Version</span>
                          {selectedVersions[index] === 'alternative' && (
                            <CheckCircle className="w-5 h-5 text-green-600" />
                          )}
                        </div>
                        <p className="text-gray-800 font-medium">{alternative.text || alternative.objective || ''}</p>
                        {(alternative.fullObjective || alternative.priorityStructure) && (
                          <div className="mt-3 space-y-3">
                            <div>
                              <p className="text-xs font-semibold text-gray-700 mb-1">📋 Improved Core Responsibilities:</p>
                              <ul className="text-xs text-gray-600 space-y-1">
                                {(alternative.fullObjective?.coreResponsibilities || alternative.priorityStructure?.coreResponsibilities)?.slice(0, 5).map((resp: string, idx: number) => (
                                  <li key={idx} className="flex items-start">
                                    <span className="text-gray-400 mr-1">{idx + 1}.</span>
                                    <span className="flex-1">{resp}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                            <div>
                              <p className="text-xs font-semibold text-gray-700 mb-1">📊 Improved Success Metrics:</p>
                              <ul className="text-xs text-gray-600 space-y-1">
                                {(alternative.fullObjective?.successMetrics || alternative.priorityStructure?.successMetrics)?.slice(0, 5).map((metric: string, idx: number) => (
                                  <li key={idx} className="flex items-start">
                                    <span className="text-gray-400 mr-1">{idx + 1}.</span>
                                    <span className="flex-1">{metric}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            
            <div className="p-6 border-t flex justify-end gap-3">
              <Button
                variant="outline"
                onClick={() => {
                  setShowVersionComparison(false);
                  setAlternativeObjectives([]);
                  setSelectedVersions({});
                }}
              >
                Cancel
              </Button>
              <Button
                onClick={() => {
                  // Apply selected versions
                  const currentObjectives = responses.coreObjectives || responses.objectives || [];
                  const updatedObjectives = currentObjectives.map((obj: any, index: number) => {
                    if (selectedVersions[index] === 'alternative') {
                      return alternativeObjectives[index];
                    }
                    return obj;
                  });
                  
                  // Update responses with new objectives
                  setResponses({ ...responses, coreObjectives: updatedObjectives });
                  
                  // Close modal
                  setShowVersionComparison(false);
                  setAlternativeObjectives([]);
                  setSelectedVersions({});
                  
                  toast({
                    title: 'Success',
                    description: 'Objectives updated with your selected versions',
                  });
                }}
              >
                Apply Selected Versions
              </Button>
            </div>
          </div>
        </div>
      )}
      
      {/* Tasks Version Comparison Modal */}
      {showTasksVersionComparison && alternativeTasks.length > 0 && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-6xl max-h-[90vh] overflow-hidden">
            <div className="p-6 border-b">
              <h2 className="text-2xl font-bold">Compare Task Versions</h2>
              <p className="text-gray-600 mt-1">Select which version you prefer for each task</p>
              <div className="text-sm text-gray-500 mt-2">
                Page {currentTaskPage + 1} of {Math.ceil(Math.min(alternativeTasks.length, 16) / TASKS_PER_PAGE)}
                {" · "}Tasks {currentTaskPage * TASKS_PER_PAGE + 1}-{Math.min((currentTaskPage + 1) * TASKS_PER_PAGE, Math.min(alternativeTasks.length, 16))} of {Math.min(alternativeTasks.length, 16)}
              </div>
            </div>
            
            <div className="p-6 overflow-y-auto max-h-[60vh]">
              {/* Hide task list during batch updates to prevent heavy re-renders */}
              {!isApplyingBatch ? alternativeTasks
                .slice(0, 16)
                .slice(currentTaskPage * TASKS_PER_PAGE, (currentTaskPage + 1) * TASKS_PER_PAGE)
                .map((alternative: any, index: number) => {
                const actualIndex = currentTaskPage * TASKS_PER_PAGE + index;
                const currentTask = (responses.keyTasks || [])[actualIndex];
                const isAlternativeSelected = selectedTaskVersions[actualIndex] === 'alternative';
                
                return (
                  <div key={actualIndex} className="mb-6 pb-6 border-b last:border-b-0">
                    <div className="mb-4">
                      <span className="text-sm font-semibold text-gray-500">TASK {actualIndex + 1}</span>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                      {/* Current Version */}
                      <div 
                        className={`p-4 border rounded-lg cursor-pointer transition-all ${
                          !isAlternativeSelected 
                            ? 'border-blue-500 bg-blue-50' 
                            : 'border-gray-300 hover:border-gray-400'
                        }`}
                        onClick={() => {
                          setSelectedTaskVersions({
                            ...selectedTaskVersions,
                            [actualIndex]: 'current'
                          });
                        }}
                      >
                        <div className="flex items-center justify-between mb-3">
                          <span className="font-semibold text-sm">Current Version</span>
                          {!isAlternativeSelected && (
                            <div className="w-5 h-5 rounded-full bg-blue-500 flex items-center justify-center">
                              <Check className="w-3 h-3 text-white" />
                            </div>
                          )}
                        </div>
                        
                        {currentTask && (
                          <div className="space-y-3">
                            <div>
                              <p className="text-sm font-medium">{currentTask.title || currentTask.task}</p>
                            </div>
                            {currentTask.description && (
                              <p className="text-xs text-gray-600">{currentTask.description}</p>
                            )}
                            <div className="flex gap-4 text-xs text-gray-500">
                              {currentTask.priority && <span>Priority: {currentTask.priority}</span>}
                              {currentTask.estimatedHours && <span>Hours: {currentTask.estimatedHours}</span>}
                            </div>
                          </div>
                        )}
                      </div>
                      
                      {/* Alternative Version */}
                      <div 
                        className={`p-4 border rounded-lg cursor-pointer transition-all ${
                          isAlternativeSelected 
                            ? 'border-green-500 bg-green-50' 
                            : 'border-gray-300 hover:border-gray-400'
                        }`}
                        onClick={() => {
                          setSelectedTaskVersions({
                            ...selectedTaskVersions,
                            [actualIndex]: 'alternative'
                          });
                        }}
                      >
                        <div className="flex items-center justify-between mb-3">
                          <span className="font-semibold text-sm">Improved Version</span>
                          {isAlternativeSelected && (
                            <div className="w-5 h-5 rounded-full bg-green-500 flex items-center justify-center">
                              <Check className="w-3 h-3 text-white" />
                            </div>
                          )}
                        </div>
                        
                        <div className="space-y-3">
                          <div>
                            <p className="text-sm font-medium">{alternative.title}</p>
                          </div>
                          {alternative.description && (
                            <p className="text-xs text-gray-600">{alternative.description}</p>
                          )}
                          <div className="flex gap-4 text-xs text-gray-500">
                            {alternative.priority && <span>Priority: {alternative.priority}</span>}
                            {alternative.estimatedHours && <span>Hours: {alternative.estimatedHours}</span>}
                            {alternative.impactRating && <span>Impact: {alternative.impactRating}/10</span>}
                            {alternative.effortRating && <span>Effort: {alternative.effortRating}/10</span>}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              }) : (
                // Show only progress during batch updates
                <div className="flex flex-col items-center justify-center py-12">
                  <div className="text-lg font-medium mb-4">Applying your selected changes...</div>
                  <div className="text-sm text-muted-foreground mb-2">
                    Please wait while we update your tasks...
                  </div>
                </div>
              )}
            </div>
            
            <div className="p-6 border-t flex justify-between">
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => setCurrentTaskPage(prev => Math.max(0, prev - 1))}
                  disabled={currentTaskPage === 0}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setCurrentTaskPage(prev => 
                    Math.min(Math.ceil(Math.min(alternativeTasks.length, 16) / TASKS_PER_PAGE) - 1, prev + 1)
                  )}
                  disabled={currentTaskPage >= Math.ceil(Math.min(alternativeTasks.length, 16) / TASKS_PER_PAGE) - 1}
                >
                  Next
                </Button>
              </div>
              
              {/* Simple loading indicator */}
              {isApplyingBatch && (
                <div className="mb-4">
                  <p className="text-sm text-muted-foreground">
                    Applying your selected changes...
                  </p>
                </div>
              )}
              
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowTasksVersionComparison(false);
                    setAlternativeTasks([]);
                    setSelectedTaskVersions({});
                    setCurrentTaskPage(0);
                  }}
                  disabled={isApplyingBatch}
                >
                  Cancel
                </Button>
                <Button
                  onClick={() => {
                    // Collect the updates we need to apply
                    const updates: Array<{ index: number; task: any }> = [];
                    
                    Object.entries(selectedTaskVersions).forEach(([indexStr, version]) => {
                      const index = parseInt(indexStr);
                      if (version === 'alternative' && alternativeTasks[index]) {
                        // Normalize priority to lowercase to fix validation errors
                        const updatedTask = {
                          ...alternativeTasks[index],
                          priority: alternativeTasks[index].priority?.toLowerCase() || 'medium'
                        };
                        updates.push({ index, task: updatedTask });
                      }
                    });
                    
                    if (updates.length === 0) {
                      toast({
                        title: 'No Changes',
                        description: 'No tasks were selected for update',
                      });
                      return;
                    }
                    
                    // Close the modal immediately to prevent freeze
                    setShowTasksVersionComparison(false);
                    setAlternativeTasks([]);
                    setSelectedTaskVersions({});
                    setCurrentTaskPage(0);
                    
                    // Apply updates after modal has closed (prevents browser freeze)
                    // Use requestAnimationFrame to ensure modal is fully unmounted
                    requestAnimationFrame(() => {
                      requestAnimationFrame(() => {
                        // Fix stale-state risk: compute updates from fresh state
                        setResponses(prev => {
                          const updatedTasks = [...(prev.keyTasks || [])];
                          
                          // Apply each update
                          updates.forEach(({ index, task }) => {
                            updatedTasks[index] = task;
                          });
                          
                          return { ...prev, keyTasks: updatedTasks };
                        });
                        
                        // Show success message
                        toast({
                          title: 'Success',
                          description: `Updated ${updates.length} task${updates.length > 1 ? 's' : ''} with your selected versions`,
                        });
                        
                        // Resize textareas after a short delay (after React has re-rendered)
                        requestAnimationFrame(() => {
                          updates.forEach(({ index }) => {
                            const textarea = document.querySelector(`textarea[data-testid="task-${index}-title"]`) as HTMLTextAreaElement;
                            const descTextarea = document.querySelector(`textarea[data-testid="task-${index}-description"]`) as HTMLTextAreaElement;
                            
                            [textarea, descTextarea].forEach(el => {
                              if (el) {
                                el.style.height = 'auto';
                                el.style.minHeight = '3rem';
                                if (el.value) {
                                  const scrollHeight = el.scrollHeight;
                                  const newHeight = Math.max(48, scrollHeight + 4);
                                  el.style.height = newHeight + 'px';
                                }
                              }
                            });
                          });
                        });
                      });
                    });
                  }}
                  disabled={isApplyingBatch}
                >
                  {isApplyingBatch ? 'Applying...' : 'Apply Selected Versions'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* Refinement Dialog */}
      {refinementObjective && (
        <RefinementDialog
          open={isRefinementDialogOpen}
          onOpenChange={setIsRefinementDialogOpen}
          objective={refinementObjective}
          objectiveIndex={refinementObjectiveIndex}
          shareToken={shareToken}
          meetingId={responses.meetingId || 0}
          onAcceptRefinement={handleAcceptRefinement}
        />
      )}
      
      {/* Task Refinement Dialog */}
      {refinementTask && (
        <TaskRefinementDialog
          open={isTaskRefinementDialogOpen}
          onOpenChange={setIsTaskRefinementDialogOpen}
          task={refinementTask}
          taskIndex={refinementTaskIndex}
          shareToken={shareToken}
          meetingId={responses.meetingId || 0}
          onAcceptRefinement={handleAcceptTaskRefinement}
        />
      )}
      
      {/* AI Prompt Dialog */}
      <Dialog open={showPromptDialog} onOpenChange={setShowPromptDialog}>
        <DialogContent className="max-w-4xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>AI Analysis Prompt</DialogTitle>
            <DialogDescription>
              This is the prompt that was used to re-analyze the {lastAnalysisPrompt?.fieldName} field.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {lastAnalysisPrompt && (
              <>
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-gray-600">Field:</span>
                    <span className="text-sm">{lastAnalysisPrompt.fieldName}</span>
                  </div>
                  {lastAnalysisPrompt.aiProvider && (
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-gray-600">AI Provider:</span>
                      <span className="text-sm">{lastAnalysisPrompt.aiProvider}</span>
                    </div>
                  )}
                  {lastAnalysisPrompt.aiModel && (
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-gray-600">Model:</span>
                      <span className="text-sm">{lastAnalysisPrompt.aiModel}</span>
                    </div>
                  )}
                  {lastAnalysisPrompt.confidence !== undefined && (
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-gray-600">Confidence:</span>
                      <span className="text-sm">{Math.round(lastAnalysisPrompt.confidence * 100)}%</span>
                    </div>
                  )}
                </div>
                <div className="border rounded-lg p-4 bg-gray-50">
                  <h4 className="text-sm font-medium text-gray-700 mb-2">Prompt:</h4>
                  <ScrollArea className="h-[400px] w-full">
                    <pre className="text-sm whitespace-pre-wrap font-mono text-gray-800">
                      {lastAnalysisPrompt.prompt}
                    </pre>
                  </ScrollArea>
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}