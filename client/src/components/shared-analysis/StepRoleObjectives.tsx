// Step 4: Role Objectives - Document Format Display
import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, AlertCircle, Users, Target, Briefcase, CheckCircle, ChevronDown, ChevronRight } from 'lucide-react';
import { roleObjectivesSchema, RoleObjectives } from '../../../../shared/types/sharedAnalysisWorkflow';
import { cn } from '@/lib/utils';
import { AIAnalysisProgressModal } from './AIAnalysisProgressModal';
import { AIFieldIndicator } from '@/components/ui/ai-field-indicator';
import * as Sentry from '@sentry/react';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';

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
  isInVideoContext?: boolean;
}

interface RecruitmentAnalysis {
  whyTheseSuggestions?: {
    header?: string;
    quotes: string[];
  };
  reasoningQuotes?: string[]; // Keep for backward compatibility
  recruitmentChallenges?: {
    header?: string;
    challenges: Array<{
      challenge: string;
      description: string;
    }>;
    summary?: string;
  } | Array<{ // Support legacy format
    challenge: string;
    description: string;
  }>;
  splitRecommendation?: {
    header?: string;
    recommendation: string;
    rationale: string;
    factors?: string[];
  } | string; // Support legacy string format
  coreOutcomes?: Array<{
    title: string;
    successMetrics: string[];
  }>;
  candidateProfile?: {
    mustHaves?: string[];
    niceToHaves?: string[];
  };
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
  const [isAnalysisModalOpen, setIsAnalysisModalOpen] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [analysisStage, setAnalysisStage] = useState<'initializing' | 'analyzing' | 'extracting' | 'finalizing' | 'complete'>('initializing');
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [recruitmentAnalysis, setRecruitmentAnalysis] = useState<RecruitmentAnalysis | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [hasGeneratedObjectives, setHasGeneratedObjectives] = useState(false);
  const [loadedObjectives, setLoadedObjectives] = useState<any[]>([]);

  // Load data on mount
  useEffect(() => {
    const loadStepData = async () => {
      if (!shareToken) return;
      
      setIsLoadingData(true);
      try {
        const response = await fetch(`/api/shared-analysis-workflow/${shareToken}/step/4/data`);
        
        if (response.ok) {
          const data = await response.json();
          console.log('📥 Loaded step 4 data:', data);
          
          // Check for recruitment analysis data
          const analysis = data.stepData?.recruitmentIntelligence || 
                          data.recruitmentIntelligence ||
                          data.recruitmentAnalysis;
                          
          if (analysis) {
            console.log('🎯 Found recruitment analysis:', analysis);
            setRecruitmentAnalysis(analysis);
            setHasGeneratedObjectives(true);
          }
          
          // Check if objectives exist
          const objectives = data.stepData?.coreObjectives || data.coreObjectives;
          if (objectives && objectives.length > 0) {
            setHasGeneratedObjectives(true);
            setLoadedObjectives(objectives);
            console.log('📦 Loaded objectives:', objectives);
          }
        }
      } catch (error) {
        console.error('Error loading step data:', error);
        Sentry.captureException(error, {
          tags: { component: 'StepRoleObjectives', action: 'loadStepData' },
          extra: { shareToken }
        });
      } finally {
        setIsLoadingData(false);
      }
    };
    
    loadStepData();
  }, [shareToken]);

  // Simulate analysis progress
  useEffect(() => {
    if (analysisStatus === 'analyzing' && !isInVideoContext) {
      setIsAnalysisModalOpen(true);
      setAnalysisProgress(0);
      setAnalysisStage('initializing');
      
      const progressInterval = setInterval(() => {
        setAnalysisProgress(prev => {
          const next = prev + Math.random() * 15;
          if (next >= 100) {
            clearInterval(progressInterval);
            setAnalysisStage('complete');
            setTimeout(() => {
              setIsAnalysisModalOpen(false);
              setHasGeneratedObjectives(true);
            }, 1500);
            return 100;
          }
          
          if (next > 25 && next < 50) setAnalysisStage('analyzing');
          else if (next >= 50 && next < 75) setAnalysisStage('extracting');
          else if (next >= 75) setAnalysisStage('finalizing');
          
          return next;
        });
      }, 300);
      
      return () => clearInterval(progressInterval);
    }
  }, [analysisStatus, isInVideoContext]);

  const handleGenerateObjectives = async () => {
    if (!shareToken || !meetingId) return;
    
    setAnalysisError(null);
    setIsAnalysisModalOpen(true);
    setAnalysisProgress(0);
    setAnalysisStage('initializing');
    
    try {
      const response = await fetch(`/api/shared-analysis-workflow/${shareToken}/generate-objectives`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ meetingId, step: 4 })
      });
      
      if (!response.ok) {
        throw new Error('Failed to generate objectives');
      }
      
      const result = await response.json();
      console.log('✅ Generated objectives:', result);
      
      // Update local state with the new data
      if (result.data?.recruitmentAnalysis) {
        setRecruitmentAnalysis(result.data.recruitmentAnalysis);
      }
      
      setHasGeneratedObjectives(true);
      setAnalysisStage('complete');
      
      // Trigger data change callback if needed  
      // Transform objectives to the format expected
      if (onDataChange && result.data?.objectives) {
        const transformedObjectives = result.data.objectives.map((outcome: any) => ({
          text: outcome.title,
          isApproved: true,
          fullObjective: {
            title: outcome.title,
            successMetrics: outcome.successMetrics
          }
        }));
        
        console.log('🎯 Calling onDataChange with objectives:', {
          count: transformedObjectives.length,
          objectives: transformedObjectives
        });
        
        onDataChange({ coreObjectives: transformedObjectives });
        
        // Force immediate save by also directly saving to backend
        // This ensures objectives are persisted even if there's a race condition
        try {
          const saveResponse = await fetch(`/api/shared-analysis-workflow/${shareToken}/step/4`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ coreObjectives: transformedObjectives })
          });
          
          if (saveResponse.ok) {
            console.log('✅ Objectives force-saved to backend');
          } else {
            console.error('❌ Failed to force-save objectives');
          }
        } catch (saveError) {
          console.error('❌ Error force-saving objectives:', saveError);
        }
      }
      
      setTimeout(() => {
        setIsAnalysisModalOpen(false);
      }, 1500);
      
    } catch (error) {
      console.error('Error generating objectives:', error);
      setAnalysisError('Failed to generate objectives. Please try again.');
      setIsAnalysisModalOpen(false);
      
      Sentry.captureException(error, {
        tags: { component: 'StepRoleObjectives', action: 'generateObjectives' },
        extra: { shareToken, meetingId }
      });
    }
  };

  const canProceed = hasGeneratedObjectives;

  if (isLoadingData) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="text-center">
        <h2 className="text-2xl font-bold mb-2">Core Role Outcomes Analysis</h2>
        <p className="text-gray-600">
          Comprehensive role analysis based on your business needs and transcript insights
        </p>
      </div>

      {analysisError && (
        <Alert className="border-destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{analysisError}</AlertDescription>
        </Alert>
      )}

      {!hasGeneratedObjectives ? (
        // Generate button when no objectives exist
        <Card>
          <CardContent className="pt-6">
            <div className="text-center py-12">
              <Target className="w-12 h-12 mx-auto mb-4 text-gray-400" />
              <h3 className="text-lg font-semibold mb-2">Generate Core Role Outcomes</h3>
              <p className="text-gray-600 mb-6">
                Analyze your transcript to identify key role outcomes and recruitment insights
              </p>
              <Button
                onClick={handleGenerateObjectives}
                disabled={isLoading || analysisStatus === 'analyzing'}
                className="min-w-[200px]"
              >
                {isLoading || analysisStatus === 'analyzing' ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Target className="w-4 h-4 mr-2" />
                    Generate Analysis
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        // Display the objectives and recruitment analysis in document format
        <div className="space-y-6">
          {/* Display recruitment analysis document format if available */}
          {recruitmentAnalysis ? (
            <>
              {/* Section 1: Why These Core Role Outcomes Were Suggested */}
              {(recruitmentAnalysis.whyTheseSuggestions?.quotes?.length || recruitmentAnalysis.reasoningQuotes?.length) > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-xl">
                      Why These Core Role Outcomes Were Suggested
                    </CardTitle>
                    <CardDescription>Key quotes from the transcript:</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {(recruitmentAnalysis.whyTheseSuggestions?.quotes || recruitmentAnalysis.reasoningQuotes || []).map((quote, i) => (
                        <div key={i} className="flex gap-3">
                          <span className="text-gray-400 mt-1">•</span>
                          <p className="text-sm text-gray-700 italic flex-1">"{quote}"</p>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Section 2: Recruitment Challenges */}
              {recruitmentAnalysis.recruitmentChallenges && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-xl">
                      Recruitment Challenges
                    </CardTitle>
                    <CardDescription>Key Challenges:</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-4">
                      {/* Handle both new format with challenges array and legacy array format */}
                      {(Array.isArray(recruitmentAnalysis.recruitmentChallenges) 
                        ? recruitmentAnalysis.recruitmentChallenges 
                        : recruitmentAnalysis.recruitmentChallenges.challenges || []
                      ).map((challenge, i) => (
                        <div key={i}>
                          <h4 className="font-semibold text-base mb-1">
                            {challenge.challenge}:
                          </h4>
                          <p className="text-sm text-gray-700 ml-4">{challenge.description}</p>
                        </div>
                      ))}
                    </div>
                    {/* Display summary if available */}
                    {typeof recruitmentAnalysis.recruitmentChallenges === 'object' && 
                     !Array.isArray(recruitmentAnalysis.recruitmentChallenges) && 
                     recruitmentAnalysis.recruitmentChallenges.summary && (
                      <div className="mt-4 pt-4 border-t">
                        <p className="text-sm text-gray-700">
                          {recruitmentAnalysis.recruitmentChallenges.summary}
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Section 3: Should This Be Split or One Talent? */}
              {recruitmentAnalysis.splitRecommendation && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-xl">
                      Should This Be Split or One Talent?
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Handle both new object format and legacy string format */}
                    {typeof recruitmentAnalysis.splitRecommendation === 'string' ? (
                      <p className="text-sm text-gray-700 whitespace-pre-wrap">
                        {recruitmentAnalysis.splitRecommendation}
                      </p>
                    ) : (
                      <>
                        {/* Recommendation */}
                        <div className="font-semibold text-base text-gray-900">
                          Recommendation: {recruitmentAnalysis.splitRecommendation.recommendation}
                        </div>
                        
                        {/* Rationale */}
                        <div className="space-y-2">
                          <p className="font-semibold text-sm">Rationale:</p>
                          <p className="text-sm text-gray-700">
                            {recruitmentAnalysis.splitRecommendation.rationale}
                          </p>
                        </div>
                        
                        {/* Factors if available */}
                        {recruitmentAnalysis.splitRecommendation.factors && 
                         recruitmentAnalysis.splitRecommendation.factors.length > 0 && (
                          <div className="space-y-2">
                            <p className="font-semibold text-sm">Key Factors:</p>
                            <ul className="space-y-1">
                              {recruitmentAnalysis.splitRecommendation.factors.map((factor, i) => (
                                <li key={i} className="text-sm text-gray-700 flex gap-2">
                                  <span className="text-gray-400">•</span>
                                  <span>{factor}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Section 4: Core Role Outcomes */}
              {recruitmentAnalysis.coreOutcomes && recruitmentAnalysis.coreOutcomes.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-xl">
                      Core Role Outcomes
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-6">
                      {recruitmentAnalysis.coreOutcomes.map((outcome, i) => (
                        <div key={i} className="space-y-3">
                          <h3 className="font-semibold text-base">
                            Outcome {i + 1}: {outcome.title}
                          </h3>
                          <div className="space-y-2 ml-4">
                            {outcome.successMetrics.map((metric, j) => (
                              <div key={j} className="text-sm text-gray-700">
                                <span className="font-medium">Success Metric {j + 1}:</span> {metric}
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Ideal Candidate Profile */}
              {recruitmentAnalysis.candidateProfile && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Users className="w-5 h-5" />
                      Ideal Candidate Profile
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-6">
                      {recruitmentAnalysis.candidateProfile.mustHaves && recruitmentAnalysis.candidateProfile.mustHaves.length > 0 && (
                        <div>
                          <h4 className="font-semibold text-sm mb-3">Must-Haves:</h4>
                          <div className="space-y-2">
                            {recruitmentAnalysis.candidateProfile.mustHaves.map((item, i) => (
                              <div key={i} className="flex items-start gap-2">
                                <div className="w-1.5 h-1.5 rounded-full bg-green-600 mt-1.5 flex-shrink-0" />
                                <p className="text-sm text-gray-700">{item}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      
                      {recruitmentAnalysis.candidateProfile.niceToHaves && recruitmentAnalysis.candidateProfile.niceToHaves.length > 0 && (
                        <div>
                          <h4 className="font-semibold text-sm mb-3">Nice-to-Haves:</h4>
                          <div className="space-y-2">
                            {recruitmentAnalysis.candidateProfile.niceToHaves.map((item, i) => (
                              <div key={i} className="flex items-start gap-2">
                                <div className="w-1.5 h-1.5 rounded-full bg-gray-400 mt-1.5 flex-shrink-0" />
                                <p className="text-sm text-gray-700">{item}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )}
            </>
          ) : (
            // Fallback: Display existing core objectives if recruitment analysis is not available
            loadedObjectives.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Target className="w-5 h-5" />
                    Core Role Objectives
                  </CardTitle>
                  <CardDescription>Key objectives identified for this role</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {loadedObjectives.map((obj: any, i: number) => (
                      <div key={obj.id || i} className="border-l-2 border-blue-300 pl-4">
                        <h3 className="font-semibold text-base mb-2">
                          {i + 1}. {obj.text || obj.objective}
                        </h3>
                        {obj.fullObjective && (
                          <div className="space-y-2 mt-3">
                            {obj.fullObjective.successMetrics && (
                              <div className="pl-4">
                                <p className="text-sm font-semibold text-gray-600 mb-1">Success Metrics:</p>
                                <ul className="list-disc list-inside space-y-1">
                                  {obj.fullObjective.successMetrics.map((metric: string, idx: number) => (
                                    <li key={idx} className="text-sm text-gray-700">{metric}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )
          )}
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex justify-between items-center pt-6 border-t">
        <Button variant="outline" onClick={onBack}>
          Back to Previous Step
        </Button>
        
        <Button
          onClick={onNext}
          disabled={!canProceed || isLoading}
          className={cn(
            "min-w-32",
            canProceed 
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
            'Continue to Next Step'
          )}
        </Button>
      </div>

      {/* AI Analysis Progress Modal */}
      <AIAnalysisProgressModal
        isOpen={isAnalysisModalOpen}
        onClose={() => setIsAnalysisModalOpen(false)}
        progress={analysisProgress}
        stage={analysisStage}
      />
    </div>
  );
}