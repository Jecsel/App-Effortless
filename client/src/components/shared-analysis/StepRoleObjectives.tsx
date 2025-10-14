// Step 4: Role Objectives Review Dashboard - Side-by-Side Interface
import { useState, useEffect, useCallback, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { CheckCircle, Clock, Edit3, Save, X, Target, CheckSquare, Loader2, AlertCircle, RefreshCw, Plus, Brain, Check, Sparkles, Users, Briefcase, BookOpen, ChevronDown, ChevronRight } from 'lucide-react';
import { roleObjectivesSchema, RoleObjectives } from '../../../../shared/types/sharedAnalysisWorkflow';
import { cn } from '@/lib/utils';
import { trackStepLoad } from '@/utils/fieldAnalysisTracking';
import { AIAnalysisProgressModal } from './AIAnalysisProgressModal';
import RefinementDialog from './RefinementDialog';
import { AIFieldIndicator } from '@/components/ui/ai-field-indicator';
import * as Sentry from '@sentry/react';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';

// Utility function to hide timeline information from objectives
const hideTimelineInfo = (text: string): string => {
  // Remove common timeline patterns while preserving the core objective
  const timelinePatterns = [
    // Time-based patterns
    /\s+within\s+\d+\s+(hours?|minutes?|days?|weeks?|months?)\b/gi,
    /\s+in\s+\d+\s+(hours?|minutes?|days?|weeks?|months?)\b/gi,
    /\s+every\s+\d+\s+(hours?|minutes?|days?|weeks?|months?)\b/gi,
    /\s+same\s+day\b/gi,
    /\s+next\s+day\b/gi,
    /\s+weekly\b/gi,
    /\s+daily\b/gi,
    /\s+monthly\b/gi,
    /\s+hourly\b/gi,
    /\s+immediately\b/gi,
    /\s+asap\b/gi,
    /\s+real[- ]?time\b/gi,
    // Specific timeframe patterns
    /\s+24\s*[/-]?\s*7\b/gi,
    /\s+by\s+end\s+of\s+(day|week|month)\b/gi,
    /\s+before\s+\d+\s*(am|pm)\b/gi,
    /\s+after\s+\d+\s*(am|pm)\b/gi,
  ];
  
  let cleanedText = text;
  
  // Apply each pattern to remove timeline information
  timelinePatterns.forEach(pattern => {
    cleanedText = cleanedText.replace(pattern, '');
  });
  
  // Clean up any extra spaces and punctuation left after removal
  cleanedText = cleanedText
    .replace(/\s+/g, ' ') // Multiple spaces to single space
    .replace(/\s+([.,;:])/g, '$1') // Remove space before punctuation
    .replace(/([.,;:])\s*([.,;:])/g, '$1') // Remove duplicate punctuation
    .trim();
  
  return cleanedText;
};

// Objective with approval status
interface ReviewableObjective {
  id: number;
  text: string;
  originalText: string;
  isApproved: boolean;
  isEditing: boolean;
  hasChanges: boolean;
  fullObjective?: any; // Full objective data including responsibilities, metrics, etc.
  priorityStructure?: {
    keyPriority: string;
    coreResponsibilities: string[];
    successMetrics: string[];
  };
  source?: string;
  aiMetadata?: {
    analysisPrompt?: string;
    sourceQuotes?: Array<{
      quote: string;
      speaker?: string;
      timestamp?: string;
      reasoning?: string;
      confidence?: number;
    }>;
    aiModel?: string;
    aiProvider?: string;
    analysisTimestamp?: string;
    logicSummary?: string;
  };
}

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
  analysisStatus?: 'idle' | 'triggered' | 'analyzing' | 'complete' | 'pre-fetching' | 'ready';
  isInVideoContext?: boolean; // Add prop to control modal display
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
  analysisStatus = 'idle',
  isInVideoContext = false,
}: StepRoleObjectivesProps) {
  // Modal state management
  const [isAnalysisModalOpen, setIsAnalysisModalOpen] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [analysisStage, setAnalysisStage] = useState<'initializing' | 'analyzing' | 'extracting' | 'finalizing' | 'complete'>('initializing');
  
  // Refinement dialog state
  const [isRefinementDialogOpen, setIsRefinementDialogOpen] = useState(false);
  const [refinementObjective, setRefinementObjective] = useState<any>(null);
  const [refinementObjectiveIndex, setRefinementObjectiveIndex] = useState<number>(0);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  
  // State for reviewable objectives with approval status
  const [objectives, setObjectives] = useState<ReviewableObjective[]>([]);
  const [selectedObjectiveId, setSelectedObjectiveId] = useState<number | null>(null);
  const [recruitmentIntelligence, setRecruitmentIntelligence] = useState<{
    reasoningQuotes?: string[];
    recruitmentChallenges?: Array<{ challenge: string; description: string }>;
    splitRecommendation?: string;
    candidateProfile?: { mustHaves: string[]; niceToHaves: string[] };
  } | null>(null);
  const [editingText, setEditingText] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [editingResponsibilities, setEditingResponsibilities] = useState<string[]>([]);
  const [editingMetrics, setEditingMetrics] = useState<string[]>([]);
  const [needsEnhancedAnalysis, setNeedsEnhancedAnalysis] = useState(false);
  
  // State for version comparison and re-analysis
  const [alternativeObjectives, setAlternativeObjectives] = useState<any[]>([]);
  const [showVersionComparison, setShowVersionComparison] = useState(false);
  const [isReAnalyzing, setIsReAnalyzing] = useState(false);
  const [selectedVersions, setSelectedVersions] = useState<{[key: number]: 'current' | 'alternative'}>({});
  
  // Error and loading states
  const [isLoadingObjectives, setIsLoadingObjectives] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  
  // Refs for debouncing and cleanup
  const fetchTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isMountedRef = useRef(true);
  const hasAttemptedFetchRef = useRef(false);
  const lastFetchTimeRef = useRef<number>(0);
  
  // Global coordination key for cross-tab coordination
  const coordinationKey = `step4-fetch-${shareToken}`;
  const RATE_LIMIT_MS = 5000; // Minimum 5 seconds between API calls

  // Cleanup effect
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (fetchTimeoutRef.current) {
        clearTimeout(fetchTimeoutRef.current);
      }
    };
  }, []);

  // Cross-tab coordination helper functions
  const getLastFetchTime = () => {
    try {
      const stored = localStorage.getItem(coordinationKey);
      return stored ? parseInt(stored, 10) : 0;
    } catch {
      return 0;
    }
  };

  const setLastFetchTime = (time: number) => {
    try {
      localStorage.setItem(coordinationKey, time.toString());
    } catch {
      // Ignore localStorage errors
    }
  };

  // Debounced fetch function with cross-tab coordination and rate limiting
  const debouncedFetchObjectives = useCallback(async (delay = 0) => {
    if (fetchTimeoutRef.current) {
      clearTimeout(fetchTimeoutRef.current);
    }

    fetchTimeoutRef.current = setTimeout(async () => {
      if (!isMountedRef.current || !shareToken) return;
      
      // Cross-tab rate limiting - check if another tab recently made a request
      const now = Date.now();
      const lastFetchTime = getLastFetchTime();
      const timeSinceLastFetch = now - lastFetchTime;
      
      if (timeSinceLastFetch < RATE_LIMIT_MS && lastFetchTime > lastFetchTimeRef.current) {
        console.log(`⏱️ Rate limited: ${RATE_LIMIT_MS - timeSinceLastFetch}ms remaining, skipping fetch`);
        return;
      }
      
      // Check if we've personally fetched too recently
      if (timeSinceLastFetch < RATE_LIMIT_MS && lastFetchTimeRef.current === lastFetchTime) {
        console.log(`⏱️ Personal rate limit: ${RATE_LIMIT_MS - timeSinceLastFetch}ms remaining`);
        return;
      }
      
      // Update coordination timestamp before making request
      setLastFetchTime(now);
      lastFetchTimeRef.current = now;
      
      setIsLoadingObjectives(true);
      setError(null);
      
      try {
        console.log('🔄 Fetching objectives from API (rate limited)...');
        const response = await fetch(`/api/shared-workflow/${shareToken}/step/4/data`);
        
        if (!isMountedRef.current) return;
        
        if (response.ok) {
          const data = await response.json();
          console.log('📥 API response for step 4:', data);
          
          // Check for recruitment intelligence data
          const recruitmentData = data.stepData?.recruitmentIntelligence || data.recruitmentIntelligence;
          if (recruitmentData) {
            console.log('🎯 Found recruitment intelligence:', recruitmentData);
            setRecruitmentIntelligence(recruitmentData);
          }
          
          const objectivesSource = data.enhancedMetadata?.enhancedObjectives || data.stepData?.coreObjectives;
          
          if (objectivesSource?.length > 0) {
            const reviewableObjectives = objectivesSource.map((obj: any, index: number) => {
              // Handle both old format (string) and new format (object with text, isApproved, id)
              const text = typeof obj === 'string' ? obj : (obj.text || obj.objective || obj);
              // Default to true - all objectives are approved by default
              const isApproved = typeof obj === 'object' && 'isApproved' in obj ? obj.isApproved : true;
              const id = typeof obj === 'object' && obj.id !== undefined ? obj.id : index;
              
              // Handle the structure properly - priorityStructure might be at the root level
              const fullObj = typeof obj === 'object' ? obj : null;
              
              // Debug logging to understand data structure
              if (fullObj && index === 0) {
                console.log('🔍 First objective structure:', {
                  hasResponsibilities: !!fullObj.coreResponsibilities,
                  hasMetrics: !!fullObj.successMetrics,
                  hasPriorityStructure: !!fullObj.priorityStructure,
                  hasPriorityResponsibilities: !!fullObj.priorityStructure?.coreResponsibilities,
                  hasPriorityMetrics: !!fullObj.priorityStructure?.successMetrics,
                  hasApprovalStatus: 'isApproved' in fullObj,
                  fullStructure: fullObj
                });
              }
              
              return {
                id,
                text,
                originalText: text,
                isApproved,
                isEditing: false,
                hasChanges: false,
                fullObjective: fullObj,
                aiMetadata: fullObj?.aiMetadata || null,
              };
            });
            
            setObjectives(reviewableObjectives);
            // Auto-select first objective if none is selected
            if (reviewableObjectives.length > 0 && selectedObjectiveId === null) {
              console.log('🎯 Auto-selecting first objective with ID:', reviewableObjectives[0].id);
              setSelectedObjectiveId(reviewableObjectives[0].id);
              setEditingText(reviewableObjectives[0].text);
            }
            
            // Check if objectives lack enhanced structure
            const hasEnhancedStructure = reviewableObjectives.some((obj: any) => 
              obj.fullObjective?.priorityStructure?.coreResponsibilities?.length > 0 ||
              obj.fullObjective?.coreResponsibilities?.length > 0
            );
            setNeedsEnhancedAnalysis(!hasEnhancedStructure && reviewableObjectives.length > 0);
            
            if (!hasEnhancedStructure && reviewableObjectives.length > 0) {
              console.log('⚠️ Objectives lack enhanced structure (core responsibilities & success metrics)');
            }
            
            // Cache successful results for other tabs
            try {
              const cacheData = {
                objectives: reviewableObjectives,
                timestamp: Date.now(),
                shareToken
              };
              localStorage.setItem(`step4-cache-${shareToken}`, JSON.stringify(cacheData));
            } catch (e) {
              // Ignore cache errors
            }
            
            setRetryCount(0);
            console.log('✅ Loaded objectives from API and cached:', reviewableObjectives.length);
            
            // Track field analysis for Sentry
            const trackingData = {
              coreObjectives: reviewableObjectives.map((obj: any) => obj.text),
              teamStructure: data.stepData?.teamStructure,
              decisionMaking: data.stepData?.decisionMaking
            };
            trackStepLoad(4, shareToken, trackingData, data.metadata || {}, {
              meetingId,
              hasTranscript: !!data.hasTranscript,
              shareCreatedAt: data.shareCreatedAt
            });
          } else {
            console.log('❌ No objectives found in API response');
            
            // Track even when no data is found to catch missing fields
            trackStepLoad(4, shareToken, {}, {}, {
              meetingId,
              hasTranscript: false
            });
            if (retryCount < 2) {
              setRetryCount(prev => prev + 1);
              setTimeout(() => debouncedFetchObjectives(Math.pow(2, retryCount) * 2000), 1000);
            } else {
              setError('No objectives found in the analysis data');
            }
          }
        } else {
          throw new Error(`API request failed: ${response.status} ${response.statusText}`);
        }
      } catch (err) {
        if (!isMountedRef.current) return;
        
        const errorMessage = err instanceof Error ? err.message : 'Failed to fetch objectives';
        console.error('❌ Failed to fetch objectives from API:', errorMessage);
        
        if (retryCount < 2) { // Reduced retry attempts
          setRetryCount(prev => prev + 1);
          const backoffDelay = Math.pow(2, retryCount) * 2000; // Increased backoff delay
          console.log(`🔄 Retrying in ${backoffDelay}ms (attempt ${retryCount + 1}/2)`);
          setTimeout(() => debouncedFetchObjectives(backoffDelay), 1000);
        } else {
          setError(errorMessage);
        }
      } finally {
        if (isMountedRef.current) {
          setIsLoadingObjectives(false);
        }
      }
    }, delay);
  }, [shareToken, retryCount, coordinationKey]);

  // Global session coordination for complete prevention of duplicate initialization
  const sessionKey = `step4-init-${shareToken}`;
  const componentInstanceId = useRef(Math.random().toString(36).substr(2, 9));

  // Initialize objectives from initial data or API (with session-wide coordination)
  useEffect(() => {
    // Check if this workflow has already been initialized in this browser session
    const sessionInitialized = sessionStorage.getItem(sessionKey);
    if (sessionInitialized && hasAttemptedFetchRef.current) {
      console.log('🚫 Step 4 already initialized in this session, skipping');
      return;
    }

    if (hasAttemptedFetchRef.current) return;
    hasAttemptedFetchRef.current = true;

    // Mark this session as initialized
    sessionStorage.setItem(sessionKey, componentInstanceId.current);

    console.log(`🔍 StepRoleObjectives initializing [${componentInstanceId.current}]...`);
    
    if (shareToken) {
      // Additional check - only fetch if we haven't fetched recently across all tabs
      const lastFetch = getLastFetchTime();
      const timeSinceLastFetch = Date.now() - lastFetch;
      
      if (timeSinceLastFetch < RATE_LIMIT_MS) {
        console.log(`⏭️ Skipping fetch, too recent: ${timeSinceLastFetch}ms ago`);
        // Try to load from localStorage cache if available
        const cachedData = localStorage.getItem(`step4-cache-${shareToken}`);
        if (cachedData) {
          try {
            const parsed = JSON.parse(cachedData);
            if (parsed.objectives && parsed.timestamp > Date.now() - 30000) { // 30 second cache
              console.log('📦 Using cached objectives data');
              setObjectives(parsed.objectives);
              if (parsed.objectives.length > 0) {
                setSelectedObjectiveId(parsed.objectives[0].id);
              }
              return;
            }
          } catch (e) {
            // Ignore cache errors
          }
        }
        return;
      }
      
      console.log(`🔑 shareToken available, fetching from API [${componentInstanceId.current}]...`);
      debouncedFetchObjectives();
    } else if (initialData?.coreObjectives && initialData.coreObjectives.length > 0) {
      console.log('✅ Using coreObjectives from initialData (no shareToken):', initialData.coreObjectives);
      const reviewableObjectives = initialData.coreObjectives.map((obj: any, index: number) => {
        // Handle both old format (string) and new format (object with text, isApproved, id)
        const text = typeof obj === 'string' ? obj : (obj.text || obj.objective || obj);
        // Default to true - all objectives are approved by default
        const isApproved = typeof obj === 'object' && 'isApproved' in obj ? obj.isApproved : true;
        const id = typeof obj === 'object' && obj.id !== undefined ? obj.id : index;
        return {
          id,
          text,
          originalText: text,
          isApproved,
          isEditing: false,
          hasChanges: false,
          fullObjective: typeof obj === 'object' ? obj : null,
        };
      });
      setObjectives(reviewableObjectives);
      if (reviewableObjectives.length > 0) {
        setSelectedObjectiveId(reviewableObjectives[0].id);
      }
      
      // Check if objectives lack enhanced structure
      const hasEnhancedStructure = reviewableObjectives.some((obj: any) => 
        obj.fullObjective?.priorityStructure?.coreResponsibilities?.length > 0 ||
        obj.fullObjective?.coreResponsibilities?.length > 0
      );
      setNeedsEnhancedAnalysis(!hasEnhancedStructure && reviewableObjectives.length > 0);
    } else {
      console.log('❌ No objectives source available - will auto-generate from analysis');
      // Don't set an error here since we'll auto-trigger AI analysis
      // setError('No objectives found. Please ensure the previous analysis steps are completed.');
    }
  }, [shareToken, debouncedFetchObjectives, sessionKey]);

  // Re-fetch objectives when analysis completes or starts
  useEffect(() => {
    if (analysisStatus === 'analyzing') {
      console.log('[StepRoleObjectives] Analysis started, clearing session locks...');
      // Clear session storage to allow re-initialization after analysis
      sessionStorage.removeItem(sessionKey);
      hasAttemptedFetchRef.current = false;
    } else if (analysisStatus === 'complete' || analysisStatus === 'ready') {
      console.log('[StepRoleObjectives] Analysis completed, re-fetching objectives...');
      // Reset the fetch guard to allow re-fetching
      hasAttemptedFetchRef.current = false;
      setRetryCount(0);
      // Clear session storage again just to be sure
      sessionStorage.removeItem(sessionKey);
      // Force a re-fetch of objectives
      debouncedFetchObjectives(100); // Quick fetch after analysis completes
    }
  }, [analysisStatus, debouncedFetchObjectives, sessionKey]);

  // Auto-trigger AI analysis when no objectives are found
  const hasTriggeredAnalysisRef = useRef(false);
  useEffect(() => {
    // Only auto-trigger if:
    // 1. No objectives exist
    // 2. Not currently loading
    // 3. No error state
    // 4. AI analyze callback is available
    // 5. Haven't already triggered in this session
    // 6. Analysis isn't already running
    if (
      objectives.length === 0 && 
      !isLoadingObjectives && 
      !error && 
      onAiAnalyze && 
      !hasTriggeredAnalysisRef.current &&
      analysisStatus !== 'analyzing' &&
      !isInVideoContext // Don't auto-trigger if video modal should be shown
    ) {
      // Add a small delay to ensure the component is fully mounted
      const timeoutId = setTimeout(() => {
        console.log('🤖 Auto-triggering AI analysis for core objectives...');
        hasTriggeredAnalysisRef.current = true;
        onAiAnalyze();
      }, 2000); // 2 second delay to allow user to see the UI first

      return () => clearTimeout(timeoutId);
    }
  }, [objectives.length, isLoadingObjectives, error, onAiAnalyze, analysisStatus, isInVideoContext]);

  // Auto-save changes (excluding initialData to prevent infinite loop)
  useEffect(() => {
    if (objectives.length === 0) return; // Don't save empty objectives on initial load
    
    // Save objectives with their approval status and full structure
    const coreObjectivesData = objectives.map(obj => ({
      text: obj.text,
      isApproved: obj.isApproved,
      id: obj.id,
      // Include the full objective data with responsibilities and metrics
      fullObjective: obj.fullObjective || {},
      priorityStructure: obj.fullObjective?.priorityStructure || {
        coreResponsibilities: [],
        successMetrics: []
      },
      coreResponsibilities: obj.fullObjective?.coreResponsibilities || 
                           obj.fullObjective?.priorityStructure?.coreResponsibilities || [],
      successMetrics: obj.fullObjective?.successMetrics || 
                     obj.fullObjective?.priorityStructure?.successMetrics || []
    }));
    
    const formData = {
      coreObjectives: coreObjectivesData,
      // Step 4 should NOT manage keyTasks - that's Step 5's responsibility
      talentWorkHours: initialData?.talentWorkHours || '',
      talentWorkTimezone: initialData?.talentWorkTimezone || '',
    };
    
    const validData = roleObjectivesSchema.partial().safeParse(formData);
    if (validData.success) {
      onDataChange(validData.data);
    }
  }, [objectives, onDataChange]);

  // Auto-select first objective when objectives load
  useEffect(() => {
    if (objectives.length > 0 && selectedObjectiveId === null) {
      console.log('🔄 Auto-selecting first objective from useEffect:', objectives[0].id);
      setSelectedObjectiveId(objectives[0].id);
      setEditingText(objectives[0].text);
    }
  }, [objectives, selectedObjectiveId]);

  // State management functions - safer computation
  const selectedObjective = objectives.find(obj => obj.id === selectedObjectiveId) || null;
  const allObjectivesApproved = objectives.length > 0 && objectives.every(obj => obj.isApproved);
  
  // Debug logging for selected objective and editing state
  useEffect(() => {
    console.log('🎯 Selected objective changed:', {
      selectedObjectiveId,
      selectedObjective: selectedObjective ? {
        id: selectedObjective.id,
        text: selectedObjective.text.substring(0, 50) + '...',
        isEditing: selectedObjective.isEditing
      } : null,
      totalObjectives: objectives.length,
      editingStates: objectives.map(obj => ({ id: obj.id, isEditing: obj.isEditing }))
    });
  }, [selectedObjectiveId, selectedObjective, objectives]);
  
  // Debug logging for any state changes
  useEffect(() => {
    console.log('🔄 Component render debug:', {
      objectivesCount: objectives.length,
      selectedObjectiveId,
      hasSelectedObjective: !!selectedObjective,
      selectedObjectiveIsEditing: selectedObjective?.isEditing,
      editingText,
      editingResponsibilitiesCount: editingResponsibilities.length,
      editingMetricsCount: editingMetrics.length,
      shareToken,
      isReAnalyzeButtonVisible: objectives.length > 0
    });
  }, [objectives, selectedObjectiveId, selectedObjective, editingText, editingResponsibilities, editingMetrics, shareToken]);

  // Manual retry function
  const handleRetry = useCallback(() => {
    setError(null);
    setRetryCount(0);
    hasAttemptedFetchRef.current = false;
    debouncedFetchObjectives();
  }, [debouncedFetchObjectives]);
  
  // Handle re-analyze objectives
  const handleReAnalyze = useCallback(async () => {
    console.log('🚀 Re-analyze button clicked!', {
      shareToken,
      objectivesCount: objectives.length,
      objectives: objectives.map(o => o.text)
    });
    
    try {
      setIsReAnalyzing(true);
      setError(null);
      
      // Get current objectives to send to the API
      const currentObjectiveTexts = objectives.map(obj => ({
        text: obj.text,
        fullObjective: obj.fullObjective
      }));
      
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
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to re-analyze objectives');
      }
      
      const data = await response.json();
      console.log('📥 Re-analyze API response:', data);
      
      if (data.alternativeObjectives) {
        console.log('✅ Setting alternative objectives and showing comparison modal');
        setAlternativeObjectives(data.alternativeObjectives);
        setShowVersionComparison(true);
        
        // Initialize selected versions to all 'current' by default
        const initialSelections: {[key: number]: 'current' | 'alternative'} = {};
        objectives.forEach(obj => {
          initialSelections[obj.id] = 'current';
        });
        setSelectedVersions(initialSelections);
      }
      
    } catch (error) {
      console.error('Re-analysis error:', error);
      setError(error instanceof Error ? error.message : 'Failed to re-analyze objectives');
      Sentry.captureException(error, {
        tags: {
          component: 'StepRoleObjectives',
          action: 're_analyze_error'
        }
      });
    } finally {
      setIsReAnalyzing(false);
    }
  }, [objectives, shareToken]);
  
  // Handle version selection
  const handleVersionSelect = (objectiveId: number, version: 'current' | 'alternative') => {
    setSelectedVersions(prev => ({
      ...prev,
      [objectiveId]: version
    }));
  };
  
  // Apply selected versions
  const handleApplyVersions = () => {
    setObjectives(prev => prev.map((obj, index) => {
      if (selectedVersions[obj.id] === 'alternative' && alternativeObjectives[index]) {
        const altObj = alternativeObjectives[index];
        return {
          ...obj,
          text: altObj.text,
          fullObjective: {
            ...obj.fullObjective,
            priorityStructure: altObj.priorityStructure,
            confidence: altObj.confidence,
            source: altObj.source
          },
          hasChanges: true
        };
      }
      return obj;
    }));
    
    setShowVersionComparison(false);
    setAlternativeObjectives([]);
  };
  
  // Trigger enhanced AI analysis
  const handleEnhancedAnalysis = useCallback(() => {
    console.log('🚀 Triggering enhanced Step 4 analysis with core responsibilities & success metrics...');
    if (onAiAnalyze) {
      setNeedsEnhancedAnalysis(false);
      
      // Show progress modal only if not in video context
      if (!isInVideoContext) {
        setIsAnalysisModalOpen(true);
        setAnalysisStage('initializing');
        setAnalysisProgress(0);
        setAnalysisError(null);
      }
      
      // Log to Sentry
      Sentry.captureMessage('[APP.EVA] Role Objectives - Modal triggered (enhanced)', {
        level: 'info',
        tags: {
          component: 'StepRoleObjectives',
          action: 'modal_triggered',
          trigger_type: 'enhanced'
        }
      });
      
      onAiAnalyze();
    }
  }, [onAiAnalyze]);

  // Handle objective selection
  const handleSelectObjective = (id: number) => {
    console.log('🔄 Selecting objective ID:', id);
    
    // First, cancel any editing mode on the current objective
    setObjectives(prev => 
      prev.map(obj => ({ ...obj, isEditing: false }))
    );
    
    // Then set the new selected objective
    setSelectedObjectiveId(id);
    const objective = objectives.find(obj => obj.id === id);
    if (objective) {
      console.log('✅ Found objective:', objective.text);
      setEditingText(objective.text);
    } else {
      console.log('❌ Objective not found for ID:', id);
    }
  };

  // Handle edit mode toggle
  const handleStartEdit = () => {
    if (selectedObjective) {
      console.log('🔧 Starting edit mode for objective:', selectedObjective.id);
      
      // Initialize editing arrays for responsibilities and metrics FIRST
      // Check both nested and direct structure for compatibility
      const responsibilities = selectedObjective.fullObjective?.priorityStructure?.coreResponsibilities || 
                              selectedObjective.fullObjective?.coreResponsibilities || [];
      const metrics = selectedObjective.fullObjective?.priorityStructure?.successMetrics || 
                     selectedObjective.fullObjective?.successMetrics || [];
      
      console.log('📋 Initializing editing with:', { 
        responsibilities: responsibilities.length, 
        metrics: metrics.length 
      });
      
      // Ensure there's always at least one empty field for better UX
      setEditingResponsibilities(responsibilities.length > 0 ? [...responsibilities] : ['']);
      setEditingMetrics(metrics.length > 0 ? [...metrics] : ['']);
      // No longer setting editingText since the objective text is not editable
      
      // Set editing state AFTER initializing data
      setObjectives(prev => 
        prev.map(obj => 
          obj.id === selectedObjectiveId 
            ? { ...obj, isEditing: true }
            : obj
        )
      );
      
      console.log('✅ Edit mode activated');
    }
  };

  // Handle save edit
  const handleSaveEdit = () => {
    if (selectedObjective) {
      setObjectives(prev => 
        prev.map(obj => 
          obj.id === selectedObjectiveId
            ? { 
                ...obj, 
                // Keep text unchanged since it's no longer editable
                isEditing: false,
                hasChanges: editingResponsibilities.filter(r => r.trim()).length > 0 ||
                           editingMetrics.filter(m => m.trim()).length > 0,
                fullObjective: {
                  ...(obj.fullObjective || {}),
                  // Keep text and objective unchanged
                  priorityStructure: {
                    ...(obj.fullObjective?.priorityStructure || {}),
                    coreResponsibilities: editingResponsibilities.filter(r => r.trim()),
                    successMetrics: editingMetrics.filter(m => m.trim())
                  },
                  // Also save at root level for backward compatibility
                  coreResponsibilities: editingResponsibilities.filter(r => r.trim()),
                  successMetrics: editingMetrics.filter(m => m.trim())
                }
              }
            : obj
        )
      );
      setEditingResponsibilities([]);
      setEditingMetrics([]);
    }
  };

  // Handle cancel edit
  const handleCancelEdit = () => {
    if (selectedObjective) {
      setObjectives(prev => 
        prev.map(obj => 
          obj.id === selectedObjectiveId
            ? { ...obj, isEditing: false }
            : obj
        )
      );
      setEditingText(selectedObjective.text);
      setEditingResponsibilities([]);
      setEditingMetrics([]);
    }
  };

  // Helper functions for editing arrays
  const updateResponsibility = (index: number, value: string) => {
    setEditingResponsibilities(prev => prev.map((item, i) => i === index ? value : item));
  };

  const addResponsibility = () => {
    setEditingResponsibilities(prev => [...prev, '']);
  };

  const removeResponsibility = (index: number) => {
    setEditingResponsibilities(prev => prev.filter((_, i) => i !== index));
  };

  const updateMetric = (index: number, value: string) => {
    setEditingMetrics(prev => prev.map((item, i) => i === index ? value : item));
  };

  const addMetric = () => {
    setEditingMetrics(prev => [...prev, '']);
  };

  const removeMetric = (index: number) => {
    setEditingMetrics(prev => prev.filter((_, i) => i !== index));
  };

  // Handler for "Yes" action - approve the objective
  const handleYesAction = async () => {
    if (selectedObjective) {
      console.log('✅ Yes action clicked for objective:', selectedObjective.id);
      const updatedObjectives = objectives.map(obj => 
        obj.id === selectedObjectiveId
          ? { ...obj, isApproved: true, hasChanges: true }
          : obj
      );
      setObjectives(updatedObjectives);
      
      // Immediately save to backend
      await saveObjectivesToBackend(updatedObjectives);
    }
  };

  // Handler for "No" action - reject/disapprove the objective
  const handleNoAction = async () => {
    if (selectedObjective) {
      console.log('❌ No action clicked for objective:', selectedObjective.id);
      const updatedObjectives = objectives.map(obj => 
        obj.id === selectedObjectiveId
          ? { ...obj, isApproved: false, hasChanges: true }
          : obj
      );
      setObjectives(updatedObjectives);
      
      // Immediately save to backend
      await saveObjectivesToBackend(updatedObjectives);
    }
  };
  
  // Helper function to save objectives to backend
  const saveObjectivesToBackend = async (updatedObjectives: typeof objectives) => {
    console.log('💾 Saving objectives to backend...');
    setIsSaving(true);
    setSaveStatus('saving');
    
    try {
      const objectivesWithFullData = updatedObjectives.map(obj => ({
        text: obj.text,
        isApproved: obj.isApproved,
        id: obj.id,
        fullObjective: obj.fullObjective || {},
        priorityStructure: obj.fullObjective?.priorityStructure || {
          coreResponsibilities: [],
          successMetrics: []
        },
        coreResponsibilities: obj.fullObjective?.coreResponsibilities || 
                             obj.fullObjective?.priorityStructure?.coreResponsibilities || [],
        successMetrics: obj.fullObjective?.successMetrics || 
                       obj.fullObjective?.priorityStructure?.successMetrics || []
      }));
      
      const formData = {
        coreObjectives: objectivesWithFullData,
        talentWorkHours: initialData?.talentWorkHours || '',
        talentWorkTimezone: initialData?.talentWorkTimezone || '',
      };
      
      const validData = roleObjectivesSchema.partial().safeParse(formData);
      if (validData.success) {
        // Log save operation
        Sentry.captureMessage('[APP.EVA] Core Objectives Saved', {
          level: 'info',
          tags: {
            component: 'StepRoleObjectives',
            action: 'objectives_saved',
            trigger: 'manual_action'
          },
          extra: {
            totalObjectives: updatedObjectives.length,
            approvedCount: updatedObjectives.filter(obj => obj.isApproved).length,
            hasChanges: updatedObjectives.some(obj => obj.hasChanges)
          }
        });
        
        onDataChange(validData.data);
        
        // Add small delay to ensure save completes
        await new Promise(resolve => setTimeout(resolve, 100));
        console.log('✅ Objectives saved successfully');
        setSaveStatus('saved');
        
        // Clear save indicator after 2 seconds
        setTimeout(() => {
          setSaveStatus('idle');
        }, 2000);
      }
    } catch (error) {
      console.error('Error saving objectives:', error);
      setSaveStatus('error');
      Sentry.captureException(error, {
        tags: {
          component: 'StepRoleObjectives',
          action: 'save_error'
        }
      });
      
      // Clear error indicator after 3 seconds
      setTimeout(() => {
        setSaveStatus('idle');
      }, 3000);
    } finally {
      setIsSaving(false);
    }
  };

  // Handle opening refinement dialog for a specific objective
  const handleOpenRefinement = (objective: any, index: number) => {
    console.log('🔧 Opening refinement dialog for objective:', objective.id);
    setRefinementObjective(objective);
    setRefinementObjectiveIndex(index);
    setIsRefinementDialogOpen(true);
  };

  // Handle accepting a refined objective
  const handleAcceptRefinement = (refinedObjective: any) => {
    console.log('✅ Accepting refined objective:', refinedObjective);
    
    // Update the objective in the list by ID, not index
    const updatedObjectives = objectives.map((obj) => {
      if (obj.id === refinementObjective?.id) {
        return {
          ...obj,
          text: refinedObjective.text,
          fullObjective: refinedObjective,
          priorityStructure: refinedObjective.priorityStructure,
          hasChanges: true,
          source: 'user-refined',
        };
      }
      return obj;
    });
    
    setObjectives(updatedObjectives);
    
    // Save to backend
    const objectivesWithRefinement = updatedObjectives.map(obj => ({
      text: obj.text,
      isApproved: obj.isApproved,
      id: obj.id,
      fullObjective: obj.fullObjective || {},
      priorityStructure: obj.priorityStructure || obj.fullObjective?.priorityStructure || {
        coreResponsibilities: [],
        successMetrics: []
      },
      coreResponsibilities: obj.fullObjective?.coreResponsibilities || 
                           obj.fullObjective?.priorityStructure?.coreResponsibilities || [],
      successMetrics: obj.fullObjective?.successMetrics || 
                     obj.fullObjective?.priorityStructure?.successMetrics || []
    }));
    
    const formData = {
      coreObjectives: objectivesWithRefinement,
      // Step 4 should NOT manage keyTasks - that's Step 5's responsibility
      talentWorkHours: initialData?.talentWorkHours || '',
      talentWorkTimezone: initialData?.talentWorkTimezone || '',
    };
    
    const validData = roleObjectivesSchema.partial().safeParse(formData);
    if (validData.success) {
      onDataChange(validData.data);
    }
    
    // Close dialog
    setIsRefinementDialogOpen(false);
    setRefinementObjective(null);
  };

  // Handle approval toggle
  const handleApprovalToggle = async (id: number) => {
    const updatedObjectives = objectives.map(obj => 
      obj.id === id
        ? { ...obj, isApproved: !obj.isApproved }
        : obj
    );
    
    setObjectives(updatedObjectives);
    
    // Show saving indicator
    const targetObjective = updatedObjectives.find(obj => obj.id === id);
    console.log(`💾 Saving approval status for objective ${id}: ${targetObjective?.isApproved ? 'Approved' : 'Not Approved'}`);
    
    // Save the approval status to backend with full objective data
    const objectivesWithApproval = updatedObjectives.map(obj => ({
      text: obj.text,
      isApproved: obj.isApproved,
      id: obj.id,
      fullObjective: obj.fullObjective || {},
      priorityStructure: obj.fullObjective?.priorityStructure || {
        coreResponsibilities: [],
        successMetrics: []
      },
      coreResponsibilities: obj.fullObjective?.coreResponsibilities || 
                           obj.fullObjective?.priorityStructure?.coreResponsibilities || [],
      successMetrics: obj.fullObjective?.successMetrics || 
                     obj.fullObjective?.priorityStructure?.successMetrics || []
    }));
    
    const formData = {
      coreObjectives: objectivesWithApproval,
      // Step 4 should NOT manage keyTasks - that's Step 5's responsibility
      talentWorkHours: initialData?.talentWorkHours || '',
      talentWorkTimezone: initialData?.talentWorkTimezone || '',
    };
    
    const validData = roleObjectivesSchema.partial().safeParse(formData);
    if (validData.success) {
      // Log to Sentry for monitoring
      Sentry.captureMessage('[APP.EVA] Core Objective Approval Saved', {
        level: 'info',
        tags: {
          component: 'StepRoleObjectives',
          action: 'approval_saved',
          objectiveId: id.toString(),
          isApproved: targetObjective?.isApproved ? 'true' : 'false'
        },
        extra: {
          totalObjectives: updatedObjectives.length,
          approvedCount: updatedObjectives.filter(obj => obj.isApproved).length
        }
      });
      
      // Trigger save immediately
      onDataChange(validData.data);
      
      // Force save to backend if all objectives are approved
      if (updatedObjectives.every(obj => obj.isApproved)) {
        console.log('✅ All objectives approved - ensuring save to backend');
        // Add a small delay to ensure the save completes
        await new Promise(resolve => setTimeout(resolve, 200));
      }
    }
  };

  // Handle approve all objectives at once
  const handleApproveAll = async () => {
    console.log('✅ Approving all objectives...');
    
    // Set all objectives to approved
    const updatedObjectives = objectives.map(obj => ({
      ...obj,
      isApproved: true
    }));
    
    setObjectives(updatedObjectives);
    
    // Save all approvals to backend
    const objectivesWithApproval = updatedObjectives.map(obj => ({
      text: obj.text,
      isApproved: true,
      id: obj.id,
      fullObjective: obj.fullObjective || {},
      priorityStructure: obj.fullObjective?.priorityStructure || {
        coreResponsibilities: [],
        successMetrics: []
      },
      coreResponsibilities: obj.fullObjective?.coreResponsibilities || 
                           obj.fullObjective?.priorityStructure?.coreResponsibilities || [],
      successMetrics: obj.fullObjective?.successMetrics || 
                     obj.fullObjective?.priorityStructure?.successMetrics || []
    }));
    
    const formData = {
      coreObjectives: objectivesWithApproval,
      talentWorkHours: initialData?.talentWorkHours || '',
      talentWorkTimezone: initialData?.talentWorkTimezone || '',
    };
    
    const validData = roleObjectivesSchema.partial().safeParse(formData);
    if (validData.success) {
      // Log to Sentry for monitoring
      Sentry.captureMessage('[APP.EVA] All Core Objectives Approved', {
        level: 'info',
        tags: {
          component: 'StepRoleObjectives',
          action: 'approve_all',
        },
        extra: {
          totalObjectives: updatedObjectives.length,
        }
      });
      
      // Trigger save immediately
      onDataChange(validData.data);
      
      // Add a small delay to ensure the save completes
      await new Promise(resolve => setTimeout(resolve, 200));
    }
  };

  // Handle proceed to next step
  const handleProceed = () => {
    const completeData = {
      coreObjectives: objectives.map(obj => ({
        text: obj.text,
        isApproved: obj.isApproved
      })),
      // Step 4 should NOT manage keyTasks - that's Step 5's responsibility
      talentWorkHours: initialData?.talentWorkHours || '',
      talentWorkTimezone: initialData?.talentWorkTimezone || '',
    };
    onDataChange(completeData);
    onNext();
  };

  // Loading state
  if (isLoadingObjectives && objectives.length === 0) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="text-center space-y-4">
          <h2 className="text-2xl font-bold text-gray-900">Review Core Objectives</h2>
          <div className="flex items-center justify-center space-x-2">
            <Loader2 className="h-6 w-6 animate-spin" />
            <p className="text-gray-600">Loading objectives...</p>
          </div>
        </div>
        <div className="flex justify-between">
          <Button variant="outline" onClick={onBack}>
            Back
          </Button>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="text-center space-y-2">
          <h2 className="text-2xl font-bold text-gray-900">Review Core Objectives</h2>
        </div>
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription className="flex items-center justify-between">
            <span>{error}</span>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={handleRetry}
              disabled={isLoadingObjectives}
            >
              {isLoadingObjectives ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              Retry
            </Button>
          </AlertDescription>
        </Alert>
        <div className="flex justify-between">
          <Button variant="outline" onClick={onBack}>
            Back
          </Button>
        </div>
      </div>
    );
  }

  // No objectives found state
  if (objectives.length === 0) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="text-center space-y-2">
          <h2 className="text-2xl font-bold text-gray-900">Review Core Objectives</h2>
          <p className="text-gray-600">
            {analysisStatus === 'analyzing' 
              ? 'AI is generating your core objectives based on your analysis...' 
              : 'Core objectives will be generated automatically in a moment...'}
          </p>
        </div>
        
        {/* Show loading spinner if analyzing */}
        {analysisStatus === 'analyzing' && (
          <div className="flex justify-center">
            <div className="flex items-center gap-2 text-blue-600">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>Analyzing your data to create objectives...</span>
            </div>
          </div>
        )}
        
        <div className="flex justify-between">
          <Button variant="outline" onClick={onBack}>
            Back
          </Button>
          <div className="flex gap-2">
            {/* Only show manual trigger if auto-trigger hasn't happened yet */}
            {onAiAnalyze && analysisStatus !== 'analyzing' && (
              <Button 
                onClick={onAiAnalyze}
                variant="default"
                className="bg-blue-600 hover:bg-blue-700"
              >
                <Brain className="h-4 w-4 mr-2" />
                Analyze with AI
              </Button>
            )}
            {shareToken && (
              <Button variant="outline" onClick={handleRetry}>
                <RefreshCw className="h-4 w-4 mr-2" />
                Retry Loading
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Handle analysis status changes and show modal for automatic analysis
  useEffect(() => {
    if (analysisStatus === 'analyzing' && !isAnalysisModalOpen && !isInVideoContext) {
      // Automatic analysis started - show modal only if not in video context
      console.log('🤖 Auto-analysis detected, showing progress modal');
      setIsAnalysisModalOpen(true);
      setAnalysisStage('initializing');
      setAnalysisProgress(0);
      setAnalysisError(null);
      
      // Log to Sentry
      Sentry.captureMessage('[APP.EVA] Role Objectives - Modal triggered (automatic)', {
        level: 'info',
        tags: {
          component: 'StepRoleObjectives',
          action: 'modal_triggered',
          trigger_type: 'automatic'
        }
      });
    } else if (analysisStatus === 'complete' && isAnalysisModalOpen) {
      // Analysis completed
      setAnalysisStage('complete');
      setAnalysisProgress(100);
      
      // Close modal after a short delay
      setTimeout(() => {
        setIsAnalysisModalOpen(false);
        setAnalysisProgress(0);
        setAnalysisStage('initializing');
        // Trigger a refresh of objectives
        handleRetry();
      }, 1500);
    }
  }, [analysisStatus, isAnalysisModalOpen, handleRetry]);

  // Handle progress updates based on isLoading prop or analysisStatus
  useEffect(() => {
    if ((isLoading === false && analysisStatus !== 'analyzing') && isAnalysisModalOpen && analysisStage !== 'initializing') {
      // Analysis complete
      if (analysisProgress > 10) {
        setAnalysisStage('complete');
        setAnalysisProgress(100);
        
        // Close modal after a short delay
        setTimeout(() => {
          setIsAnalysisModalOpen(false);
          setAnalysisProgress(0);
          setAnalysisStage('initializing');
        }, 1500);
      }
    } else if ((isLoading === true || analysisStatus === 'analyzing') && isAnalysisModalOpen) {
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
  }, [isLoading, isAnalysisModalOpen, analysisStage, analysisProgress, analysisStatus]);

  return (
    <>
      {/* AI Analysis Progress Modal */}
      <AIAnalysisProgressModal
        isOpen={isAnalysisModalOpen}
        onClose={() => {
          setIsAnalysisModalOpen(false);
          setAnalysisError(null);
        }}
        analysisProgress={analysisProgress}
        analysisStage={analysisStage}
        analysisType="roleObjectives"
      />
      
      <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold text-gray-900">Review & Approve Objectives</h2>
        <p className="text-gray-600">
          Review each objective, make edits if needed, and approve them to proceed.
        </p>
      </div>
      
      {/* Enhanced Analysis Alert */}
      {needsEnhancedAnalysis && onAiAnalyze && (
        <Alert className="bg-amber-50 border-amber-200 text-amber-800">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription className="flex items-center justify-between">
            <span>Objectives are missing detailed responsibilities and metrics. Run enhanced analysis to generate them.</span>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={handleEnhancedAnalysis}
              disabled={isLoading}
              className="ml-4 border-amber-600 text-amber-700 hover:bg-amber-100"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <Target className="h-4 w-4 mr-2" />
              )}
              Generate Details
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* Progress indicator with save status */}
      <div className="bg-gray-50 rounded-lg p-4">
        <div className="flex items-center justify-between text-sm text-gray-600 mb-2">
          <div className="flex items-center gap-3">
            <span>Progress: {objectives.filter(obj => obj.isApproved).length} of {objectives.length} approved</span>
            {saveStatus === 'saving' && (
              <span className="flex items-center gap-1 text-blue-600">
                <Loader2 className="h-3 w-3 animate-spin" />
                Saving...
              </span>
            )}
            {saveStatus === 'saved' && (
              <span className="flex items-center gap-1 text-green-600">
                <CheckCircle className="h-3 w-3" />
                Saved
              </span>
            )}
            {saveStatus === 'error' && (
              <span className="flex items-center gap-1 text-red-600">
                <AlertCircle className="h-3 w-3" />
                Save failed
              </span>
            )}
          </div>
          <span>{allObjectivesApproved ? '🎉 Ready to proceed!' : 'Review remaining objectives'}</span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div 
            className="bg-green-600 h-2 rounded-full transition-all duration-300"
            style={{ width: `${(objectives.filter(obj => obj.isApproved).length / objectives.length) * 100}%` }}
          ></div>
        </div>
      </div>

      {/* Side-by-Side Dashboard */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Panel - Objectives List */}
        <div className="lg:col-span-1">
          <Card className="h-fit">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Target className="w-5 h-5" />
                    Core Objectives ({objectives.length})
                  </CardTitle>
                  <CardDescription className="mt-1">
                    Click an objective to review and edit
                  </CardDescription>
                </div>
                {/* Single AI Analysis Indicator for all objectives */}
                {objectives.length > 0 && objectives[0].fullObjective && (
                  <AIFieldIndicator
                    fieldName="Core Role Objectives"
                    fieldValue={objectives.map(obj => obj.text).join('\n')}
                    confidence={objectives[0].fullObjective?.confidence || 0}
                    evidence={objectives[0].aiMetadata?.sourceQuotes || []}
                    analysisPrompt={objectives[0].aiMetadata?.analysisPrompt}
                    aiModel={objectives[0].aiMetadata?.aiModel}
                    aiProvider={objectives[0].aiMetadata?.aiProvider}
                    analysisTimestamp={objectives[0].aiMetadata?.analysisTimestamp}
                    summary={objectives[0].aiMetadata?.logicSummary || 'AI analyzed the transcript with full context from all previous steps to generate SMART objectives aligned with business needs and challenges.'}
                    details={{
                      analysisPrompt: objectives[0].aiMetadata?.analysisPrompt,
                      sourceQuotes: objectives[0].aiMetadata?.sourceQuotes,
                      aiModel: objectives[0].aiMetadata?.aiModel,
                      aiProvider: objectives[0].aiMetadata?.aiProvider,
                      analysisTimestamp: objectives[0].aiMetadata?.analysisTimestamp,
                      logicSummary: objectives[0].aiMetadata?.logicSummary,
                    }}
                    shareToken={shareToken}
                  />
                )}
              </div>
              {objectives.length > 0 && import.meta.env.MODE === 'development' && (
                <Button
                  onClick={handleReAnalyze}
                  disabled={isReAnalyzing}
                  variant="outline"
                  size="sm"
                  className="mt-2 w-full"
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
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-96">
                <div className="space-y-3">
                  {objectives.map((objective, index) => (
                    <div
                      key={objective.id}
                      onClick={() => handleSelectObjective(objective.id)}
                      className={cn(
                        "p-3 border rounded-lg cursor-pointer transition-all duration-200",
                        selectedObjectiveId === objective.id
                          ? "border-blue-500 bg-blue-50"
                          : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                      )}
                    >
                      <div className="flex items-start gap-3">
                        <span className="bg-gray-100 text-gray-600 rounded-full w-6 h-6 flex items-center justify-center text-sm font-medium mt-0.5 flex-shrink-0">
                          {index + 1}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900 line-clamp-2">
                            {hideTimelineInfo(objective.text)}
                          </p>
                          <div className="flex items-center gap-2 mt-2">
                            {objective.isApproved ? (
                              <Badge className="bg-green-100 text-green-800 border-green-200">
                                <CheckCircle className="w-3 h-3 mr-1" />
                                Approved
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-gray-600">
                                <Clock className="w-3 h-3 mr-1" />
                                Pending Review
                              </Badge>
                            )}
                            {objective.hasChanges && (
                              <Badge variant="outline" className="text-orange-600 border-orange-200">
                                Modified
                              </Badge>
                            )}
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenRefinement(objective, index);
                              }}
                              className="ml-auto border-purple-200 text-purple-700 hover:bg-purple-50 hover:text-purple-800"
                              data-testid={`button-refine-objective-${index}`}
                            >
                              <Sparkles className="w-4 h-4 mr-1" />
                              Refine
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>

        {/* Right Panel - Objective Details */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  Objective Details
                </span>
                {selectedObjective && (
                  <div className="flex items-center gap-2">
                    {!selectedObjective.isEditing ? (
                      <div className="flex gap-2">
                        <Button 
                          size="sm"
                          onClick={handleYesAction}
                          className="bg-green-600 hover:bg-green-700 text-white"
                          data-testid="button-yes"
                        >
                          <Check className="w-4 h-4 mr-1" />
                          Yes
                        </Button>
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={handleNoAction}
                          className="border-red-200 text-red-700 hover:bg-red-50"
                          data-testid="button-no"
                        >
                          <X className="w-4 h-4 mr-1" />
                          No
                        </Button>
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => {
                            console.log('🔘 Adjust button clicked! Current state:', {
                              selectedObjectiveId,
                              selectedObjectiveIsEditing: selectedObjective?.isEditing,
                              selectedObjectiveExists: !!selectedObjective
                            });
                            handleStartEdit();
                          }}
                          data-testid="button-adjust"
                        >
                          Adjust
                        </Button>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={handleCancelEdit}
                        >
                          <X className="w-4 h-4 mr-1" />
                          Cancel
                        </Button>
                        <Button 
                          size="sm"
                          onClick={handleSaveEdit}
                        >
                          <Save className="w-4 h-4 mr-1" />
                          Save
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {(() => {
                console.log('🖥️ UI Render check:', {
                  hasSelectedObjective: !!selectedObjective,
                  selectedObjectiveId: selectedObjectiveId,
                  objectiveCount: objectives.length,
                  editingState: selectedObjective?.isEditing,
                  renderingEditUI: selectedObjective ? 'YES' : 'NO'
                });
                return selectedObjective;
              })() ? (
                <ScrollArea className="h-[calc(100vh-250px)]">
                  <div className="space-y-6 pr-4">

                    {/* Objective Text - Enhanced Display */}
                    <div>
                      <label className="block text-sm font-semibold text-gray-800 mb-2 flex items-center gap-2">
                        <span className="text-purple-600">🎯</span>
                        Objective Text
                      </label>
                      <div className="p-4 bg-gradient-to-r from-purple-50 to-indigo-50 rounded-lg border border-purple-200">
                        <p className="text-gray-900 font-medium leading-relaxed">{selectedObjective?.text || ''}</p>
                      </div>
                    </div>

                  {/* Changes indicator */}
                  {selectedObjective?.hasChanges && (
                    <div className="p-3 bg-orange-50 border border-orange-200 rounded-lg">
                      <div className="flex items-center gap-2 text-sm text-orange-800">
                        <span className="font-medium">Modified from original:</span>
                      </div>
                      <p className="text-sm text-orange-700 mt-1 italic">
                        "{selectedObjective?.originalText || ''}"
                      </p>
                    </div>
                  )}

                  {/* Enhanced Objective Details - Always show these sections */}
                  <div className="space-y-4 border-t pt-4">
                    <h3 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-2">
                      <Target className="w-4 h-4 text-gray-600" />
                      Objective Information
                    </h3>
                    
                    {/* Core Responsibilities Section - Always visible */}
                    <div>
                      <label className="block text-sm font-semibold text-gray-800 mb-2 flex items-center gap-2">
                        <span className="text-blue-600">📋</span>
                        Core Responsibilities
                        {selectedObjective?.isEditing && (
                          <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded">EDITING</span>
                        )}
                      </label>
                      {(() => {
                        console.log('🔄 Core Responsibilities render check:', {
                          isEditing: selectedObjective?.isEditing,
                          editingResponsibilities: editingResponsibilities.length,
                          objectiveId: selectedObjective?.id
                        });
                        return selectedObjective?.isEditing;
                      })() ? (
                        <div className="space-y-2">
                          {editingResponsibilities.map((responsibility, i) => (
                            <div key={i} className="flex items-center gap-2">
                              <Textarea
                                value={responsibility}
                                onChange={(e) => updateResponsibility(i, e.target.value)}
                                placeholder="Enter core responsibility..."
                                className="flex-1 min-h-32 resize-y"
                              />
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => removeResponsibility(i)}
                                className="text-red-600 hover:text-red-700"
                              >
                                <X className="w-4 h-4" />
                              </Button>
                            </div>
                          ))}
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={addResponsibility}
                            className="w-full"
                          >
                            <Plus className="w-4 h-4 mr-2" />
                            Add Responsibility
                          </Button>
                        </div>
                      ) : (
                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                          {(selectedObjective?.fullObjective?.priorityStructure?.coreResponsibilities?.length > 0 || 
                            selectedObjective?.fullObjective?.coreResponsibilities?.length > 0) ? (
                            <ul className="space-y-3">
                              {(selectedObjective?.fullObjective?.priorityStructure?.coreResponsibilities || 
                                selectedObjective?.fullObjective?.coreResponsibilities || []).map((responsibility: string, i: number) => (
                                <li key={i} className="text-sm text-gray-800 flex items-start gap-3">
                                  <span className="text-blue-600 font-bold mt-0.5 flex-shrink-0">•</span>
                                  <span className="flex-1 leading-relaxed">{responsibility}</span>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="text-sm text-gray-500 italic">No core responsibilities defined yet</p>
                          )}
                        </div>
                      )}
                    </div>
                    
                    {/* Success Metrics Section - Always visible */}
                    <div>
                      <label className="block text-sm font-semibold text-gray-800 mb-2 flex items-center gap-2">
                        <span className="text-green-600">📊</span>
                        Success Metrics
                        {selectedObjective?.isEditing && (
                          <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded">EDITING</span>
                        )}
                      </label>
                      {(() => {
                        console.log('🔄 Success Metrics render check:', {
                          isEditing: selectedObjective?.isEditing,
                          editingMetrics: editingMetrics.length,
                          objectiveId: selectedObjective?.id
                        });
                        return selectedObjective?.isEditing;
                      })() ? (
                        <div className="space-y-2">
                          {editingMetrics.map((metric, i) => (
                            <div key={i} className="flex items-center gap-2">
                              <Textarea
                                value={metric}
                                onChange={(e) => updateMetric(i, e.target.value)}
                                placeholder="Enter success metric..."
                                className="flex-1 min-h-32 resize-y"
                              />
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => removeMetric(i)}
                                className="text-red-600 hover:text-red-700"
                              >
                                <X className="w-4 h-4" />
                              </Button>
                            </div>
                          ))}
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={addMetric}
                            className="w-full"
                          >
                            <Plus className="w-4 h-4 mr-2" />
                            Add Success Metric
                          </Button>
                        </div>
                      ) : (
                        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                          {(selectedObjective?.fullObjective?.priorityStructure?.successMetrics?.length > 0 || 
                            selectedObjective?.fullObjective?.successMetrics?.length > 0) ? (
                            <ul className="space-y-3">
                              {(selectedObjective?.fullObjective?.priorityStructure?.successMetrics || 
                                selectedObjective?.fullObjective?.successMetrics || []).map((metric: string, i: number) => (
                                <li key={i} className="text-sm text-gray-800 flex items-start gap-3">
                                  <span className="text-green-600 font-bold mt-0.5 flex-shrink-0">•</span>
                                  <span className="flex-1 leading-relaxed">{metric}</span>
                                </li>
                              ))}
                            </ul>
                          ) : selectedObjective?.fullObjective?.metric ? (
                            // Fallback to legacy metric format
                            <p className="text-sm text-gray-800">{selectedObjective?.fullObjective?.metric || ''}</p>
                          ) : (
                            <p className="text-sm text-gray-500 italic">No success metrics defined yet</p>
                          )}
                        </div>
                      )}
                    </div>
                    
                    {/* Dependencies - Only show if they exist */}
                    {selectedObjective?.fullObjective?.dependencies && selectedObjective?.fullObjective?.dependencies.length > 0 && (
                      <div>
                        <label className="block text-sm font-semibold text-gray-800 mb-2 flex items-center gap-2">
                          <span className="text-orange-600">🔗</span>
                          Dependencies
                        </label>
                        <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                          <ul className="space-y-2">
                            {selectedObjective?.fullObjective?.dependencies?.map((dep: string, i: number) => (
                              <li key={i} className="text-sm text-gray-800 flex items-start gap-2">
                                <span className="text-orange-600 mt-0.5 flex-shrink-0">•</span>
                                <span className="leading-relaxed">{dep}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Approval Section */}
                  <div className="border-t pt-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-medium text-gray-900">Approval Status</h3>
                        <p className="text-sm text-gray-600">
                          {selectedObjective?.isApproved 
                            ? "This objective has been approved" 
                            : "Click 'Approve' once you're satisfied with this objective"
                          }
                        </p>
                      </div>
                      <Button
                        onClick={() => selectedObjective && handleApprovalToggle(selectedObjective.id)}
                        className={cn(
                          "min-w-24",
                          selectedObjective?.isApproved
                            ? "bg-green-600 hover:bg-green-700 text-white"
                            : "bg-gray-100 hover:bg-gray-200 text-gray-700"
                        )}
                      >
                        {selectedObjective?.isApproved ? (
                          <>
                            <CheckCircle className="w-4 h-4 mr-2" />
                            Approved
                          </>
                        ) : (
                          <>
                            <Clock className="w-4 h-4 mr-2" />
                            Approve
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                  </div>
                </ScrollArea>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <Target className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p>Select an objective from the left panel to review</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Recruitment Intelligence Section - Display when available */}
      {recruitmentIntelligence && (
        <div className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="w-5 h-5" />
                Recruitment Intelligence Analysis
              </CardTitle>
              <CardDescription>
                Comprehensive recruitment analysis and recommendations based on business needs
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {/* Why These Outcomes Were Suggested */}
                {recruitmentIntelligence.reasoningQuotes && recruitmentIntelligence.reasoningQuotes.length > 0 && (
                  <Collapsible defaultOpen>
                    <CollapsibleTrigger className="flex items-center gap-2 text-sm font-semibold text-gray-900 hover:text-gray-700 w-full">
                      <ChevronDown className="w-4 h-4" />
                      Why These Core Role Outcomes Were Suggested
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <div className="mt-3 bg-blue-50 border border-blue-200 rounded-lg p-4">
                        <div className="space-y-2">
                          {recruitmentIntelligence.reasoningQuotes.map((quote, i) => (
                            <div key={i} className="flex items-start gap-3">
                              <span className="text-blue-600 font-bold mt-0.5">•</span>
                              <p className="text-sm text-gray-800 italic">"{quote}"</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </CollapsibleContent>
                  </Collapsible>
                )}

                {/* Recruitment Challenges */}
                {recruitmentIntelligence.recruitmentChallenges && recruitmentIntelligence.recruitmentChallenges.length > 0 && (
                  <Collapsible defaultOpen>
                    <CollapsibleTrigger className="flex items-center gap-2 text-sm font-semibold text-gray-900 hover:text-gray-700 w-full">
                      <ChevronDown className="w-4 h-4" />
                      Recruitment Challenges
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <div className="mt-3 bg-orange-50 border border-orange-200 rounded-lg p-4">
                        <div className="space-y-3">
                          {recruitmentIntelligence.recruitmentChallenges.map((challenge, i) => (
                            <div key={i}>
                              <div className="font-semibold text-sm text-gray-900">
                                {challenge.challenge}
                              </div>
                              <p className="text-sm text-gray-700 mt-1">
                                {challenge.description}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </CollapsibleContent>
                  </Collapsible>
                )}

                {/* Split Recommendation */}
                {recruitmentIntelligence.splitRecommendation && (
                  <Collapsible defaultOpen>
                    <CollapsibleTrigger className="flex items-center gap-2 text-sm font-semibold text-gray-900 hover:text-gray-700 w-full">
                      <ChevronDown className="w-4 h-4" />
                      Should This Be Split Into Separate Roles?
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <div className="mt-3 bg-purple-50 border border-purple-200 rounded-lg p-4">
                        <p className="text-sm text-gray-800 whitespace-pre-wrap">
                          {recruitmentIntelligence.splitRecommendation}
                        </p>
                      </div>
                    </CollapsibleContent>
                  </Collapsible>
                )}

                {/* Ideal Candidate Profile */}
                {recruitmentIntelligence.candidateProfile && (
                  <Collapsible defaultOpen>
                    <CollapsibleTrigger className="flex items-center gap-2 text-sm font-semibold text-gray-900 hover:text-gray-700 w-full">
                      <ChevronDown className="w-4 h-4" />
                      Ideal Candidate Profile
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <div className="mt-3 space-y-4">
                        {/* Must-Haves */}
                        {recruitmentIntelligence.candidateProfile.mustHaves && recruitmentIntelligence.candidateProfile.mustHaves.length > 0 && (
                          <div>
                            <div className="text-sm font-semibold text-gray-900 mb-2">Must-Haves:</div>
                            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                              <ul className="space-y-2">
                                {recruitmentIntelligence.candidateProfile.mustHaves.map((item, i) => (
                                  <li key={i} className="flex items-start gap-2 text-sm text-gray-800">
                                    <span className="text-green-600 font-bold mt-0.5">✓</span>
                                    <span>{item}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        )}

                        {/* Nice-to-Haves */}
                        {recruitmentIntelligence.candidateProfile.niceToHaves && recruitmentIntelligence.candidateProfile.niceToHaves.length > 0 && (
                          <div>
                            <div className="text-sm font-semibold text-gray-900 mb-2">Nice-to-Haves:</div>
                            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                              <ul className="space-y-2">
                                {recruitmentIntelligence.candidateProfile.niceToHaves.map((item, i) => (
                                  <li key={i} className="flex items-start gap-2 text-sm text-gray-700">
                                    <span className="text-gray-500 font-bold mt-0.5">+</span>
                                    <span>{item}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        )}
                      </div>
                    </CollapsibleContent>
                  </Collapsible>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex justify-between items-center pt-6 border-t">
        <Button variant="outline" onClick={onBack}>
          Back to Previous Step
        </Button>
        
        <div className="flex items-center gap-4">
          {/* Approve All button - only show when not all objectives are approved */}
          {!allObjectivesApproved && objectives.length > 0 && (
            <Button
              onClick={handleApproveAll}
              variant="outline"
              className="bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-300"
            >
              <CheckSquare className="w-4 h-4 mr-2" />
              Approve All
            </Button>
          )}
          
          <div className="text-sm text-gray-600">
            {allObjectivesApproved 
              ? "All objectives approved - ready to continue" 
              : `${objectives.filter(obj => obj.isApproved).length}/${objectives.length} objectives approved`
            }
          </div>
          <Button
            onClick={handleProceed}
            disabled={!allObjectivesApproved || isLoading}
            className={cn(
              "min-w-32",
              allObjectivesApproved 
                ? "bg-green-600 hover:bg-green-700" 
                : "bg-gray-300 cursor-not-allowed"
            )}
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                Continue to Next Step
                <CheckSquare className="w-4 h-4 ml-2" />
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
    
    {/* Version Comparison Modal */}
    {showVersionComparison && alternativeObjectives.length > 0 && (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-lg max-w-6xl w-full max-h-[90vh] overflow-hidden">
          <div className="p-6 border-b">
            <h2 className="text-2xl font-bold text-gray-900">Compare Objective Versions</h2>
            <p className="text-gray-600 mt-1">Select your preferred version for each objective</p>
          </div>
          
          <ScrollArea className="max-h-[60vh] p-6">
            <div className="space-y-6">
              {objectives.map((objective, index) => {
                const altObjective = alternativeObjectives[index];
                if (!altObjective) return null;
                
                return (
                  <div key={objective.id} className="border rounded-lg p-4">
                    <div className="mb-4">
                      <span className="bg-gray-100 text-gray-700 px-2 py-1 rounded text-sm font-medium">
                        Objective {index + 1}
                      </span>
                    </div>
                    
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {/* Current Version */}
                      <div 
                        className={cn(
                          "border rounded-lg p-4 cursor-pointer transition-all",
                          selectedVersions[objective.id] === 'current' 
                            ? "border-blue-500 bg-blue-50" 
                            : "border-gray-200 hover:border-gray-300"
                        )}
                        onClick={() => handleVersionSelect(objective.id, 'current')}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <Badge variant="outline" className="text-gray-600">Current</Badge>
                          {selectedVersions[objective.id] === 'current' && (
                            <Check className="h-5 w-5 text-blue-600" />
                          )}
                        </div>
                        <p className="text-sm font-medium text-gray-900 mb-2">{hideTimelineInfo(objective.text)}</p>
                        {objective.fullObjective?.priorityStructure && (
                          <div className="space-y-3">
                            <div>
                              <p className="text-xs font-semibold text-gray-700 mb-1">📋 Core Responsibilities:</p>
                              <ul className="text-xs text-gray-600 space-y-1">
                                {objective.fullObjective.priorityStructure.coreResponsibilities?.slice(0, 6).map((resp: string, idx: number) => (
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
                                {objective.fullObjective.priorityStructure.successMetrics?.slice(0, 6).map((metric: string, idx: number) => (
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
                        className={cn(
                          "border rounded-lg p-4 cursor-pointer transition-all",
                          selectedVersions[objective.id] === 'alternative' 
                            ? "border-green-500 bg-green-50" 
                            : "border-gray-200 hover:border-gray-300"
                        )}
                        onClick={() => handleVersionSelect(objective.id, 'alternative')}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <Badge className="bg-green-100 text-green-800 border-green-200">Improved</Badge>
                          {selectedVersions[objective.id] === 'alternative' && (
                            <Check className="h-5 w-5 text-green-600" />
                          )}
                        </div>
                        <p className="text-sm font-medium text-gray-900 mb-2">{altObjective.text}</p>
                        {altObjective.priorityStructure && (
                          <div className="space-y-3">
                            <div>
                              <p className="text-xs font-semibold text-gray-700 mb-1">📋 Improved Core Responsibilities:</p>
                              <ul className="text-xs text-gray-600 space-y-1">
                                {altObjective.priorityStructure.coreResponsibilities?.slice(0, 6).map((resp: string, idx: number) => (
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
                                {altObjective.priorityStructure.successMetrics?.slice(0, 6).map((metric: string, idx: number) => (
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
          </ScrollArea>
          
          <div className="p-6 border-t flex justify-end gap-3">
            <Button
              variant="outline"
              onClick={() => {
                setShowVersionComparison(false);
                setAlternativeObjectives([]);
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleApplyVersions}
              className="bg-blue-600 hover:bg-blue-700"
            >
              Apply Selected Versions
            </Button>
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
        meetingId={meetingId}
        onAcceptRefinement={handleAcceptRefinement}
      />
    )}
    </>
  );
}
