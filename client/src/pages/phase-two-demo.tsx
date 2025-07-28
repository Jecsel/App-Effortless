import { useState } from 'react';
import { PhaseTwoDemo } from '@/components/phase-two-demo';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Brain, CheckCircle, Target, Zap } from 'lucide-react';

export default function PhaseTwoDemoPage() {
  const [completedResults, setCompletedResults] = useState<any>(null);

  // Demo meeting data
  const demoMeetingData = {
    id: 1658,
    title: "TradieVA Strategy Session - Advanced Intelligence Demo",
    contactData: {
      fullName: "John Smith",
      email: "john@smithelectrical.com",
      mobile: "(555) 123-4567",
      industry: "Electrical Services"
    }
  };

  const handlePhaseComplete = (results: any) => {
    setCompletedResults(results);
  };

  if (!completedResults) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-blue-50">
        <div className="container mx-auto py-8">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="flex items-center justify-center gap-2 mb-4">
              <Brain className="h-10 w-10 text-purple-600" />
              <h1 className="text-3xl md:text-4xl font-bold text-gray-900">
                Phase 2: Intelligence Layer Demo
              </h1>
            </div>
            <p className="text-lg text-gray-600 max-w-3xl mx-auto mb-4">
              Experience the advanced AI intelligence layer that adds contextual analysis, 
              multi-source data integration, and strategic business insights to form completion.
            </p>
            
            {/* Phase Progress */}
            <div className="flex items-center justify-center gap-4 mb-6">
              <Badge className="bg-green-100 text-green-700 px-4 py-2">
                ✓ Phase 1: Foundation Complete
              </Badge>
              <Badge className="bg-blue-100 text-blue-700 px-4 py-2 animate-pulse">
                → Phase 2: Intelligence Layer (Active)
              </Badge>
              <Badge variant="outline" className="bg-gray-100 text-gray-700 px-4 py-2">
                Phase 3: Industry Adaptation
              </Badge>
            </div>
          </div>

          {/* Intelligence Features Overview */}
          <div className="mb-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
              <Card className="border-purple-200 bg-purple-50/30">
                <CardHeader className="text-center">
                  <Target className="h-8 w-8 text-purple-600 mx-auto mb-2" />
                  <CardTitle className="text-lg">Contextual Intelligence</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2 text-sm text-gray-600">
                    <li>• Business stage detection (startup → scaling)</li>
                    <li>• Urgency level assessment</li>
                    <li>• Industry-specific relevance scoring</li>
                    <li>• Historical accuracy tracking</li>
                  </ul>
                </CardContent>
              </Card>

              <Card className="border-blue-200 bg-blue-50/30">
                <CardHeader className="text-center">
                  <Brain className="h-8 w-8 text-blue-600 mx-auto mb-2" />
                  <CardTitle className="text-lg">Multi-Source Analysis</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2 text-sm text-gray-600">
                    <li>• Transcript content analysis</li>
                    <li>• GHL contact data integration</li>
                    <li>• Previous analyses correlation</li>
                    <li>• Cross-source validation</li>
                  </ul>
                </CardContent>
              </Card>

              <Card className="border-yellow-200 bg-yellow-50/30">
                <CardHeader className="text-center">
                  <Zap className="h-8 w-8 text-yellow-600 mx-auto mb-2" />
                  <CardTitle className="text-lg">Enhanced Confidence</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2 text-sm text-gray-600">
                    <li>• 4-factor confidence scoring</li>
                    <li>• Intelligent action recommendations</li>
                    <li>• Evidence-based suggestions</li>
                    <li>• Strategic business insights</li>
                  </ul>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Phase Two Demo Component */}
          <PhaseTwoDemo
            meetingId={demoMeetingData.id}
            meetingTitle={demoMeetingData.title}
            contactData={demoMeetingData.contactData}
            onComplete={handlePhaseComplete}
          />
        </div>
      </div>
    );
  }

  // Completion Success State
  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-purple-50">
      <div className="container mx-auto py-12">
        <div className="max-w-5xl mx-auto">
          {/* Success Header */}
          <div className="text-center mb-8">
            <CheckCircle className="h-16 w-16 text-green-600 mx-auto mb-4" />
            <h1 className="text-3xl font-bold text-gray-900 mb-2">
              Phase 2: Intelligence Layer Complete!
            </h1>
            <p className="text-lg text-gray-600">
              Advanced contextual AI analysis successfully demonstrated
            </p>
          </div>

          {/* Intelligence Metrics */}
          <Card className="mb-8">
            <CardHeader>
              <CardTitle className="text-xl">Intelligence Analysis Results</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="text-center">
                  <div className="text-2xl font-bold text-purple-600">
                    {completedResults.processingMetrics.analysisDepth.toUpperCase()}
                  </div>
                  <div className="text-sm text-gray-600">Analysis Depth</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-600">
                    {completedResults.processingMetrics.dataSourcesUsed.length}
                  </div>
                  <div className="text-sm text-gray-600">Data Sources</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600">
                    {completedResults.confidenceFactors.overallReliability}%
                  </div>
                  <div className="text-sm text-gray-600">Overall Reliability</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-yellow-600">
                    {completedResults.processingMetrics.processingTime}ms
                  </div>
                  <div className="text-sm text-gray-600">Processing Time</div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Intelligence Insights Summary */}
          <Card className="mb-8">
            <CardHeader>
              <CardTitle className="text-xl">Strategic Business Insights</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h3 className="font-semibold text-gray-900 mb-3">Business Analysis</h3>
                  <p className="text-sm text-gray-700 mb-3">
                    <strong>Maturity:</strong> {completedResults.contextualInsights.businessMaturity}
                  </p>
                  <p className="text-sm text-gray-700">
                    <strong>Approach:</strong> {completedResults.contextualInsights.recommendedApproach}
                  </p>
                </div>

                <div>
                  <h3 className="font-semibold text-gray-900 mb-3">Key Opportunities</h3>
                  <ul className="list-disc list-inside space-y-1">
                    {completedResults.contextualInsights.opportunityAreas.slice(0, 4).map((opportunity: string, index: number) => (
                      <li key={index} className="text-sm text-gray-700">{opportunity}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Phase Progress */}
          <div className="text-center">
            <div className="flex flex-wrap justify-center gap-2 mb-6">
              <Badge className="bg-green-100 text-green-700 px-4 py-2">
                ✓ Phase 1: Foundation Complete
              </Badge>
              <Badge className="bg-green-100 text-green-700 px-4 py-2">
                ✓ Phase 2: Intelligence Layer Complete
              </Badge>
              <Badge className="bg-yellow-100 text-yellow-700 px-4 py-2">
                → Phase 3: Industry Adaptation (Next)
              </Badge>
            </div>
            
            <p className="text-gray-600">
              Phase 2 intelligence layer successfully demonstrated advanced contextual analysis with {completedResults.enhancedSuggestions.length} enhanced field suggestions and multi-source data integration.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}