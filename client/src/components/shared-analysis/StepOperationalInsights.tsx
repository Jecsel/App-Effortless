// Step 3: Operational Insights component for 6-step shared analysis workflow
import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Slider } from '@/components/ui/slider';
import { Loader2, Sparkles, Plus, X, Target, Clock, Users, TrendingUp, Settings, TrendingDown, Activity, Workflow, Package, AlertCircle, Gauge, Wrench } from 'lucide-react';
import { FormFieldWithAI, OperationalAnalysisField } from '@/components/ui/form-field-with-ai';
import { AIFieldIndicator } from '@/components/ui/ai-field-indicator';
import { FieldConfidenceIndicator } from '@/components/ui/field-confidence-indicator';
import { operationalInsightsSchema, OperationalInsights } from '../../../../shared/types/sharedAnalysisWorkflow';
import { 
  isStandardizedFormat, 
  getFieldValue, 
  getFieldConfidence, 
  getFieldSource,
  getFieldTooltip,
  getConfidenceColorClass,
  formatConfidence
} from '@/lib/standardizedFieldUtils';
import { useQuery } from '@tanstack/react-query';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { TeamStructureSection } from './TeamStructureSection';
import { BusyImpactSection } from './BusyImpactSection';
import { TeamStructure, BusyImpactAnalysis } from '../../../../shared/types/operationalAnalysis';
import { trackStepLoad } from '@/utils/fieldAnalysisTracking';
import { AIAnalysisProgressModal } from './AIAnalysisProgressModal';
import * as Sentry from '@sentry/react';

interface StepOperationalInsightsProps {
  shareToken: string;
  meetingId?: number;
  initialData?: Partial<OperationalInsights>;
  standardizedData?: any;
  onDataChange: (data: Partial<OperationalInsights>) => void;
  onNext: () => void;
  onBack: () => void;
  onAiAnalyze?: () => void;
  isLoading?: boolean;
  aiSuggestions?: Partial<OperationalInsights>;
}

export function StepOperationalInsights({
  shareToken,
  meetingId,
  initialData,
  standardizedData,
  onDataChange,
  onNext,
  onBack,
  onAiAnalyze,
  isLoading = false,
  aiSuggestions
}: StepOperationalInsightsProps) {
  // Modal state management
  const [isAnalysisModalOpen, setIsAnalysisModalOpen] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [analysisStage, setAnalysisStage] = useState<'initializing' | 'analyzing' | 'extracting' | 'finalizing' | 'complete'>('initializing');
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [hasAutoTriggered, setHasAutoTriggered] = useState(false);
  
  // Enhanced modal state for intelligent re-analysis
  const [isReanalysisModalOpen, setIsReanalysisModalOpen] = useState(false);
  const [reanalysisStage, setReanalysisStage] = useState<'initializing' | 'analyzing' | 'extracting' | 'finalizing' | 'complete'>('initializing');
  const [reanalysisProgress, setReanalysisProgress] = useState(0);
  const [fieldsSnapshot, setFieldsSnapshot] = useState<any>(null);
  const [hasFieldsChanged, setHasFieldsChanged] = useState(false);
  // Fetch sales analysis data if meetingId is available
  const { data: salesAnalysisData, isLoading: isLoadingSalesAnalysis, error: salesAnalysisError } = useQuery<any>({
    queryKey: [`/api/sales-analysis/meetings/${meetingId}/sales-analysis`],
    enabled: !!meetingId,
    staleTime: 60000, // 1 minute
  });

  // Debug logging
  useEffect(() => {
    console.log('🔍 StepOperationalInsights - Sales Analysis Data:', {
      meetingId,
      salesAnalysisData,
      isLoadingSalesAnalysis,
      salesAnalysisError,
      challenges: salesAnalysisData?.currentChallenges?.challenges,
      challengesCount: salesAnalysisData?.currentChallenges?.challenges?.length
    });
  }, [meetingId, salesAnalysisData, isLoadingSalesAnalysis, salesAnalysisError]);

  // Track loading state to prevent premature autosave
  const [isLoadingData, setIsLoadingData] = useState(true);
  
  // Debug component lifecycle
  useEffect(() => {
    console.log('🔍 StepOperationalInsights component mounted:', {
      shareToken,
      isLoadingData,
      initialCurrentChallenges: currentChallenges
    });
  }, []);
  
  // Track manually removed challenges to prevent re-adding them
  const [removedChallenges, setRemovedChallenges] = useState<Set<string>>(() => {
    // Initialize from saved data if available
    if (initialData?.removedChallenges && Array.isArray(initialData.removedChallenges)) {
      return new Set(initialData.removedChallenges);
    }
    return new Set();
  });
  
  // Handle backward compatibility for currentChallenges
  const [currentChallenges, setCurrentChallenges] = useState<string[]>(() => {
    if (Array.isArray(initialData?.currentChallenges)) {
      // Filter for user-added challenges only (not AI-generated from sales analysis)
      return initialData.currentChallenges
        .filter((item: any) => {
          const source = typeof item === 'object' ? item.source : 'user';
          return source === 'user' || source === 'inferred';
        })
        .map((item: any) => 
          typeof item === 'string' ? item : item.challenge || ''
        );
    }
    return [];
  });
  
  // Handle backward compatibility for goals12Months
  const [goals12Months, setGoals12Months] = useState<string[]>(() => {
    if (initialData?.goals12Months) {
      if (Array.isArray(initialData.goals12Months)) {
        return initialData.goals12Months;
      } else if (typeof initialData.goals12Months === 'object' && initialData.goals12Months.transcriptGoals) {
        return initialData.goals12Months.transcriptGoals;
      }
    }
    return [];
  });
  
  // New operational fields state management
  const [currentTools, setCurrentTools] = useState<string[]>(initialData?.currentTools || []);
  const [processImprovements, setProcessImprovements] = useState<string[]>(initialData?.processImprovements || []);
  const [efficiencyMetrics, setEfficiencyMetrics] = useState<string[]>(initialData?.efficiencyMetrics || []);
  const [workflowOptimization, setWorkflowOptimization] = useState<string[]>(initialData?.workflowOptimization || []);
  const [technologyGaps, setTechnologyGaps] = useState<string[]>(initialData?.technologyGaps || []);
  const [resourceConstraints, setResourceConstraints] = useState<string[]>(initialData?.resourceConstraints || []);
  const [performanceBottlenecks, setPerformanceBottlenecks] = useState<string[]>(initialData?.performanceBottlenecks || []);
  const [timeAllocation, setTimeAllocation] = useState({
    adminWork: initialData?.timeAllocation?.adminWork || 25,
    clientWork: initialData?.timeAllocation?.clientWork || 50,
    businessDevelopment: initialData?.timeAllocation?.businessDevelopment || 15,
    other: initialData?.timeAllocation?.other || 10,
  });
  const [teamStructure, setTeamStructure] = useState({
    totalEmployees: initialData?.teamStructure?.totalEmployees || 1,
    roles: initialData?.teamStructure?.roles || [],
    others: initialData?.teamStructure?.others || '',
  });
  const [busyImpact, setBusyImpact] = useState({
    quoteResponseTimes: typeof initialData?.busyImpact?.quoteResponseTimes === 'string' 
      ? initialData.busyImpact.quoteResponseTimes 
      : initialData?.busyImpact?.quoteResponseTimes?.current || '',
    jobUpdateFrequency: typeof initialData?.busyImpact?.jobUpdateFrequency === 'string'
      ? initialData.busyImpact.jobUpdateFrequency
      : initialData?.busyImpact?.jobUpdateFrequency?.current || '',
    customerCommunication: typeof initialData?.busyImpact?.customerCommunication === 'string'
      ? initialData.busyImpact.customerCommunication
      : initialData?.busyImpact?.customerCommunication?.current || '',
  });

  const form = useForm<OperationalInsights>({
    resolver: zodResolver(operationalInsightsSchema),
    defaultValues: {
      currentChallenges: [],
      busyImpact: {},
      timeAllocation: {},
      teamStructure: {},
      goals12Months: {},
    },
  });

  // Watch for form changes and auto-save - only after data is loaded
  useEffect(() => {
    console.log('🔍 Autosave effect triggered:', {
      isLoadingData,
      currentChallenges,
      challengesCount: currentChallenges.length
    });
    
    if (!isLoadingData) {
      const formData = {
        currentChallenges: currentChallenges.map(challenge => ({ challenge, source: 'inferred' as const })),
        busyImpact: {
          quoteResponseTimes: busyImpact.quoteResponseTimes ? { current: busyImpact.quoteResponseTimes } : {},
          jobUpdateFrequency: busyImpact.jobUpdateFrequency ? { current: busyImpact.jobUpdateFrequency } : {},
          customerCommunication: busyImpact.customerCommunication ? { current: busyImpact.customerCommunication } : {},
        },
        timeAllocation,
        teamStructure,
        goals12Months: { transcriptGoals: goals12Months },
        removedChallenges: Array.from(removedChallenges), // Save removed challenges
        currentTools,
        processImprovements,
        efficiencyMetrics,
        workflowOptimization,
        technologyGaps,
        resourceConstraints,
        performanceBottlenecks,
      };
      
      console.log('🔍 AUTOSAVING with data:', {
        currentChallenges,
        formDataChallenges: formData.currentChallenges,
        removedChallenges: Array.from(removedChallenges)
      });
      onDataChange(formData);
    } else {
      console.log('🔍 Skipping autosave - still loading data');
    }
  }, [currentChallenges, busyImpact, timeAllocation, teamStructure, goals12Months, removedChallenges, currentTools, processImprovements, efficiencyMetrics, workflowOptimization, technologyGaps, resourceConstraints, performanceBottlenecks, onDataChange, isLoadingData]);

  // Take snapshot of fields when component loads for change detection
  useEffect(() => {
    if (!fieldsSnapshot && shareToken) {
      // Create initial snapshot of all relevant fields from previous steps
      const createFieldsSnapshot = async () => {
        try {
          const step1Data = await apiRequest(`/api/shared-workflow/${shareToken}/step/1/data`, { method: 'GET' });
          const step2Data = await apiRequest(`/api/shared-workflow/${shareToken}/step/2/data`, { method: 'GET' });
          
          const snapshot = {
            step1: {
              fullName: step1Data.stepData?.fullName || '',
              email: step1Data.stepData?.email || '',
              passions: step1Data.stepData?.passions || '',
              personality: step1Data.stepData?.personality || '',
              techComfortLevel: step1Data.stepData?.techComfortLevel || '',
              freeTimeActivities: step1Data.stepData?.freeTimeActivities || ''
            },
            step2: {
              businessDescription: step2Data.stepData?.businessDescription || '',
              industryType: step2Data.stepData?.industryType || '',
              businessRunningLength: step2Data.stepData?.businessRunningLength || '',
              businessWebsite: step2Data.stepData?.businessWebsite || '',
              clientTypes: step2Data.stepData?.clientTypes || []
            },
            timestamp: new Date().toISOString()
          };
          
          setFieldsSnapshot(snapshot);
          console.log('📊 [APP.EVA] Fields snapshot created for change detection:', snapshot);
        } catch (error) {
          console.error('Failed to create fields snapshot:', error);
        }
      };
      
      createFieldsSnapshot();
    }
  }, [shareToken, fieldsSnapshot]);
  
  // Intelligent change detection for re-analysis
  const checkForFieldChanges = async () => {
    if (!fieldsSnapshot || !shareToken) return false;
    
    try {
      const step1Data = await apiRequest(`/api/shared-workflow/${shareToken}/step/1/data`, { method: 'GET' });
      const step2Data = await apiRequest(`/api/shared-workflow/${shareToken}/step/2/data`, { method: 'GET' });
      
      const currentFields = {
        step1: {
          fullName: step1Data.stepData?.fullName || '',
          email: step1Data.stepData?.email || '',
          passions: step1Data.stepData?.passions || '',
          personality: step1Data.stepData?.personality || '',
          techComfortLevel: step1Data.stepData?.techComfortLevel || '',
          freeTimeActivities: step1Data.stepData?.freeTimeActivities || ''
        },
        step2: {
          businessDescription: step2Data.stepData?.businessDescription || '',
          industryType: step2Data.stepData?.industryType || '',
          businessRunningLength: step2Data.stepData?.businessRunningLength || '',
          businessWebsite: step2Data.stepData?.businessWebsite || '',
          clientTypes: step2Data.stepData?.clientTypes || []
        }
      };
      
      // Check for meaningful changes (not just whitespace or case differences)
      const hasChanges = 
        JSON.stringify(currentFields.step1).toLowerCase().trim() !== JSON.stringify(fieldsSnapshot.step1).toLowerCase().trim() ||
        JSON.stringify(currentFields.step2).toLowerCase().trim() !== JSON.stringify(fieldsSnapshot.step2).toLowerCase().trim();
      
      console.log('📊 [APP.EVA] Field change detection:', {
        hasChanges,
        currentFields: JSON.stringify(currentFields, null, 2),
        snapshot: JSON.stringify(fieldsSnapshot, null, 2)
      });
      
      return hasChanges;
    } catch (error) {
      console.error('Error checking field changes:', error);
      return false;
    }
  };
  
  // Enhanced re-analysis modal with 2.5 second duration
  const triggerReanalysisModal = async () => {
    setIsReanalysisModalOpen(true);
    setReanalysisStage('initializing');
    setReanalysisProgress(0);
    
    console.log('📊 [APP.EVA] Re-analysis modal triggered - checking for field changes');
    
    // Check for field changes in the background
    const hasChanges = await checkForFieldChanges();
    setHasFieldsChanged(hasChanges);
    
    // Simulate progress over exactly 2.5 seconds
    const totalDuration = 2500; // 2.5 seconds
    const updateInterval = 50; // Update every 50ms
    const totalUpdates = totalDuration / updateInterval;
    let currentUpdate = 0;
    
    const progressInterval = setInterval(() => {
      currentUpdate++;
      const progress = (currentUpdate / totalUpdates) * 100;
      setReanalysisProgress(Math.min(progress, 100));
      
      // Update stage based on progress
      if (progress > 75) {
        setReanalysisStage('finalizing');
      } else if (progress > 50) {
        setReanalysisStage('extracting');
      } else if (progress > 25) {
        setReanalysisStage('analyzing');
      }
      
      // Complete after 2.5 seconds
      if (currentUpdate >= totalUpdates) {
        clearInterval(progressInterval);
        setReanalysisStage('complete');
        setReanalysisProgress(100);
        
        // Close modal and trigger re-analysis if needed
        setTimeout(() => {
          setIsReanalysisModalOpen(false);
          
          if (hasChanges && onAiAnalyze) {
            console.log('📊 [APP.EVA] Field changes detected - triggering AI re-analysis');
            // Update fields snapshot after re-analysis
            setTimeout(async () => {
              const newSnapshot = await checkForFieldChanges();
              if (fieldsSnapshot) {
                setFieldsSnapshot({
                  ...fieldsSnapshot,
                  timestamp: new Date().toISOString()
                });
              }
            }, 1000);
            
            // Trigger actual AI analysis
            onAiAnalyze();
          } else {
            console.log('📊 [APP.EVA] No significant field changes detected - using cached analysis');
          }
          
          // Reset modal state
          setReanalysisProgress(0);
          setReanalysisStage('initializing');
        }, 500);
      }
    }, updateInterval);
  };

  // Load saved user challenges from database when component mounts
  useEffect(() => {
    const loadSavedChallenges = async () => {
      try {
        const stepData = await apiRequest(`/api/shared-workflow/${shareToken}/step/3/data`, {
          method: 'GET'
        });
        const savedChallenges = stepData.stepData?.currentChallenges || [];
          
          console.log('🔍 Loading saved challenges from database:', savedChallenges);
          console.log('🔍 Initial data from parent:', initialData?.currentChallenges);
          
          // Extract ALL challenges (both user and AI-generated) that aren't from sales analysis
          const userChallenges = savedChallenges
            .filter((item: any) => {
              if (typeof item === 'string') return true; // Legacy string format
              if (typeof item === 'object' && item.challenge) {
                const source = item.source;
                // Include user, inferred, and any non-sales analysis challenges
                return source === 'user' || source === 'inferred' || !source;
              }
              return false;
            })
            .map((item: any) => {
              const challenge = typeof item === 'string' ? item : item.challenge || '';
              console.log('🔍 Processing saved challenge:', { 
                item, 
                challenge, 
                source: typeof item === 'object' ? item.source : 'string-format' 
              });
              return challenge;
            })
            .filter((c: string) => c && c.trim() !== '');
          
          console.log('🔍 Filtered user challenges for display:', userChallenges);
          
          // Only set challenges if we actually have saved data, 
          // otherwise keep the initialData from parent
          if (userChallenges.length > 0 || savedChallenges.length > 0) {
            // Remove duplicates from saved challenges
            const filteredChallenges = userChallenges.filter((c: string) => c && c.trim() !== '');
            const uniqueChallenges = Array.from(new Set(filteredChallenges)) as string[];
            setCurrentChallenges(uniqueChallenges);
          } else if (Array.isArray(initialData?.currentChallenges)) {
            // Fallback to initialData if no saved challenges
            const initialChallenges = initialData.currentChallenges
              .filter((item: any) => typeof item === 'string' ? item : item.challenge)
              .map((item: any) => typeof item === 'string' ? item : item.challenge || '')
              .filter(c => c && c.trim() !== '');
            // Remove duplicates from initial data
            const uniqueInitialChallenges = Array.from(new Set(initialChallenges));
            setCurrentChallenges(uniqueInitialChallenges);
          }
          
          // Load removed challenges
          if (stepData.stepData?.removedChallenges && Array.isArray(stepData.stepData.removedChallenges)) {
            console.log('🔍 Loading removed challenges from database:', stepData.stepData.removedChallenges);
            setRemovedChallenges(new Set(stepData.stepData.removedChallenges));
          }
          
          // Load AI metadata for field indicators
          if (stepData.aiMetadata) {
            console.log('🔍 Loading AI metadata:', stepData.aiMetadata);
            setAiMetadata(stepData.aiMetadata);
          }
          
          // Load new operational fields from database
          if (stepData.stepData?.currentTools && Array.isArray(stepData.stepData.currentTools)) {
            setCurrentTools(stepData.stepData.currentTools);
          }
          if (stepData.stepData?.processImprovements && Array.isArray(stepData.stepData.processImprovements)) {
            setProcessImprovements(stepData.stepData.processImprovements);
          }
          if (stepData.stepData?.efficiencyMetrics && Array.isArray(stepData.stepData.efficiencyMetrics)) {
            setEfficiencyMetrics(stepData.stepData.efficiencyMetrics);
          }
          if (stepData.stepData?.workflowOptimization && Array.isArray(stepData.stepData.workflowOptimization)) {
            setWorkflowOptimization(stepData.stepData.workflowOptimization);
          }
          if (stepData.stepData?.technologyGaps && Array.isArray(stepData.stepData.technologyGaps)) {
            setTechnologyGaps(stepData.stepData.technologyGaps);
          }
          if (stepData.stepData?.resourceConstraints && Array.isArray(stepData.stepData.resourceConstraints)) {
            setResourceConstraints(stepData.stepData.resourceConstraints);
          }
          if (stepData.stepData?.performanceBottlenecks && Array.isArray(stepData.stepData.performanceBottlenecks)) {
            setPerformanceBottlenecks(stepData.stepData.performanceBottlenecks);
          }
          
          // Also load saved goals - critical functionality for transcript-based goals
          console.log('🔍 Step data received:', stepData);
          console.log('🔍 Goals from step data:', stepData.stepData?.goals12Months);
          
          if (stepData.stepData?.goals12Months?.transcriptGoals && Array.isArray(stepData.stepData.goals12Months.transcriptGoals)) {
            console.log('✅ Loading saved transcript goals from database:', stepData.stepData.goals12Months.transcriptGoals);
            setGoals12Months(stepData.stepData.goals12Months.transcriptGoals);
            // Mark that we have loaded goals from database to prevent overrides
            setOperationalAnalysis({ 
              hasLoadedFromDatabase: true,
              goals12Months: stepData.stepData.goals12Months,
              confidence: 0.85
            });
            console.log('✅ Goals state updated with transcript goals:', stepData.stepData.goals12Months.transcriptGoals);
          } else if (Array.isArray(stepData.stepData?.goals12Months)) {
            // Handle legacy array format
            console.log('🔍 Loading goals from legacy array format:', stepData.stepData.goals12Months);
            setGoals12Months(stepData.stepData.goals12Months);
            setOperationalAnalysis({ hasLoadedFromDatabase: true });
          } else if (Array.isArray(initialData?.goals12Months)) {
            // Fallback to initialData for goals
            console.log('🔍 Loading goals from initialData:', initialData.goals12Months);
            setGoals12Months(initialData.goals12Months);
            setOperationalAnalysis({ hasLoadedFromDatabase: true });
          } else {
            console.log('❌ No saved goals found - will fetch AI suggestions');
            setOperationalAnalysis({ hasLoadedFromDatabase: false });
          }
          
          // Track field analysis for Sentry
          const trackingData = {
            currentChallenges: currentChallenges,
            goals12Months: goals12Months,
            teamStructure: teamStructure,
            busyImpact: busyImpact
          };
          trackStepLoad(3, shareToken, trackingData, {}, {
            meetingId,
            hasTranscript: !!salesAnalysisData
          });
      } catch (error) {
        console.log('Could not load saved challenges:', error);
        
        // Track even when no data is found to catch missing fields
        trackStepLoad(3, shareToken, {}, {}, {
          meetingId,
          hasTranscript: !!salesAnalysisData
        });
        // On error, fallback to initialData
        if (Array.isArray(initialData?.currentChallenges)) {
          const initialChallenges = initialData.currentChallenges
            .filter((item: any) => typeof item === 'string' ? item : item.challenge)
            .map((item: any) => typeof item === 'string' ? item : item.challenge || '');
          setCurrentChallenges(initialChallenges);
        }
      } finally {
        // Mark loading as complete
        setIsLoadingData(false);
      }
    };

    // Add a small delay to ensure the component is fully mounted
    const timer = setTimeout(loadSavedChallenges, 100);
    return () => clearTimeout(timer);
  }, [shareToken, initialData]);

  // Apply AI suggestions when available - force apply if user clicked AI Analyze
  useEffect(() => {
    console.log('🔍 AI suggestions effect triggered:', {
      hasAiSuggestions: !!aiSuggestions,
      hasLoadedFromDatabase: operationalAnalysis?.hasLoadedFromDatabase,
      currentGoalsCount: goals12Months.length,
      operationalAnalysis
    });
    
    // Always apply AI suggestions when they're provided (user clicked AI Analyze)
    if (aiSuggestions) {
      if (aiSuggestions.currentChallenges) {
        const challengeStrings = Array.isArray(aiSuggestions.currentChallenges) 
          ? aiSuggestions.currentChallenges.map((item: any) => 
              typeof item === 'string' ? item : item.challenge || ''
            )
          : [];
        // Replace existing challenges with AI suggestions when user clicks AI Analyze
        const filteredChallenges = challengeStrings.filter(c => c && c.trim() !== '' && !removedChallenges.has(c));
        const uniqueChallenges = Array.from(new Set(filteredChallenges));
        if (uniqueChallenges.length > 0) {
          console.log('🔍 Applying AI challenge suggestions:', uniqueChallenges);
          setCurrentChallenges(uniqueChallenges);
        }
      }
      if (aiSuggestions.goals12Months) {
        // Apply AI goal suggestions when provided (user clicked AI Analyze)
        console.log('🔍 Applying AI goal suggestions');
        if (Array.isArray(aiSuggestions.goals12Months)) {
          setGoals12Months(aiSuggestions.goals12Months);
        } else if (typeof aiSuggestions.goals12Months === 'object' && aiSuggestions.goals12Months.transcriptGoals) {
          setGoals12Months(aiSuggestions.goals12Months.transcriptGoals);
        }
      }
      if (aiSuggestions.busyImpact) {
        const busyImpactUpdate = {
          quoteResponseTimes: typeof aiSuggestions.busyImpact.quoteResponseTimes === 'string' 
            ? aiSuggestions.busyImpact.quoteResponseTimes 
            : aiSuggestions.busyImpact.quoteResponseTimes?.current || '',
          jobUpdateFrequency: typeof aiSuggestions.busyImpact.jobUpdateFrequency === 'string'
            ? aiSuggestions.busyImpact.jobUpdateFrequency
            : aiSuggestions.busyImpact.jobUpdateFrequency?.current || '',
          customerCommunication: typeof aiSuggestions.busyImpact.customerCommunication === 'string'
            ? aiSuggestions.busyImpact.customerCommunication
            : aiSuggestions.busyImpact.customerCommunication?.current || '',
        };
        setBusyImpact(prev => ({ ...prev, ...busyImpactUpdate }));
      }
      if (aiSuggestions.timeAllocation) {
        setTimeAllocation(prev => ({ ...prev, ...aiSuggestions.timeAllocation }));
      }
      // Apply AI suggestions for new operational fields
      if (aiSuggestions.currentTools && Array.isArray(aiSuggestions.currentTools)) {
        setCurrentTools(aiSuggestions.currentTools);
      }
      if (aiSuggestions.processImprovements && Array.isArray(aiSuggestions.processImprovements)) {
        setProcessImprovements(aiSuggestions.processImprovements);
      }
      if (aiSuggestions.efficiencyMetrics && Array.isArray(aiSuggestions.efficiencyMetrics)) {
        setEfficiencyMetrics(aiSuggestions.efficiencyMetrics);
      }
      if (aiSuggestions.workflowOptimization && Array.isArray(aiSuggestions.workflowOptimization)) {
        setWorkflowOptimization(aiSuggestions.workflowOptimization);
      }
      if (aiSuggestions.technologyGaps && Array.isArray(aiSuggestions.technologyGaps)) {
        setTechnologyGaps(aiSuggestions.technologyGaps);
      }
      if (aiSuggestions.resourceConstraints && Array.isArray(aiSuggestions.resourceConstraints)) {
        setResourceConstraints(aiSuggestions.resourceConstraints);
      }
      if (aiSuggestions.performanceBottlenecks && Array.isArray(aiSuggestions.performanceBottlenecks)) {
        setPerformanceBottlenecks(aiSuggestions.performanceBottlenecks);
      }
      if (aiSuggestions?.teamStructure) {
        const teamData = aiSuggestions.teamStructure;
        setTeamStructure(prev => ({ 
          ...prev, 
          totalEmployees: teamData?.totalEmployees || prev.totalEmployees,
          roles: teamData?.roles || prev.roles,
          others: teamData?.others || ''
        }));
      }
    }
  }, [aiSuggestions, goals12Months]);

  // Auto-population with operational insights analysis
  const [operationalAnalysis, setOperationalAnalysis] = useState<any>(null);
  const [industryGoalSuggestions, setIndustryGoalSuggestions] = useState<string[]>([]);
  
  // AI metadata for field indicators
  const [aiMetadata, setAiMetadata] = useState<any>(null);
  
  // Local AI suggestions state (can be different from props)
  const [localAiSuggestions, setLocalAiSuggestions] = useState<Partial<OperationalInsights> | null>(null);

  useEffect(() => {
    if (meetingId && !operationalAnalysis?.hasLoadedFromDatabase && goals12Months.length === 0) {
      // Only fetch operational insights if we don't already have saved goals
      console.log('🔍 Fetching operational insights (no saved goals found)');
      fetchOperationalInsights();
    } else if (operationalAnalysis?.hasLoadedFromDatabase || goals12Months.length > 0) {
      console.log('🔍 Skipping operational insights fetch - database data loaded or saved goals exist');
    }
  }, [meetingId, goals12Months, operationalAnalysis]);
  
  // Auto-trigger AI analysis when required fields are empty
  useEffect(() => {
    console.log('🔍 Step 3 Auto-trigger useEffect called:', {
      meetingId: !!meetingId,
      hasAutoTriggered,
      isLoading,
      isLoadingData,
      hasOnAiAnalyze: !!onAiAnalyze,
      currentChallenges: currentChallenges,
      currentChallengesLength: currentChallenges.length,
      goals12Months: goals12Months,
      goals12MonthsLength: goals12Months.length,
      allConditionsMet: !!meetingId && !hasAutoTriggered && !isLoading && !isLoadingData && !!onAiAnalyze,
      isEmpty: currentChallenges.length === 0 && goals12Months.length === 0
    });
    
    // Only auto-trigger once per session when meetingId exists and the field hasn't been analyzed
    if (meetingId && !hasAutoTriggered && !isLoading && !isLoadingData && onAiAnalyze) {
      // Check if required fields are empty
      const isEmpty = currentChallenges.length === 0 && 
                     goals12Months.length === 0;
      
      console.log('🔍 Step 3 Auto-trigger evaluation:', {
        isEmpty,
        willTrigger: isEmpty
      });
      
      if (isEmpty) {
        console.log('🔍 Auto-triggering Operational Insights AI analysis');
        setHasAutoTriggered(true);
        
        // Log to Sentry that auto-trigger is happening
        Sentry.captureMessage('[APP.EVA] Operational Insights - Auto-trigger initiated', {
          level: 'info',
          tags: {
            component: 'StepOperationalInsights',
            action: 'auto_trigger_initiated'
          },
          extra: {
            meetingId,
            timestamp: new Date().toISOString(),
            isEmpty: true
          }
        });
        
        // Delay to avoid rate limiting
        setTimeout(() => {
          try {
            console.log('🔍 Executing auto-triggered Operational Insights AI analysis');
            
            // Show progress modal
            setIsAnalysisModalOpen(true);
            setAnalysisStage('initializing');
            setAnalysisProgress(0);
            setAnalysisError(null);
            
            // Log modal trigger to console
            console.log('[APP.EVA] Operational Insights - Modal triggered (auto)');
            
            onAiAnalyze();
          } catch (error) {
            console.error('Operational Insights auto-trigger failed', error);
            setAnalysisError('Failed to start analysis. Please try again.');
            
            // Log error to Sentry
            Sentry.captureException(error, {
              tags: {
                component: 'StepOperationalInsights',
                action: 'auto_trigger_failed'
              }
            });
          }
        }, 3000); // 3 second delay
      } else {
        // Log to console why auto-trigger was skipped
        console.log('[APP.EVA] Operational Insights - Auto-trigger skipped (fields not empty)', {
          hasChallenges: currentChallenges.length > 0,
          hasGoals: goals12Months.length > 0
        });
      }
    }
  }, [meetingId, onAiAnalyze, hasAutoTriggered, isLoading, isLoadingData, currentChallenges, goals12Months]);
  
  // Handle progress updates based on isLoading prop
  useEffect(() => {
    if (isLoading === false && isAnalysisModalOpen && analysisStage !== 'initializing') {
      // Analysis complete
      if (analysisProgress > 10) { // Ensure some progress was made
        setAnalysisStage('complete');
        setAnalysisProgress(100);
        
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

  const fetchOperationalInsights = async () => {
    try {
      if (!shareToken) {
        console.log('🔍 No share token - skipping operational insights fetch');
        return;
      }

      console.log('🔍 Fetching real operational insights from AI analysis');
      const analysisData = await apiRequest(`/api/shared-workflow/${shareToken}/step/3/data`, {
        method: 'GET'
      });
      console.log('🔍 Received operational insights:', analysisData);

      if (analysisData.stepData) {
        const responseData = analysisData.stepData;
        
        // Set AI suggestions state for team structure and busy impact
        setLocalAiSuggestions({
          teamStructure: responseData.teamStructure,
          busyImpact: responseData.busyImpact,
          goals12Months: responseData.goals12Months,
          currentChallenges: responseData.currentChallenges
        });

        // Set AI metadata for confidence indicators
        setAiMetadata(analysisData.aiMetadata || {});
        
        // Handle goals data if available
        if (responseData.goals12Months) {
          const aiGoalsData = responseData.goals12Months;
          setOperationalAnalysis({
            goals12Months: aiGoalsData,
            confidence: responseData.confidence || 0.75,
            source: 'AI transcript analysis',
            hasLoadedFromDatabase: false
          });

          // Prioritize transcript goals, then add industry benchmarks
          const transcriptGoals = aiGoalsData.transcriptGoals || [];
          const industryGoals = aiGoalsData.industryBenchmarkGoals || [];
          
          if (transcriptGoals.length > 0 && goals12Months.length === 0) {
            console.log('🔍 Auto-populating transcript goals (high priority):', transcriptGoals);
            setGoals12Months(transcriptGoals);
          } else if (goals12Months.length > 0) {
            console.log('🔍 Skipping AI goals - already have saved goals');
          }

          // Store industry benchmarks for suggestion display
          setIndustryGoalSuggestions(industryGoals);
        }

        // Auto-populate team structure if available
        if (responseData.teamStructure && responseData.teamStructure.totalEmployees) {
          console.log('🔍 Auto-populating team structure from AI:', responseData.teamStructure);
          setTeamStructure(prev => ({
            ...prev,
            totalEmployees: responseData.teamStructure.totalEmployees || prev.totalEmployees,
            others: responseData.teamStructure.others || prev.others
          }));
        }

        // Auto-populate busy impact if available
        if (responseData.busyImpact) {
          console.log('🔍 Auto-populating busy impact from AI:', responseData.busyImpact);
          const busyImpactUpdate = {
            quoteResponseTimes: typeof responseData.busyImpact.quoteResponseTimes === 'string' 
              ? responseData.busyImpact.quoteResponseTimes 
              : responseData.busyImpact.quoteResponseTimes?.current || '',
            jobUpdateFrequency: typeof responseData.busyImpact.jobUpdateFrequency === 'string'
              ? responseData.busyImpact.jobUpdateFrequency
              : responseData.busyImpact.jobUpdateFrequency?.current || '',
            customerCommunication: typeof responseData.busyImpact.customerCommunication === 'string'
              ? responseData.busyImpact.customerCommunication
              : responseData.busyImpact.customerCommunication?.current || '',
          };
          setBusyImpact(prev => ({ ...prev, ...busyImpactUpdate }));
        }
      }
    } catch (error) {
      console.error('Error fetching operational insights:', error);
      // Fallback to existing mock behavior for development
      console.log('🔍 Falling back to development mode');
    }
  };

  const addListItem = (list: string[], setList: (items: string[]) => void, item: string) => {
    // Add safety checks to prevent includes error
    if (item && typeof item === 'string' && item.trim() && Array.isArray(list) && !list.includes(item.trim())) {
      setList([...list, item.trim()]);
    }
  };

  const removeListItem = (list: string[], setList: (items: string[]) => void, index: number) => {
    const itemToRemove = list[index];
    if (itemToRemove) {
      // Track removed challenges to prevent re-adding
      setRemovedChallenges(prev => new Set([...Array.from(prev), itemToRemove]));
    }
    setList(list.filter((_, i) => i !== index));
  };

  const handleAiAnalyze = () => {
    if (onAiAnalyze) {
      // Reset the database loaded flag to allow AI suggestions to be applied
      setOperationalAnalysis((prev: any) => ({ ...prev, hasLoadedFromDatabase: false }));
      
      // Show progress modal
      setIsAnalysisModalOpen(true);
      setAnalysisStage('initializing');
      setAnalysisProgress(0);
      setAnalysisError(null);
      
      // Log manual trigger to console
      console.log('[APP.EVA] Operational Insights - Modal triggered (manual)');
      
      onAiAnalyze();
    }
  };

  const onSubmit = () => {
    // Combine all challenges from different sources
    const allChallenges: Array<{ challenge: string; source?: 'transcript' | 'sales-analysis' | 'inferred' }> = [];
    
    // Add sales analysis challenges that haven't been removed
    if (salesAnalysisData?.currentChallenges?.challenges) {
      salesAnalysisData.currentChallenges.challenges
        .filter((challenge: string) => !removedChallenges.has(challenge))
        .forEach((challenge: string) => {
          allChallenges.push({ challenge, source: 'sales-analysis' as const });
        });
    }
    
    // Add AI-generated challenges if no sales analysis challenges
    if (allChallenges.length === 0) {
      const aiChallenges = (operationalAnalysis?.currentChallenges || []).concat(aiSuggestions?.currentChallenges || []);
      aiChallenges
        .filter((challenge: any) => {
          const challengeText = typeof challenge === 'string' ? challenge : challenge.challenge || '';
          return challengeText && !removedChallenges.has(challengeText);
        })
        .forEach((challenge: any) => {
          const challengeText = typeof challenge === 'string' ? challenge : challenge.challenge || '';
          if (challengeText) {
            allChallenges.push({ challenge: challengeText, source: 'inferred' as const });
          }
        });
    }
    
    // Add user-added challenges
    currentChallenges
      .filter((c: string) => !c.startsWith('REMOVE_') && !removedChallenges.has(c))
      .forEach((challenge: string) => {
        allChallenges.push({ challenge, source: 'inferred' as const });
      });
    
    const completeData = {
      currentChallenges: allChallenges,
      busyImpact: {
        quoteResponseTimes: busyImpact.quoteResponseTimes ? { current: busyImpact.quoteResponseTimes } : {},
        jobUpdateFrequency: busyImpact.jobUpdateFrequency ? { current: busyImpact.jobUpdateFrequency } : {},
        customerCommunication: busyImpact.customerCommunication ? { current: busyImpact.customerCommunication } : {},
      },
      timeAllocation,
      teamStructure,
      goals12Months: { transcriptGoals: goals12Months },
      removedChallenges: Array.from(removedChallenges), // Save removed challenges
    };
    onDataChange(completeData);
    onNext();
  };

  // Check if form is valid - must have at least one challenge from any source
  const salesChallenges = salesAnalysisData?.currentChallenges?.challenges?.filter((c: string) => !removedChallenges.has(c)) || [];
  const aiChallenges = (!salesChallenges.length ? (operationalAnalysis?.currentChallenges || []).concat(aiSuggestions?.currentChallenges || []) : [])
    .filter((challenge: any) => {
      const challengeText = typeof challenge === 'string' ? challenge : challenge.challenge || '';
      return challengeText && !removedChallenges.has(challengeText);
    });
  const userChallenges = currentChallenges.filter((c: string) => !c.startsWith('REMOVE_') && !removedChallenges.has(c));
  
  const isFormValid = salesChallenges.length > 0 || aiChallenges.length > 0 || userChallenges.length > 0;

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
        error={analysisError}
      />
      
      {/* Enhanced Re-analysis Modal */}
      <AIAnalysisProgressModal
        isOpen={isReanalysisModalOpen}
        onClose={() => {
          setIsReanalysisModalOpen(false);
        }}
        analysisProgress={reanalysisProgress}
        analysisStage={reanalysisStage}
        error={null}
      />
      
      <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex justify-between items-center">
        <div className="text-center space-y-2 flex-1">
          <h2 className="text-2xl font-bold text-gray-900">Operational Insights</h2>
          <p className="text-gray-600">
            Help us understand your current operations, challenges, and goals.
          </p>
          {hasFieldsChanged && (
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-amber-100 text-amber-800 rounded-full text-sm font-medium">
              <Sparkles className="w-4 h-4" />
              Updated information detected - analysis will be refreshed
            </div>
          )}
        </div>
        {onAiAnalyze && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleAiAnalyze}
            disabled={isLoading}
            className="flex items-center gap-2 ml-4"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            AI Analyze All
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Current Challenges */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg flex items-center gap-2">
                <Target className="w-5 h-5" />
                Current Challenges
                {standardizedData && getFieldConfidence(standardizedData, 'currentChallenges') !== undefined && (
                  <FieldConfidenceIndicator
                    confidence={getFieldConfidence(standardizedData, 'currentChallenges')}
                    dataSource={getFieldSource(standardizedData, 'currentChallenges') as any}
                    evidence={standardizedData?.currentChallenges?.evidence}
                    compact={true}
                    showTooltip={true}
                  />
                )}
              </CardTitle>
              <AIFieldIndicator 
                hasAnalysis={!!aiMetadata?.currentChallengesAnalysis || currentChallenges.length > 0}
                confidence={aiMetadata?.currentChallengesAnalysis?.confidence || 
                  (currentChallenges.length > 0 ? 75 : 0)}
                summary={aiMetadata?.currentChallengesAnalysis?.evidenceQuotes?.[0] || 
                  "AI-extracted from sales call analysis"}
                evidence={aiMetadata?.currentChallengesEvidence || []}
                analysisType="operational"
                shareToken={shareToken}
                fieldPath="operationalInsights.currentChallenges"
                fieldName="Current Challenges"
                currentValue={currentChallenges.map(c => c).join(', ') || ''}
                onVersionRestored={() => {
                  queryClient.invalidateQueries({ queryKey: [`/api/shared-workflow/${shareToken}/step/3/data`] });
                }}
              />
            </div>
            <CardDescription>
              What are the main challenges affecting your business right now?
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {/* Add challenge input at the top */}
              <div className="flex gap-2">
                <Input 
                  placeholder="Add a current challenge (e.g., Too much manual work)"
                  onKeyPress={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const value = e.currentTarget.value.trim();
                      if (value) {
                        // Add item if there's content
                        addListItem(currentChallenges, setCurrentChallenges, value);
                        e.currentTarget.value = '';
                      } else {
                        // Move to next field if empty
                        const form = e.currentTarget.closest('form');
                        if (form) {
                          const inputs = Array.from(form.querySelectorAll('input, textarea, select, button[type="submit"]'));
                          const currentIndex = inputs.indexOf(e.currentTarget);
                          if (currentIndex < inputs.length - 1) {
                            const nextElement = inputs[currentIndex + 1] as HTMLElement;
                            nextElement.focus();
                          }
                        }
                      }
                    }
                  }}
                />
                <Button 
                  type="button" 
                  variant="outline" 
                  size="icon"
                  onClick={(e) => {
                    const input = e.currentTarget.parentElement?.querySelector('input');
                    if (input) {
                      addListItem(currentChallenges, setCurrentChallenges, input.value);
                      input.value = '';
                    }
                  }}
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
              
              {/* Combined all challenges in one unified list with edit capability */}
              <ul className="space-y-2">
                {/* Sales analysis challenges from database - now editable */}
                {salesAnalysisData?.currentChallenges?.challenges
                  ?.filter((challenge: string) => !removedChallenges.has(challenge))
                  ?.map((challenge: string, index: number) => (
                  <li key={`sales-${index}`} className="flex items-start justify-between gap-2 group">
                    <div className="flex items-start gap-2 flex-1">
                      <span className="w-2 h-2 bg-red-500 rounded-full mt-1.5 flex-shrink-0" />
                      <span className="text-sm">{challenge}</span>
                    </div>
                    <X 
                      className="w-4 h-4 cursor-pointer text-gray-400 hover:text-red-600 mt-0.5 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" 
                      onClick={() => {
                        // Track removed challenges properly
                        setRemovedChallenges(prev => new Set([...Array.from(prev), challenge]));
                      }}
                    />
                  </li>
                ))}
                
                {/* AI-generated challenges from operational analysis (if no sales analysis challenges) - now editable */}
                {(!salesAnalysisData?.currentChallenges?.challenges || salesAnalysisData.currentChallenges.challenges.length === 0) &&
                  (operationalAnalysis?.currentChallenges || []).concat(aiSuggestions?.currentChallenges || [])
                    .filter((challenge: any) => {
                      const challengeText = typeof challenge === 'string' ? challenge : challenge.challenge || '';
                      return challengeText && !removedChallenges.has(challengeText);
                    })
                    .map((challenge: any, index: number) => {
                    const challengeText = typeof challenge === 'string' ? challenge : challenge.challenge || '';
                    if (!challengeText) return null;
                    return (
                      <li key={`ai-${index}`} className="flex items-start justify-between gap-2 group">
                        <div className="flex items-start gap-2 flex-1">
                          <span className="w-2 h-2 bg-red-500 rounded-full mt-1.5 flex-shrink-0" />
                          <span className="text-sm">{challengeText}</span>
                        </div>
                        <X 
                          className="w-4 h-4 cursor-pointer text-gray-400 hover:text-red-600 mt-0.5 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" 
                          onClick={() => {
                            // Track removed challenges properly
                            setRemovedChallenges(prev => new Set([...Array.from(prev), challengeText]));
                          }}
                        />
                      </li>
                    );
                  })
                }

                {/* User-added challenges with edit capability */}
                {currentChallenges.filter((c: string) => !c.startsWith('REMOVE_') && !removedChallenges.has(c)).map((challenge, index) => (
                  <li key={`user-${index}`} className="flex items-start justify-between gap-2 group">
                    <div className="flex items-start gap-2 flex-1">
                      <span className="w-2 h-2 bg-red-500 rounded-full mt-1.5 flex-shrink-0" />
                      <span className="text-sm">{challenge}</span>
                    </div>
                    <X 
                      className="w-4 h-4 cursor-pointer text-gray-400 hover:text-red-600 mt-0.5 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" 
                      onClick={() => removeListItem(currentChallenges, setCurrentChallenges, index)}
                    />
                  </li>
                ))}
              </ul>
              
              {currentChallenges.length === 0 && !salesAnalysisData?.currentChallenges?.challenges?.length && !operationalAnalysis?.currentChallenges?.length && !aiSuggestions?.currentChallenges?.length && (
                <div className="text-center py-6 text-gray-500">
                  <Badge variant="destructive" className="mb-2">Required</Badge>
                  <p className="text-sm">Add at least one current challenge</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Business Impact Analysis - Beside Current Challenges */}
        <div>
          <BusyImpactSection
            data={{
              quoteResponseTime: busyImpact.quoteResponseTimes,
              jobUpdateFrequency: busyImpact.jobUpdateFrequency,
              customerCommunicationQuality: busyImpact.customerCommunication,
              // Include all new fields if they exist in busyImpact
              ...(busyImpact as any)
            }}
            shareToken={shareToken}
            onChange={(data) => setBusyImpact(prev => ({
              ...prev,
              quoteResponseTimes: data.quoteResponseTime || '',
              jobUpdateFrequency: data.jobUpdateFrequency || '',
              customerCommunication: data.customerCommunicationQuality || '',
              // Store the simplified fields
              quoteResponseScore: data.quoteResponseScore,
              jobUpdateScore: data.jobUpdateScore,
              communicationScore: data.communicationScore,
              projectCompletionScore: data.projectCompletionScore,
              resourceUtilizationScore: data.resourceUtilizationScore,
              customerSatisfactionScore: data.customerSatisfactionScore,
              revenueImpactScore: data.revenueImpactScore,
              teamStressScore: data.teamStressScore,
              quoteResponseNotes: data.quoteResponseNotes,
              jobUpdateNotes: data.jobUpdateNotes,
              communicationNotes: data.communicationNotes,
              projectCompletionNotes: data.projectCompletionNotes,
              resourceUtilizationNotes: data.resourceUtilizationNotes,
              customerSatisfactionNotes: data.customerSatisfactionNotes,
              revenueImpactNotes: data.revenueImpactNotes,
              teamStressNotes: data.teamStressNotes
            }))}
            isLoading={isLoading}
            aiSuggestions={(localAiSuggestions?.busyImpact || aiSuggestions?.busyImpact) ? {
              quoteResponseTime: typeof (localAiSuggestions?.busyImpact?.quoteResponseTimes || aiSuggestions?.busyImpact?.quoteResponseTimes) === 'string' 
                ? (localAiSuggestions?.busyImpact?.quoteResponseTimes || aiSuggestions?.busyImpact?.quoteResponseTimes)
                : ((localAiSuggestions?.busyImpact?.quoteResponseTimes as any)?.current || (aiSuggestions?.busyImpact?.quoteResponseTimes as any)?.current || ''),
              jobUpdateFrequency: typeof (localAiSuggestions?.busyImpact?.jobUpdateFrequency || aiSuggestions?.busyImpact?.jobUpdateFrequency) === 'string'
                ? (localAiSuggestions?.busyImpact?.jobUpdateFrequency || aiSuggestions?.busyImpact?.jobUpdateFrequency)
                : ((localAiSuggestions?.busyImpact?.jobUpdateFrequency as any)?.current || (aiSuggestions?.busyImpact?.jobUpdateFrequency as any)?.current || ''),
              customerCommunicationQuality: typeof (localAiSuggestions?.busyImpact?.customerCommunication || aiSuggestions?.busyImpact?.customerCommunication) === 'string'
                ? (localAiSuggestions?.busyImpact?.customerCommunication || aiSuggestions?.busyImpact?.customerCommunication)
                : ((localAiSuggestions?.busyImpact?.customerCommunication as any)?.current || (aiSuggestions?.busyImpact?.customerCommunication as any)?.current || ''),
              confidence: aiMetadata?.busyImpactAnalysis?.confidence || 0.85,
              evidence: aiMetadata?.busyImpactAnalysis?.evidence || ["Response times discussed", "Communication quality mentioned"]
            } : undefined}
          />
        </div>
      </div>

      {/* New Operational Fields Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Current Tools */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg flex items-center gap-2">
                <Settings className="w-5 h-5" />
                Current Tools & Systems
              </CardTitle>
              <AIFieldIndicator 
                hasAnalysis={currentTools.length > 0}
                confidence={currentTools.length > 0 ? 70 : 0}
                summary="AI-extracted from discussion"
                analysisType="operational"
                fieldName="Current Tools"
              />
            </div>
            <CardDescription>
              What software and systems are you currently using?
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex gap-2">
                <Input 
                  placeholder="Add a tool or system (e.g., QuickBooks, Salesforce)"
                  onKeyPress={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const value = e.currentTarget.value.trim();
                      if (value) {
                        addListItem(currentTools, setCurrentTools, value);
                        e.currentTarget.value = '';
                      }
                    }
                  }}
                />
                <Button 
                  type="button" 
                  variant="outline" 
                  size="icon"
                  onClick={(e) => {
                    const input = e.currentTarget.parentElement?.querySelector('input');
                    if (input) {
                      addListItem(currentTools, setCurrentTools, input.value);
                      input.value = '';
                    }
                  }}
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
              <ul className="space-y-2">
                {currentTools.map((tool, index) => (
                  <li key={index} className="flex items-start justify-between gap-2 group">
                    <div className="flex items-start gap-2 flex-1">
                      <span className="w-2 h-2 bg-blue-500 rounded-full mt-1.5 flex-shrink-0" />
                      <span className="text-sm">{tool}</span>
                    </div>
                    <X 
                      className="w-4 h-4 cursor-pointer text-gray-400 hover:text-red-600 mt-0.5 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" 
                      onClick={() => removeListItem(currentTools, setCurrentTools, index)}
                    />
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>

        {/* Process Improvements */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg flex items-center gap-2">
                <TrendingUp className="w-5 h-5" />
                Process Improvements
              </CardTitle>
              <AIFieldIndicator 
                hasAnalysis={processImprovements.length > 0}
                confidence={processImprovements.length > 0 ? 75 : 0}
                summary="AI-suggested improvements"
                analysisType="operational"
                fieldName="Process Improvements"
              />
            </div>
            <CardDescription>
              Areas where your operations could be enhanced
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex gap-2">
                <Input 
                  placeholder="Add an improvement area (e.g., Automate invoicing)"
                  onKeyPress={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const value = e.currentTarget.value.trim();
                      if (value) {
                        addListItem(processImprovements, setProcessImprovements, value);
                        e.currentTarget.value = '';
                      }
                    }
                  }}
                />
                <Button 
                  type="button" 
                  variant="outline" 
                  size="icon"
                  onClick={(e) => {
                    const input = e.currentTarget.parentElement?.querySelector('input');
                    if (input) {
                      addListItem(processImprovements, setProcessImprovements, input.value);
                      input.value = '';
                    }
                  }}
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
              <ul className="space-y-2">
                {processImprovements.map((improvement, index) => (
                  <li key={index} className="flex items-start justify-between gap-2 group">
                    <div className="flex items-start gap-2 flex-1">
                      <span className="w-2 h-2 bg-green-500 rounded-full mt-1.5 flex-shrink-0" />
                      <span className="text-sm">{improvement}</span>
                    </div>
                    <X 
                      className="w-4 h-4 cursor-pointer text-gray-400 hover:text-red-600 mt-0.5 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" 
                      onClick={() => removeListItem(processImprovements, setProcessImprovements, index)}
                    />
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>

        {/* Efficiency Metrics */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg flex items-center gap-2">
                <Gauge className="w-5 h-5" />
                Efficiency Metrics
              </CardTitle>
              <AIFieldIndicator 
                hasAnalysis={efficiencyMetrics.length > 0}
                confidence={efficiencyMetrics.length > 0 ? 70 : 0}
                summary="AI-identified KPIs"
                analysisType="operational"
                fieldName="Efficiency Metrics"
              />
            </div>
            <CardDescription>
              Key performance indicators you track or should track
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex gap-2">
                <Input 
                  placeholder="Add a metric (e.g., Response time, Job completion rate)"
                  onKeyPress={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const value = e.currentTarget.value.trim();
                      if (value) {
                        addListItem(efficiencyMetrics, setEfficiencyMetrics, value);
                        e.currentTarget.value = '';
                      }
                    }
                  }}
                />
                <Button 
                  type="button" 
                  variant="outline" 
                  size="icon"
                  onClick={(e) => {
                    const input = e.currentTarget.parentElement?.querySelector('input');
                    if (input) {
                      addListItem(efficiencyMetrics, setEfficiencyMetrics, input.value);
                      input.value = '';
                    }
                  }}
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
              <ul className="space-y-2">
                {efficiencyMetrics.map((metric, index) => (
                  <li key={index} className="flex items-start justify-between gap-2 group">
                    <div className="flex items-start gap-2 flex-1">
                      <span className="w-2 h-2 bg-purple-500 rounded-full mt-1.5 flex-shrink-0" />
                      <span className="text-sm">{metric}</span>
                    </div>
                    <X 
                      className="w-4 h-4 cursor-pointer text-gray-400 hover:text-red-600 mt-0.5 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" 
                      onClick={() => removeListItem(efficiencyMetrics, setEfficiencyMetrics, index)}
                    />
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>

        {/* Workflow Optimization */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg flex items-center gap-2">
                <Workflow className="w-5 h-5" />
                Workflow Optimization
              </CardTitle>
              <AIFieldIndicator 
                hasAnalysis={workflowOptimization.length > 0}
                confidence={workflowOptimization.length > 0 ? 75 : 0}
                summary="AI-suggested streamlining"
                analysisType="operational"
                fieldName="Workflow Optimization"
              />
            </div>
            <CardDescription>
              Opportunities to streamline your workflows
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex gap-2">
                <Input 
                  placeholder="Add optimization opportunity (e.g., Reduce approval steps)"
                  onKeyPress={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const value = e.currentTarget.value.trim();
                      if (value) {
                        addListItem(workflowOptimization, setWorkflowOptimization, value);
                        e.currentTarget.value = '';
                      }
                    }
                  }}
                />
                <Button 
                  type="button" 
                  variant="outline" 
                  size="icon"
                  onClick={(e) => {
                    const input = e.currentTarget.parentElement?.querySelector('input');
                    if (input) {
                      addListItem(workflowOptimization, setWorkflowOptimization, input.value);
                      input.value = '';
                    }
                  }}
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
              <ul className="space-y-2">
                {workflowOptimization.map((optimization, index) => (
                  <li key={index} className="flex items-start justify-between gap-2 group">
                    <div className="flex items-start gap-2 flex-1">
                      <span className="w-2 h-2 bg-cyan-500 rounded-full mt-1.5 flex-shrink-0" />
                      <span className="text-sm">{optimization}</span>
                    </div>
                    <X 
                      className="w-4 h-4 cursor-pointer text-gray-400 hover:text-red-600 mt-0.5 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" 
                      onClick={() => removeListItem(workflowOptimization, setWorkflowOptimization, index)}
                    />
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>

        {/* Technology Gaps */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg flex items-center gap-2">
                <Package className="w-5 h-5" />
                Technology Gaps
              </CardTitle>
              <AIFieldIndicator 
                hasAnalysis={technologyGaps.length > 0}
                confidence={technologyGaps.length > 0 ? 70 : 0}
                summary="AI-identified gaps"
                analysisType="operational"
                fieldName="Technology Gaps"
              />
            </div>
            <CardDescription>
              Missing technology capabilities in your operations
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex gap-2">
                <Input 
                  placeholder="Add a technology gap (e.g., Mobile app for field workers)"
                  onKeyPress={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const value = e.currentTarget.value.trim();
                      if (value) {
                        addListItem(technologyGaps, setTechnologyGaps, value);
                        e.currentTarget.value = '';
                      }
                    }
                  }}
                />
                <Button 
                  type="button" 
                  variant="outline" 
                  size="icon"
                  onClick={(e) => {
                    const input = e.currentTarget.parentElement?.querySelector('input');
                    if (input) {
                      addListItem(technologyGaps, setTechnologyGaps, input.value);
                      input.value = '';
                    }
                  }}
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
              <ul className="space-y-2">
                {technologyGaps.map((gap, index) => (
                  <li key={index} className="flex items-start justify-between gap-2 group">
                    <div className="flex items-start gap-2 flex-1">
                      <span className="w-2 h-2 bg-orange-500 rounded-full mt-1.5 flex-shrink-0" />
                      <span className="text-sm">{gap}</span>
                    </div>
                    <X 
                      className="w-4 h-4 cursor-pointer text-gray-400 hover:text-red-600 mt-0.5 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" 
                      onClick={() => removeListItem(technologyGaps, setTechnologyGaps, index)}
                    />
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>

        {/* Resource Constraints */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg flex items-center gap-2">
                <AlertCircle className="w-5 h-5" />
                Resource Constraints
              </CardTitle>
              <AIFieldIndicator 
                hasAnalysis={resourceConstraints.length > 0}
                confidence={resourceConstraints.length > 0 ? 75 : 0}
                summary="AI-identified limitations"
                analysisType="operational"
                fieldName="Resource Constraints"
              />
            </div>
            <CardDescription>
              Resource limitations affecting your business
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex gap-2">
                <Input 
                  placeholder="Add a constraint (e.g., Limited budget for marketing)"
                  onKeyPress={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const value = e.currentTarget.value.trim();
                      if (value) {
                        addListItem(resourceConstraints, setResourceConstraints, value);
                        e.currentTarget.value = '';
                      }
                    }
                  }}
                />
                <Button 
                  type="button" 
                  variant="outline" 
                  size="icon"
                  onClick={(e) => {
                    const input = e.currentTarget.parentElement?.querySelector('input');
                    if (input) {
                      addListItem(resourceConstraints, setResourceConstraints, input.value);
                      input.value = '';
                    }
                  }}
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
              <ul className="space-y-2">
                {resourceConstraints.map((constraint, index) => (
                  <li key={index} className="flex items-start justify-between gap-2 group">
                    <div className="flex items-start gap-2 flex-1">
                      <span className="w-2 h-2 bg-yellow-500 rounded-full mt-1.5 flex-shrink-0" />
                      <span className="text-sm">{constraint}</span>
                    </div>
                    <X 
                      className="w-4 h-4 cursor-pointer text-gray-400 hover:text-red-600 mt-0.5 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" 
                      onClick={() => removeListItem(resourceConstraints, setResourceConstraints, index)}
                    />
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>

        {/* Performance Bottlenecks */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg flex items-center gap-2">
                <Activity className="w-5 h-5" />
                Performance Bottlenecks
              </CardTitle>
              <AIFieldIndicator 
                hasAnalysis={performanceBottlenecks.length > 0}
                confidence={performanceBottlenecks.length > 0 ? 75 : 0}
                summary="AI-identified bottlenecks"
                analysisType="operational"
                fieldName="Performance Bottlenecks"
              />
            </div>
            <CardDescription>
              Areas where performance is constrained
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex gap-2">
                <Input 
                  placeholder="Add a bottleneck (e.g., Manual data entry slows processing)"
                  onKeyPress={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const value = e.currentTarget.value.trim();
                      if (value) {
                        addListItem(performanceBottlenecks, setPerformanceBottlenecks, value);
                        e.currentTarget.value = '';
                      }
                    }
                  }}
                />
                <Button 
                  type="button" 
                  variant="outline" 
                  size="icon"
                  onClick={(e) => {
                    const input = e.currentTarget.parentElement?.querySelector('input');
                    if (input) {
                      addListItem(performanceBottlenecks, setPerformanceBottlenecks, input.value);
                      input.value = '';
                    }
                  }}
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
              <ul className="space-y-2">
                {performanceBottlenecks.map((bottleneck, index) => (
                  <li key={index} className="flex items-start justify-between gap-2 group">
                    <div className="flex items-start gap-2 flex-1">
                      <span className="w-2 h-2 bg-red-500 rounded-full mt-1.5 flex-shrink-0" />
                      <span className="text-sm">{bottleneck}</span>
                    </div>
                    <X 
                      className="w-4 h-4 cursor-pointer text-gray-400 hover:text-red-600 mt-0.5 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" 
                      onClick={() => removeListItem(performanceBottlenecks, setPerformanceBottlenecks, index)}
                    />
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Time Allocation */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2">
              <Clock className="w-5 h-5" />
              Time Allocation Breakdown
            </CardTitle>
            <AIFieldIndicator 
              hasAnalysis={timeAllocation.adminWork > 0 || timeAllocation.clientWork > 0 || timeAllocation.businessDevelopment > 0}
              confidence={70}
              summary='AI-estimated from role discussion'
              analysisType="operational"
              fieldName="Time Allocation"
            />
          </div>
          <CardDescription>
            How do you currently spend your working time? (Percentages should total 100%)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">
                  Admin Work ({timeAllocation.adminWork}%)
                </label>
                <Slider
                  value={[timeAllocation.adminWork]}
                  onValueChange={([value]) => setTimeAllocation(prev => ({ ...prev, adminWork: value }))}
                  max={100}
                  step={5}
                  className="w-full"
                />
                <p className="text-xs text-gray-500 mt-1">Paperwork, invoicing, scheduling</p>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Client Work ({timeAllocation.clientWork}%)
                </label>
                <Slider
                  value={[timeAllocation.clientWork]}
                  onValueChange={([value]) => setTimeAllocation(prev => ({ ...prev, clientWork: value }))}
                  max={100}
                  step={5}
                  className="w-full"
                />
                <p className="text-xs text-gray-500 mt-1">Direct client service delivery</p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">
                  Business Development ({timeAllocation.businessDevelopment}%)
                </label>
                <Slider
                  value={[timeAllocation.businessDevelopment]}
                  onValueChange={([value]) => setTimeAllocation(prev => ({ ...prev, businessDevelopment: value }))}
                  max={100}
                  step={5}
                  className="w-full"
                />
                <p className="text-xs text-gray-500 mt-1">Sales, marketing, networking</p>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Other ({timeAllocation.other}%)
                </label>
                <Slider
                  value={[timeAllocation.other]}
                  onValueChange={([value]) => setTimeAllocation(prev => ({ ...prev, other: value }))}
                  max={100}
                  step={5}
                  className="w-full"
                />
                <p className="text-xs text-gray-500 mt-1">Training, maintenance, misc</p>
              </div>
            </div>
          </div>

          <div className="mt-4 p-3 bg-gray-50 rounded-lg">
            <p className="text-sm text-gray-600">
              Total: {timeAllocation.adminWork + timeAllocation.clientWork + timeAllocation.businessDevelopment + timeAllocation.other}%
              {timeAllocation.adminWork + timeAllocation.clientWork + timeAllocation.businessDevelopment + timeAllocation.other !== 100 && (
                <span className="text-orange-600 ml-2">(Should total 100%)</span>
              )}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Team Structure & 12-Month Goals */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <TeamStructureSection
          data={{
            totalEmployees: teamStructure.totalEmployees,
            otherTeamDetails: teamStructure.others
          }}
          shareToken={shareToken}
          onChange={(data) => setTeamStructure(prev => ({
            ...prev,
            totalEmployees: data.totalEmployees || 1,
            others: data.otherTeamDetails || ''
          }))}
          isLoading={isLoading}
          aiSuggestions={(localAiSuggestions?.teamStructure || aiSuggestions?.teamStructure) ? {
            totalEmployees: (localAiSuggestions?.teamStructure?.totalEmployees || aiSuggestions?.teamStructure?.totalEmployees),
            otherTeamDetails: (localAiSuggestions?.teamStructure?.others || aiSuggestions?.teamStructure?.others) || undefined,
            confidence: aiMetadata?.teamStructureAnalysis?.confidence || 0.85,
            evidence: aiMetadata?.teamStructureAnalysis?.evidence || ["Team size mentioned in transcript", "Role details discussed"]
          } : undefined}
        />
        
        {/* 12-Month Goals - Moved here */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg flex items-center gap-2">
                <TrendingUp className="w-5 h-5" />
                12-Month Goals
              </CardTitle>
              <AIFieldIndicator 
                hasAnalysis={!!aiMetadata?.goals12MonthsAnalysis || goals12Months.length > 0}
                confidence={aiMetadata?.goals12MonthsAnalysis?.confidence || 
                  (goals12Months.length > 0 ? 80 : 0)}
                summary={aiMetadata?.goals12MonthsAnalysis?.evidenceQuotes?.[0] || 
                  'AI-analyzed from meeting discussion'}
                evidence={aiMetadata?.goals12MonthsEvidence || []}
                analysisType="operational"
                shareToken={shareToken}
                fieldPath="operationalInsights.goals12Months"
                fieldName="12-Month Goals"
                currentValue={goals12Months.join(', ') || ''}
                onVersionRestored={() => {
                  queryClient.invalidateQueries({ queryKey: [`/api/shared-workflow/${shareToken}/step/3/data`] });
                }}
              />
            </div>
            <CardDescription>
              What do you want to achieve in the next 12 months?
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex gap-2">
                <Input 
                  placeholder="Add a goal (e.g., Increase revenue by 30%)"
                  onKeyPress={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const value = e.currentTarget.value.trim();
                      if (value) {
                        // Add item if there's content
                        addListItem(goals12Months, setGoals12Months, value);
                        e.currentTarget.value = '';
                      } else {
                        // Move to next field if empty
                        const form = e.currentTarget.closest('form');
                        if (form) {
                          const inputs = Array.from(form.querySelectorAll('input, textarea, select, button[type="submit"]'));
                          const currentIndex = inputs.indexOf(e.currentTarget);
                          if (currentIndex < inputs.length - 1) {
                            const nextElement = inputs[currentIndex + 1] as HTMLElement;
                            nextElement.focus();
                          }
                        }
                      }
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
                      addListItem(goals12Months, setGoals12Months, input.value);
                      input.value = '';
                    }
                  }}
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
              
              <div className="space-y-2">
                {goals12Months.map((goal, index) => (
                  <div key={index} className="flex items-center justify-between p-3 bg-green-50 rounded-lg border-l-4 border-green-500">
                    <div className="flex-1">
                      <span className="text-sm font-medium text-green-900">{goal}</span>

                    </div>
                    <X 
                      className="w-4 h-4 cursor-pointer text-green-600 hover:text-green-800 flex-shrink-0" 
                      onClick={() => removeListItem(goals12Months, setGoals12Months, index)}
                    />
                  </div>
                ))}
              </div>
              
              {/* AI-Generated Industry-specific goal suggestions */}
              {industryGoalSuggestions.length > 0 && (
                <div className="mt-4 p-4 bg-blue-50 rounded-lg">
                  <p className="text-sm font-medium text-blue-900 mb-2">
                    Industry-specific goals to consider:
                  </p>
                  <p className="text-xs text-blue-700 mb-3">
                    AI-generated suggestions based on your business type
                  </p>
                  <div className="grid grid-cols-1 gap-2">
                    {industryGoalSuggestions.map((suggestion) => (
                      <Button
                        key={suggestion}
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => addListItem(goals12Months, setGoals12Months, suggestion)}
                        className="text-xs justify-start text-blue-700 border-blue-200 hover:bg-blue-100"
                        disabled={goals12Months.includes(suggestion)}
                      >
                        <Plus className="w-3 h-3 mr-2" />
                        {suggestion}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
              
              {/* Fallback general suggestions if no industry-specific goals */}
              {industryGoalSuggestions.length === 0 && (
                <div className="mt-4 p-4 bg-gray-50 rounded-lg">
                  <p className="text-sm font-medium text-gray-700 mb-3">
                    Common business goals to consider:
                  </p>
                  <div className="grid grid-cols-1 gap-2">
                    {[
                      'Increase revenue by 25-50%',
                      'Improve customer satisfaction scores',
                      'Streamline operational processes',
                      'Expand into new market segments',
                      'Invest in team training and development',
                      'Implement new technology solutions'
                    ].map((suggestion) => (
                      <Button
                        key={suggestion}
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => addListItem(goals12Months, setGoals12Months, suggestion)}
                        className="text-xs justify-start text-gray-600 border-gray-200 hover:bg-gray-100"
                        disabled={goals12Months.includes(suggestion)}
                      >
                        <Plus className="w-3 h-3 mr-2" />
                        {suggestion}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>



      {/* Navigation */}
      <div className="flex justify-between pt-6 border-t">
        <Button variant="outline" onClick={onBack}>
          Back to Business Profile
        </Button>
        
        <Button 
          onClick={() => {
            // Trigger re-analysis modal before proceeding
            triggerReanalysisModal();
            // onSubmit will be called from within triggerReanalysisModal after the modal completes
            setTimeout(() => {
              onSubmit();
            }, 3000); // Wait for modal to complete (2.5s) plus small buffer
          }}
          disabled={!isFormValid}
          className="px-8"
        >
          Continue to Role Objectives
        </Button>
      </div>
    </div>
    </>
  );
}