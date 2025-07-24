import { useParams } from 'wouter';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Progress } from '@/components/ui/progress';
import { AlertCircle, Clock, Calendar, TrendingUp, Target, Users, FileText, User, Eye, CheckCircle, RefreshCw } from 'lucide-react';
import { formatDate, formatDuration } from '@/lib/utils';
import { TradieVAAnalysis } from '@shared/schema';

import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { AnalysisProgressModal } from '@/components/analysis-progress-modal';
import { ProgressSteps } from '@/components/progress-steps';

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
  // Convert decimal score (0.88) to percentage (88)
  const percentageScore = score > 1 ? score : score * 100;
  
  const getConfidenceColor = (percentage: number) => {
    if (percentage >= 80) return 'bg-green-500';
    if (percentage >= 60) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  const getConfidenceLabel = (percentage: number) => {
    if (percentage >= 80) return 'High';
    if (percentage >= 60) return 'Medium';
    return 'Low';
  };

  return (
    <div className="flex items-center gap-2">
      <div className="w-16 bg-gray-200 rounded-full h-2">
        <div 
          className={`h-2 rounded-full ${getConfidenceColor(percentageScore)}`}
          style={{ width: `${Math.min(percentageScore, 100)}%` }}
        />
      </div>
      <span className="text-sm font-medium">{Math.round(percentageScore)}%</span>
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

// EditableList component for inline editing
function EditableList({ 
  items, 
  onUpdate, 
  color = "blue",
  isEditing = false
}: { 
  items: string[]; 
  onUpdate: (newItems: string[]) => void;
  color?: string;
  isEditing?: boolean;
}) {
  const [newItem, setNewItem] = useState('');
  
  const addItem = () => {
    if (newItem.trim()) {
      onUpdate([...items, newItem.trim()]);
      setNewItem('');
    }
  };
  
  const removeItem = (index: number) => {
    onUpdate(items.filter((_, i) => i !== index));
  };
  
  const updateItem = (index: number, value: string) => {
    const updated = [...items];
    updated[index] = value;
    onUpdate(updated);
  };

  return (
    <div className="space-y-2">
      {items.map((item, index) => (
        <div key={index} className="flex items-start gap-2">
          <span className={`text-${color}-500 mt-1`}>•</span>
          {isEditing ? (
            <div className="flex-1 flex gap-2">
              <input
                type="text"
                value={item}
                onChange={(e) => updateItem(index, e.target.value)}
                className="flex-1 px-2 py-1 border rounded text-sm"
              />
              <button
                onClick={() => removeItem(index)}
                className="text-red-500 hover:text-red-700 text-sm px-2"
              >
                ×
              </button>
            </div>
          ) : (
            <span className="text-sm text-gray-700 dark:text-gray-300">{item}</span>
          )}
        </div>
      ))}
      {isEditing && (
        <div className="flex gap-2">
          <span className={`text-${color}-500 mt-1`}>•</span>
          <input
            type="text"
            value={newItem}
            onChange={(e) => setNewItem(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && addItem()}
            placeholder="Add new item..."
            className="flex-1 px-2 py-1 border rounded text-sm"
          />
          <button
            onClick={addItem}
            className="text-green-500 hover:text-green-700 text-sm px-2"
          >
            +
          </button>
        </div>
      )}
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
  const [editingSection, setEditingSection] = useState<string | null>(null);
  const [editedData, setEditedData] = useState<Record<string, any>>({});
  const [showProgressModal, setShowProgressModal] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [currentStep, setCurrentStep] = useState('Preparing analysis...');
  
  // New step management state
  const [progressStep, setProgressStep] = useState(1);
  const [contactFormData, setContactFormData] = useState({
    firstName: '',
    lastName: '',
    fullName: '',
    email: '',
    mobile: '',
    companyWebsite: '',
    industry: ''
  });

  const progressSteps = [
    'Welcome & Confirmation',
    'Analysis Review', 
    'Final Confirmation'
  ];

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

  const copyCurrentUrl = () => {
    navigator.clipboard.writeText(window.location.href);
    toast({
      title: "Link copied!",
      description: "Share link has been copied to clipboard",
    });
  };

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

  const handleEditSection = (section: string) => {
    if (editingSection === section) {
      setEditingSection(null);
      setEditedData({});
    } else {
      setEditingSection(section);
      // Initialize edited data with current section data
      const analysisToUse = currentAnalysis || (sharedData as SharedAnalysisData)?.analysis;
      const currentSection = analysisToUse?.[section as keyof TradieVAAnalysis];
      
      // Deep copy the section data to prevent reference issues
      const sectionCopy = currentSection ? JSON.parse(JSON.stringify(currentSection)) : {};
      setEditedData({ [section]: sectionCopy });
    }
  };

  const updateEditedItem = (section: string, field: string, items: string[]) => {
    setEditedData((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        [field]: items
      }
    }));
  };

  const saveSection = (section: string) => {
    const sectionData = editedData[section];
    if (!sectionData) {
      toast({
        title: "No Changes",
        description: "No changes were made to save."
      });
      return;
    }

    // Update the current analysis with edited data
    setCurrentAnalysis((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        [section]: sectionData
      };
    });
    
    setEditingSection(null);
    setEditedData({});
    toast({
      title: "Section Updated",
      description: "Your changes have been saved."
    });
  };

  // Re-analyze functionality with real-time progress
  const reAnalyzeMutation = useMutation({
    mutationFn: async () => {
      let progressInterval: NodeJS.Timeout | null = null;
      let stepInterval: NodeJS.Timeout | null = null;

      // Show progress modal immediately
      setShowProgressModal(true);
      setAnalysisProgress(0);
      setCurrentStep('Starting analysis...');

      const analysisSteps = [
        'Preparing analysis...',
        'Processing transcript...',
        'Analyzing current challenges...',
        'Extracting company values...',
        'Identifying role specifications...',
        'Building job description...',
        'Creating talent profile...',
        'Calculating confidence scores...',
        'Finalizing results...'
      ];

      // Simulate progress updates
      progressInterval = setInterval(() => {
        setAnalysisProgress(prev => {
          if (prev >= 95) {
            if (progressInterval) clearInterval(progressInterval);
            return 95;
          }
          const increment = Math.random() * 15 + 5; // Random increment between 5-20
          return Math.min(prev + increment, 95);
        });
      }, 1000);

      // Update step messages during progress
      stepInterval = setInterval(() => {
        const randomStep = analysisSteps[Math.floor(Math.random() * analysisSteps.length)];
        setCurrentStep(randomStep);
      }, 2000);

      const cleanupIntervals = () => {
        if (progressInterval) clearInterval(progressInterval);
        if (stepInterval) clearInterval(stepInterval);
      };

      try {
        const response = await fetch(`/api/sales-analysis/meetings/${analysisToDisplay?.meetingId}/analyze`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          credentials: 'include',
        });
        
        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`Failed to start re-analysis: ${response.status} ${errorText}`);
        }
        
        const result = await response.json();
        
        // Complete progress
        cleanupIntervals();
        setAnalysisProgress(100);
        setCurrentStep('Analysis complete!');
        
        // Close modal after a brief delay
        setTimeout(() => {
          setShowProgressModal(false);
        }, 1000);
        
        return result;
      } catch (error) {
        cleanupIntervals();
        setShowProgressModal(false);
        throw error;
      }
    },
    onSuccess: (data) => {
      // Update the current analysis with fresh data
      if (data?.analysis) {
        setCurrentAnalysis(data.analysis);
      }
      
      // Refresh the shared data
      queryClient.invalidateQueries({
        queryKey: [`/api/share-analysis/share/${token}`]
      });
    },
    onError: (error: any) => {
      toast({
        title: "Re-analysis Failed",
        description: error.message || "Failed to start re-analysis. Please try again.",
        variant: "destructive"
      });
    }
  });

  // Confirm and submit functionality
  const confirmSubmitMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch(`/api/share-analysis/share/${token}/confirm`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          updatedAnalysis: currentAnalysis || analysisToDisplay
        })
      });
      if (!response.ok) {
        throw new Error('Failed to confirm and submit analysis');
      }
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Analysis Confirmed",
        description: "Your analysis has been confirmed and all edits have been saved."
      });
      queryClient.invalidateQueries({
        queryKey: [`/api/share-analysis/share/${token}`]
      });
    },
    onError: (error: any) => {
      toast({
        title: "Confirmation Failed",
        description: error.message || "Failed to confirm analysis. Please try again.",
        variant: "destructive"
      });
    }
  });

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
  const analysisToDisplay = currentAnalysis || analysis;

  // Render step content based on current step
  const renderStepContent = () => {
    switch (progressStep) {
      case 1:
        return (
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-8">
            <div className="max-w-2xl mx-auto text-center">
              <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-6">
                Welcome! 👋
              </h2>
              <p className="text-lg text-gray-600 dark:text-gray-300 mb-8">
                We'd like to share and confirm with you how we understand your current challenges and how we may be able to help you.
              </p>
              <p className="text-md text-gray-700 dark:text-gray-300 mb-8">
                Please confirm if this information is correct:
              </p>
              
              {/* Contact Form - Placeholder for now */}
              <div className="text-left space-y-4 bg-gray-50 dark:bg-gray-700 p-6 rounded-lg">
                <p className="text-sm text-gray-500 dark:text-gray-400">Contact form will be implemented in Phase 2</p>
                <p className="text-sm text-gray-600 dark:text-gray-300">
                  Full name: [To be filled]<br/>
                  Email: [To be filled]<br/>
                  Mobile: [To be filled]<br/>
                  Company Website: [To be filled]<br/>
                  Industry: [To be selected from 20 tradie categories]
                </p>
              </div>
              
              {/* Navigation */}
              <div className="flex justify-center mt-8">
                <Button 
                  onClick={() => setProgressStep(2)}
                  size="lg"
                  className="px-8"
                >
                  Continue to Analysis Review
                </Button>
              </div>
            </div>
          </div>
        );
      
      case 2:
        return (
          <div className="space-y-6">
            {/* Overall Confidence */}
            <Card className="bg-white dark:bg-gray-800 shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                    Overall Analysis Confidence
                  </span>
                  <ConfidenceScore score={analysisToDisplay?.overallConfidence || 0} />
                </CardTitle>
              </CardHeader>
              {analysisToDisplay?.missingInformation && analysisToDisplay.missingInformation.length > 0 && (
                <CardContent>
                  <h4 className="text-sm font-medium mb-2 text-gray-700 dark:text-gray-300">Missing Information:</h4>
                  <div className="flex flex-wrap gap-2">
                    {analysisToDisplay.missingInformation.map((info: string, index: number) => (
                      <Badge key={index} variant="outline" className="text-xs">{info}</Badge>
                    ))}
                  </div>
                </CardContent>
              )}
            </Card>

            {/* Analysis sections will be added here - continuing with existing structure */}
            {/* Step 2 Navigation */}
            <div className="flex justify-between items-center pt-8 border-t">
              <Button
                onClick={() => setProgressStep(1)}
                variant="outline"
                size="lg"
                className="flex items-center gap-2"
              >
                ← Back to Welcome
              </Button>
              
              <div className="flex gap-4">
                <Button
                  onClick={() => reAnalyzeMutation.mutate()}
                  disabled={reAnalyzeMutation.isPending}
                  variant="outline"
                  size="lg"
                  className="flex items-center gap-2"
                >
                  <RefreshCw className="w-4 h-4" />
                  {reAnalyzeMutation.isPending ? 'Analyzing...' : 'Analyse Again'}
                </Button>
                
                <Button
                  onClick={() => setProgressStep(3)}
                  size="lg"
                  className="flex items-center gap-2"
                >
                  Continue to Final Review →
                </Button>
              </div>
            </div>
          </div>
        );
      
      case 3:
        return (
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-8">
            <div className="max-w-2xl mx-auto text-center">
              <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-6">
                Final Confirmation
              </h2>
              
              <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-700 rounded-lg p-6 mb-8">
                <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-green-800 dark:text-green-200 mb-2">
                  Analysis Review Complete
                </h3>
                <p className="text-green-700 dark:text-green-300">
                  You have reviewed and confirmed the analysis of your meeting. The insights and recommendations are ready for final acceptance.
                </p>
              </div>

              {/* Summary Information */}
              <div className="text-left bg-gray-50 dark:bg-gray-700 rounded-lg p-6 mb-8">
                <h4 className="font-semibold text-gray-900 dark:text-white mb-4">Summary:</h4>
                <div className="space-y-2 text-sm text-gray-600 dark:text-gray-300">
                  <p><strong>Meeting:</strong> {meeting.title}</p>
                  <p><strong>Date:</strong> {formatDate(meeting.startTime)}</p>
                  <p><strong>Duration:</strong> {formatDuration(meeting.duration)}</p>
                  <p><strong>Overall Confidence:</strong> {Math.round((analysisToDisplay?.overallConfidence || 0) * 100)}%</p>
                </div>
              </div>

              {/* Navigation */}
              <div className="flex justify-between items-center pt-8 border-t">
                <Button
                  onClick={() => setProgressStep(2)}
                  variant="outline"
                  size="lg"
                  className="flex items-center gap-2"
                >
                  ← Back to Analysis Review
                </Button>
                
                <Button
                  onClick={() => acceptAnalysisMutation.mutate()}
                  disabled={acceptAnalysisMutation.isPending}
                  size="lg"
                  className="bg-green-600 hover:bg-green-700 text-white px-8 py-3"
                >
                  <CheckCircle className="w-5 h-5 mr-2" />
                  {acceptAnalysisMutation.isPending ? 'Accepting...' : 'Accept Analysis'}
                </Button>
              </div>
            </div>
          </div>
        );
      
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="max-w-6xl mx-auto p-6">
        {/* Progress Steps */}
        <ProgressSteps 
          currentStep={progressStep}
          totalSteps={3}
          steps={progressSteps}
        />
        
        {/* Header Section */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 dark:bg-blue-900 rounded-lg">
                <TrendingUp className="w-6 h-6 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-1">
                  {meeting.title}
                </h1>
                <div className="flex items-center gap-4 text-sm text-gray-600 dark:text-gray-400">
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
            
            {/* Copy URL Button */}
            <Button
              onClick={copyCurrentUrl}
              variant="outline"
              size="sm"
              className="flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
              Copy Link
            </Button>
          </div>

          {/* Share Info */}
          <div className="flex items-center justify-between pt-4 border-t border-gray-200 dark:border-gray-700">
            <span className="text-sm text-gray-500 dark:text-gray-400">
              This shared analysis is public and accessible via this link
            </span>
            <span className="text-sm text-gray-500 dark:text-gray-400">
              Expires: {formatDate(expiresAt)}
            </span>
          </div>
        </div>

        {/* Step Content */}
        {renderStepContent()}

        {/* Analysis Progress Modal */}
        <AnalysisProgressModal
          isOpen={showProgressModal}
          onClose={() => setShowProgressModal(false)}
          progress={analysisProgress}
          currentStep={currentStep}
        />

      </div>
    </div>
  );
}
