import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertCircle, Target, Calendar, Users, TrendingUp, MapPin, Settings } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { apiRequest } from '@/lib/queryClient';

interface PipelineMapping {
  id: number;
  meetingTitlePattern: string;
  pipelineStage: string;
  opportunityStatus: string;
  confidence: number;
  isActive: boolean;
}

interface OpportunityMapping {
  meetingId: number;
  meetingTitle: string;
  success: boolean;
  method: string;
  confidence: number;
  mappings: any[];
  message: string;
}

interface MappingStats {
  totalMeetings: number;
  mappedMeetings: number;
  averageConfidence: number;
  pipelineMappings: number;
  calendarLinks: number;
  contactDateLinks: number;
}

// Calendar Health Component
function CalendarHealthCard() {
  const { data: calendarHealth, isLoading } = useQuery({
    queryKey: ['/api/opportunity-mapping/calendar-health'],
    refetchInterval: 30000 // Refresh every 30 seconds
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Calendar Integration Status</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse">
            <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
            <div className="h-3 bg-gray-200 rounded w-1/2"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Calendar className="h-5 w-5" />
          Calendar Integration Status
        </CardTitle>
        <CardDescription>
          Real-time status of GHL calendar and opportunity integration
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className={`w-3 h-3 rounded-full ${calendarHealth?.calendar.accessible ? 'bg-green-500' : 'bg-red-500'}`}></div>
              <span className="text-sm font-medium">Calendar Access</span>
            </div>
            <div className="text-xs text-gray-600">
              {calendarHealth?.calendar.eventsFound || 0} events found
            </div>
          </div>
          
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className={`w-3 h-3 rounded-full ${calendarHealth?.opportunities.accessible ? 'bg-green-500' : 'bg-red-500'}`}></div>
              <span className="text-sm font-medium">Opportunities</span>
            </div>
            <div className="text-xs text-gray-600">
              {calendarHealth?.opportunities.count || 0} opportunities accessible
            </div>
          </div>
          
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className={`w-3 h-3 rounded-full ${calendarHealth?.overall.healthy ? 'bg-green-500' : 'bg-yellow-500'}`}></div>
              <span className="text-sm font-medium">Overall Health</span>
            </div>
            <div className="text-xs text-gray-600">
              {calendarHealth?.overall.healthy ? 'All systems operational' : 'Some issues detected'}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function OpportunityMapping() {
  const [activeTab, setActiveTab] = useState('overview');
  const [testMeetingId, setTestMeetingId] = useState<number | null>(null);
  const queryClient = useQueryClient();

  // Fetch pipeline mappings
  const { data: pipelineMappings = [], isLoading: loadingMappings } = useQuery<PipelineMapping[]>({
    queryKey: ['/api/pipeline-mapping/mappings'],
  });

  // Process meetings mutation
  const processMeetingsMutation = useMutation({
    mutationFn: async (limit: number = 25) => {
      return apiRequest('/api/opportunity-mapping/process', {
        method: 'POST',
        body: JSON.stringify({ limit })
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/opportunity-mapping'] });
    }
  });

  // Test mapping mutation
  const testMappingMutation = useMutation({
    mutationFn: async (meetingTitle: string) => {
      return apiRequest('/api/pipeline-mapping/test-mapping', {
        method: 'POST',
        body: JSON.stringify({ meetingTitle })
      });
    }
  });

  // Test calendar integration mutation
  const testCalendarMutation = useMutation({
    mutationFn: async (meetingId: number) => {
      return apiRequest(`/api/opportunity-mapping/test-calendar/${meetingId}`, {
        method: 'POST'
      });
    }
  });

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 85) return 'bg-green-500';
    if (confidence >= 70) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  const getMethodIcon = (method: string) => {
    switch (method) {
      case 'pipeline_mapping': return <Target className="h-4 w-4" />;
      case 'calendar_link': return <Calendar className="h-4 w-4" />;
      case 'contact_date': return <Users className="h-4 w-4" />;
      default: return <MapPin className="h-4 w-4" />;
    }
  };

  const getMethodColor = (method: string) => {
    switch (method) {
      case 'pipeline_mapping': return 'bg-blue-100 text-blue-800';
      case 'calendar_link': return 'bg-green-100 text-green-800';
      case 'contact_date': return 'bg-purple-100 text-purple-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Opportunity Mapping</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">
            Link Zoom meetings to GHL opportunities using AI-powered mapping strategies
          </p>
        </div>
        <Button 
          onClick={() => processMeetingsMutation.mutate(25)}
          disabled={processMeetingsMutation.isPending}
          className="flex items-center gap-2"
        >
          <TrendingUp className="h-4 w-4" />
          {processMeetingsMutation.isPending ? 'Processing...' : 'Process Meetings'}
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="pipeline-mappings">Pipeline Mappings</TabsTrigger>
          <TabsTrigger value="recent-mappings">Recent Mappings</TabsTrigger>
          <TabsTrigger value="test-mapping">Test Mapping</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          {/* Calendar Health Status */}
          <CalendarHealthCard />
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Active Mappings</CardTitle>
                <Target className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{pipelineMappings.length}</div>
                <p className="text-xs text-muted-foreground">
                  Pipeline patterns configured
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Avg Confidence</CardTitle>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {pipelineMappings.length > 0 
                    ? Math.round(pipelineMappings.reduce((sum, m) => sum + m.confidence, 0) / pipelineMappings.length)
                    : 0}%
                </div>
                <p className="text-xs text-muted-foreground">
                  Mapping accuracy score
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Highest Confidence</CardTitle>
                <Badge variant="secondary" className="bg-green-100 text-green-800">
                  {Math.max(...pipelineMappings.map(m => m.confidence), 0)}%
                </Badge>
              </CardHeader>
              <CardContent>
                <div className="text-sm font-medium">
                  {pipelineMappings.find(m => m.confidence === Math.max(...pipelineMappings.map(m => m.confidence)))?.pipelineStage || 'None'}
                </div>
                <p className="text-xs text-muted-foreground">
                  Best performing stage
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Coverage</CardTitle>
                <MapPin className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {pipelineMappings.filter(m => m.isActive).length}
                </div>
                <p className="text-xs text-muted-foreground">
                  Active pipeline stages
                </p>
              </CardContent>
            </Card>
          </div>

          {processMeetingsMutation.data && (
            <Card>
              <CardHeader>
                <CardTitle>Latest Processing Results</CardTitle>
                <CardDescription>
                  Results from the most recent meeting processing run
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-blue-600">
                      {processMeetingsMutation.data.processed}
                    </div>
                    <div className="text-sm text-gray-600">Processed</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-green-600">
                      {processMeetingsMutation.data.mapped}
                    </div>
                    <div className="text-sm text-gray-600">Mapped</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-yellow-600">
                      {processMeetingsMutation.data.unmapped}
                    </div>
                    <div className="text-sm text-gray-600">Unmapped</div>
                  </div>
                </div>
                
                {processMeetingsMutation.data.processed > 0 && (
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span>Success Rate</span>
                      <span>{Math.round((processMeetingsMutation.data.mapped / processMeetingsMutation.data.processed) * 100)}%</span>
                    </div>
                    <Progress 
                      value={(processMeetingsMutation.data.mapped / processMeetingsMutation.data.processed) * 100} 
                      className="w-full"
                    />
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="pipeline-mappings" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Pipeline Stage Mappings</CardTitle>
              <CardDescription>
                Configured patterns that automatically map meeting titles to pipeline stages
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loadingMappings ? (
                <div className="space-y-4">
                  {[1, 2, 3].map(i => (
                    <div key={i} className="animate-pulse">
                      <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                      <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-4">
                  {pipelineMappings.map((mapping) => (
                    <div key={mapping.id} className="border rounded-lg p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="font-mono text-xs">
                            {mapping.meetingTitlePattern}
                          </Badge>
                          <span className="text-sm text-gray-600">→</span>
                          <Badge className="bg-blue-100 text-blue-800">
                            {mapping.pipelineStage}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className={`w-3 h-3 rounded-full ${getConfidenceColor(mapping.confidence)}`}></div>
                          <span className="text-sm font-medium">{mapping.confidence}%</span>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-4 text-xs text-gray-500">
                        <span>Status: {mapping.opportunityStatus}</span>
                        <span>Active: {mapping.isActive ? 'Yes' : 'No'}</span>
                      </div>
                      
                      <div className="space-y-1">
                        <div className="text-xs text-gray-600">Confidence Level</div>
                        <Progress value={mapping.confidence} className="w-full h-2" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="recent-mappings" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Recent Mapping Results</CardTitle>
              <CardDescription>
                Latest meetings processed through the opportunity mapping system
              </CardDescription>
            </CardHeader>
            <CardContent>
              {processMeetingsMutation.data?.results ? (
                <div className="space-y-4">
                  {processMeetingsMutation.data.results.slice(0, 10).map((result: OpportunityMapping, index: number) => (
                    <div key={index} className="border rounded-lg p-4 space-y-3">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h4 className="font-medium text-sm mb-1">{result.meetingTitle}</h4>
                          <div className="flex items-center gap-2 text-xs text-gray-500">
                            <span>Meeting ID: {result.meetingId}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {result.success ? (
                            <Badge className="bg-green-100 text-green-800">
                              Mapped
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="bg-red-100 text-red-800">
                              Unmapped
                            </Badge>
                          )}
                        </div>
                      </div>

                      {result.success && (
                        <div className="space-y-2">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className={getMethodColor(result.method)}>
                              <div className="flex items-center gap-1">
                                {getMethodIcon(result.method)}
                                {result.method.replace('_', ' ')}
                              </div>
                            </Badge>
                            <div className="flex items-center gap-1">
                              <div className={`w-2 h-2 rounded-full ${getConfidenceColor(result.confidence)}`}></div>
                              <span className="text-xs font-medium">{result.confidence}%</span>
                            </div>
                          </div>
                          <div className="text-xs text-gray-600">{result.message}</div>
                        </div>
                      )}

                      {!result.success && (
                        <div className="text-xs text-red-600">{result.message}</div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <MapPin className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No recent mapping results</p>
                  <p className="text-sm mt-1">Process meetings to see mapping results here</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="test-mapping" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Pipeline Mapping Tests */}
            <Card>
              <CardHeader>
                <CardTitle>Test Pipeline Mapping</CardTitle>
                <CardDescription>
                  Test how meeting titles would be mapped to pipeline stages
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-4">
                    {[
                      'TradieVA Strategy Session - John Doe',
                      'TradieVA Follow Up - Jane Smith', 
                      'TradieVA Kick-off Meeting - ACME Corp',
                      'Email Implementation Session - TradieVA'
                    ].map((title, index) => (
                      <div key={index} className="border rounded-lg p-3">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-medium truncate">{title}</span>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => testMappingMutation.mutate(title)}
                            disabled={testMappingMutation.isPending}
                          >
                            Test
                          </Button>
                        </div>
                        
                        {testMappingMutation.data && testMappingMutation.variables === title && (
                          <div className="mt-2 pt-2 border-t">
                            {testMappingMutation.data.hasMapping ? (
                              <div className="space-y-1">
                                <Badge className="bg-blue-100 text-blue-800">
                                  {testMappingMutation.data.mapping.pipelineStage}
                                </Badge>
                                <div className="text-xs text-gray-600">
                                  Confidence: {testMappingMutation.data.mapping.confidence}%
                                </div>
                              </div>
                            ) : (
                              <div className="text-xs text-red-600">No mapping found</div>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Calendar Integration Tests */}
            <Card>
              <CardHeader>
                <CardTitle>Test Calendar Integration</CardTitle>
                <CardDescription>
                  Test calendar appointment and opportunity linking for real meetings
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center gap-2 mb-4">
                    <input
                      type="number"
                      placeholder="Meeting ID"
                      className="border rounded px-3 py-2 text-sm flex-1"
                      value={testMeetingId || ''}
                      onChange={(e) => setTestMeetingId(e.target.value ? parseInt(e.target.value) : null)}
                    />
                    <Button
                      onClick={() => testMeetingId && testCalendarMutation.mutate(testMeetingId)}
                      disabled={!testMeetingId || testCalendarMutation.isPending}
                      className="flex items-center gap-2"
                    >
                      <Calendar className="h-4 w-4" />
                      Test
                    </Button>
                  </div>

                  {testCalendarMutation.data && (
                    <div className="space-y-3 border rounded-lg p-3 bg-gray-50">
                      <div className="font-medium text-sm">
                        Meeting: {testCalendarMutation.data.meeting?.title}
                      </div>
                      
                      <div className="text-xs text-gray-600">
                        {testCalendarMutation.data.message}
                      </div>

                      {testCalendarMutation.data.appointments?.length > 0 && (
                        <div className="space-y-2">
                          <div className="text-sm font-medium">Calendar Appointments:</div>
                          {testCalendarMutation.data.appointments.map((apt: any, idx: number) => (
                            <div key={idx} className="text-xs bg-white p-2 rounded border">
                              <div className="font-medium">{apt.title}</div>
                              <div className="text-gray-500">{new Date(apt.startTime).toLocaleString()}</div>
                            </div>
                          ))}
                        </div>
                      )}

                      {testCalendarMutation.data.opportunityLinks?.length > 0 && (
                        <div className="space-y-2">
                          <div className="text-sm font-medium">Opportunity Links:</div>
                          {testCalendarMutation.data.opportunityLinks
                            .filter((link: any) => link.opportunity)
                            .map((link: any, idx: number) => (
                            <div key={idx} className="text-xs bg-white p-2 rounded border">
                              <div className="font-medium">{link.opportunity.name}</div>
                              <div className="flex items-center gap-2">
                                <Badge variant="outline" className="text-xs">
                                  {link.linkMethod}
                                </Badge>
                                <span className="text-gray-500">{link.confidence}% confidence</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="text-xs text-gray-500">
                    Enter a meeting ID to test calendar appointment linking and opportunity detection
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}