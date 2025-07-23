import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { CheckCircle, XCircle, Edit3, Send, RefreshCw } from 'lucide-react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';

interface AnalysisFeedbackProps {
  meetingId: number;
  token?: string;
  analysis: any;
  onAnalysisUpdate?: (updatedAnalysis: any) => void;
}

interface FeedbackSection {
  sectionName: string;
  sectionTitle: string;
  content: any;
}

interface ProgressEvent {
  step: string;
  progress: number;
  message: string;
  analysis?: any;
  version?: number;
}

export function AnalysisFeedback({ meetingId, token, analysis, onAnalysisUpdate }: AnalysisFeedbackProps) {
  const [selectedSection, setSelectedSection] = useState<string>("");
  const [feedbackText, setFeedbackText] = useState("");
  const [feedbackType, setFeedbackType] = useState<'improvement' | 'correction' | 'addition'>('improvement');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sectionFeedback, setSectionFeedback] = useState<Record<string, string>>({});
  const [reanalysisProgress, setReanalysisProgress] = useState<ProgressEvent | null>(null);
  const [isReanalyzing, setIsReanalyzing] = useState(false);
  const { toast } = useToast();

  const sections: FeedbackSection[] = [
    {
      sectionName: 'currentChallenges',
      sectionTitle: 'Current Challenges',
      content: analysis?.currentChallenges
    },
    {
      sectionName: 'companyValues',
      sectionTitle: 'Company Values',
      content: analysis?.companyValues
    },
    {
      sectionName: 'roleSpecifications',
      sectionTitle: 'Role Specifications',
      content: analysis?.roleSpecifications
    },
    {
      sectionName: 'jobDescription',
      sectionTitle: 'Job Description',
      content: analysis?.jobDescription
    },
    {
      sectionName: 'talentProfile',
      sectionTitle: 'Talent Profile',
      content: analysis?.talentProfile
    }
  ];

  // Fetch existing feedback
  const { data: existingFeedback } = useQuery({
    queryKey: ['/api/analysis-feedback/meetings', meetingId, 'feedback'],
    enabled: !!meetingId
  });

  // Submit feedback mutation
  const submitFeedbackMutation = useMutation({
    mutationFn: async (feedbackData: {
      sectionType: string;
      feedbackText: string;
      feedbackType: string;
    }) => {
      const url = `/api/analysis-feedback/meetings/${meetingId}/feedback${token ? `?token=${token}` : ''}`;
      return apiRequest(url, {
        method: 'POST',
        data: {
          ...feedbackData,
          analysisVersion: 1,
          sessionId: Date.now().toString()
        }
      });
    },
    onSuccess: () => {
      toast({
        title: "Feedback Submitted",
        description: "Your feedback has been recorded successfully"
      });
      setFeedbackText("");
      setSelectedSection("");
    },
    onError: () => {
      toast({
        title: "Submission Failed",
        description: "Failed to submit feedback. Please try again.",
        variant: "destructive"
      });
    }
  });

  // Re-analysis mutation with SSE
  const startReanalysis = async () => {
    setIsReanalyzing(true);
    setReanalysisProgress({ step: 'starting', progress: 0, message: 'Initializing re-analysis...' });

    try {
      const url = `/api/analysis-feedback/meetings/${meetingId}/reanalyze${token ? `?token=${token}` : ''}`;
      
      // Get all section feedback
      const improvementAreas = Object.entries(sectionFeedback)
        .filter(([_, feedback]) => feedback.trim())
        .map(([section, feedback]) => `${section}: ${feedback}`);

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sessionId: Date.now().toString(),
          improvementAreas
        })
      });

      if (!response.ok) {
        throw new Error('Failed to start re-analysis');
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('No response stream');

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6));
              setReanalysisProgress(data);
              
              if (data.step === 'complete' && data.analysis) {
                onAnalysisUpdate?.(data.analysis);
                toast({
                  title: "Re-analysis Complete",
                  description: "The analysis has been updated with your feedback"
                });
                setSectionFeedback({}); // Clear feedback forms
              }
            } catch (e) {
              console.error('Error parsing SSE data:', e);
            }
          }
        }
      }
    } catch (error) {
      console.error('Re-analysis error:', error);
      toast({
        title: "Re-analysis Failed",
        description: "Failed to re-analyze the meeting. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsReanalyzing(false);
      setReanalysisProgress(null);
    }
  };

  const handleSectionFeedback = (sectionName: string, feedback: string) => {
    setSectionFeedback(prev => ({
      ...prev,
      [sectionName]: feedback
    }));
  };

  const hasFeedback = Object.values(sectionFeedback).some(feedback => feedback.trim());

  return (
    <div className="space-y-6">
      {/* Progress Display during Re-analysis */}
      {reanalysisProgress && (
        <Card className="border-blue-200 bg-blue-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-blue-700">
              <RefreshCw className="h-5 w-5 animate-spin" />
              Re-analyzing with Feedback
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <Progress value={reanalysisProgress.progress} className="h-2" />
              <p className="text-sm text-blue-600">{reanalysisProgress.message}</p>
              <Badge variant="outline" className="text-blue-700">
                {reanalysisProgress.step.replace('_', ' ').toUpperCase()}
              </Badge>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Analysis Sections with Feedback Forms */}
      <div className="space-y-6">
        {sections.map((section) => {
          const confidence = section.content?.confidenceScore || 0;
          const isLowConfidence = confidence < 70;

          return (
            <Card key={section.sectionName} className={`relative ${isLowConfidence ? 'border-yellow-200' : ''}`}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    {section.sectionTitle}
                    {isLowConfidence && (
                      <Badge variant="outline" className="text-yellow-600 border-yellow-300">
                        Low Confidence ({confidence}%)
                      </Badge>
                    )}
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    {sectionFeedback[section.sectionName] ? (
                      <CheckCircle className="h-5 w-5 text-green-500" />
                    ) : (
                      <Edit3 className="h-5 w-5 text-gray-400" />
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Current Analysis Preview */}
                <div className="bg-gray-50 p-3 rounded-lg">
                  <p className="text-sm text-gray-600 mb-2">Current Analysis:</p>
                  {section.content?.challenges && (
                    <ul className="text-sm list-disc list-inside space-y-1">
                      {section.content.challenges.slice(0, 2).map((item: string, i: number) => (
                        <li key={i}>{item}</li>
                      ))}
                      {section.content.challenges.length > 2 && (
                        <li className="text-gray-500">...and {section.content.challenges.length - 2} more</li>
                      )}
                    </ul>
                  )}
                  {section.content?.values && (
                    <ul className="text-sm list-disc list-inside space-y-1">
                      {section.content.values.slice(0, 2).map((item: string, i: number) => (
                        <li key={i}>{item}</li>
                      ))}
                      {section.content.values.length > 2 && (
                        <li className="text-gray-500">...and {section.content.values.length - 2} more</li>
                      )}
                    </ul>
                  )}
                  {section.content?.positionTitle && (
                    <p className="text-sm"><strong>Position:</strong> {section.content.positionTitle}</p>
                  )}
                </div>

                {/* Feedback Input */}
                <div className="space-y-3">
                  <label className="text-sm font-medium text-gray-700">
                    How can this section be improved?
                  </label>
                  <Textarea
                    placeholder={`Provide specific feedback for ${section.sectionTitle.toLowerCase()}...`}
                    value={sectionFeedback[section.sectionName] || ""}
                    onChange={(e) => handleSectionFeedback(section.sectionName, e.target.value)}
                    className="min-h-[80px]"
                    disabled={isReanalyzing}
                  />
                  {sectionFeedback[section.sectionName] && (
                    <div className="flex items-center gap-2 text-sm text-green-600">
                      <CheckCircle className="h-4 w-4" />
                      Feedback ready for re-analysis
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Action Buttons */}
      <div className="flex items-center gap-4 pt-6 border-t">
        <Button
          onClick={startReanalysis}
          disabled={!hasFeedback || isReanalyzing}
          className="flex items-center gap-2"
          size="lg"
        >
          <RefreshCw className={`h-4 w-4 ${isReanalyzing ? 'animate-spin' : ''}`} />
          {isReanalyzing ? 'Re-analyzing...' : 'Submit Feedback & Re-analyze'}
        </Button>

        {hasFeedback && (
          <div className="text-sm text-green-600 flex items-center gap-2">
            <CheckCircle className="h-4 w-4" />
            {Object.values(sectionFeedback).filter(f => f.trim()).length} sections have feedback
          </div>
        )}

        <Dialog>
          <DialogTrigger asChild>
            <Button variant="outline" size="sm">
              View Feedback History
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Feedback History</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 max-h-96 overflow-y-auto">
              {(existingFeedback as any)?.feedback?.length > 0 ? (
                (existingFeedback as any).feedback.map((feedback: any) => (
                  <Card key={feedback.id}>
                    <CardContent className="pt-4">
                      <div className="flex items-center justify-between mb-2">
                        <Badge variant="outline">{feedback.sectionType}</Badge>
                        <span className="text-sm text-gray-500">
                          {new Date(feedback.submittedAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-sm">{feedback.feedbackText}</p>
                      <Badge 
                        className="mt-2" 
                        variant={feedback.isResolved ? "default" : "secondary"}
                      >
                        {feedback.isResolved ? "Resolved" : "Pending"}
                      </Badge>
                    </CardContent>
                  </Card>
                ))
              ) : (
                <p className="text-gray-500 text-center py-8">No feedback history available</p>
              )}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

export default AnalysisFeedback;