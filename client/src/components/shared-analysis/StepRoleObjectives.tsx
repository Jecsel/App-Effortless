// Step 4: Role Objectives - Plain Text Display v2
import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, AlertCircle, Target } from 'lucide-react';
import { RoleObjectives } from '../../../../shared/types/sharedAnalysisWorkflow';
import { cn } from '@/lib/utils';
import { AIAnalysisProgressModal } from './AIAnalysisProgressModal';
import * as Sentry from '@sentry/react';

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
  const [plainTextObjectives, setPlainTextObjectives] = useState<string>('');
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [hasGeneratedObjectives, setHasGeneratedObjectives] = useState(false);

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
          
          // Build plain text from recruitment intelligence data
          let plainText = '';
          
          // Check for recruitment analysis data
          const analysis = data.stepData?.recruitmentIntelligence || 
                          data.recruitmentIntelligence ||
                          data.recruitmentAnalysis;
                          
          if (analysis) {
            // Section 1: Why These Were Suggested
            if (analysis.whyTheseSuggestions?.quotes?.length || analysis.reasoningQuotes?.length) {
              plainText += 'WHY THESE CORE ROLE OUTCOMES WERE SUGGESTED\n\n';
              const quotes = analysis.whyTheseSuggestions?.quotes || analysis.reasoningQuotes || [];
              quotes.forEach((quote: string, i: number) => {
                plainText += `${i + 1}. "${quote}"\n\n`;
              });
              plainText += '\n';
            }
            
            // Section 2: Recruitment Challenges
            if (analysis.recruitmentChallenges) {
              plainText += 'RECRUITMENT CHALLENGES\n\n';
              const challenges = Array.isArray(analysis.recruitmentChallenges) 
                ? analysis.recruitmentChallenges 
                : analysis.recruitmentChallenges.challenges || [];
              
              challenges.forEach((challenge: any, i: number) => {
                plainText += `${i + 1}. ${challenge.challenge}\n`;
                plainText += `   ${challenge.description}\n\n`;
              });
              plainText += '\n';
            }
            
            // Section 3: Split Recommendation
            if (analysis.splitRecommendation) {
              plainText += 'SHOULD THIS BE SPLIT OR ONE TALENT?\n\n';
              if (typeof analysis.splitRecommendation === 'string') {
                plainText += analysis.splitRecommendation + '\n\n';
              } else {
                plainText += `Recommendation: ${analysis.splitRecommendation.recommendation}\n\n`;
                plainText += `Rationale: ${analysis.splitRecommendation.rationale}\n\n`;
                if (analysis.splitRecommendation.factors?.length) {
                  plainText += 'Key Factors:\n';
                  analysis.splitRecommendation.factors.forEach((factor: string) => {
                    plainText += `• ${factor}\n`;
                  });
                  plainText += '\n';
                }
              }
              plainText += '\n';
            }
            
            // Section 4: Core Outcomes
            if (analysis.coreOutcomes?.length) {
              plainText += 'CORE ROLE OUTCOMES\n\n';
              analysis.coreOutcomes.forEach((outcome: any, i: number) => {
                plainText += `Outcome ${i + 1}: ${outcome.title}\n`;
                outcome.successMetrics.forEach((metric: string, j: number) => {
                  plainText += `  Success Metric ${j + 1}: ${metric}\n`;
                });
                plainText += '\n';
              });
              plainText += '\n';
            }
            
            // Section 5: Ideal Candidate Profile
            if (analysis.candidateProfile) {
              plainText += 'IDEAL CANDIDATE PROFILE\n\n';
              if (analysis.candidateProfile.mustHaves?.length) {
                plainText += 'Must-Haves:\n';
                analysis.candidateProfile.mustHaves.forEach((item: string) => {
                  plainText += `• ${item}\n`;
                });
                plainText += '\n';
              }
              if (analysis.candidateProfile.niceToHaves?.length) {
                plainText += 'Nice-to-Haves:\n';
                analysis.candidateProfile.niceToHaves.forEach((item: string) => {
                  plainText += `• ${item}\n`;
                });
                plainText += '\n';
              }
            }
            
            setPlainTextObjectives(plainText);
            setHasGeneratedObjectives(true);
          } else {
            // Fallback to simple objectives if no recruitment analysis
            const objectives = data.stepData?.coreObjectives || data.coreObjectives;
            if (objectives && objectives.length > 0) {
              plainText = 'CORE ROLE OBJECTIVES\n\n';
              objectives.forEach((obj: any, i: number) => {
                plainText += `${i + 1}. ${obj.text || obj.objective}\n`;
                if (obj.fullObjective?.successMetrics) {
                  obj.fullObjective.successMetrics.forEach((metric: string, j: number) => {
                    plainText += `   Success Metric ${j + 1}: ${metric}\n`;
                  });
                }
                plainText += '\n';
              });
              setPlainTextObjectives(plainText);
              setHasGeneratedObjectives(true);
            }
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
      
      // Reload the data which will build the plain text
      const loadResponse = await fetch(`/api/shared-analysis-workflow/${shareToken}/step/4/data`);
      if (loadResponse.ok) {
        const data = await loadResponse.json();
        
        // Build plain text from the new data
        let plainText = '';
        const analysis = data.stepData?.recruitmentIntelligence || 
                        data.recruitmentIntelligence ||
                        data.recruitmentAnalysis;
                        
        if (analysis) {
          // Section 1: Why These Were Suggested
          if (analysis.whyTheseSuggestions?.quotes?.length || analysis.reasoningQuotes?.length) {
            plainText += 'WHY THESE CORE ROLE OUTCOMES WERE SUGGESTED\n\n';
            const quotes = analysis.whyTheseSuggestions?.quotes || analysis.reasoningQuotes || [];
            quotes.forEach((quote: string, i: number) => {
              plainText += `${i + 1}. "${quote}"\n\n`;
            });
            plainText += '\n';
          }
          
          // Section 2: Recruitment Challenges
          if (analysis.recruitmentChallenges) {
            plainText += 'RECRUITMENT CHALLENGES\n\n';
            const challenges = Array.isArray(analysis.recruitmentChallenges) 
              ? analysis.recruitmentChallenges 
              : analysis.recruitmentChallenges.challenges || [];
            
            challenges.forEach((challenge: any, i: number) => {
              plainText += `${i + 1}. ${challenge.challenge}\n`;
              plainText += `   ${challenge.description}\n\n`;
            });
            plainText += '\n';
          }
          
          // Section 3: Split Recommendation
          if (analysis.splitRecommendation) {
            plainText += 'SHOULD THIS BE SPLIT OR ONE TALENT?\n\n';
            if (typeof analysis.splitRecommendation === 'string') {
              plainText += analysis.splitRecommendation + '\n\n';
            } else {
              plainText += `Recommendation: ${analysis.splitRecommendation.recommendation}\n\n`;
              plainText += `Rationale: ${analysis.splitRecommendation.rationale}\n\n`;
              if (analysis.splitRecommendation.factors?.length) {
                plainText += 'Key Factors:\n';
                analysis.splitRecommendation.factors.forEach((factor: string) => {
                  plainText += `• ${factor}\n`;
                });
                plainText += '\n';
              }
            }
            plainText += '\n';
          }
          
          // Section 4: Core Outcomes
          if (analysis.coreOutcomes?.length) {
            plainText += 'CORE ROLE OUTCOMES\n\n';
            analysis.coreOutcomes.forEach((outcome: any, i: number) => {
              plainText += `Outcome ${i + 1}: ${outcome.title}\n`;
              outcome.successMetrics.forEach((metric: string, j: number) => {
                plainText += `  Success Metric ${j + 1}: ${metric}\n`;
              });
              plainText += '\n';
            });
            plainText += '\n';
          }
          
          // Section 5: Ideal Candidate Profile
          if (analysis.candidateProfile) {
            plainText += 'IDEAL CANDIDATE PROFILE\n\n';
            if (analysis.candidateProfile.mustHaves?.length) {
              plainText += 'Must-Haves:\n';
              analysis.candidateProfile.mustHaves.forEach((item: string) => {
                plainText += `• ${item}\n`;
              });
              plainText += '\n';
            }
            if (analysis.candidateProfile.niceToHaves?.length) {
              plainText += 'Nice-to-Haves:\n';
              analysis.candidateProfile.niceToHaves.forEach((item: string) => {
                plainText += `• ${item}\n`;
              });
              plainText += '\n';
            }
          }
          
          setPlainTextObjectives(plainText);
        }
      }
      
      setHasGeneratedObjectives(true);
      setAnalysisStage('complete');
      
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
        <Card key={`generate-${Date.now()}`}>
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
        // Display as PLAIN TEXT - No fancy formatting, just simple text output
        <Card key={`plaintext-${Date.now()}`}>
          <CardContent className="pt-6">
            <div className="bg-gray-50 p-6 rounded border border-gray-200">
              <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-gray-800 overflow-x-auto">
                {plainTextObjectives || 'No objectives data available'}
              </pre>
            </div>
          </CardContent>
        </Card>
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