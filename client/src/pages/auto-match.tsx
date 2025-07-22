import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { 
  Play,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  Users,
  Calendar,
  Zap,
  Mail,
  User,
  Phone
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

interface MatchingResult {
  totalProcessed: number;
  successfulMatches: number;
  highConfidenceMatches: number;
  lowConfidenceMatches: number;
  failedMatches: number;
}

interface MatchingStats {
  totalMeetings: number;
  linkedMeetings: number;
  unlinkedMeetings: number;
  averageConfidence: number;
  matchMethodBreakdown: Record<string, number>;
}

export default function AutoMatchPage() {
  const queryClient = useQueryClient();
  const [lastMatchResult, setLastMatchResult] = useState<MatchingResult | null>(null);

  // Get current matching statistics
  const { data: stats, isLoading: statsLoading } = useQuery<MatchingStats>({
    queryKey: ['/api/ghl/matching-stats'],
  });

  // Auto-match mutation
  const autoMatchMutation = useMutation({
    mutationFn: async (): Promise<MatchingResult> => {
      const response = await fetch('/api/ghl/auto-match-meetings', {
        method: 'POST',
        credentials: 'include',
      });
      if (!response.ok) {
        throw new Error('Failed to run auto-match');
      }
      return response.json();
    },
    onSuccess: (data: MatchingResult) => {
      setLastMatchResult(data);
      queryClient.invalidateQueries({ queryKey: ['/api/ghl/matching-stats'] });
      queryClient.invalidateQueries({ queryKey: ['/api/ghl/customers/meeting-counts'] });
    },
  });

  const handleAutoMatch = () => {
    autoMatchMutation.mutate();
  };

  if (statsLoading) {
    return (
      <div className="container mx-auto p-6">
        <div className="text-center">Loading matching statistics...</div>
      </div>
    );
  }

  const completionPercentage = stats ? Math.round((stats.linkedMeetings / stats.totalMeetings) * 100) : 0;

  return (
    <div className="container mx-auto p-6">
      {/* Header */}
      <div className="flex items-center space-x-2 mb-6">
        <Zap className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">Auto-Match Meetings</h1>
      </div>

      {/* Overview Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <Card>
          <CardContent className="p-4 text-center">
            <Calendar className="h-8 w-8 mx-auto mb-2 text-blue-600" />
            <div className="text-2xl font-bold text-blue-600">{stats?.totalMeetings || 0}</div>
            <div className="text-sm text-gray-600">Total Meetings</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4 text-center">
            <CheckCircle2 className="h-8 w-8 mx-auto mb-2 text-green-600" />
            <div className="text-2xl font-bold text-green-600">{stats?.linkedMeetings || 0}</div>
            <div className="text-sm text-gray-600">Linked to Contacts</div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 text-center">
            <AlertCircle className="h-8 w-8 mx-auto mb-2 text-orange-600" />
            <div className="text-2xl font-bold text-orange-600">{stats?.unlinkedMeetings || 0}</div>
            <div className="text-sm text-gray-600">Unlinked Meetings</div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 text-center">
            <TrendingUp className="h-8 w-8 mx-auto mb-2 text-purple-600" />
            <div className="text-2xl font-bold text-purple-600">{stats?.averageConfidence || 0}%</div>
            <div className="text-sm text-gray-600">Avg Confidence</div>
          </CardContent>
        </Card>
      </div>

      {/* Progress Overview */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Matching Progress</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>Meetings Linked to Customers</span>
              <span>{completionPercentage}%</span>
            </div>
            <Progress value={completionPercentage} className="w-full" />
          </div>
          
          <div className="text-sm text-gray-600">
            {stats?.linkedMeetings} of {stats?.totalMeetings} meetings have been linked to GHL contacts
          </div>
        </CardContent>
      </Card>

      {/* Matching Methods Breakdown */}
      {stats?.matchMethodBreakdown && Object.keys(stats.matchMethodBreakdown).length > 0 && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Matching Methods</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {Object.entries(stats.matchMethodBreakdown).map(([method, count]) => (
                <div key={method} className="flex items-center space-x-3 p-3 border rounded-lg">
                  {method === 'email' && <Mail className="h-5 w-5 text-blue-600" />}
                  {method === 'name' && <User className="h-5 w-5 text-green-600" />}
                  {method === 'phone' && <Phone className="h-5 w-5 text-orange-600" />}
                  <div>
                    <div className="font-medium capitalize">{method} Match</div>
                    <div className="text-sm text-gray-600">{count} meetings</div>
                    <Badge variant="outline" className="text-xs mt-1">
                      {method === 'email' && '95% confidence'}
                      {method === 'name' && '70% confidence'}
                      {method === 'phone' && '80% confidence'}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Auto-Match Action */}
      <Card>
        <CardHeader>
          <CardTitle>Run Auto-Match</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <h3 className="font-medium">Matching Strategies:</h3>
            <ul className="text-sm text-gray-600 space-y-1">
              <li>• <strong>Email matching</strong> - Most reliable (95% confidence)</li>
              <li>• <strong>Name matching</strong> - Secondary (70% confidence)</li>
              <li>• <strong>Phone matching</strong> - Backup (80% confidence)</li>
              <li>• <strong>Manual linking</strong> - 100% confidence when user verifies</li>
            </ul>
          </div>

          <div className="pt-4">
            <Button
              onClick={handleAutoMatch}
              disabled={autoMatchMutation.isPending}
              size="lg"
              className="w-full md:w-auto"
            >
              <Play className="h-4 w-4 mr-2" />
              {autoMatchMutation.isPending ? 'Running Auto-Match...' : 'Start Auto-Match'}
            </Button>
          </div>

          {autoMatchMutation.isPending && (
            <Alert>
              <Zap className="h-4 w-4" />
              <AlertDescription>
                Auto-matching is in progress. This may take a few minutes to process all {stats?.unlinkedMeetings} unlinked meetings...
              </AlertDescription>
            </Alert>
          )}

          {lastMatchResult && (
            <Alert>
              <CheckCircle2 className="h-4 w-4" />
              <AlertDescription>
                <div className="space-y-1">
                  <div><strong>Auto-matching completed!</strong></div>
                  <div>• {lastMatchResult.successfulMatches} new matches created</div>
                  <div>• {lastMatchResult.totalProcessed} meetings processed</div>
                  <div>• {lastMatchResult.highConfidenceMatches} high confidence matches</div>
                  <div>• {lastMatchResult.lowConfidenceMatches} medium confidence matches</div>
                </div>
              </AlertDescription>
            </Alert>
          )}

          {autoMatchMutation.error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                Failed to run auto-match: {autoMatchMutation.error.message}
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}