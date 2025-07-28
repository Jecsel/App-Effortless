import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { 
  Brain, 
  TrendingUp, 
  Target, 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  Database,
  Sparkles,
  BarChart3,
  Lightbulb
} from 'lucide-react';

interface IntelligenceDashboardProps {
  intelligenceData: {
    enhancedSuggestions: any[];
    contextualInsights: {
      businessMaturity: string;
      primaryChallenges: string[];
      opportunityAreas: string[];
      recommendedApproach: string;
    };
    confidenceFactors: {
      dataQuality: number;
      contextualRelevance: number;
      historicalAccuracy: number;
      overallReliability: number;
    };
    processingMetrics: {
      analysisDepth: string;
      dataSourcesUsed: string[];
      processingTime: number;
      totalFieldsAnalyzed: number;
    };
  };
  onApplySuggestion: (field: string, value: string) => void;
  onViewDetails: (suggestionId: string) => void;
}

export function IntelligenceDashboard({
  intelligenceData,
  onApplySuggestion,
  onViewDetails
}: IntelligenceDashboardProps) {
  const { enhancedSuggestions, contextualInsights, confidenceFactors, processingMetrics } = intelligenceData;

  // Categorize suggestions by recommended action
  const autoFillSuggestions = enhancedSuggestions.filter(s => s.recommendedAction === 'auto_fill');
  const suggestSuggestions = enhancedSuggestions.filter(s => s.recommendedAction === 'suggest');
  const reviewSuggestions = enhancedSuggestions.filter(s => s.recommendedAction === 'flag_for_review');

  const getDepthColor = (depth: string) => {
    switch (depth) {
      case 'comprehensive': return 'bg-purple-100 text-purple-800';
      case 'deep': return 'bg-blue-100 text-blue-800';
      case 'moderate': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getReliabilityColor = (reliability: number) => {
    if (reliability >= 80) return 'text-green-600';
    if (reliability >= 60) return 'text-yellow-600';
    return 'text-red-600';
  };

  return (
    <div className="space-y-6">
      {/* Intelligence Overview Header */}
      <Card className="border-purple-200 bg-gradient-to-r from-purple-50 to-blue-50">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="relative">
                <Brain className="h-8 w-8 text-purple-600" />
                <Sparkles className="h-4 w-4 text-blue-500 absolute -top-1 -right-1" />
              </div>
              <div>
                <CardTitle className="text-xl">AI Intelligence Layer Active</CardTitle>
                <p className="text-sm text-gray-600">
                  Advanced contextual analysis with {processingMetrics.dataSourcesUsed.length} data sources
                </p>
              </div>
            </div>
            <div className="text-right">
              <Badge className={getDepthColor(processingMetrics.analysisDepth)}>
                {processingMetrics.analysisDepth.toUpperCase()} Analysis
              </Badge>
              <p className="text-xs text-gray-500 mt-1">
                {processingMetrics.processingTime}ms processing
              </p>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Confidence Factors Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <Database className="h-4 w-4 text-blue-500" />
              <span className="text-sm font-medium">Data Quality</span>
            </div>
            <div className="flex items-center gap-2">
              <Progress value={confidenceFactors.dataQuality} className="flex-1 h-2" />
              <span className="text-sm font-bold">{confidenceFactors.dataQuality}%</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <Target className="h-4 w-4 text-green-500" />
              <span className="text-sm font-medium">Relevance</span>
            </div>
            <div className="flex items-center gap-2">
              <Progress value={confidenceFactors.contextualRelevance} className="flex-1 h-2" />
              <span className="text-sm font-bold">{confidenceFactors.contextualRelevance}%</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <Clock className="h-4 w-4 text-purple-500" />
              <span className="text-sm font-medium">Historical</span>
            </div>
            <div className="flex items-center gap-2">
              <Progress value={confidenceFactors.historicalAccuracy} className="flex-1 h-2" />
              <span className="text-sm font-bold">{confidenceFactors.historicalAccuracy}%</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <BarChart3 className="h-4 w-4 text-orange-500" />
              <span className="text-sm font-medium">Overall</span>
            </div>
            <div className="flex items-center gap-2">
              <Progress value={confidenceFactors.overallReliability} className="flex-1 h-2" />
              <span className={`text-sm font-bold ${getReliabilityColor(confidenceFactors.overallReliability)}`}>
                {confidenceFactors.overallReliability}%
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Auto-Fill Suggestions */}
      {autoFillSuggestions.length > 0 && (
        <Card className="border-green-200 bg-green-50/30">
          <CardHeader>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-600" />
              <CardTitle className="text-lg text-green-800">
                High-Confidence Auto-Fill ({autoFillSuggestions.length})
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {autoFillSuggestions.map((suggestion, index) => (
                <div key={index} className="bg-white rounded-lg p-4 border border-green-200">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-medium text-sm">{suggestion.label}</span>
                    <div className="flex gap-1">
                      <Badge variant="outline" className="bg-green-100 text-green-700 text-xs">
                        {suggestion.confidence}%
                      </Badge>
                      <Badge variant="outline" className="bg-blue-100 text-blue-700 text-xs">
                        {suggestion.intelligenceSource.replace('_', ' ')}
                      </Badge>
                    </div>
                  </div>
                  <p className="text-sm text-gray-700 mb-3">{suggestion.value}</p>
                  
                  {/* Contextual Factors Mini-Display */}
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-gray-500">Industry:</span>
                      <span className="font-medium">{suggestion.contextualFactors.industryRelevance}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Stage:</span>
                      <span className="font-medium">{suggestion.contextualFactors.businessStageAlignment}%</span>
                    </div>
                  </div>
                  
                  <Button
                    size="sm"
                    className="w-full mt-3 bg-green-600 hover:bg-green-700"
                    onClick={() => onApplySuggestion(suggestion.field, suggestion.value)}
                  >
                    Auto-Applied ✓
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Suggested Fields */}
      {suggestSuggestions.length > 0 && (
        <Card className="border-blue-200 bg-blue-50/30">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Lightbulb className="h-5 w-5 text-blue-600" />
              <CardTitle className="text-lg text-blue-800">
                Smart Suggestions ({suggestSuggestions.length})
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {suggestSuggestions.map((suggestion, index) => (
                <div key={index} className="bg-white rounded-lg p-4 border border-blue-200">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-medium text-sm">{suggestion.label}</span>
                    <Badge variant="outline" className="bg-blue-100 text-blue-700 text-xs">
                      {suggestion.confidence}% confidence
                    </Badge>
                  </div>
                  <p className="text-sm text-gray-700 mb-3">{suggestion.value}</p>
                  
                  {/* Evidence Preview */}
                  {suggestion.evidence.length > 0 && (
                    <div className="mb-3 p-2 bg-gray-50 rounded text-xs">
                      <span className="font-medium text-gray-600">Evidence: </span>
                      <span className="text-gray-700">
                        "{suggestion.evidence[0].substring(0, 80)}..."
                      </span>
                    </div>
                  )}
                  
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      className="flex-1"
                      onClick={() => onApplySuggestion(suggestion.field, suggestion.value)}
                    >
                      Apply
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onViewDetails(suggestion.field)}
                    >
                      Details
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Review Required */}
      {reviewSuggestions.length > 0 && (
        <Card className="border-yellow-200 bg-yellow-50/30">
          <CardHeader>
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-yellow-600" />
              <CardTitle className="text-lg text-yellow-800">
                Review Required ({reviewSuggestions.length})
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {reviewSuggestions.map((suggestion, index) => (
                <div key={index} className="bg-white rounded-lg p-3 border border-yellow-200">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <span className="font-medium text-sm">{suggestion.label}</span>
                      <p className="text-xs text-gray-600 mt-1">
                        Low confidence - requires manual review
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onViewDetails(suggestion.field)}
                    >
                      Review
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Contextual Business Insights */}
      <Card className="border-purple-200">
        <CardHeader>
          <div className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-purple-600" />
            <CardTitle className="text-lg">Strategic Business Insights</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <h4 className="font-medium text-sm text-gray-900 mb-2">Business Maturity</h4>
            <p className="text-sm text-gray-700">{contextualInsights.businessMaturity}</p>
          </div>
          
          <div>
            <h4 className="font-medium text-sm text-gray-900 mb-2">Primary Challenges</h4>
            <ul className="list-disc list-inside space-y-1">
              {contextualInsights.primaryChallenges.map((challenge, index) => (
                <li key={index} className="text-sm text-gray-700">{challenge}</li>
              ))}
            </ul>
          </div>
          
          <div>
            <h4 className="font-medium text-sm text-gray-900 mb-2">Opportunity Areas</h4>
            <ul className="list-disc list-inside space-y-1">
              {contextualInsights.opportunityAreas.map((opportunity, index) => (
                <li key={index} className="text-sm text-gray-700">{opportunity}</li>
              ))}
            </ul>
          </div>
          
          <div>
            <h4 className="font-medium text-sm text-gray-900 mb-2">Recommended Approach</h4>
            <p className="text-sm text-gray-700">{contextualInsights.recommendedApproach}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}