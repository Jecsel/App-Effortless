// Step 4: Role Objectives - Simple Plain Text Display v3
import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Loader2, Target } from 'lucide-react';

interface StepRoleObjectivesProps {
  shareToken: string;
  meetingId?: number;
  initialData?: any;
  onDataChange: (data: any) => void;
  onNext: () => void;
  onBack: () => void;
  onAiAnalyze?: () => void;
  isLoading?: boolean;
  aiSuggestions?: any;
  analysisStatus?: string;
  isInVideoContext?: boolean;
}

export function StepRoleObjectives({
  shareToken,
  meetingId,
  onNext,
  onBack,
  analysisStatus,
}: StepRoleObjectivesProps) {
  const [plainText, setPlainText] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [hasObjectives, setHasObjectives] = useState(false);

  // Load existing objectives on mount
  useEffect(() => {
    if (!shareToken) return;
    
    const loadObjectives = async () => {
      try {
        const response = await fetch(`/api/shared-analysis-workflow/${shareToken}/step/4/data`);
        if (response.ok) {
          const data = await response.json();
          
          // Build plain text from loaded data
          let text = '';
          const analysis = data.stepData?.recruitmentIntelligence || 
                          data.recruitmentIntelligence ||
                          data.recruitmentAnalysis ||
                          data.analysis ||
                          {};
          
          // Check if we have any data
          if (analysis && Object.keys(analysis).length > 0) {
            // Section 1: Why These Were Suggested
            if (analysis.whyTheseSuggestions?.quotes?.length || analysis.reasoningQuotes?.length) {
              text += 'WHY THESE CORE ROLE OUTCOMES WERE SUGGESTED\n\n';
              const quotes = analysis.whyTheseSuggestions?.quotes || analysis.reasoningQuotes || [];
              quotes.forEach((quote: string, i: number) => {
                text += `${i + 1}. "${quote}"\n\n`;
              });
              text += '\n';
            }
            
            // Section 2: Recruitment Challenges
            if (analysis.recruitmentChallenges) {
              text += 'RECRUITMENT CHALLENGES\n\n';
              const challenges = Array.isArray(analysis.recruitmentChallenges) 
                ? analysis.recruitmentChallenges 
                : analysis.recruitmentChallenges.challenges || [];
              
              challenges.forEach((challenge: any, i: number) => {
                text += `${i + 1}. ${challenge.challenge}\n`;
                text += `   ${challenge.description}\n\n`;
              });
              text += '\n';
            }
            
            // Section 3: Split Recommendation
            if (analysis.splitRecommendation) {
              text += 'SHOULD THIS BE SPLIT OR ONE TALENT?\n\n';
              if (typeof analysis.splitRecommendation === 'string') {
                text += analysis.splitRecommendation + '\n\n';
              } else {
                text += `Recommendation: ${analysis.splitRecommendation.recommendation}\n\n`;
                text += `Rationale: ${analysis.splitRecommendation.rationale}\n\n`;
                if (analysis.splitRecommendation.factors?.length) {
                  text += 'Key Factors:\n';
                  analysis.splitRecommendation.factors.forEach((factor: string) => {
                    text += `• ${factor}\n`;
                  });
                  text += '\n';
                }
              }
              text += '\n';
            }
            
            // Section 4: Core Outcomes
            if (analysis.coreOutcomes?.length) {
              text += 'CORE ROLE OUTCOMES\n\n';
              analysis.coreOutcomes.forEach((outcome: any, i: number) => {
                text += `Outcome ${i + 1}: ${outcome.title}\n`;
                outcome.successMetrics?.forEach((metric: string, j: number) => {
                  text += `  Success Metric ${j + 1}: ${metric}\n`;
                });
                text += '\n';
              });
              text += '\n';
            }
            
            // Section 5: Ideal Candidate Profile
            if (analysis.candidateProfile) {
              text += 'IDEAL CANDIDATE PROFILE\n\n';
              if (analysis.candidateProfile.mustHaves?.length) {
                text += 'Must-Haves:\n';
                analysis.candidateProfile.mustHaves.forEach((item: string) => {
                  text += `• ${item}\n`;
                });
                text += '\n';
              }
              if (analysis.candidateProfile.niceToHaves?.length) {
                text += 'Nice-to-Haves:\n';
                analysis.candidateProfile.niceToHaves.forEach((item: string) => {
                  text += `• ${item}\n`;
                });
                text += '\n';
              }
            }
            
            if (text) {
              setPlainText(text);
              setHasObjectives(true);
            }
          }
          
          // Check for old format objectives too
          if (!text && data.coreObjectives?.length > 0) {
            text = 'CORE ROLE OBJECTIVES\n\n';
            data.coreObjectives.forEach((obj: any, i: number) => {
              text += `${i + 1}. ${obj.text || obj.objective}\n`;
            });
            setPlainText(text);
            setHasObjectives(true);
          }
        }
      } catch (error) {
        console.error('Error loading objectives:', error);
      }
    };
    
    loadObjectives();
  }, [shareToken]);

  const handleGenerate = async () => {
    if (!shareToken || !meetingId) return;
    
    setLoading(true);
    try {
      const response = await fetch(`/api/shared-analysis-workflow/${shareToken}/generate-objectives`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ meetingId, step: 4 })
      });
      
      if (response.ok) {
        // Reload the data
        const loadResponse = await fetch(`/api/shared-analysis-workflow/${shareToken}/step/4/data`);
        if (loadResponse.ok) {
          const data = await loadResponse.json();
          
          // Build plain text from new data
          let text = '';
          const analysis = data.stepData?.recruitmentIntelligence || 
                          data.recruitmentIntelligence ||
                          data.recruitmentAnalysis ||
                          {};
                          
          if (analysis.whyTheseSuggestions?.quotes?.length || analysis.reasoningQuotes?.length) {
            text += 'WHY THESE CORE ROLE OUTCOMES WERE SUGGESTED\n\n';
            const quotes = analysis.whyTheseSuggestions?.quotes || analysis.reasoningQuotes || [];
            quotes.forEach((quote: string, i: number) => {
              text += `${i + 1}. "${quote}"\n\n`;
            });
            text += '\n';
          }
          
          if (analysis.recruitmentChallenges) {
            text += 'RECRUITMENT CHALLENGES\n\n';
            const challenges = Array.isArray(analysis.recruitmentChallenges) 
              ? analysis.recruitmentChallenges 
              : analysis.recruitmentChallenges.challenges || [];
            
            challenges.forEach((challenge: any, i: number) => {
              text += `${i + 1}. ${challenge.challenge}\n`;
              text += `   ${challenge.description}\n\n`;
            });
            text += '\n';
          }
          
          if (analysis.splitRecommendation) {
            text += 'SHOULD THIS BE SPLIT OR ONE TALENT?\n\n';
            if (typeof analysis.splitRecommendation === 'string') {
              text += analysis.splitRecommendation + '\n\n';
            } else {
              text += `Recommendation: ${analysis.splitRecommendation.recommendation}\n\n`;
              text += `Rationale: ${analysis.splitRecommendation.rationale}\n\n`;
            }
            text += '\n';
          }
          
          if (analysis.coreOutcomes?.length) {
            text += 'CORE ROLE OUTCOMES\n\n';
            analysis.coreOutcomes.forEach((outcome: any, i: number) => {
              text += `Outcome ${i + 1}: ${outcome.title}\n`;
              outcome.successMetrics?.forEach((metric: string, j: number) => {
                text += `  Success Metric ${j + 1}: ${metric}\n`;
              });
              text += '\n';
            });
          }
          
          setPlainText(text);
          setHasObjectives(true);
        }
      }
    } catch (error) {
      console.error('Error generating objectives:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-center pb-4">
        <h2 className="text-2xl font-bold">Core Role Objectives</h2>
        <p className="text-gray-600 mt-2">Define the key responsibilities and outcomes for this role</p>
      </div>

      {!hasObjectives ? (
        <div className="bg-white rounded-lg border p-8">
          <div className="text-center">
            <Target className="w-12 h-12 mx-auto mb-4 text-gray-400" />
            <h3 className="text-lg font-semibold mb-2">Generate Core Role Outcomes</h3>
            <p className="text-gray-600 mb-6">
              Analyze your transcript to identify key role outcomes
            </p>
            <Button
              onClick={handleGenerate}
              disabled={loading || analysisStatus === 'analyzing'}
              className="min-w-[200px]"
            >
              {loading || analysisStatus === 'analyzing' ? (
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
        </div>
      ) : (
        <div className="bg-white rounded-lg border p-6">
          <div className="bg-gray-50 p-6 rounded">
            <pre className="whitespace-pre-wrap font-mono text-xs text-gray-800">
              {plainText}
            </pre>
          </div>
        </div>
      )}

      <div className="flex justify-between items-center pt-6 border-t">
        <Button variant="outline" onClick={onBack}>
          Back
        </Button>
        <Button onClick={onNext} disabled={!hasObjectives}>
          Continue
        </Button>
      </div>
    </div>
  );
}