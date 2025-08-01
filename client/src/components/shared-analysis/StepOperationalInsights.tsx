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
import { Loader2, Sparkles, Plus, X, Target, Clock, Users, TrendingUp } from 'lucide-react';
import { FormFieldWithAI, OperationalAnalysisField } from '@/components/ui/form-field-with-ai';
import { AIFieldIndicator } from '@/components/ui/ai-field-indicator';
import { operationalInsightsSchema, OperationalInsights } from '../../../../shared/types/sharedAnalysisWorkflow';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';

interface StepOperationalInsightsProps {
  shareToken: string;
  meetingId?: number;
  initialData?: Partial<OperationalInsights>;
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
  onDataChange,
  onNext,
  onBack,
  onAiAnalyze,
  isLoading = false,
  aiSuggestions
}: StepOperationalInsightsProps) {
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
  const [timeAllocation, setTimeAllocation] = useState({
    adminWork: initialData?.timeAllocation?.adminWork || 25,
    clientWork: initialData?.timeAllocation?.clientWork || 50,
    businessDevelopment: initialData?.timeAllocation?.businessDevelopment || 15,
    other: initialData?.timeAllocation?.other || 10,
  });
  const [teamStructure, setTeamStructure] = useState({
    totalEmployees: initialData?.teamStructure?.totalEmployees || 1,
    roles: initialData?.teamStructure?.roles || [],
    contractors: initialData?.teamStructure?.contractors || 0,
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
  }, [currentChallenges, busyImpact, timeAllocation, teamStructure, goals12Months, removedChallenges, onDataChange, isLoadingData]);

  // Load saved user challenges from database when component mounts
  useEffect(() => {
    const loadSavedChallenges = async () => {
      try {
        const response = await fetch(`/api/shared-workflow/${shareToken}/step/3/data`);
        if (response.ok) {
          const stepData = await response.json();
          const savedChallenges = stepData.currentChallenges || [];
          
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
          } else if (stepData.removedChallenges && Array.isArray(stepData.removedChallenges)) {
            console.log('🔍 Loading removed challenges from database (direct path):', stepData.removedChallenges);
            setRemovedChallenges(new Set(stepData.removedChallenges));
          }
          
          // Load AI metadata for field indicators
          if (stepData.metadata) {
            console.log('🔍 Loading AI metadata:', stepData.metadata);
            setAiMetadata(stepData.metadata);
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
        }
      } catch (error) {
        console.log('Could not load saved challenges:', error);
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
  }, [shareToken, initialData?.currentChallenges]);

  // Apply AI suggestions when available - but only if we haven't loaded from database
  useEffect(() => {
    console.log('🔍 AI suggestions effect triggered:', {
      hasAiSuggestions: !!aiSuggestions,
      hasLoadedFromDatabase: operationalAnalysis?.hasLoadedFromDatabase,
      currentGoalsCount: goals12Months.length,
      operationalAnalysis
    });
    
    if (aiSuggestions && !operationalAnalysis?.hasLoadedFromDatabase) {
      if (aiSuggestions.currentChallenges) {
        const challengeStrings = Array.isArray(aiSuggestions.currentChallenges) 
          ? aiSuggestions.currentChallenges.map((item: any) => 
              typeof item === 'string' ? item : item.challenge || ''
            )
          : [];
        // Create a unique set of challenges to prevent duplicates
        setCurrentChallenges(prev => {
          const combined = [...prev, ...challengeStrings];
          const filteredCombined = combined.filter(c => c && c.trim() !== '' && !removedChallenges.has(c));
          const uniqueChallenges = Array.from(new Set(filteredCombined));
          return uniqueChallenges;
        });
      }
      if (aiSuggestions.goals12Months && goals12Months.length === 0) {
        // Only apply AI suggestions if we don't already have saved goals and haven't loaded from database
        console.log('🔍 Applying AI goal suggestions (no saved goals and no database load)');
        if (Array.isArray(aiSuggestions.goals12Months)) {
          setGoals12Months(aiSuggestions.goals12Months);
        } else if (typeof aiSuggestions.goals12Months === 'object' && aiSuggestions.goals12Months.transcriptGoals) {
          setGoals12Months(aiSuggestions.goals12Months.transcriptGoals);
        }
      } else if (aiSuggestions.goals12Months && goals12Months.length > 0) {
        console.log('🔍 Skipping AI goal suggestions - already have goals:', goals12Months.length);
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
      if (aiSuggestions.teamStructure) {
        setTeamStructure(prev => ({ ...prev, ...aiSuggestions.teamStructure }));
      }
    } else if (operationalAnalysis?.hasLoadedFromDatabase) {
      console.log('🔍 Skipping AI suggestions - data already loaded from database');
    }
  }, [aiSuggestions, goals12Months]);

  // Auto-population with operational insights analysis
  const [operationalAnalysis, setOperationalAnalysis] = useState<any>(null);
  const [industryGoalSuggestions, setIndustryGoalSuggestions] = useState<string[]>([]);
  
  // AI metadata for field indicators
  const [aiMetadata, setAiMetadata] = useState<any>(null);

  useEffect(() => {
    if (meetingId && !operationalAnalysis?.hasLoadedFromDatabase && goals12Months.length === 0) {
      // Only fetch operational insights if we don't already have saved goals
      console.log('🔍 Fetching operational insights (no saved goals found)');
      fetchOperationalInsights();
    } else if (operationalAnalysis?.hasLoadedFromDatabase || goals12Months.length > 0) {
      console.log('🔍 Skipping operational insights fetch - database data loaded or saved goals exist');
    }
  }, [meetingId, goals12Months, operationalAnalysis]);

  const fetchOperationalInsights = async () => {
    try {
      if (!meetingId) {
        console.log('🔍 No meeting ID - skipping operational insights fetch');
        return;
      }

      console.log('🔍 Fetching real operational insights from AI analysis');
      const response = await fetch(`/api/shared-analysis-workflow/${meetingId}/step/3/ai-suggestions`);
      
      if (!response.ok) {
        console.error('Failed to fetch operational insights:', response.status);
        return;
      }

      const analysisData = await response.json();
      console.log('🔍 Received operational insights:', analysisData);

      if (analysisData.success && analysisData.data?.goals12Months) {
        const aiGoalsData = analysisData.data.goals12Months;
        setOperationalAnalysis({
          goals12Months: aiGoalsData,
          confidence: analysisData.data.confidence || 0.75,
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
    } catch (error) {
      console.error('Error fetching operational insights:', error);
      // Fallback to existing mock behavior for development
      console.log('🔍 Falling back to development mode');
    }
  };

  const addListItem = (list: string[], setList: (items: string[]) => void, item: string) => {
    if (item.trim() && !list.includes(item.trim())) {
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
      onAiAnalyze();
    }
  };

  const onSubmit = () => {
    const completeData = {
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
    };
    onDataChange(completeData);
    onNext();
  };

  const isFormValid = currentChallenges.length > 0;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex justify-between items-center">
        <div className="text-center space-y-2 flex-1">
          <h2 className="text-2xl font-bold text-gray-900">Operational Insights</h2>
          <p className="text-gray-600">
            Help us understand your current operations, challenges, and goals.
          </p>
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
            AI Analyze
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
              </CardTitle>
              <AIFieldIndicator 
                hasAnalysis={!!aiMetadata?.currentChallengesAnalysis || currentChallenges.length > 0}
                confidence={aiMetadata?.currentChallengesAnalysis?.confidence || 
                  (currentChallenges.length > 0 ? 75 : 0)}
                summary={aiMetadata?.currentChallengesAnalysis?.evidenceQuotes?.[0] || 
                  "AI-extracted from sales call analysis"}
                evidence={aiMetadata?.currentChallengesEvidence || []}
                analysisType="operational"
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
                      addListItem(currentChallenges, setCurrentChallenges, e.currentTarget.value);
                      e.currentTarget.value = '';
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

        {/* 12-Month Goals */}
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
                analysisType="operational"
                fieldAnalysis={aiMetadata?.goals12MonthsAnalysis}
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
                      addListItem(goals12Months, setGoals12Months, e.currentTarget.value);
                      e.currentTarget.value = '';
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

      {/* Team Structure & Busy Impact */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Users className="w-5 h-5" />
              Team Structure
            </CardTitle>
            <CardDescription>
              Tell us about your current team setup
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">Total Employees (including yourself)</label>
              <Input 
                type="number"
                min="1"
                value={teamStructure.totalEmployees}
                onChange={(e) => setTeamStructure(prev => ({ ...prev, totalEmployees: parseInt(e.target.value) || 1 }))}
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Number of Contractors</label>
              <Input 
                type="number"
                min="0"
                value={teamStructure.contractors}
                onChange={(e) => setTeamStructure(prev => ({ ...prev, contractors: parseInt(e.target.value) || 0 }))}
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">
                Other Team Details
                <span className="text-xs text-gray-500 ml-2">(roles, specializations, remote work arrangements, etc.)</span>
              </label>
              <Textarea 
                placeholder="Describe key roles, specializations, remote/hybrid arrangements, or other relevant team details..."
                value={teamStructure.others}
                onChange={(e) => setTeamStructure(prev => ({ ...prev, others: e.target.value }))}
                rows={3}
                className="text-sm"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Busy Impact Analysis</CardTitle>
            <CardDescription>
              How does being busy affect your business operations? Select or specify custom options.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Quote Response Times */}
            <div>
              <label className="block text-sm font-medium mb-3">Quote Response Times</label>
              <div className="grid grid-cols-2 gap-2 mb-3">
                {['Same day', '1-2 days', '3-5 days', '1+ weeks'].map((option) => (
                  <Button
                    key={option}
                    type="button"
                    variant={busyImpact.quoteResponseTimes === option ? "default" : "outline"}
                    size="sm"
                    onClick={() => setBusyImpact(prev => ({ ...prev, quoteResponseTimes: option }))}
                    className="text-xs"
                  >
                    {option}
                  </Button>
                ))}
              </div>
              <Input 
                placeholder="Or specify custom response time..."
                value={busyImpact.quoteResponseTimes}
                onChange={(e) => setBusyImpact(prev => ({ ...prev, quoteResponseTimes: e.target.value }))}
                className="text-sm"
              />
            </div>

            {/* Job Update Frequency */}
            <div>
              <label className="block text-sm font-medium mb-3">Job Update Frequency</label>
              <div className="grid grid-cols-2 gap-2 mb-3">
                {['Daily updates', 'Weekly updates', 'At milestones', 'When complete'].map((option) => (
                  <Button
                    key={option}
                    type="button"
                    variant={busyImpact.jobUpdateFrequency === option ? "default" : "outline"}
                    size="sm"
                    onClick={() => setBusyImpact(prev => ({ ...prev, jobUpdateFrequency: option }))}
                    className="text-xs"
                  >
                    {option}
                  </Button>
                ))}
              </div>
              <Input 
                placeholder="Or specify custom update frequency..."
                value={busyImpact.jobUpdateFrequency}
                onChange={(e) => setBusyImpact(prev => ({ ...prev, jobUpdateFrequency: e.target.value }))}
                className="text-sm"
              />
            </div>

            {/* Customer Communication Quality */}
            <div>
              <label className="block text-sm font-medium mb-3">Customer Communication Quality</label>
              <div className="grid grid-cols-2 gap-2 mb-3">
                {['Excellent', 'Good', 'Fair', 'Needs improvement'].map((option) => (
                  <Button
                    key={option}
                    type="button"
                    variant={busyImpact.customerCommunication === option ? "default" : "outline"}
                    size="sm"
                    onClick={() => setBusyImpact(prev => ({ ...prev, customerCommunication: option }))}
                    className="text-xs"
                  >
                    {option}
                  </Button>
                ))}
              </div>
              <Input 
                placeholder="Or specify custom communication approach..."
                value={busyImpact.customerCommunication}
                onChange={(e) => setBusyImpact(prev => ({ ...prev, customerCommunication: e.target.value }))}
                className="text-sm"
              />
            </div>
          </CardContent>
        </Card>
      </div>



      {/* Navigation */}
      <div className="flex justify-between pt-6 border-t">
        <Button variant="outline" onClick={onBack}>
          Back to Business Overview
        </Button>
        
        <Button 
          onClick={onSubmit}
          disabled={!isFormValid}
          className="px-8"
        >
          Continue to Role Objectives
        </Button>
      </div>
    </div>
  );
}