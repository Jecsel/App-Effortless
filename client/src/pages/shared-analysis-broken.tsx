import { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Progress } from '@/components/ui/progress';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { Brain, TrendingUp, Users, FileText, Target, Loader2, CheckCircle2, AlertCircle, Edit3, Eye, Clock, Copy, ExternalLink } from 'lucide-react';
import { EditAnalysisModal } from '@/components/edit-analysis-modal';
import { AnalysisChatbot } from '@/components/analysis-chatbot';

interface SalesAnalysisResult {
  currentChallenges: {
    challenges: string[];
    confidenceScore: number;
    keyQuotes: string[];
  };
  companyValues: {
    values: string[];
    confidenceScore: number;
    keyQuotes: string[];
  };
  roleSpecifications: {
    coreOutcomes: string[];
    kpis: string[];
    reportingStructure: string;
    communicationCadence: string;
    growthPath: string;
    confidenceScore: number;
    keyQuotes: string[];
  };
  jobDescription: {
    positionTitle: string;
    companyContext: string;
    primaryResponsibilities: string[];
    requiredQualifications: string[];
    preferredQualifications: string[];
    performanceExpectations: string[];
    confidenceScore: number;
    keyQuotes: string[];
  };
  talentProfile: {
    technicalSkills: Array<{skill: string; proficiencyLevel: string}>;
    industryExperience: string[];
    personalityTraits: string[];
    workStylePreferences: string[];
    learningAgilityRequirements: string[];
    confidenceScore: number;
    keyQuotes: string[];
  };
  overallConfidence: number;
  missingInformation: string[];
}

interface SharedAnalysisData {
  meeting: {
    id: number;
    title: string;
    startTime: string;
    duration: number;
    participants: Array<{name: string; email?: string}>;
  };
  analysis: SalesAnalysisResult;
  accessCount: number;
  expiresAt: string;
}

function ConfidenceScore({ score }: { score: number }) {
  // Convert decimal score (0.88) to percentage (88)
  const percentageScore = score > 1 ? score : score * 100;
  
  const getColor = (percentage: number) => {
    if (percentage >= 80) return 'bg-green-500';
    if (percentage >= 60) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  return (
    <div className="flex items-center gap-2">
      <div className="w-16 bg-gray-200 rounded-full h-2">
        <div 
          className={`h-2 rounded-full ${getColor(percentageScore)}`}
          style={{ width: `${Math.min(percentageScore, 100)}%` }}
        />
      </div>
      <span className="text-sm font-medium">{Math.round(percentageScore)}%</span>
    </div>
  );
}

function KeyQuotes({ quotes }: { quotes: string[] }) {
  if (!quotes || quotes.length === 0) return null;

  return (
    <div className="mt-3">
      <h5 className="text-sm font-medium mb-2 text-gray-600">Key Quotes:</h5>
      <div className="space-y-1">
        {quotes.map((quote, index) => (
          <blockquote key={index} className="text-sm italic text-gray-500 border-l-2 border-gray-200 pl-2">
            "{quote}"
          </blockquote>
        ))}
      </div>
    </div>
  );
}

export default function SharedAnalysisPage() {
  const [location] = useLocation();
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [currentAnalysis, setCurrentAnalysis] = useState<SalesAnalysisResult | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Extract token from URL path
  const token = location.split('/share/')[1];

  // Query for shared analysis data
  const { data: sharedData, isLoading, error } = useQuery({
    queryKey: [`/api/share-analysis/share/${token}`],
    enabled: !!token,
    retry: false,
  });

  // Function to format date
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Function to format duration
  const formatDuration = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}m ${remainingSeconds}s`;
  };

  // Copy current URL to clipboard
  const copyCurrentUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast({
        title: "Link copied",
        description: "Share link copied to clipboard"
      });
    } catch (error) {
      toast({
        title: "Failed to copy",
        description: "Please copy the link manually",
        variant: "destructive"
      });
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin text-blue-500 mx-auto mb-4" />
          <p>Loading shared displayAnalysis...</p>
        </div>
      </div>
    );
  }

  if (error || !sharedData) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h1 className="text-xl font-semibold mb-2">Analysis Not Found</h1>
          <p className="text-gray-600 mb-4">
            This share link may have expired or is no longer valid.
          </p>
          <Button variant="outline" onClick={() => window.close()}>
            Close
          </Button>
        </div>
      </div>
    );
  }

  const { meeting, analysis, accessCount, expiresAt } = (sharedData as SharedAnalysisData) || { 
    meeting: { id: 0, title: '', startTime: '', duration: 0, participants: [] }, 
    analysis: null, 
    accessCount: 0, 
    expiresAt: '' 
  };

  // Initialize current analysis state  
  useEffect(() => {
    if ((sharedData as SharedAnalysisData)?.analysis && !currentAnalysis) {
      setCurrentAnalysis((sharedData as SharedAnalysisData).analysis);
    }
  }, [sharedData, currentAnalysis]);

  // Handler for updating analysis from chatbot
  const handleAnalysisUpdate = (updatedAnalysis: SalesAnalysisResult) => {
    setCurrentAnalysis(updatedAnalysis);
    // Also update the cache
    queryClient.setQueryData([`/api/share-analysis/share/${token}`], (oldData: any) => ({
      ...oldData,
      analysis: updatedAnalysis
    }));
  };

  // Use current analysis if available, fallback to original
  const displayAnalysis = currentAnalysis || analysis;

  // Early return if no analysis data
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

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto p-6">
        {/* Header */}
        <div className="bg-white rounded-lg shadow-sm border mb-6 p-6">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 mb-2">
                Sales Analysis: {meeting.title}
              </h1>
              <div className="flex items-center gap-4 text-sm text-gray-600">
                <div className="flex items-center gap-1">
                  <Clock className="w-4 h-4" />
                  {formatDate(meeting.startTime)}
                </div>
                <div>Duration: {formatDuration(meeting.duration)}</div>
                <div className="flex items-center gap-1">
                  <Eye className="w-4 h-4" />
                  Viewed {accessCount} time{accessCount !== 1 ? 's' : ''}
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={copyCurrentUrl}
              >
                <Copy className="w-4 h-4 mr-2" />
                Copy Link
              </Button>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
              <CheckCircle2 className="w-3 h-3 mr-1" />
              Analysis Complete
            </Badge>
            <Badge variant="outline">
              {Math.round(displayAnalysis.overallConfidence > 1 ? displayAnalysis.overallConfidence : displayAnalysis.overallConfidence * 100)}% Confidence
            </Badge>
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
              {displayAnalysis.missingInformation.length > 0 && (
                <CardContent>
                  <h4 className="text-sm font-medium mb-2">Missing Information:</h4>
                  <div className="flex flex-wrap gap-1">
                    {displayAnalysis.missingInformation.map((info, index) => (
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
                  <ConfidenceScore score={displayAnalysis.currentChallenges.confidenceScore} />
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {displayAnalysis.currentChallenges.challenges.map((challenge, index) => (
                    <li key={index} className="flex items-start gap-2">
                      <span className="w-2 h-2 bg-red-500 rounded-full mt-2 flex-shrink-0" />
                      {challenge}
                    </li>
                  ))}
                </ul>
                <KeyQuotes quotes={displayAnalysis.currentChallenges.keyQuotes} />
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
                  <ConfidenceScore score={displayAnalysis.companyValues.confidenceScore} />
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {displayAnalysis.companyValues.values.map((value, index) => (
                    <li key={index} className="flex items-start gap-2">
                      <span className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0" />
                      {value}
                    </li>
                  ))}
                </ul>
                <KeyQuotes quotes={displayAnalysis.companyValues.keyQuotes} />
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
                  <ConfidenceScore score={displayAnalysis.roleSpecifications.confidenceScore} />
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h4 className="font-medium mb-2">Core Outcomes:</h4>
                  <ul className="space-y-1">
                    {displayAnalysis.roleSpecifications.coreOutcomes.map((outcome, index) => (
                      <li key={index} className="flex items-start gap-2">
                        <span className="w-2 h-2 bg-purple-500 rounded-full mt-2 flex-shrink-0" />
                        {outcome}
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="font-medium mb-2">Key Performance Indicators:</h4>
                  <ul className="space-y-1">
                    {displayAnalysis.roleSpecifications.kpis.map((kpi, index) => (
                      <li key={index} className="flex items-start gap-2">
                        <span className="w-2 h-2 bg-purple-500 rounded-full mt-2 flex-shrink-0" />
                        {kpi}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <h4 className="font-medium mb-1">Reporting Structure:</h4>
                    <p className="text-sm text-gray-600">{displayAnalysis.roleSpecifications.reportingStructure}</p>
                  </div>
                  <div>
                    <h4 className="font-medium mb-1">Communication Cadence:</h4>
                    <p className="text-sm text-gray-600">{displayAnalysis.roleSpecifications.communicationCadence}</p>
                  </div>
                  <div>
                    <h4 className="font-medium mb-1">Growth Path:</h4>
                    <p className="text-sm text-gray-600">{displayAnalysis.roleSpecifications.growthPath}</p>
                  </div>
                </div>

                <KeyQuotes quotes={displayAnalysis.roleSpecifications.keyQuotes} />
              </CardContent>
            </Card>

            {/* Job Description */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <FileText className="w-5 h-5 text-green-500" />
                    Job Description
                  </span>
                  <ConfidenceScore score={displayAnalysis.jobDescription.confidenceScore} />
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h4 className="font-medium mb-1">Position Title:</h4>
                  <p className="text-sm">{displayAnalysis.jobDescription.positionTitle}</p>
                </div>

                <div>
                  <h4 className="font-medium mb-1">Company Context:</h4>
                  <p className="text-sm text-gray-600">{displayAnalysis.jobDescription.companyContext}</p>
                </div>

                <div>
                  <h4 className="font-medium mb-2">Primary Responsibilities:</h4>
                  <ul className="space-y-1">
                    {displayAnalysis.jobDescription.primaryResponsibilities.map((responsibility, index) => (
                      <li key={index} className="flex items-start gap-2">
                        <span className="w-2 h-2 bg-green-500 rounded-full mt-2 flex-shrink-0" />
                        {responsibility}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <h4 className="font-medium mb-2">Required Qualifications:</h4>
                    <ul className="space-y-1">
                      {displayAnalysis.jobDescription.requiredQualifications.map((qualification, index) => (
                        <li key={index} className="flex items-start gap-2">
                          <span className="w-2 h-2 bg-green-500 rounded-full mt-2 flex-shrink-0" />
                          <span className="text-sm">{qualification}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h4 className="font-medium mb-2">Preferred Qualifications:</h4>
                    <ul className="space-y-1">
                      {displayAnalysis.jobDescription.preferredQualifications.map((qualification, index) => (
                        <li key={index} className="flex items-start gap-2">
                          <span className="w-2 h-2 bg-gray-400 rounded-full mt-2 flex-shrink-0" />
                          <span className="text-sm">{qualification}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div>
                  <h4 className="font-medium mb-2">Performance Expectations:</h4>
                  <ul className="space-y-1">
                    {displayAnalysis.jobDescription.performanceExpectations.map((expectation, index) => (
                      <li key={index} className="flex items-start gap-2">
                        <span className="w-2 h-2 bg-green-500 rounded-full mt-2 flex-shrink-0" />
                        {expectation}
                      </li>
                    ))}
                  </ul>
                </div>

                <KeyQuotes quotes={displayAnalysis.jobDescription.keyQuotes} />
              </CardContent>
            </Card>

            {/* Talent Profile */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <Users className="w-5 h-5 text-orange-500" />
                    Ideal Talent Profile
                  </span>
                  <ConfidenceScore score={displayAnalysis.talentProfile.confidenceScore} />
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h4 className="font-medium mb-2">Technical Skills:</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {displayAnalysis.talentProfile.technicalSkills.map((skill, index) => (
                      <div key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                        <span className="text-sm">{skill.skill}</span>
                        <Badge variant="outline" className="text-xs">
                          {skill.proficiencyLevel}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="font-medium mb-2">Industry Experience:</h4>
                  <div className="flex flex-wrap gap-2">
                    {displayAnalysis.talentProfile.industryExperience.map((experience, index) => (
                      <Badge key={index} variant="outline">{experience}</Badge>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="font-medium mb-2">Work Style Preferences:</h4>
                  <div className="flex flex-wrap gap-2">
                    {displayAnalysis.talentProfile.workStylePreferences.map((preference, index) => (
                      <Badge key={index} variant="outline">{preference}</Badge>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="font-medium mb-2">Learning Agility Requirements:</h4>
                  <ul className="space-y-1">
                    {displayAnalysis.talentProfile.learningAgilityRequirements.map((requirement, index) => (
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
                    {displayAnalysis.talentProfile.personalityTraits.map((trait, index) => (
                      <Badge key={index} variant="outline">{trait}</Badge>
                    ))}
                  </div>
                </div>

                <KeyQuotes quotes={displayAnalysis.talentProfile.keyQuotes} />
              </CardContent>
            </Card>
          </div>
        </ScrollArea>

        {/* AI Chatbot for Analysis Validation */}
        <AnalysisChatbot
          meetingId={meeting.id}
          analysis={displayAnalysis}
          token={token}
          onAnalysisUpdate={handleAnalysisUpdate}
        />
      </div>
    </div>
  );
}