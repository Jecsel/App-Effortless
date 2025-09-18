/**
 * Interactive V2 Results Dashboard Component
 * 
 * Displays completed V2 analyses for the current user on the dashboard.
 * Shows analysis summaries with key insights and completion dates.
 */

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Calendar, 
  User, 
  Building2, 
  TrendingUp, 
  Eye, 
  Download, 
  BarChart3,
  CheckCircle2,
  Clock,
  Sparkles
} from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { format } from 'date-fns';

// =============================================================================
// TYPES
// =============================================================================

interface WorkflowStorageEntry {
  id: string;
  workflow: {
    step1: {
      fullName: string;
      email: string;
      mobile: string;
      techComfortLevel: string;
      passions: string[];
      personality: string[];
    };
    step2: {
      website: string;
      industryType: string;
      businessDescription: string;
      businessRunningLength: string;
      primaryClientTypes: string[];
      coreCompanyValues: string[];
      currentSoftwareTools: string[];
      revenueModel: string;
      currentChallenges: string[];
    };
    step3: {
      currentChallenges: string[];
      currentTools: string[];
      timeAllocation: {
        adminWork: number;
        clientWork: number;
        businessDevelopment: number;
        other: number;
      };
      teamStructure: {
        totalEmployees: number;
        roles: string[];
        remoteWorkArrangement: string;
      };
    };
  };
  state: {
    currentStep: string;
    completedSteps: string[];
  };
  metadata: {
    userId: string;
    createdAt: string;
    updatedAt: string;
    completedAt: string;
  };
}

interface V2ResultsData {
  workflows: WorkflowStorageEntry[];
  count: number;
}

interface V2ResultsResponse {
  success: boolean;
  data: V2ResultsData;
  message?: string;
  timestamp: string;
  requestId: string;
}

// =============================================================================
// COMPONENT INTERFACES
// =============================================================================

interface InteractiveV2ResultsProps {
  className?: string;
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export default function InteractiveV2Results({ className = "" }: InteractiveV2ResultsProps) {
  const { user } = useAuth();
  const [expandedAnalysis, setExpandedAnalysis] = useState<string | null>(null);

  // Query to fetch user's completed V2 analyses
  const { data: results, isLoading, error } = useQuery<V2ResultsResponse>({
    queryKey: ['/api/v2/interactive/user', user?.id?.toString(), 'completed'],
    enabled: !!user?.id,
    staleTime: 60000, // Cache for 1 minute
    retry: 2, // Retry failed requests twice
    retryDelay: attemptIndex => Math.min(1000 * 2 ** attemptIndex, 30000),
  });

  if (!user) {
    return null;
  }

  if (isLoading) {
    return (
      <Card className={className} data-testid="v2-results-loading">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <BarChart3 className="h-5 w-5" />
            <span>Interactive V2 Analyses</span>
          </CardTitle>
          <CardDescription>Loading your completed business analyses...</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="animate-pulse">
                <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                <div className="h-3 bg-gray-200 rounded w-1/2"></div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className={className} data-testid="v2-results-error">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2 text-error">
            <BarChart3 className="h-5 w-5" />
            <span>Interactive V2 Analyses</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Alert variant="destructive">
            <AlertDescription>
              Failed to load your V2 analyses. Please try refreshing the page.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  if (!results?.data || results.data.count === 0) {
    return (
      <Card className={className} data-testid="v2-results-empty">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <BarChart3 className="h-5 w-5 text-muted-foreground" />
            <span>Interactive V2 Analyses</span>
          </CardTitle>
          <CardDescription>
            Complete your first Interactive V2 business analysis to see results here.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <Sparkles className="h-8 w-8 text-primary" />
            </div>
            <p className="text-muted-foreground mb-4">
              No completed V2 analyses yet. Your comprehensive business insights will appear here once completed.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const toggleExpanded = (analysisId: string) => {
    setExpandedAnalysis(expandedAnalysis === analysisId ? null : analysisId);
  };

  const formatTimeAllocation = (allocation: any) => {
    const total = allocation.adminWork + allocation.clientWork + allocation.businessDevelopment + allocation.other;
    if (total === 0) return null;
    
    return {
      admin: Math.round((allocation.adminWork / total) * 100),
      client: Math.round((allocation.clientWork / total) * 100),
      business: Math.round((allocation.businessDevelopment / total) * 100),
      other: Math.round((allocation.other / total) * 100)
    };
  };

  return (
    <Card className={className} data-testid="v2-results">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center space-x-2">
              <BarChart3 className="h-5 w-5 text-primary" />
              <span>Interactive V2 Analyses</span>
              <Badge variant="secondary">{results.data?.count || 0}</Badge>
            </CardTitle>
            <CardDescription>
              Your completed comprehensive business analyses and insights
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <div className="space-y-4">
          {results.data?.workflows?.map((analysis) => {
            const isExpanded = expandedAnalysis === analysis.id;
            const timeAllocation = formatTimeAllocation(analysis.workflow.step3.timeAllocation);
            
            return (
              <div
                key={analysis.id}
                className="border rounded-lg p-4 hover:bg-gray-50 transition-colors"
                data-testid={`v2-analysis-${analysis.id}`}
              >
                {/* Analysis Header */}
                <div className="flex items-start justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center space-x-3">
                      <CheckCircle2 className="h-5 w-5 text-success" />
                      <h4 className="font-semibold text-gray-900">
                        Business Analysis - {analysis.workflow.step2.industryType}
                      </h4>
                      <Badge variant="outline" className="text-xs">
                        {analysis.workflow.step2.businessRunningLength.replace('-', ' ')}
                      </Badge>
                    </div>
                    
                    <div className="flex items-center space-x-4 text-sm text-gray-600">
                      <div className="flex items-center space-x-1">
                        <Calendar className="h-4 w-4" />
                        <span>
                          Completed {format(new Date(analysis.metadata.completedAt), 'MMM dd, yyyy')}
                        </span>
                      </div>
                      <div className="flex items-center space-x-1">
                        <User className="h-4 w-4" />
                        <span>{analysis.workflow.step1.fullName}</span>
                      </div>
                    </div>
                  </div>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => toggleExpanded(analysis.id)}
                    data-testid={`button-toggle-analysis-${analysis.id}`}
                  >
                    <Eye className="h-4 w-4 mr-1" />
                    {isExpanded ? 'Hide' : 'View'} Details
                  </Button>
                </div>

                {/* Quick Summary */}
                <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                  <div className="flex items-center space-x-2">
                    <Building2 className="h-4 w-4 text-blue-500" />
                    <span className="text-gray-600">Industry:</span>
                    <span className="font-medium">{analysis.workflow.step2.industryType}</span>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <User className="h-4 w-4 text-green-500" />
                    <span className="text-gray-600">Team Size:</span>
                    <span className="font-medium">{analysis.workflow.step3.teamStructure.totalEmployees}</span>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <TrendingUp className="h-4 w-4 text-orange-500" />
                    <span className="text-gray-600">Challenges:</span>
                    <span className="font-medium">{analysis.workflow.step2.currentChallenges.length}</span>
                  </div>
                </div>

                {/* Expanded Details */}
                {isExpanded && (
                  <div className="mt-6 pt-4 border-t space-y-6">
                    {/* Personal Profile */}
                    <div>
                      <h5 className="font-medium text-gray-900 mb-3 flex items-center">
                        <User className="h-4 w-4 mr-2" />
                        Personal Profile
                      </h5>
                      <div className="bg-gray-50 rounded-lg p-4 space-y-2">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                          <div>
                            <span className="text-gray-600">Tech Comfort:</span>
                            <span className="ml-2 font-medium capitalize">
                              {analysis.workflow.step1.techComfortLevel}
                            </span>
                          </div>
                          <div>
                            <span className="text-gray-600">Passions:</span>
                            <span className="ml-2 font-medium">
                              {analysis.workflow.step1.passions.slice(0, 3).join(', ')}
                              {analysis.workflow.step1.passions.length > 3 && '...'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Business Core */}
                    <div>
                      <h5 className="font-medium text-gray-900 mb-3 flex items-center">
                        <Building2 className="h-4 w-4 mr-2" />
                        Business Core
                      </h5>
                      <div className="bg-gray-50 rounded-lg p-4 space-y-3">
                        <p className="text-sm text-gray-700">
                          {analysis.workflow.step2.businessDescription.substring(0, 200)}
                          {analysis.workflow.step2.businessDescription.length > 200 && '...'}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {analysis.workflow.step2.currentChallenges.slice(0, 4).map((challenge, idx) => (
                            <Badge key={idx} variant="outline" className="text-xs">
                              {challenge}
                            </Badge>
                          ))}
                          {analysis.workflow.step2.currentChallenges.length > 4 && (
                            <Badge variant="secondary" className="text-xs">
                              +{analysis.workflow.step2.currentChallenges.length - 4} more
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Operational Insights */}
                    <div>
                      <h5 className="font-medium text-gray-900 mb-3 flex items-center">
                        <TrendingUp className="h-4 w-4 mr-2" />
                        Operational Insights
                      </h5>
                      <div className="bg-gray-50 rounded-lg p-4 space-y-3">
                        {timeAllocation && (
                          <div>
                            <h6 className="text-sm font-medium text-gray-900 mb-2">Time Allocation</h6>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                              <div className="text-center">
                                <div className="text-lg font-semibold text-blue-600">{timeAllocation.client}%</div>
                                <div className="text-gray-600">Client Work</div>
                              </div>
                              <div className="text-center">
                                <div className="text-lg font-semibold text-orange-600">{timeAllocation.admin}%</div>
                                <div className="text-gray-600">Admin Work</div>
                              </div>
                              <div className="text-center">
                                <div className="text-lg font-semibold text-green-600">{timeAllocation.business}%</div>
                                <div className="text-gray-600">Business Dev</div>
                              </div>
                              <div className="text-center">
                                <div className="text-lg font-semibold text-gray-600">{timeAllocation.other}%</div>
                                <div className="text-gray-600">Other</div>
                              </div>
                            </div>
                          </div>
                        )}
                        
                        <div>
                          <h6 className="text-sm font-medium text-gray-900 mb-2">Current Tools</h6>
                          <div className="flex flex-wrap gap-1">
                            {analysis.workflow.step3.currentTools.slice(0, 6).map((tool, idx) => (
                              <Badge key={idx} variant="secondary" className="text-xs">
                                {tool}
                              </Badge>
                            ))}
                            {analysis.workflow.step3.currentTools.length > 6 && (
                              <Badge variant="outline" className="text-xs">
                                +{analysis.workflow.step3.currentTools.length - 6}
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}