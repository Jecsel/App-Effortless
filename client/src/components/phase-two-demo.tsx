import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { IntelligenceDashboard } from './intelligence-dashboard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Loader2, Brain, Zap, Target, ArrowRight } from 'lucide-react';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';

interface PhaseTwoDemoProps {
  meetingId: number;
  meetingTitle?: string;
  contactData?: any;
  onComplete: (intelligenceResults: any) => void;
}

export function PhaseTwoDemo({
  meetingId,
  meetingTitle,
  contactData,
  onComplete
}: PhaseTwoDemoProps) {
  const [intelligenceResults, setIntelligenceResults] = useState<any>(null);
  const [selectedSuggestion, setSelectedSuggestion] = useState<string | null>(null);
  const { toast } = useToast();

  // Intelligence analysis mutation
  const intelligenceAnalysisMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest(`/api/intelligence/analyze/${meetingId}`, {
        method: 'POST',
        data: {
          contactData,
          meetingTitle
        }
      });
    },
    onSuccess: (response: any) => {
      if (response?.data) {
        setIntelligenceResults(response.data);
        toast({
          title: "Intelligence Analysis Complete!",
          description: `Advanced AI analyzed ${response.data.processingMetrics.totalFieldsAnalyzed} fields using ${response.data.processingMetrics.dataSourcesUsed.length} data sources.`,
        });
      }
    },
    onError: (error) => {
      console.error('Intelligence analysis failed:', error);
      toast({
        title: "Intelligence Analysis Failed",
        description: "Falling back to standard analysis mode.",
        variant: "destructive"
      });
    }
  });

  const handleRunIntelligentAnalysis = () => {
    intelligenceAnalysisMutation.mutate();
  };

  const handleApplySuggestion = (field: string, value: string) => {
    toast({
      title: "Suggestion Applied",
      description: `${field} updated with intelligent suggestion.`,
    });
  };

  const handleViewDetails = (suggestionId: string) => {
    setSelectedSuggestion(suggestionId);
    // In a real implementation, this would open a detailed modal
    toast({
      title: "Details View",
      description: `Viewing detailed analysis for ${suggestionId}`,
    });
  };

  if (!intelligenceResults) {
    return (
      <div className="w-full max-w-6xl mx-auto p-6">
        {/* Phase 2 Introduction */}
        <Card className="mb-8 border-purple-200 bg-gradient-to-r from-purple-50 via-blue-50 to-indigo-50">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="relative">
                <Brain className="h-10 w-10 text-purple-600" />
                <Zap className="h-5 w-5 text-yellow-500 absolute -top-1 -right-1 animate-pulse" />
              </div>
              <div>
                <CardTitle className="text-2xl">Phase 2: Intelligence Layer</CardTitle>
                <p className="text-gray-600 mt-1">
                  Advanced contextual AI analysis with multi-source intelligence
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
              <div className="text-center">
                <Target className="h-8 w-8 text-blue-600 mx-auto mb-2" />
                <h3 className="font-semibold text-gray-900">Contextual Intelligence</h3>
                <p className="text-sm text-gray-600">
                  Analyzes business stage, industry context, and urgency levels
                </p>
              </div>
              <div className="text-center">
                <Brain className="h-8 w-8 text-purple-600 mx-auto mb-2" />
                <h3 className="font-semibold text-gray-900">Multi-Source Analysis</h3>
                <p className="text-sm text-gray-600">
                  Combines transcript, GHL data, and historical analyses
                </p>
              </div>
              <div className="text-center">
                <Zap className="h-8 w-8 text-yellow-600 mx-auto mb-2" />
                <h3 className="font-semibold text-gray-900">Smart Confidence</h3>
                <p className="text-sm text-gray-600">
                  Advanced confidence scoring with contextual factors
                </p>
              </div>
            </div>

            <div className="text-center">
              <Button
                onClick={handleRunIntelligentAnalysis}
                disabled={intelligenceAnalysisMutation.isPending}
                className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white px-8 py-3 text-lg"
                size="lg"
              >
                {intelligenceAnalysisMutation.isPending ? (
                  <>
                    <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                    Running Intelligence Analysis...
                  </>
                ) : (
                  <>
                    <Brain className="h-5 w-5 mr-2" />
                    Run Intelligence Analysis
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Processing State */}
        {intelligenceAnalysisMutation.isPending && (
          <Card className="border-blue-200 bg-blue-50/30">
            <CardContent className="p-8 text-center">
              <div className="relative mb-4">
                <Brain className="h-16 w-16 text-blue-600 mx-auto animate-pulse" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <Loader2 className="h-8 w-8 text-purple-600 animate-spin" />
                </div>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                Processing Intelligence Layer
              </h3>
              <p className="text-gray-600 mb-4">
                Advanced AI is analyzing contextual factors, business stage, and multi-source data...
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
                <div className="flex items-center justify-center gap-2 p-3 bg-white rounded-lg">
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-bounce"></div>
                  <span>Analyzing transcript context</span>
                </div>
                <div className="flex items-center justify-center gap-2 p-3 bg-white rounded-lg">
                  <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                  <span>Gathering GHL data</span>
                </div>
                <div className="flex items-center justify-center gap-2 p-3 bg-white rounded-lg">
                  <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                  <span>Calculating confidence factors</span>
                </div>
                <div className="flex items-center justify-center gap-2 p-3 bg-white rounded-lg">
                  <div className="w-2 h-2 bg-yellow-500 rounded-full animate-bounce" style={{ animationDelay: '0.3s' }}></div>
                  <span>Generating insights</span>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Phase 2 Features Preview */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-8">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Enhanced Features</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3">
                <li className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                  <span className="text-sm">Business stage detection (startup/growing/established/scaling)</span>
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                  <span className="text-sm">Urgency level assessment (low/medium/high/critical)</span>
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-purple-500 rounded-full"></div>
                  <span className="text-sm">Contextual confidence scoring with 4 factors</span>
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-yellow-500 rounded-full"></div>
                  <span className="text-sm">Multi-source intelligence integration</span>
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                  <span className="text-sm">Strategic business insights generation</span>
                </li>
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Intelligence Sources</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <span className="text-sm font-medium">Meeting Transcript</span>
                  <Badge variant="outline" className="bg-green-100 text-green-700">Primary</Badge>
                </div>
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <span className="text-sm font-medium">GHL Contact Data</span>
                  <Badge variant="outline" className="bg-blue-100 text-blue-700">Secondary</Badge>
                </div>
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <span className="text-sm font-medium">Previous Analyses</span>
                  <Badge variant="outline" className="bg-purple-100 text-purple-700">Historical</Badge>
                </div>
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <span className="text-sm font-medium">Industry Context</span>
                  <Badge variant="outline" className="bg-yellow-100 text-yellow-700">Contextual</Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-6xl mx-auto p-6">
      {/* Success Header */}
      <Card className="mb-6 border-green-200 bg-gradient-to-r from-green-50 to-blue-50">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Brain className="h-8 w-8 text-green-600" />
              <div>
                <CardTitle className="text-xl text-green-800">
                  Phase 2 Intelligence Analysis Complete
                </CardTitle>
                <p className="text-sm text-gray-600">
                  {intelligenceResults.processingMetrics.analysisDepth} analysis in {intelligenceResults.processingMetrics.processingTime}ms
                </p>
              </div>
            </div>
            <div className="text-right">
              <Badge className="bg-green-100 text-green-800 mb-1">
                Phase 2 Complete
              </Badge>
              <p className="text-xs text-gray-500">
                {intelligenceResults.processingMetrics.totalFieldsAnalyzed} fields analyzed
              </p>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Intelligence Dashboard */}
      <IntelligenceDashboard
        intelligenceData={intelligenceResults}
        onApplySuggestion={handleApplySuggestion}
        onViewDetails={handleViewDetails}
      />

      {/* Next Steps */}
      <Card className="mt-8 bg-gradient-to-r from-purple-50 to-blue-50">
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-1">
                Ready for Phase 3?
              </h3>
              <p className="text-sm text-gray-600">
                Phase 2 intelligence layer is complete. Phase 3 will add industry-specific adaptations.
              </p>
            </div>
            
            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={() => window.location.reload()}
                className="min-w-[120px]"
              >
                Reset Demo
              </Button>
              
              <Button
                onClick={() => onComplete(intelligenceResults)}
                className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white min-w-[140px]"
                size="lg"
              >
                <ArrowRight className="h-4 w-4 mr-2" />
                Continue to Phase 3
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}