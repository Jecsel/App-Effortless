// Plain Text Core Role Objectives Component - Clean Implementation
import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';

interface PlainTextObjectivesProps {
  shareToken: string;
  meetingId?: number;
  onNext: () => void;
  onBack: () => void;
  [key: string]: any; // Accept any other props to avoid type errors
}

export function PlainTextObjectives({
  shareToken,
  meetingId,
  onNext,
  onBack,
}: PlainTextObjectivesProps) {
  const [textContent, setTextContent] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [hasData, setHasData] = useState(false);

  // Load data on mount
  useEffect(() => {
    loadObjectivesData();
  }, [shareToken]);

  const loadObjectivesData = async () => {
    if (!shareToken) return;
    
    try {
      const response = await fetch(`/api/shared-analysis-workflow/${shareToken}/step/4/data`);
      if (response.ok) {
        const data = await response.json();
        const text = buildPlainText(data);
        if (text) {
          setTextContent(text);
          setHasData(true);
        }
      }
    } catch (error) {
      console.error('Failed to load objectives:', error);
    }
  };

  const buildPlainText = (data: any): string => {
    let text = '';
    
    // Look for recruitment analysis in various possible locations
    const analysis = data?.stepData?.recruitmentIntelligence || 
                    data?.recruitmentIntelligence ||
                    data?.recruitmentAnalysis ||
                    data?.analysis ||
                    {};
    
    // Build plain text from the data
    if (analysis.whyTheseSuggestions?.quotes?.length || analysis.reasoningQuotes?.length) {
      text += 'WHY THESE CORE ROLE OUTCOMES WERE SUGGESTED\n';
      text += '=' .repeat(45) + '\n\n';
      const quotes = analysis.whyTheseSuggestions?.quotes || analysis.reasoningQuotes || [];
      quotes.forEach((quote: string, i: number) => {
        text += `${i + 1}. "${quote}"\n\n`;
      });
      text += '\n';
    }
    
    if (analysis.recruitmentChallenges) {
      text += 'RECRUITMENT CHALLENGES\n';
      text += '=' .repeat(22) + '\n\n';
      const challenges = Array.isArray(analysis.recruitmentChallenges) 
        ? analysis.recruitmentChallenges 
        : analysis.recruitmentChallenges.challenges || [];
      
      challenges.forEach((challenge: any, i: number) => {
        text += `Challenge ${i + 1}: ${challenge.challenge}\n`;
        text += `Description: ${challenge.description}\n\n`;
      });
      text += '\n';
    }
    
    if (analysis.splitRecommendation) {
      text += 'ROLE STRUCTURE RECOMMENDATION\n';
      text += '=' .repeat(30) + '\n\n';
      
      if (typeof analysis.splitRecommendation === 'string') {
        text += analysis.splitRecommendation + '\n\n';
      } else {
        text += `Recommendation: ${analysis.splitRecommendation.recommendation}\n\n`;
        text += `Rationale: ${analysis.splitRecommendation.rationale}\n\n`;
        
        if (analysis.splitRecommendation.factors?.length) {
          text += 'Key Factors:\n';
          analysis.splitRecommendation.factors.forEach((factor: string) => {
            text += `- ${factor}\n`;
          });
          text += '\n';
        }
      }
      text += '\n';
    }
    
    if (analysis.coreOutcomes?.length) {
      text += 'CORE ROLE OUTCOMES\n';
      text += '=' .repeat(18) + '\n\n';
      analysis.coreOutcomes.forEach((outcome: any, i: number) => {
        text += `OUTCOME ${i + 1}: ${outcome.title}\n`;
        text += '-'.repeat(50) + '\n';
        if (outcome.successMetrics?.length) {
          text += 'Success Metrics:\n';
          outcome.successMetrics.forEach((metric: string, j: number) => {
            text += `  ${j + 1}. ${metric}\n`;
          });
        }
        text += '\n';
      });
      text += '\n';
    }
    
    if (analysis.candidateProfile) {
      text += 'IDEAL CANDIDATE PROFILE\n';
      text += '=' .repeat(23) + '\n\n';
      
      if (analysis.candidateProfile.mustHaves?.length) {
        text += 'Must-Have Qualifications:\n';
        analysis.candidateProfile.mustHaves.forEach((item: string) => {
          text += `* ${item}\n`;
        });
        text += '\n';
      }
      
      if (analysis.candidateProfile.niceToHaves?.length) {
        text += 'Nice-to-Have Qualifications:\n';
        analysis.candidateProfile.niceToHaves.forEach((item: string) => {
          text += `* ${item}\n`;
        });
        text += '\n';
      }
    }
    
    // Fallback to old format if needed
    if (!text && data.coreObjectives?.length > 0) {
      text = 'CORE ROLE OBJECTIVES\n';
      text += '=' .repeat(20) + '\n\n';
      data.coreObjectives.forEach((obj: any, i: number) => {
        text += `${i + 1}. ${obj.text || obj.objective}\n`;
      });
    }
    
    return text;
  };

  const handleGenerateObjectives = async () => {
    if (!shareToken || !meetingId) {
      alert('Missing required information to generate objectives');
      return;
    }
    
    setIsGenerating(true);
    
    try {
      const response = await fetch(`/api/shared-analysis-workflow/${shareToken}/generate-objectives`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ meetingId, step: 4 })
      });
      
      if (response.ok) {
        // Reload the data after generation
        await loadObjectivesData();
      } else {
        console.error('Failed to generate objectives');
      }
    } catch (error) {
      console.error('Error generating objectives:', error);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div style={{ padding: '20px', maxWidth: '900px', margin: '0 auto' }}>
      {/* Simple header */}
      <div style={{ textAlign: 'center', marginBottom: '30px' }}>
        <h2 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '8px' }}>
          Core Role Objectives
        </h2>
        <p style={{ color: '#666' }}>
          Plain text display of role outcomes and requirements
        </p>
      </div>

      {/* Main content area */}
      {!hasData ? (
        <div style={{ 
          background: '#fff', 
          border: '1px solid #ddd', 
          borderRadius: '8px', 
          padding: '40px',
          textAlign: 'center' 
        }}>
          <h3 style={{ fontSize: '18px', marginBottom: '10px' }}>
            No Objectives Generated Yet
          </h3>
          <p style={{ color: '#666', marginBottom: '20px' }}>
            Click the button below to analyze your transcript
          </p>
          <Button 
            onClick={handleGenerateObjectives}
            disabled={isGenerating}
            style={{ minWidth: '200px' }}
          >
            {isGenerating ? 'Generating...' : 'Generate Objectives'}
          </Button>
        </div>
      ) : (
        <div style={{ 
          background: '#f8f9fa', 
          border: '1px solid #dee2e6', 
          borderRadius: '8px', 
          padding: '20px',
          marginBottom: '20px'
        }}>
          <pre style={{ 
            fontFamily: 'monospace', 
            fontSize: '12px', 
            lineHeight: '1.6',
            whiteSpace: 'pre-wrap',
            wordWrap: 'break-word',
            margin: 0,
            color: '#333'
          }}>
            {textContent}
          </pre>
        </div>
      )}

      {/* Navigation buttons */}
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        paddingTop: '20px',
        borderTop: '1px solid #ddd' 
      }}>
        <Button variant="outline" onClick={onBack}>
          Back
        </Button>
        <Button onClick={onNext} disabled={!hasData}>
          Continue
        </Button>
      </div>
    </div>
  );
}