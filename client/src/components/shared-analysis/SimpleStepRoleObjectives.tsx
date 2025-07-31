// Simplified Step 4 Role Objectives viewer to bypass infinite loop issues
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Loader2, Target, Clock, Users, AlertTriangle, CheckCircle } from 'lucide-react';
import { apiRequest } from '@/lib/queryClient';

interface SimpleStepRoleObjectivesProps {
  shareToken: string;
}

interface EnhancedObjective {
  objective: string;
  measurableMetric?: string;
  timeline?: string;
  dependencies?: string[];
  priority: 'high' | 'medium' | 'low';
  category: 'operational' | 'technical' | 'communication' | 'growth' | 'efficiency';
  estimatedHours?: number;
  successCriteria?: string[];
  riskFactors?: string[];
  confidence: number;
  evidence?: Array<{
    quote: string;
    speaker: string;
    context: string;
  }>;
}

export function SimpleStepRoleObjectives({ shareToken }: SimpleStepRoleObjectivesProps) {
  // Fetch step 4 data directly
  const { data: stepData, isLoading, error } = useQuery({
    queryKey: [`/api/shared-workflow/${shareToken}/step/4/data`],
    queryFn: async () => {
      const response = await apiRequest(`/api/shared-workflow/${shareToken}/step/4/data`);
      return response;
    },
    staleTime: 30000,
    retry: 1,
  });

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto mt-8">
        <Card>
          <CardContent className="flex items-center justify-center py-8">
            <div className="text-center space-y-4">
              <Loader2 className="w-8 h-8 animate-spin mx-auto" />
              <h3 className="text-lg font-medium">Loading Core Role Objectives</h3>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-4xl mx-auto mt-8">
        <Card>
          <CardContent className="flex items-center justify-center py-8">
            <div className="text-center space-y-4">
              <AlertTriangle className="w-8 h-8 text-red-500 mx-auto" />
              <h3 className="text-lg font-medium">Failed to Load Objectives</h3>
              <p className="text-gray-600">Please try refreshing the page</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Extract enhanced objectives from metadata
  const enhancedObjectives = stepData?.metadata?.enhancedObjectives || [];
  const analysisMetadata = stepData?.metadata || {};

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'bg-red-100 text-red-800 border-red-200';
      case 'medium': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'low': return 'bg-green-100 text-green-800 border-green-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'operational': return <Target className="w-4 h-4" />;
      case 'technical': return <CheckCircle className="w-4 h-4" />;
      case 'communication': return <Users className="w-4 h-4" />;
      case 'growth': return <Clock className="w-4 h-4" />;
      default: return <Target className="w-4 h-4" />;
    }
  };

  return (
    <div className="max-w-6xl mx-auto mt-8 space-y-6">
      {/* Header */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target className="w-6 h-6" />
            Core Role Objectives
          </CardTitle>
          {analysisMetadata.industryDetected && (
            <p className="text-sm text-gray-600">
              Industry: {analysisMetadata.industryDetected} • 
              {enhancedObjectives.length} objectives • 
              Confidence: {Math.round((analysisMetadata.confidenceBreakdown?.aiGenerated || 0) * 100)}%
            </p>
          )}
        </CardHeader>
      </Card>

      {/* Enhanced Objectives */}
      {enhancedObjectives.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {enhancedObjectives.map((objective: EnhancedObjective, index: number) => (
            <Card key={index} className="border-l-4 border-l-blue-500">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-2">
                    {getCategoryIcon(objective.category)}
                    <Badge variant="outline" className={getPriorityColor(objective.priority)}>
                      {objective.priority}
                    </Badge>
                  </div>
                  <div className="text-sm text-gray-500">
                    {Math.round(objective.confidence * 100)}% confidence
                  </div>
                </div>
                <CardTitle className="text-base leading-6">
                  {objective.objective}
                </CardTitle>
              </CardHeader>
              
              <CardContent className="space-y-4">
                {/* Measurable Metric */}
                {objective.measurableMetric && (
                  <div className="bg-blue-50 p-3 rounded-lg">
                    <div className="flex items-center gap-2 mb-1">
                      <Target className="w-4 h-4 text-blue-600" />
                      <span className="font-medium text-blue-900">Target</span>
                    </div>
                    <p className="text-sm text-blue-800">{objective.measurableMetric}</p>
                  </div>
                )}

                {/* Timeline & Hours */}
                <div className="flex gap-4">
                  {objective.timeline && (
                    <div className="flex items-center gap-1 text-sm text-gray-600">
                      <Clock className="w-4 h-4" />
                      {objective.timeline}
                    </div>
                  )}
                  {objective.estimatedHours && (
                    <div className="text-sm text-gray-600">
                      {objective.estimatedHours}h estimated
                    </div>
                  )}
                </div>

                {/* Dependencies */}
                {objective.dependencies && objective.dependencies.length > 0 && (
                  <div>
                    <div className="font-medium text-sm text-gray-700 mb-2">Dependencies:</div>
                    <div className="flex flex-wrap gap-1">
                      {objective.dependencies.map((dep, depIndex) => (
                        <Badge key={depIndex} variant="secondary" className="text-xs">
                          {dep}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {/* Evidence */}
                {objective.evidence && objective.evidence.length > 0 && (
                  <div className="bg-gray-50 p-3 rounded-lg">
                    <div className="font-medium text-sm text-gray-700 mb-2">Evidence:</div>
                    {objective.evidence.map((evidence, evidenceIndex) => (
                      <div key={evidenceIndex} className="mb-2 last:mb-0">
                        <blockquote className="text-sm italic text-gray-600 border-l-2 border-gray-300 pl-3">
                          "{evidence.quote}"
                        </blockquote>
                        <div className="text-xs text-gray-500 mt-1">
                          — {evidence.speaker} | {evidence.context}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Success Criteria */}
                {objective.successCriteria && objective.successCriteria.length > 0 && (
                  <div>
                    <div className="font-medium text-sm text-gray-700 mb-2">Success Criteria:</div>
                    <ul className="text-sm text-gray-600 space-y-1">
                      {objective.successCriteria.map((criteria, criteriaIndex) => (
                        <li key={criteriaIndex} className="flex items-start gap-2">
                          <CheckCircle className="w-3 h-3 text-green-600 mt-0.5 flex-shrink-0" />
                          {criteria}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Risk Factors */}
                {objective.riskFactors && objective.riskFactors.length > 0 && (
                  <div>
                    <div className="font-medium text-sm text-gray-700 mb-2">Risk Factors:</div>
                    <ul className="text-sm text-gray-600 space-y-1">
                      {objective.riskFactors.map((risk, riskIndex) => (
                        <li key={riskIndex} className="flex items-start gap-2">
                          <AlertTriangle className="w-3 h-3 text-amber-600 mt-0.5 flex-shrink-0" />
                          {risk}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="flex items-center justify-center py-8">
            <div className="text-center space-y-4">
              <Target className="w-8 h-8 text-gray-400 mx-auto" />
              <h3 className="text-lg font-medium">No Enhanced Objectives Available</h3>
              <p className="text-gray-600">Enhanced objectives will appear here after AI analysis</p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}