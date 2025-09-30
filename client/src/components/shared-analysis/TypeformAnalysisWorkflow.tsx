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
import { SmartValueSelector } from '@/components/ui/smart-value-selector';
import { SmartChallengeSelector } from '@/components/ui/smart-challenge-selector';
import { TimeAllocationSection } from './TimeAllocationSection';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import RefinementDialog from './RefinementDialog';
import { TaskRefinementDialog } from './TaskRefinementDialog';
import { Plus, X, Loader2, CheckCircle, Heart, Pencil, Check, RefreshCw, Sparkles } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { AIAnalysisProgressModal } from './AIAnalysisProgressModal';
import { VideoWaitingRoom } from './VideoWaitingRoom';
import { AIFieldIndicator } from '@/components/ui/ai-field-indicator';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';

interface TypeformQuestion {
  id: string;
  section: string;
  fieldPath: string;
  question: string;
  description?: string;
  type: 'text' | 'email' | 'textarea' | 'select' | 'multi-input' | 'industry-selector' | 'number' | 'objectives' | 'tasks';
  required: boolean;
  placeholder?: string;
  options?: { value: string; label: string }[];
  validation?: (value: any) => string | undefined;
  aiAnalysisField?: string;
  hint?: string;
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
  
  // Master loading state for AI analysis completion
  // Start with true to show loading screen immediately when doing fresh analysis
  const [isWaitingForAnalysis, setIsWaitingForAnalysis] = useState(true);
  const [showVideoWaitingRoom, setShowVideoWaitingRoom] = useState(false);
  const [videoCompleted, setVideoCompleted] = useState(false);
  const [analysisCheckInterval, setAnalysisCheckInterval] = useState<NodeJS.Timeout | null>(null);
  const [masterAnalysisProgress, setMasterAnalysisProgress] = useState({
    overall: 0,
    step1: 0,
    step2: 0,
    step3: 0,
    isComplete: false,
    isAnalyzing: false,
    estimatedTimeRemaining: 'Checking...',
    details: {
      step1: { analyzed: [], missing: [] },
      step2: { analyzed: [], missing: [] },
      step3: { analyzed: [], missing: [] }
    }
  });
  
  // State for editing Core Responsibilities and Success Metrics
  const [editingStates, setEditingStates] = useState<Record<string, { editingResponsibilities: boolean; editingMetrics: boolean }>>({});
  
  const workflow = useSharedWorkflow({ shareToken, meetingId });
  const {
    workflowState,
    workflowData,
    isInitialized,
    isInitializing,
    updateStepData,
    getStepData,
    analyzeStep,
    completeWorkflow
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
  const questions: TypeformQuestion[] = useMemo(() => [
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
      type: 'text',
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
      question: 'What are your core company values?',
      type: 'multi-input',
      required: false,
      placeholder: 'Add a core value',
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
      type: 'multi-input',
      required: true,
      placeholder: 'Add a challenge',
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
      id: 'quoteResponseScore',
      section: 'Operational Insights',
      fieldPath: 'step3.busyImpact.quoteResponseScore',
      question: 'Rate your quote response times (1-10)',
      description: 'How quickly can you respond to customer inquiries and provide quotes?',
      type: 'number',
      required: false,
      placeholder: '7',
      hint: '1 = Terrible, 10 = Excellent'
    },
    {
      id: 'jobUpdateScore',
      section: 'Operational Insights',
      fieldPath: 'step3.busyImpact.jobUpdateScore',
      question: 'Rate your job update frequency (1-10)',
      description: 'How often do you provide progress updates to your clients?',
      type: 'number',
      required: false,
      placeholder: '7',
      hint: '1 = Terrible, 10 = Excellent'
    },
    {
      id: 'communicationScore',
      section: 'Operational Insights',
      fieldPath: 'step3.busyImpact.communicationScore',
      question: 'Rate your customer communication (1-10)',
      description: 'How effective is your overall communication with customers?',
      type: 'number',
      required: false,
      placeholder: '7',
      hint: '1 = Terrible, 10 = Excellent'
    },
    {
      id: 'projectCompletionScore',
      section: 'Operational Insights',
      fieldPath: 'step3.busyImpact.projectCompletionScore',
      question: 'Rate your project completion times (1-10)',
      description: 'How well do you meet project deadlines and complete work on time?',
      type: 'number',
      required: false,
      placeholder: '7',
      hint: '1 = Terrible, 10 = Excellent'
    },
    {
      id: 'customerSatisfactionScore',
      section: 'Operational Insights',
      fieldPath: 'step3.busyImpact.customerSatisfactionScore',
      question: 'Rate your customer satisfaction (1-10)',
      description: 'How satisfied are your customers with your service overall?',
      type: 'number',
      required: false,
      placeholder: '7',
      hint: '1 = Terrible, 10 = Excellent'
    },
    {
      id: 'revenueImpactScore',
      section: 'Operational Insights',
      fieldPath: 'step3.busyImpact.revenueImpactScore',
      question: 'Rate your revenue performance (1-10)',
      description: 'How well is your business performing in terms of revenue growth?',
      type: 'number',
      required: false,
      placeholder: '7',
      hint: '1 = Terrible, 10 = Excellent'
    },
    {
      id: 'goals12Months',
      section: 'Operational Insights',
      fieldPath: 'step3.goals12Months',
      question: 'What are your goals for the next 12 months?',
      type: 'multi-input',
      required: false,
      placeholder: 'Add a goal',
      aiAnalysisField: 'goals12Months'
    },
    
    // Core Role Objectives Section (Step 4)
    {
      id: 'objectives',
      section: 'Core Role Objectives',
      fieldPath: 'step4.objectives',
      question: 'What are the core role objectives?',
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
  ], []);
  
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
    let aiKey = question.aiAnalysisField || question.id;
    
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
  
  // Handle video completion
  const handleVideoComplete = useCallback(async () => {
    console.log('Video completed, checking analysis status...');
    setVideoCompleted(true);
    
    // Check if analysis is still running
    const status = await checkAnalysisStatus();
    
    if (status.isComplete) {
      // Analysis is complete, hide video and loading, show form
      setShowVideoWaitingRoom(false);
      setIsWaitingForAnalysis(false);
    } else {
      // Analysis still running, hide video but keep loading screen
      setShowVideoWaitingRoom(false);
      // Keep isWaitingForAnalysis as true to show loading screen
    }
  }, []);
  
  // Load initial data from workflow
  // Function to check comprehensive analysis status
  const checkAnalysisStatus = async () => {
    try {
      const response = await apiRequest(`/api/shared-workflow/${shareToken}/comprehensive-analysis-status`, {
        method: 'GET'
      });
      
      if (response) {
        setMasterAnalysisProgress({
          overall: response.progress?.overall || 0,
          step1: response.progress?.step1 || 0,
          step2: response.progress?.step2 || 0,
          step3: response.progress?.step3 || 0,
          isComplete: response.isComplete || false,
          isAnalyzing: response.isAnalyzing || false,
          estimatedTimeRemaining: response.estimatedTimeRemaining || 'Calculating...',
          details: response.details || {
            step1: { analyzed: [], missing: [] },
            step2: { analyzed: [], missing: [] },
            step3: { analyzed: [], missing: [] }
          }
        });
        
        // Return both the completion status and whether analysis is in progress
        return {
          isComplete: response.isComplete || false,
          isAnalyzing: response.isAnalyzing || false
        };
      }
      return { isComplete: false, isAnalyzing: false };
    } catch (error) {
      console.error('Error checking analysis status:', error);
      return { isComplete: false, isAnalyzing: false };
    }
  };
  
  useEffect(() => {
    const loadInitialData = async () => {
      // Check if this is after a clear action (URL parameter) BEFORE initialization check
      const urlParams = new URLSearchParams(window.location.search);
      const isAfterClear = urlParams.get('afterClear') === 'true';
      
      // If afterClear is true, immediately show the video regardless of initialization state
      if (isAfterClear) {
        console.log('After clear action detected, showing video immediately...');
        setIsWaitingForAnalysis(true);
        setShowVideoWaitingRoom(true);
        
        // Remove the parameter from the URL to prevent it from persisting
        urlParams.delete('afterClear');
        const newUrl = window.location.pathname + (urlParams.toString() ? '?' + urlParams.toString() : '');
        window.history.replaceState({}, '', newUrl);
        
        // Don't return here - let the initialization continue
      }
      
      // If afterClear, start polling and exit early - initialization will happen later
      if (isAfterClear) {
        console.log('Starting immediate polling for cleared analysis...');
        
        // Start polling for analysis completion
        const pollInterval = setInterval(async () => {
          const status = await checkAnalysisStatus();
          
          if (status.isComplete) {
            console.log('AI analysis complete, loading data...');
            clearInterval(pollInterval);
            setAnalysisCheckInterval(null);
            setIsWaitingForAnalysis(false);
            setShowVideoWaitingRoom(false);
            setVideoCompleted(true);
            
            // Now load the data - but only after initialization
            if (isInitialized) {
              await loadDataAfterAnalysis();
            }
          }
        }, 5000); // Poll every 5 seconds
        
        setAnalysisCheckInterval(pollInterval);
        
        // Set a timeout to stop polling after 10 minutes
        setTimeout(() => {
          if (pollInterval) {
            clearInterval(pollInterval);
            setAnalysisCheckInterval(null);
            setIsWaitingForAnalysis(false);
            setShowVideoWaitingRoom(false);
            setVideoCompleted(true);
            // Load data anyway after timeout - but only after initialization
            if (isInitialized) {
              loadDataAfterAnalysis();
            }
          }
        }, 600000); // 10 minutes timeout
        
        return; // Exit early when afterClear is true - initialization will continue in next effect run
      }
      
      if (!isInitialized || dataInitialized) return;
      
      console.log('Loading step data for typeform workflow...');
      
      // Only check for running analysis if NOT after clear
      const analysisStatus = await checkAnalysisStatus();
      
      // If analysis is actively running (not after clear), show video first, then loading screen
      if (analysisStatus.isAnalyzing && !analysisStatus.isComplete) {
        console.log('AI analysis is in progress, showing video waiting room...');
        setIsWaitingForAnalysis(true);
        setShowVideoWaitingRoom(true); // Show video for new analyze/re-analyze
        
        // Start polling for analysis completion
        const pollInterval = setInterval(async () => {
          const status = await checkAnalysisStatus();
          
          if (status.isComplete) {
            console.log('AI analysis complete, loading data...');
            clearInterval(pollInterval);
            setAnalysisCheckInterval(null);
            setIsWaitingForAnalysis(false);
            setShowVideoWaitingRoom(false);
            setVideoCompleted(true);
            
            // Now load the data
            await loadDataAfterAnalysis();
          }
        }, 5000); // Poll every 5 seconds
        
        setAnalysisCheckInterval(pollInterval);
        
        // Set a timeout to stop polling after 10 minutes
        setTimeout(() => {
          if (pollInterval) {
            clearInterval(pollInterval);
            setAnalysisCheckInterval(null);
            setIsWaitingForAnalysis(false);
            setShowVideoWaitingRoom(false);
            setVideoCompleted(true);
            // Load data anyway after timeout
            loadDataAfterAnalysis();
          }
        }, 600000); // 10 minutes timeout
        
        return; // Exit early, data will be loaded after analysis completes
      }
      
      // Only check for existing data if no analysis is running
      const hasExistingData = await checkForExistingData();
      
      if (hasExistingData) {
        console.log('Existing data found and no analysis running, loading immediately...');
        setIsWaitingForAnalysis(false);
        await loadDataAfterAnalysis();
        return;
      }
      
      // No existing data and no running analysis, check if AI analysis needs to start
      const isAnalysisComplete = analysisStatus.isComplete;
      
      if (!isAnalysisComplete && !analysisStatus.isAnalyzing) {
        console.log('AI analysis not complete, starting polling...');
        // Keep isWaitingForAnalysis as true since analysis is still running
        setShowVideoWaitingRoom(true); // Show video while waiting for analysis to start
        
        // Start polling for analysis completion
        const pollInterval = setInterval(async () => {
          const status = await checkAnalysisStatus();
          
          if (status.isComplete) {
            console.log('AI analysis complete, loading data...');
            clearInterval(pollInterval);
            setAnalysisCheckInterval(null);
            setIsWaitingForAnalysis(false);
            setShowVideoWaitingRoom(false);
            setVideoCompleted(true);
            
            // Now load the data
            await loadDataAfterAnalysis();
          }
        }, 5000); // Poll every 5 seconds
        
        setAnalysisCheckInterval(pollInterval);
        
        // Set a timeout to stop polling after 10 minutes
        setTimeout(() => {
          if (pollInterval) {
            clearInterval(pollInterval);
            setAnalysisCheckInterval(null);
            setIsWaitingForAnalysis(false);
            setShowVideoWaitingRoom(false);
            setVideoCompleted(true);
            // Load data anyway after timeout
            loadDataAfterAnalysis();
          }
        }, 600000); // 10 minutes timeout
        
        return; // Exit early, data will be loaded after analysis completes
      }
      
      // Analysis is already complete, load data immediately
      setIsWaitingForAnalysis(false);
      await loadDataAfterAnalysis();
    };
    
    const checkForExistingData = async () => {
      try {
        // Quick check to see if we have data in step 1
        const step1Response = await apiRequest(`/api/shared-workflow/${shareToken}/step/1/data`, {
          method: 'GET'
        });
        
        const step1Data = step1Response?.stepData;
        // If we have any meaningful data in step 1, assume data exists
        if (step1Data && (step1Data.fullName || step1Data.email || step1Data.businessDescription)) {
          return true;
        }
        
        return false;
      } catch (error) {
        console.error('Error checking for existing data:', error);
        return false;
      }
    };
    
    const loadDataAfterAnalysis = async () => {
      const loadedResponses: Record<string, any> = {};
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
            loadedResponses.fullName = step1Data.fullName;
            console.log('Setting fullName in loadedResponses:', step1Data.fullName);
          }
          if (step1Data.email !== undefined && step1Data.email !== null) {
            loadedResponses.email = step1Data.email;
          }
          if ((step1Data.mobile !== undefined && step1Data.mobile !== null) || 
              (step1Data.phone !== undefined && step1Data.phone !== null)) {
            loadedResponses.mobile = step1Data.mobile || step1Data.phone;
          }
          if (step1Data.birthday !== undefined && step1Data.birthday !== null) {
            loadedResponses.birthday = step1Data.birthday;
          }
          
          // Personal insights - from AI analysis - Set all fields even if empty strings
          if (step1Data.passions !== undefined && step1Data.passions !== null) {
            loadedResponses.passions = step1Data.passions;
          }
          if (step1Data.personality !== undefined && step1Data.personality !== null) {
            loadedResponses.personality = step1Data.personality;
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
              loadedResponses.techComfort = mappedValue;
            } else {
              // Set the raw value if no mapping exists
              loadedResponses.techComfort = step1Data.techComfortLevel;
            }
          }
          
          if (step1Data.currentReading !== undefined && step1Data.currentReading !== null) {
            loadedResponses.currentReading = step1Data.currentReading;
          }
          if (step1Data.freeTimeActivities !== undefined && step1Data.freeTimeActivities !== null) {
            loadedResponses.freeTime = step1Data.freeTimeActivities;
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
              const analysis = step2Response.aiMetadata.industryTypeAnalysis;
              loadedMetadata.industryType = {
                confidence: analysis.confidence || 0.9,
                evidence: step2Response.aiMetadata.industryTypeEvidence || [],
                summary: analysis.summary || 'AI-analyzed industry classification',
                dataSource: 'ai_transcript',
                hasAnalysis: true,
                analysisPrompt: analysis.analysisPrompt,
                aiModel: analysis.aiModel || analysis.model,
                aiProvider: analysis.aiProvider,
                analysisTimestamp: analysis.analysisTimestamp,
                sourceQuotes: analysis.sourceQuotes,
                metadata: analysis.metadata,
                // Include the full details object for the modal
                details: {
                  analysisPrompt: analysis.analysisPrompt,
                  sourceQuotes: analysis.sourceQuotes || [],
                  aiModel: analysis.aiModel || analysis.model,
                  aiProvider: analysis.aiProvider || 'Anthropic',
                  analysisTimestamp: analysis.analysisTimestamp,
                  logicSummary: analysis.summary || 'AI-analyzed industry classification'
                }
              };
            }
            
            if (step2Response.aiMetadata.businessDescriptionAnalysis) {
              const analysis = step2Response.aiMetadata.businessDescriptionAnalysis;
              loadedMetadata.businessDescription = {
                confidence: analysis.confidence || 0.9,
                evidence: analysis.sourceQuotes || [],
                summary: analysis.summary || 'AI-generated business description',
                dataSource: 'ai_transcript',
                hasAnalysis: true,
                analysisPrompt: analysis.analysisPrompt,
                aiModel: analysis.aiModel || analysis.model,
                aiProvider: analysis.aiProvider,
                analysisTimestamp: analysis.analysisTimestamp,
                // Include the full details object for the modal
                details: {
                  analysisPrompt: analysis.analysisPrompt,
                  sourceQuotes: analysis.sourceQuotes || [],
                  aiModel: analysis.aiModel || analysis.model,
                  aiProvider: analysis.aiProvider || 'Anthropic',
                  analysisTimestamp: analysis.analysisTimestamp,
                  logicSummary: analysis.summary || 'AI-generated business description'
                }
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
              const analysis = step2Response.aiMetadata.currentSoftwareToolsAnalysis || {};
              loadedMetadata.currentSoftwareTools = {
                confidence: step2Response.aiMetadata.currentSoftwareToolsConfidence || analysis.confidence || 0.8,
                evidence: step2Response.aiMetadata.currentSoftwareToolsEvidence || analysis.sourceQuotes || [],
                summary: analysis.summary || 'AI-extracted software tools from discussion',
                dataSource: 'ai_transcript',
                hasAnalysis: true,
                analysisPrompt: analysis.analysisPrompt,
                aiModel: analysis.aiModel || analysis.model,
                aiProvider: analysis.aiProvider,
                analysisTimestamp: analysis.analysisTimestamp,
                // Include the full details object for the modal
                details: {
                  analysisPrompt: analysis.analysisPrompt,
                  sourceQuotes: analysis.sourceQuotes || step2Response.aiMetadata.currentSoftwareToolsEvidence || [],
                  aiModel: analysis.aiModel || analysis.model,
                  aiProvider: analysis.aiProvider || 'Anthropic',
                  analysisTimestamp: analysis.analysisTimestamp,
                  logicSummary: analysis.summary || 'AI-extracted software tools from discussion'
                }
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
              const analysis = step2Response.aiMetadata.socialPagesAnalysis;
              loadedMetadata.socialPages = {
                confidence: analysis.confidence || 0.7,
                evidence: analysis.sourceQuotes || [],
                summary: analysis.summary || 'AI-analyzed social media presence',
                dataSource: 'ai_transcript',
                hasAnalysis: true,
                analysisPrompt: analysis.analysisPrompt,
                aiModel: analysis.aiModel || analysis.model,
                aiProvider: analysis.aiProvider,
                analysisTimestamp: analysis.analysisTimestamp,
                // Include the full details object for the modal
                details: {
                  analysisPrompt: analysis.analysisPrompt,
                  sourceQuotes: analysis.sourceQuotes || [],
                  aiModel: analysis.aiModel || analysis.model,
                  aiProvider: analysis.aiProvider || 'Anthropic',
                  analysisTimestamp: analysis.analysisTimestamp,
                  logicSummary: analysis.summary || 'AI-analyzed social media presence'
                }
              };
            }
            
            // All 8 Step 2 fields are now explicitly mapped above
            // Removed generic loader that was creating incorrectly named keys
          }
          // Ensure industryType is always an array
          if (Array.isArray(step2Data.industryType)) {
            loadedResponses.industryType = step2Data.industryType;
          } else if (typeof step2Data.industryType === 'string' && step2Data.industryType) {
            // If it's a string, convert to array
            loadedResponses.industryType = [step2Data.industryType];
          } else {
            loadedResponses.industryType = [];
          }
          loadedResponses.businessDescription = step2Data.businessDescription || '';
          loadedResponses.businessRunningLength = step2Data.businessRunningLength || '';
          loadedResponses.website = step2Data.website || '';
          // Ensure all array fields are actually arrays
          loadedResponses.socialPages = Array.isArray(step2Data.socialPages) ? step2Data.socialPages : [];
          loadedResponses.primaryClientTypes = Array.isArray(step2Data.primaryClientTypes) ? step2Data.primaryClientTypes : [];
          loadedResponses.coreCompanyValues = Array.isArray(step2Data.coreCompanyValues) ? step2Data.coreCompanyValues : [];
          loadedResponses.currentSoftwareTools = Array.isArray(step2Data.currentSoftwareTools) ? step2Data.currentSoftwareTools : [];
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
              loadedMetadata.teamStructure = {
                confidence: step3Response.aiMetadata.teamStructureAnalysis.confidence || 0.85,
                evidence: [],
                summary: 'AI-analyzed team structure from discussion',
                dataSource: 'ai_transcript',
                hasAnalysis: true
              };
              
              // Map individual team structure fields for brain icons
              loadedMetadata.totalEmployees = {
                confidence: step3Response.aiMetadata.teamStructureAnalysis.confidence || 0.85,
                evidence: [],
                summary: 'AI-extracted total employees count',
                dataSource: 'ai_transcript',
                hasAnalysis: true
              };
              
              loadedMetadata.teamDescription = {
                confidence: step3Response.aiMetadata.teamStructureAnalysis.confidence || 0.85,
                evidence: [],
                summary: 'AI-analyzed team structure description',
                dataSource: 'ai_transcript',
                hasAnalysis: true
              };
            }
            
            if (step3Response.aiMetadata.busyImpactAnalysis) {
              loadedMetadata.busyImpact = {
                confidence: step3Response.aiMetadata.busyImpactAnalysis.confidence || 0.75,
                evidence: [],
                summary: 'AI-analyzed operational impact from being busy',
                dataSource: 'ai_transcript',
                hasAnalysis: true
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
          // Handle currentChallenges - can be strings or objects with challenge property
          loadedResponses.currentChallenges = Array.isArray(step3Data.currentChallenges) 
            ? step3Data.currentChallenges.map((c: any) => 
                typeof c === 'string' ? c : (c.challenge || c.value || c))
            : [];
          
          // Handle goals12Months - can be either array or object format
          if (Array.isArray(step3Data.goals12Months)) {
            loadedResponses.goals12Months = step3Data.goals12Months;
          } else if (step3Data.goals12Months && typeof step3Data.goals12Months === 'object') {
            // Handle object format with transcriptGoals and industryBenchmarkGoals
            if (Array.isArray(step3Data.goals12Months.transcriptGoals)) {
              loadedResponses.goals12Months = step3Data.goals12Months.transcriptGoals;
            } else if (Array.isArray(step3Data.goals12Months.industryBenchmarkGoals)) {
              loadedResponses.goals12Months = step3Data.goals12Months.industryBenchmarkGoals;
            } else {
              loadedResponses.goals12Months = [];
            }
          } else {
            loadedResponses.goals12Months = [];
          }
          
          if (step3Data.timeAllocation) {
            loadedResponses.adminWork = step3Data.timeAllocation.adminWork || '';
            loadedResponses.clientWork = step3Data.timeAllocation.clientWork || '';
            loadedResponses.businessDevelopment = step3Data.timeAllocation.businessDevelopment || '';
            loadedResponses.other = step3Data.timeAllocation.other || '';
          }
          
          // Handle team structure fields
          if (step3Data.teamStructure) {
            loadedResponses.totalEmployees = step3Data.teamStructure.totalEmployees || '';
            loadedResponses.teamDescription = step3Data.teamStructure.teamDescription || '';
          }
          
          // Handle busy impact scores
          if (step3Data.busyImpact) {
            loadedResponses.quoteResponseScore = step3Data.busyImpact.quoteResponseScore || '';
            loadedResponses.jobUpdateScore = step3Data.busyImpact.jobUpdateScore || '';
            loadedResponses.communicationScore = step3Data.busyImpact.communicationScore || '';
            loadedResponses.projectCompletionScore = step3Data.busyImpact.projectCompletionScore || '';
            loadedResponses.customerSatisfactionScore = step3Data.busyImpact.customerSatisfactionScore || '';
            loadedResponses.revenueImpactScore = step3Data.busyImpact.revenueImpactScore || '';
          }
          
          // Load the 7 new operational fields
          if (step3Data.currentTools) {
            loadedResponses.currentTools = Array.isArray(step3Data.currentTools) ? step3Data.currentTools : [];
          }
          if (step3Data.processImprovements) {
            loadedResponses.processImprovements = Array.isArray(step3Data.processImprovements) ? step3Data.processImprovements : [];
          }
          if (step3Data.efficiencyMetrics) {
            loadedResponses.efficiencyMetrics = Array.isArray(step3Data.efficiencyMetrics) ? step3Data.efficiencyMetrics : [];
          }
          if (step3Data.workflowOptimization) {
            loadedResponses.workflowOptimization = Array.isArray(step3Data.workflowOptimization) ? step3Data.workflowOptimization : [];
          }
          if (step3Data.technologyGaps) {
            loadedResponses.technologyGaps = Array.isArray(step3Data.technologyGaps) ? step3Data.technologyGaps : [];
          }
          if (step3Data.resourceConstraints) {
            loadedResponses.resourceConstraints = Array.isArray(step3Data.resourceConstraints) ? step3Data.resourceConstraints : [];
          }
          if (step3Data.performanceBottlenecks) {
            loadedResponses.performanceBottlenecks = Array.isArray(step3Data.performanceBottlenecks) ? step3Data.performanceBottlenecks : [];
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
            loadedResponses.objectives = step4Data.objectives;
          } else if (Array.isArray(step4Data.coreObjectives)) {
            loadedResponses.objectives = step4Data.coreObjectives;
          } else {
            loadedResponses.objectives = [];
          }
          
          // Handle keyTasks
          if (Array.isArray(step4Data.keyTasks)) {
            loadedResponses.keyTasks = step4Data.keyTasks;
          } else {
            loadedResponses.keyTasks = [];
          }
        }
        
        // Fetch step 5 data
        const step5Data = await getStepData(5);
        if (step5Data) {
          console.log('Step 5 data loaded:', step5Data);
          Object.keys(step5Data).forEach(key => {
            if (step5Data[key] !== undefined) {
              loadedResponses[key] = step5Data[key];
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
  }, [isInitialized, dataInitialized, getStepData, loadFromLocalStorage, clearLocalStorage, getBackupAge, toast, shareToken]);
  
  // Cleanup polling interval on unmount
  useEffect(() => {
    return () => {
      if (analysisCheckInterval) {
        clearInterval(analysisCheckInterval);
      }
    };
  }, [analysisCheckInterval]);
  
  // Poll for Step 1 AI-analyzed data updates after clear and re-analyze
  useEffect(() => {
    if (!dataInitialized || !shareToken) return;
    
    // Check if we have basic GHL data but missing AI fields
    const hasGHLData = responses.fullName || responses.email || responses.mobile;
    const missingAIFields = !responses.passions && !responses.personality && !responses.techComfort;
    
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
          if (step1Data.passions && !responses.passions) {
            updates.passions = step1Data.passions;
            hasNewData = true;
          }
          if (step1Data.personality && !responses.personality) {
            updates.personality = step1Data.personality;
            hasNewData = true;
          }
          if (step1Data.techComfortLevel && !responses.techComfort) {
            const techComfortMapping: Record<string, string> = {
              'beginner': 'Beginner - Need help with basics',
              'intermediate': 'Intermediate - Can handle most tasks', 
              'advanced': 'Advanced - Very comfortable',
              'expert': 'Expert - Can troubleshoot anything'
            };
            const mappedValue = techComfortMapping[step1Data.techComfortLevel];
            if (mappedValue) {
              updates.techComfort = mappedValue;
              hasNewData = true;
            }
          }
          if (step1Data.currentReading && !responses.currentReading) {
            updates.currentReading = step1Data.currentReading;
            hasNewData = true;
          }
          if (step1Data.freeTimeActivities && !responses.freeTime) {
            updates.freeTime = step1Data.freeTimeActivities;
            hasNewData = true;
          }
          
          // Apply updates if we found new data
          if (hasNewData) {
            console.log('Found new Step 1 AI data:', updates);
            setResponses(prev => ({ ...prev, ...updates }));
            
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
  }, [dataInitialized, shareToken, responses.fullName, responses.email, responses.mobile, 
      responses.passions, responses.personality, responses.techComfort, 
      responses.currentReading, responses.freeTime]);
  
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
      
      const value = responses[q.id];
      
      // Transform objectives to match backend schema
      if (q.id === 'objectives' && value !== undefined) {
        // Transform complex objectives structure to simple text/isApproved format
        const transformedObjectives = Array.isArray(value) ? value.map((obj: any) => {
          if (typeof obj === 'string') {
            return { text: obj, isApproved: false };
          }
          
          // Map complex objective to simple format
          const text = obj.objective || obj.text || '';
          const isApproved = obj.isApproved !== undefined ? obj.isApproved : false;
          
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
              source: obj.source || 'user-input'
            }
          };
        }) : [];
        
        target[fieldPath[fieldPath.length - 1]] = transformedObjectives;
        // Also save as coreObjectives for compatibility
        target['coreObjectives'] = transformedObjectives;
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
        // Update responses with generated objectives
        // Store under both the aiAnalysisField name and regular field name
        const generatedObjectives = result.data.coreObjectives || [];
        setResponses(prev => ({
          ...prev,
          coreObjectives: generatedObjectives,
          objectives: generatedObjectives
        }));
        
        // Log for debugging
        console.log('Generated objectives set in responses:', {
          coreObjectives: generatedObjectives,
          objectives: generatedObjectives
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
        
        // Auto-advance to the Core Role Objectives question (index 31)
        setTimeout(() => {
          setCurrentQuestionIndex(31);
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
        
        // Auto-advance to the Key Tasks question (index 32)
        setTimeout(() => {
          setCurrentQuestionIndex(32);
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
    
    // Validate current response
    const value = responses[currentQuestion.id];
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
    
    // Move to next question or complete
    if (currentQuestionIndex < questions.length - 1) {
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
  }, [currentQuestion, responses, errors, currentQuestionIndex, questions, useOptimizedMode, pendingChangesCount, flushPendingChanges, changeCount, forceProgressiveSave, triggerProgressiveAnalysis, triggerKeyTasksAnalysis, isTimeAllocationField, timeAllocationFieldIds]);
  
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
      
      // Complete workflow
      await completeWorkflow();
      
      // Clear localStorage backup on successful completion
      clearLocalStorage();
      
      setShowThankYou(true);
    } catch (error) {
      console.error('Failed to complete workflow:', error);
      toast({
        title: 'Error',
        description: 'Failed to complete the analysis. Please try again.',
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
    
    const value = responses[currentQuestion.id];
    
    // Special handling for time allocation fields - show all 4 together
    if (isTimeAllocationField) {
      const timeAllocationData = {
        adminWork: parseInt(responses['adminWork'] || '0'),
        clientWork: parseInt(responses['clientWork'] || '0'),
        businessDevelopment: parseInt(responses['businessDevelopment'] || '0'),
        other: parseInt(responses['other'] || '0')
      };
      
      const handleTimeAllocationChange = (data: {
        adminWork: number;
        clientWork: number;
        businessDevelopment: number;
        other: number;
      }) => {
        // Update all 4 fields at once
        setResponses({
          ...responses,
          adminWork: data.adminWork.toString(),
          clientWork: data.clientWork.toString(),
          businessDevelopment: data.businessDevelopment.toString(),
          other: data.other.toString()
        });
        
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
          <Textarea
            value={value || ''}
            onChange={(e) => handleResponseChange(e.target.value)}
            placeholder={currentQuestion.placeholder}
            rows={4}
            className="text-lg p-3 resize-none"
            data-testid={`textarea-${currentQuestion.id}`}
          />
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
        return (
          <SmartIndustryMultiSelector
            value={value || []}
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
        
        // Special case for company values - use the SmartValueSelector
        if (currentQuestion.id === 'coreCompanyValues') {
          const industries = responses['industryType'] || [];
          return (
            <SmartValueSelector
              value={items}
              onChange={handleResponseChange}
              industries={industries}
              placeholder="Select company values..."
              disabled={false}
            />
          );
        }
        
        // Special case for business challenges - use the SmartChallengeSelector
        if (currentQuestion.id === 'currentChallenges') {
          const industries = responses['industryType'] || [];
          return (
            <SmartChallengeSelector
              value={items}
              onChange={handleResponseChange}
              industries={industries}
              placeholder="Select business challenges..."
              disabled={false}
            />
          );
        }
        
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
            {/* Add re-analyze button for objectives */}
            {objectives.length > 0 && (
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
                      <div className="pl-2 space-y-3 text-sm">
                        {/* Core Responsibilities Section */}
                        {priorityStruct.coreResponsibilities && priorityStruct.coreResponsibilities.length > 0 && (
                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <p className="font-medium text-gray-700">Core Responsibilities:</p>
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
                        
                        {/* Success Metrics Section */}
                        {priorityStruct.successMetrics && priorityStruct.successMetrics.length > 0 && (
                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <p className="font-medium text-gray-700">Success Metrics:</p>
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
              {/* Add re-analyze button for tasks */}
              {coreOutcomes.length > 0 && (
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
            {/* Add re-analyze button for tasks */}
            {tasks.length > 0 && (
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
                onClick={() => window.location.href = 'http://tradieva.com.au/'}
                className="px-8 py-3 bg-green-600 hover:bg-green-700 text-lg"
              >
                <CheckCircle className="w-5 h-5 mr-2" />
                Approve
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }
  
  // Show video waiting room if analysis is running and video hasn't completed
  if (showVideoWaitingRoom) {
    return (
      <VideoWaitingRoom 
        onVideoComplete={handleVideoComplete}
        analysisProgress={masterAnalysisProgress}
      />
    );
  }
  
  // Show loading state or waiting for analysis
  if (!isInitialized || isWaitingForAnalysis) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="bg-white rounded-lg shadow-xl p-8 max-w-2xl w-full mx-4">
          <div className="text-center space-y-6">
            {/* Main Progress Circle */}
            <div className="relative inline-flex items-center justify-center">
              <svg className="w-32 h-32 transform -rotate-90">
                <circle
                  cx="64"
                  cy="64"
                  r="58"
                  stroke="currentColor"
                  strokeWidth="8"
                  fill="none"
                  className="text-gray-200"
                />
                <circle
                  cx="64"
                  cy="64"
                  r="58"
                  stroke="currentColor"
                  strokeWidth="8"
                  fill="none"
                  strokeDasharray={364}
                  strokeDashoffset={364 - (364 * masterAnalysisProgress.overall) / 100}
                  className="text-blue-600 transition-all duration-500 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-bold text-gray-900">
                  {masterAnalysisProgress.overall}%
                </span>
                <span className="text-sm text-gray-500">Complete</span>
              </div>
            </div>
            
            {/* Title and Description */}
            <div>
              <h2 className="text-2xl font-semibold text-gray-900 mb-2">
                {isWaitingForAnalysis 
                  ? "We're doing some awesome analysis to make sure we get the best talent for you"
                  : "Loading your analysis..."}
              </h2>
              <p className="text-gray-600">
                {masterAnalysisProgress.isAnalyzing
                  ? "Analyzing your transcript data..."
                  : masterAnalysisProgress.isComplete
                  ? "Analysis complete! Preparing your forms..."
                  : "Checking analysis status..."}
              </p>
            </div>
            
            {/* Step Progress Bars */}
            <div className="space-y-3 text-left">
              <div>
                <div className="flex justify-between items-center mb-1">
                  <span className="text-sm font-medium text-gray-700">Personal Profile</span>
                  <span className="text-sm text-gray-500">{masterAnalysisProgress.step1}%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div 
                    className="bg-green-500 h-2 rounded-full transition-all duration-500"
                    style={{ width: `${masterAnalysisProgress.step1}%` }}
                  />
                </div>
                {masterAnalysisProgress.details.step1.missing.length > 0 && (
                  <p className="text-xs text-gray-500 mt-1">
                    Analyzing: {masterAnalysisProgress.details.step1.missing.join(', ')}
                  </p>
                )}
              </div>
              
              <div>
                <div className="flex justify-between items-center mb-1">
                  <span className="text-sm font-medium text-gray-700">Business Profile</span>
                  <span className="text-sm text-gray-500">{masterAnalysisProgress.step2}%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div 
                    className="bg-blue-500 h-2 rounded-full transition-all duration-500"
                    style={{ width: `${masterAnalysisProgress.step2}%` }}
                  />
                </div>
                {masterAnalysisProgress.details.step2.missing.length > 0 && (
                  <p className="text-xs text-gray-500 mt-1">
                    Analyzing: {masterAnalysisProgress.details.step2.missing.join(', ')}
                  </p>
                )}
              </div>
              
              <div>
                <div className="flex justify-between items-center mb-1">
                  <span className="text-sm font-medium text-gray-700">Operational Insights</span>
                  <span className="text-sm text-gray-500">{masterAnalysisProgress.step3}%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div 
                    className="bg-purple-500 h-2 rounded-full transition-all duration-500"
                    style={{ width: `${masterAnalysisProgress.step3}%` }}
                  />
                </div>
                {masterAnalysisProgress.details.step3.missing.length > 0 && (
                  <p className="text-xs text-gray-500 mt-1">
                    Analyzing: {masterAnalysisProgress.details.step3.missing.join(', ')}
                  </p>
                )}
              </div>
            </div>
            
            {/* Time Estimate */}
            {masterAnalysisProgress.estimatedTimeRemaining && 
             masterAnalysisProgress.estimatedTimeRemaining !== '0' && (
              <div className="text-center">
                <p className="text-sm text-gray-500">
                  Estimated time remaining: {masterAnalysisProgress.estimatedTimeRemaining}
                </p>
              </div>
            )}
            
            {/* Loading Animation */}
            <div className="flex justify-center items-center gap-1">
              <div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
              <div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
              <div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
          </div>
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
          questionNumber={Math.min(currentQuestionIndex + 1, countableQuestions.length)}
          totalQuestions={countableQuestions.length}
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
          fieldName={currentQuestion.question}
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
    </>
  );
}