import { useParams } from 'wouter';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { AlertCircle, Clock, Calendar, TrendingUp, Target, Users, FileText, User, Eye, CheckCircle } from 'lucide-react';
import { formatDate, formatDuration } from '@/lib/utils';
import { TradieVAAnalysis } from '@shared/schema';
import { AnalysisChatbot } from '@/components/analysis-chatbot';
import AnalysisFeedback from '@/components/analysis-feedback';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';

interface SharedAnalysisData {
  meeting: {
    id: number;
    title: string;
    startTime: string;
    duration: number;
    participants: Array<{ name: string; email: string }>;
  };
  analysis: TradieVAAnalysis;
  accessCount: number;
  expiresAt: string;
  isAccepted: boolean;
  acceptedAt: string | null;
}

interface ConfidenceScoreProps {
  score: number;
}

function ConfidenceScore({ score }: ConfidenceScoreProps) {
  const getConfidenceColor = (score: number) => {
    // Handle both decimal (0.88) and percentage (88) formats
    const normalizedScore = score > 1 ? score / 100 : score;
    if (normalizedScore >= 0.8) return 'bg-green-500';
    if (normalizedScore >= 0.6) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  const getConfidenceLabel = (score: number) => {
    // Handle both decimal (0.88) and percentage (88) formats
    const normalizedScore = score > 1 ? score / 100 : score;
    if (normalizedScore >= 0.8) return 'High';
    if (normalizedScore >= 0.6) return 'Medium';
    return 'Low';
  };

  return (
    <div className="flex items-center gap-2">
      <div className="flex items-center gap-1">
        <div className={`w-2 h-2 rounded-full ${getConfidenceColor(score > 1 ? score / 100 : score)}`} />
        <span className="text-sm text-gray-600">
          {getConfidenceLabel(score)} ({Math.round(score > 1 ? score : score * 100)}%)
        </span>
      </div>
    </div>
  );
}

interface KeyQuotesProps {
  quotes: string[];
}

function KeyQuotes({ quotes }: KeyQuotesProps) {
  if (!quotes || quotes.length === 0) return null;

  return (
    <div className="mt-4 p-3 bg-blue-50 rounded-lg">
      <h4 className="text-sm font-medium mb-2 text-blue-900">Key Quotes:</h4>
      <div className="space-y-2">
        {quotes.map((quote, index) => (
          <blockquote key={index} className="text-sm italic text-blue-800 border-l-2 border-blue-300 pl-3">
            "{quote}"
          </blockquote>
        ))}
      </div>
    </div>
  );
}

export default function SharedAnalysisPage() {
  const { token } = useParams<{ token: string }>();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  // All hooks must be declared at the top level, before any conditional logic
  const [currentAnalysis, setCurrentAnalysis] = useState<TradieVAAnalysis | null>(null);
  const [hasFeedbackSubmitted, setHasFeedbackSubmitted] = useState(false);

  const { data: sharedData, error, isLoading } = useQuery({
    queryKey: [`/api/share-analysis/share/${token}`],
    enabled: !!token,
    staleTime: 0, // Always refetch fresh data
    gcTime: 0, // Don't cache data
  });

  // Check for existing feedback to determine if Accept button should be shown
  const { data: existingFeedback } = useQuery({
    queryKey: ['/api/analysis-feedback/meetings', sharedData ? (sharedData as SharedAnalysisData).meeting.id : null, 'feedback'],
    enabled: !!(sharedData && (sharedData as SharedAnalysisData).meeting.id),
    staleTime: 5000, // Cache for 5 seconds
  });

  // Accept analysis mutation
  const acceptAnalysisMutation = useMutation({
    mutationFn: async () => {
      return apiRequest(`/api/share-analysis/share/${token}/accept`, {
        method: 'POST'
      });
    },
    onSuccess: () => {
      toast({
        title: "Analysis Accepted",
        description: "Thank you for accepting the analysis. This link is now expired."
      });
      // Refetch to get updated data
      queryClient.invalidateQueries({ 
        queryKey: [`/api/share-analysis/share/${token}`] 
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to accept analysis. Please try again.",
        variant: "destructive"
      });
    }
  });

  // Initialize current analysis state  
  useEffect(() => {
    const data = sharedData as SharedAnalysisData;
    if (data?.analysis && !currentAnalysis) {
      setCurrentAnalysis(data.analysis);
    }
  }, [sharedData, currentAnalysis]);

  // Handler for updating analysis from chatbot
  const handleAnalysisUpdate = (updatedAnalysis: TradieVAAnalysis) => {
    setCurrentAnalysis(updatedAnalysis);
    
    // Also invalidate the query to refetch fresh data
    queryClient.invalidateQueries({ 
      queryKey: [`/api/share-analysis/share/${token}`] 
    });
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading analysis...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error || !sharedData) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h1 className="text-xl font-semibold mb-2">Analysis Not Found</h1>
          <p className="text-gray-600 mb-4">
            This share link may have expired or is no longer valid.
          </p>
        </div>
      </div>
    );
  }

  const { meeting, analysis, accessCount, expiresAt, isAccepted, acceptedAt } = sharedData as SharedAnalysisData;

  // No analysis check
  if (!analysis) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h1 className="text-xl font-semibold mb-2">Analysis Not Available</h1>
          <p className="text-gray-600 mb-4">
            No analysis data found for this meeting.
          </p>
        </div>
      </div>
    );
  }

  // Use current analysis if available, fallback to original
  const displayAnalysis = currentAnalysis || analysis;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto p-6">
        {/* Header Section */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 mb-2">
                {meeting.title}
              </h1>
              <div className="flex items-center gap-6 text-sm text-gray-600">
                <div className="flex items-center gap-1">
                  <Calendar className="w-4 h-4" />
                  {formatDate(meeting.startTime)}
                </div>
                <div className="flex items-center gap-1">
                  <Clock className="w-4 h-4" />
                  {formatDuration(meeting.duration)}
                </div>
                <div className="flex items-center gap-1">
                  <Eye className="w-4 h-4" />
                  {accessCount} views
                </div>
              </div>
            </div>
          </div>

          {/* Participants */}
          {meeting.participants && meeting.participants.length > 0 && (
            <div className="mb-4">
              <h3 className="text-sm font-medium text-gray-700 mb-2">Participants:</h3>
              <div className="flex flex-wrap gap-2">
                {meeting.participants.map((participant, index) => (
                  <Badge key={index} variant="outline" className="flex items-center gap-1">
                    <User className="w-3 h-3" />
                    {participant.name}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Share Info */}
          <div className="flex items-center justify-between pt-4 border-t border-gray-200">
            <span className="text-sm text-gray-500">
              This shared analysis is public and accessible via this link
            </span>
            <span className="text-sm text-gray-500">
              Expires: {formatDate(expiresAt)}
            </span>
          </div>
        </div>

        {/* Analysis Content */}
        <ScrollArea className="max-h-[calc(100vh-200px)]">
          <div className="space-y-6">
            {/* Overall Confidence */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <TrendingUp className="w-5 h-5" />
                    Overall Analysis Confidence
                  </span>
                  <ConfidenceScore score={displayAnalysis.overallConfidence} />
                </CardTitle>
              </CardHeader>
              {displayAnalysis.missingInformation && displayAnalysis.missingInformation.length > 0 && (
                <CardContent>
                  <h4 className="text-sm font-medium mb-2">Missing Information:</h4>
                  <div className="flex flex-wrap gap-1">
                    {displayAnalysis.missingInformation.map((info: string, index: number) => (
                      <Badge key={index} variant="outline">{info}</Badge>
                    ))}
                  </div>
                </CardContent>
              )}
            </Card>

            {/* Current Challenges */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <Target className="w-5 h-5 text-red-500" />
                    Current Challenges
                  </span>
                  <ConfidenceScore score={displayAnalysis.currentChallenges?.confidenceScore || 0} />
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {(displayAnalysis.currentChallenges?.challenges || []).map((challenge: string, index: number) => (
                    <li key={index} className="flex items-start gap-2">
                      <span className="w-2 h-2 bg-red-500 rounded-full mt-2 flex-shrink-0" />
                      {challenge}
                    </li>
                  ))}
                </ul>
                <KeyQuotes quotes={displayAnalysis.currentChallenges?.keyQuotes || []} />
              </CardContent>
            </Card>

            {/* Company Values */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <Users className="w-5 h-5 text-blue-500" />
                    Company Values
                  </span>
                  <ConfidenceScore score={displayAnalysis.companyValues?.confidenceScore || 0} />
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {(displayAnalysis.companyValues?.values || []).map((value: string, index: number) => (
                    <li key={index} className="flex items-start gap-2">
                      <span className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0" />
                      {value}
                    </li>
                  ))}
                </ul>
                <KeyQuotes quotes={displayAnalysis.companyValues?.keyQuotes || []} />
              </CardContent>
            </Card>

            {/* Role Specifications */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <FileText className="w-5 h-5 text-purple-500" />
                    Role Specifications
                  </span>
                  <ConfidenceScore score={displayAnalysis.roleSpecifications?.confidenceScore || 0} />
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h4 className="font-medium mb-2">Core Outcomes:</h4>
                  <ul className="space-y-1">
                    {(displayAnalysis.roleSpecifications?.coreOutcomes || []).map((outcome: string, index: number) => (
                      <li key={index} className="flex items-start gap-2">
                        <span className="w-2 h-2 bg-purple-500 rounded-full mt-2 flex-shrink-0" />
                        <span className="text-sm">{outcome}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="font-medium mb-2">Key Performance Indicators:</h4>
                  <div className="flex flex-wrap gap-2">
                    {(displayAnalysis.roleSpecifications?.kpis || []).map((kpi: string, index: number) => (
                      <Badge key={index} variant="outline">{kpi}</Badge>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="font-medium mb-2">Reporting Structure:</h4>
                  <Badge variant="secondary">{displayAnalysis.roleSpecifications?.reportingStructure || 'Not specified'}</Badge>
                </div>

                <div>
                  <h4 className="font-medium mb-2">Communication Cadence:</h4>
                  <Badge variant="outline">{displayAnalysis.roleSpecifications?.communicationCadence || 'Not specified'}</Badge>
                </div>

                <div>
                  <h4 className="font-medium mb-2">Growth Path:</h4>
                  <p className="text-sm bg-gray-50 p-2 rounded">
                    {displayAnalysis.roleSpecifications?.growthPath || 'Not specified'}
                  </p>
                </div>

                <KeyQuotes quotes={displayAnalysis.roleSpecifications?.keyQuotes || []} />
              </CardContent>
            </Card>

            {/* Job Description */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <FileText className="w-5 h-5 text-green-500" />
                    Job Description Summary
                  </span>
                  <ConfidenceScore score={displayAnalysis.jobDescription?.confidenceScore || 0} />
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h4 className="font-medium mb-2">Position Title:</h4>
                  <p className="text-sm bg-gray-50 p-2 rounded">
                    {displayAnalysis.jobDescription?.positionTitle || 'Not specified'}
                  </p>
                </div>

                <div>
                  <h4 className="font-medium mb-2">Company Context:</h4>
                  <p className="text-sm bg-gray-50 p-2 rounded">
                    {displayAnalysis.jobDescription?.companyContext || 'Not specified'}
                  </p>
                </div>

                <div>
                  <h4 className="font-medium mb-2">Primary Responsibilities:</h4>
                  <ul className="space-y-1">
                    {(displayAnalysis.jobDescription?.primaryResponsibilities || []).map((responsibility: string, index: number) => (
                      <li key={index} className="flex items-start gap-2">
                        <span className="w-2 h-2 bg-green-500 rounded-full mt-2 flex-shrink-0" />
                        <span className="text-sm">{responsibility}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="font-medium mb-2">Required Qualifications:</h4>
                  <ul className="space-y-1">
                    {(displayAnalysis.jobDescription?.requiredQualifications || []).map((qual: string, index: number) => (
                      <li key={index} className="flex items-start gap-2">
                        <span className="w-2 h-2 bg-green-600 rounded-full mt-2 flex-shrink-0" />
                        <span className="text-sm">{qual}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="font-medium mb-2">Preferred Qualifications:</h4>
                  <ul className="space-y-1">
                    {(displayAnalysis.jobDescription?.preferredQualifications || []).map((pref: string, index: number) => (
                      <li key={index} className="flex items-start gap-2">
                        <span className="w-2 h-2 bg-green-400 rounded-full mt-2 flex-shrink-0" />
                        <span className="text-sm">{pref}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="font-medium mb-2">Performance Expectations:</h4>
                  <ul className="space-y-1">
                    {(displayAnalysis.jobDescription?.performanceExpectations || []).map((expectation: string, index: number) => (
                      <li key={index} className="flex items-start gap-2">
                        <span className="w-2 h-2 bg-green-300 rounded-full mt-2 flex-shrink-0" />
                        <span className="text-sm">{expectation}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <KeyQuotes quotes={displayAnalysis.jobDescription?.keyQuotes || []} />
              </CardContent>
            </Card>

            {/* Talent Profile */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <User className="w-5 h-5 text-orange-500" />
                    Ideal Talent Profile
                  </span>
                  <ConfidenceScore score={displayAnalysis.talentProfile?.confidenceScore || 0} />
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h4 className="font-medium mb-2">Technical Skills:</h4>
                  <div className="flex flex-wrap gap-2">
                    {(displayAnalysis.talentProfile?.technicalSkills || []).map((skill: any, index: number) => (
                      <Badge key={index} variant="outline">
                        {typeof skill === 'object' ? `${skill.skill} (${skill.proficiencyLevel})` : skill}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="font-medium mb-2">Industry Experience:</h4>
                  <div className="flex flex-wrap gap-2">
                    {(displayAnalysis.talentProfile?.industryExperience || []).map((exp: string, index: number) => (
                      <Badge key={index} variant="outline">{exp}</Badge>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="font-medium mb-2">Work Style Preferences:</h4>
                  <div className="flex flex-wrap gap-2">
                    {(displayAnalysis.talentProfile?.workStylePreferences || []).map((style: string, index: number) => (
                      <Badge key={index} variant="outline">{style}</Badge>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="font-medium mb-2">Learning Agility Requirements:</h4>
                  <ul className="space-y-1">
                    {(displayAnalysis.talentProfile?.learningAgilityRequirements || []).map((requirement: string, index: number) => (
                      <li key={index} className="flex items-start gap-2">
                        <span className="w-2 h-2 bg-orange-500 rounded-full mt-2 flex-shrink-0" />
                        <span className="text-sm">{requirement}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="font-medium mb-2">Personality Traits:</h4>
                  <div className="flex flex-wrap gap-2">
                    {(displayAnalysis.talentProfile?.personalityTraits || []).map((trait: string, index: number) => (
                      <Badge key={index} variant="outline">{trait}</Badge>
                    ))}
                  </div>
                </div>

                <KeyQuotes quotes={displayAnalysis.talentProfile?.keyQuotes || []} />
              </CardContent>
            </Card>
          </div>
        </ScrollArea>

        {/* Accept Analysis Button - Show only when no feedback has been submitted and not already accepted */}
        {!isAccepted && (!existingFeedback || (Array.isArray(existingFeedback) && existingFeedback.length === 0)) && (
          <div className="border-t pt-8 pb-6">
            <Card className="border-green-200 bg-green-50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-green-700">
                  <CheckCircle className="h-5 w-5" />
                  Accept This Analysis
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-green-600 mb-4">
                  Are you satisfied with this analysis? If you accept it, this share link will expire immediately.
                </p>
                <Button
                  onClick={() => acceptAnalysisMutation.mutate()}
                  disabled={acceptAnalysisMutation.isPending}
                  className="bg-green-600 hover:bg-green-700 text-white"
                >
                  {acceptAnalysisMutation.isPending ? 'Accepting...' : 'Accept Analysis'}
                </Button>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Accepted Status */}
        {isAccepted && (
          <div className="border-t pt-8 pb-6">
            <Card className="border-gray-200 bg-gray-50">
              <CardContent className="pt-6">
                <div className="flex items-center gap-2 text-gray-600">
                  <CheckCircle className="h-5 w-5 text-green-500" />
                  <span>This analysis was accepted on {acceptedAt ? formatDate(acceptedAt) : 'Unknown date'}</span>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Enhanced Feedback System - Show only when not accepted */}
        {!isAccepted && (
          <div className="space-y-6">
            <div className="border-t pt-8">
              <h2 className="text-2xl font-bold mb-6">Improve This Analysis</h2>
              <AnalysisFeedback
                meetingId={meeting.id}
                token={token!}
                analysis={displayAnalysis}
                onAnalysisUpdate={handleAnalysisUpdate}
              />
            </div>
          </div>
        )}

        {/* AI Chatbot for Analysis Validation - Show only when not accepted */}
        {!isAccepted && (
          <AnalysisChatbot
            meetingId={meeting.id}
            analysis={displayAnalysis}
            token={token!}
            onAnalysisUpdate={handleAnalysisUpdate}
          />
        )}
      </div>
    </div>
  );
}