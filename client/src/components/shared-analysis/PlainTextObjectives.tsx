// Plain Text Core Role Objectives Component - Accordion Implementation
import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { ChevronDown, RefreshCw, Loader2, Sparkles } from 'lucide-react';
import { SectionRefinementDialog } from './SectionRefinementDialog';

interface ObjectiveSection {
  id: string;
  title: string;
  content: string;
  defaultOpen?: boolean;
}

interface PlainTextObjectivesProps {
  shareToken: string;
  meetingId?: number;
  onNext: () => void;
  onBack: () => void;
  markStepComplete?: (stepNumber: number) => Promise<any>;
  [key: string]: any; // Accept any other props to avoid type errors
}

export function PlainTextObjectives({
  shareToken,
  meetingId,
  onNext: originalOnNext,
  onBack,
  markStepComplete,
}: PlainTextObjectivesProps) {
  const [sections, setSections] = useState<ObjectiveSection[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [hasData, setHasData] = useState(false);
  const [keyTasksTriggered, setKeyTasksTriggered] = useState(false);
  const [refinementSection, setRefinementSection] = useState<{id: string; title: string; content: string} | null>(null);
  const [showRefinementDialog, setShowRefinementDialog] = useState(false);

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
        const objectiveSections = buildSections(data);
        if (objectiveSections.length > 0) {
          setSections(objectiveSections);
          setHasData(true);
        }
      }
    } catch (error) {
      console.error('Failed to load objectives:', error);
    }
  };

  const buildSections = (data: any): ObjectiveSection[] => {
    const sections: ObjectiveSection[] = [];
    
    // Look for recruitment analysis in various possible locations
    const analysis = data?.stepData?.recruitmentIntelligence || 
                    data?.recruitmentIntelligence ||
                    data?.recruitmentAnalysis ||
                    data?.analysis ||
                    {};
    
    // First, display the actual CORE OBJECTIVES if they exist
    if (analysis.coreOutcomes?.length) {
      let content = '';
      analysis.coreOutcomes.forEach((outcome: any, i: number) => {
        content += `OBJECTIVE ${i + 1}: ${outcome.title || outcome.outcomeName}\n`;
        content += '='.repeat(60) + '\n\n';
        
        if (outcome.successMetrics?.length) {
          content += 'Success Metrics:\n';
          outcome.successMetrics.forEach((metric: string) => {
            content += `  • ${metric}\n`;
          });
          content += '\n';
        }
        
        if (outcome.tasks?.length) {
          content += 'Key Tasks:\n';
          outcome.tasks.forEach((task: string) => {
            content += `  • ${task}\n`;
          });
          content += '\n';
        }
        
        if (outcome.currentPainPoints) {
          content += `Current Pain Points: ${outcome.currentPainPoints}\n\n`;
        }
        
        content += '\n';
      });
      
      sections.push({
        id: 'core-objectives',
        title: 'CORE ROLE OBJECTIVES',
        content: content.trim(),
        defaultOpen: true // Primary section should be open by default
      });
    }
    
    // Then show supporting information
    if (analysis.whyTheseSuggestions?.quotes?.length || analysis.reasoningQuotes?.length) {
      const quotes = analysis.whyTheseSuggestions?.quotes || analysis.reasoningQuotes || [];
      let content = '';
      quotes.forEach((quote: string, i: number) => {
        content += `${i + 1}. "${quote}"\n\n`;
      });
      
      if (content) {
        sections.push({
          id: 'supporting-quotes',
          title: 'SUPPORTING INSIGHTS FROM ANALYSIS',
          content: content.trim(),
          defaultOpen: false // Secondary section closed by default
        });
      }
    }
    
    if (analysis.recruitmentChallenges) {
      const challenges = Array.isArray(analysis.recruitmentChallenges) 
        ? analysis.recruitmentChallenges 
        : analysis.recruitmentChallenges.challenges || [];
      
      let content = '';
      challenges.forEach((challenge: any, i: number) => {
        content += `Challenge ${i + 1}: ${challenge.challenge}\n`;
        content += `Description: ${challenge.description}\n\n`;
      });
      
      if (content) {
        sections.push({
          id: 'recruitment-challenges',
          title: 'RECRUITMENT CHALLENGES',
          content: content.trim()
        });
      }
    }
    
    if (analysis.splitRecommendation) {
      let content = '';
      
      if (typeof analysis.splitRecommendation === 'string') {
        content = analysis.splitRecommendation;
      } else {
        content += `Recommendation: ${analysis.splitRecommendation.recommendation}\n\n`;
        content += `Rationale: ${analysis.splitRecommendation.rationale}\n\n`;
        
        if (analysis.splitRecommendation.factors?.length) {
          content += 'Key Factors:\n';
          analysis.splitRecommendation.factors.forEach((factor: string) => {
            content += `- ${factor}\n`;
          });
        }
      }
      
      sections.push({
        id: 'role-structure',
        title: 'ROLE STRUCTURE RECOMMENDATION',
        content: content.trim()
      });
    }
    
    // Removed duplicate coreOutcomes section - already handled above
    
    if (analysis.candidateProfile) {
      let content = '';
      
      if (analysis.candidateProfile.mustHaves?.length) {
        content += 'Must-Have Qualifications:\n';
        analysis.candidateProfile.mustHaves.forEach((item: string) => {
          content += `* ${item}\n`;
        });
        content += '\n';
      }
      
      if (analysis.candidateProfile.niceToHaves?.length) {
        content += 'Nice-to-Have Qualifications:\n';
        analysis.candidateProfile.niceToHaves.forEach((item: string) => {
          content += `* ${item}\n`;
        });
      }
      
      if (content) {
        sections.push({
          id: 'candidate-profile',
          title: 'IDEAL CANDIDATE PROFILE',
          content: content.trim()
        });
      }
    }
    
    // Fallback to old format if needed
    if (sections.length === 0 && data.coreObjectives?.length > 0) {
      let content = '';
      data.coreObjectives.forEach((obj: any, i: number) => {
        content += `${i + 1}. ${obj.text || obj.objective}\n`;
      });
      
      sections.push({
        id: 'core-objectives',
        title: 'CORE ROLE OBJECTIVES',
        content: content.trim(),
        defaultOpen: true
      });
    }
    
    return sections;
  };

  const handleGenerateObjectives = async () => {
    if (!shareToken) {
      alert('Missing share token to generate objectives');
      return;
    }
    
    // Log if meetingId is missing but don't block - backend can extract from shareToken
    if (!meetingId) {
      console.log('[PlainTextObjectives] MeetingId not provided, backend will extract from shareToken');
    }
    
    setIsGenerating(true);
    
    try {
      const response = await fetch(`/api/shared-workflow/${shareToken}/generate-objectives`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          meetingId, // Pass meetingId if available, otherwise backend extracts from token
          step: 4 
        })
      });
      
      if (response.ok) {
        // Reload the data after generation
        await loadObjectivesData();
      } else {
        const errorData = await response.json();
        console.error('[PlainTextObjectives] Failed to generate objectives:', errorData);
        alert(errorData.message || 'Failed to generate objectives. Please try again.');
      }
    } catch (error) {
      console.error('[PlainTextObjectives] Error generating objectives:', error);
      alert('An error occurred while generating objectives. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleApproveObjectives = async () => {
    if (!shareToken || !hasData) {
      return;
    }

    // Log if meetingId is missing but don't block - backend can extract from shareToken
    if (!meetingId) {
      console.log('[PlainTextObjectives] MeetingId not provided for Key Tasks, backend will extract from shareToken');
    }

    // First, mark Steps 1-3 as complete since they must be complete to reach Step 4
    console.log('[PlainTextObjectives] Marking Steps 1-3 as complete since Core Role Objectives are being approved');
    
    if (markStepComplete) {
      // Mark Steps 1, 2, and 3 as complete in sequence - await each one to ensure completion
      try {
        console.log('[PlainTextObjectives] Marking Step 1 (Personal Profile) as complete');
        await markStepComplete(1);
        console.log('[PlainTextObjectives] Step 1 marked complete successfully');
        
        console.log('[PlainTextObjectives] Marking Step 2 (Business Profile) as complete');
        await markStepComplete(2);
        console.log('[PlainTextObjectives] Step 2 marked complete successfully');
        
        console.log('[PlainTextObjectives] Marking Step 3 (Operational Insights) as complete');
        await markStepComplete(3);
        console.log('[PlainTextObjectives] Step 3 marked complete successfully');
        
        // Small delay to allow state updates to fully propagate
        await new Promise(resolve => setTimeout(resolve, 1000));
        console.log('[PlainTextObjectives] All steps 1-3 marked as complete');
      } catch (error) {
        console.error('[PlainTextObjectives] Error marking steps as complete:', error);
        // Continue with Key Tasks generation even if marking steps fails
      }
    }

    // Now trigger Key Tasks generation
    console.log('[PlainTextObjectives] Approve clicked - triggering Key Tasks generation');
    setIsGenerating(true);
    setKeyTasksTriggered(true);
    
    try {
      // Call the generate-tasks endpoint to generate Key Tasks
      const response = await fetch(`/api/shared-workflow/${shareToken}/generate-tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          meetingId, // Pass meetingId if available, otherwise backend extracts from token
          step: 5 
        })
      });
      
      if (response.ok) {
        console.log('[PlainTextObjectives] Key Tasks generation started successfully');
        // Navigate to Step 5 after successful trigger
        originalOnNext();
      } else {
        const errorData = await response.json();
        console.error('[PlainTextObjectives] Failed to generate Key Tasks:', errorData);
        alert('Failed to generate Key Tasks. Please try again.');
        setKeyTasksTriggered(false);
      }
    } catch (error) {
      console.error('[PlainTextObjectives] Error triggering Key Tasks generation:', error);
      alert('An error occurred while generating Key Tasks. Please try again.');
      setKeyTasksTriggered(false);
    } finally {
      setIsGenerating(false);
    }
  };
  
  // Hook the onNext prop to trigger Key Tasks generation
  const onNext = async () => {
    if (hasData && shareToken && meetingId && !keyTasksTriggered) {
      // Trigger Key Tasks generation before proceeding
      await handleApproveObjectives();
    } else {
      // If no data or already triggered, just proceed
      originalOnNext();
    }
  };

  // Handle refinement acceptance
  const handleRefinementComplete = (sectionId: string, refinedContent: string) => {
    setSections(prevSections => 
      prevSections.map(section => 
        section.id === sectionId 
          ? { ...section, content: refinedContent }
          : section
      )
    );
  };

  // Determine which sections should be open by default
  const getDefaultValue = () => {
    const defaultOpen = sections
      .filter(s => s.defaultOpen)
      .map(s => s.id);
    return defaultOpen.length > 0 ? defaultOpen : [sections[0]?.id].filter(Boolean);
  };

  return (
    <>
      <div className="w-full max-w-4xl mx-auto px-6 py-8">
      {/* Loading overlay when regenerating */}
      {isGenerating && hasData && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <Card className="w-96">
            <CardContent className="p-6">
              <div className="flex flex-col items-center space-y-4">
                <Loader2 className="w-10 h-10 animate-spin text-blue-600" />
                <div className="text-center">
                  <p className="text-lg font-semibold mb-2">Regenerating Objectives</p>
                  <p className="text-sm text-gray-600">
                    Analyzing transcript and context data...
                  </p>
                  <p className="text-xs text-gray-500 mt-2">
                    This may take 10-20 seconds
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Main content area */}
      {!hasData ? (
        <>
          <div className="bg-white border border-gray-200 rounded-lg p-12 text-center">
            <h3 className="text-lg font-semibold mb-3">
              No Objectives Generated Yet
            </h3>
            <p className="text-gray-600 mb-6">
              Click the button below to analyze your transcript
            </p>
            <Button 
              onClick={handleGenerateObjectives}
              disabled={isGenerating}
              className="min-w-[200px]"
            >
              {isGenerating ? 'Generating...' : 'Generate Objectives'}
            </Button>
          </div>
        </>
      ) : (
        <div className="space-y-4">
          {/* Regenerate button */}
          <div className="flex justify-end">
            <Button 
              onClick={handleGenerateObjectives}
              disabled={isGenerating}
              variant="outline"
              size="sm"
              className="gap-2"
            >
              <RefreshCw className={`w-4 h-4 ${isGenerating ? 'animate-spin' : ''}`} />
              {isGenerating ? 'Regenerating...' : 'Regenerate Objectives'}
            </Button>
          </div>
          
          {/* Objectives accordion */}
          <div className="bg-gray-50 border border-gray-200 rounded-lg">
            <Accordion 
              type="multiple" 
              defaultValue={getDefaultValue()}
              className="w-full"
            >
              {sections.map((section) => (
              <AccordionItem 
                key={section.id} 
                value={section.id}
                className="border-b border-gray-200 last:border-0"
              >
                <AccordionTrigger className="px-6 py-4 hover:bg-gray-100 transition-colors">
                  <div className="flex items-center justify-between w-full pr-4">
                    <span className="text-left font-mono text-sm uppercase tracking-wider text-gray-700">
                      {section.title}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      className="ml-2"
                      onClick={(e) => {
                        e.stopPropagation();
                        setRefinementSection(section);
                        setShowRefinementDialog(true);
                      }}
                    >
                      Refine
                    </Button>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="px-6 py-4 bg-white">
                  <pre className="font-mono text-xs leading-relaxed whitespace-pre-wrap break-words text-gray-800">
                    {section.content}
                  </pre>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
          </div>
        </div>
      )}
      </div>

      {/* Section Refinement Dialog */}
      <SectionRefinementDialog
        open={showRefinementDialog}
        onClose={() => {
          setShowRefinementDialog(false);
          setRefinementSection(null);
        }}
        section={refinementSection}
        shareToken={shareToken}
        onRefinementComplete={handleRefinementComplete}
      />
    </>
  );
}