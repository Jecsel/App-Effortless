import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { AlertCircle, Target, Calendar, Users, TrendingUp, MapPin, Settings, Clock, Hash, Mail, User } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { apiRequest } from '@/lib/queryClient';

interface PipelineMapping {
  id: number;
  title: string;
  startTime: string;
  duration: number;
  status: string;
  hostName: string;
  hostEmail?: string;
  hostDepartment?: string;
  hostUserType?: string;
  zoomUserId?: string;
  zoomAccountId?: string;
  pipelineMapping?: {
    stage: string;
    confidence: number;
    opportunityStatus: string;
  } | null;
}

interface MeetingDetails {
  meeting: PipelineMapping;
  ghlDetails?: {
    contactId?: string;
    contactName?: string;
    contactEmail?: string;
    opportunityId?: string;
  };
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

interface CalendarHealth {
  connected: boolean;
  lastSync?: string;
  error?: string;
  requiresSetup?: boolean;
}

interface OverrideStats {
  totalOverrides: number;
  approvals: number;
  rejections: number;
  corrections: number;
}

interface ReviewQueue {
  mappings: Array<{
    meeting: { title: string };
    mapping: {
      meetingId: number;
      pipelineStage: string;
      confidence: number;
      mappingMethod: string;
      opportunityStatus: string;
    };
  }>;
}

interface MappingDetails {
  currentMapping: {
    pipelineStage: string;
    confidence: number;
    mappingMethod: string;
    opportunityStatus: string;
  };
}

// Calendar Health Component
function CalendarHealthCard() {
  const { data: calendarHealth, isLoading } = useQuery<CalendarHealth>({
    queryKey: ['/api/opportunity-mapping/calendar-health'],
    refetchInterval: false, // TEMPORARILY DISABLED - was 30000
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
          <Calendar className="h-4 w-4" />
          Calendar Integration Status
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span>GHL Calendar Connection</span>
            <Badge variant={calendarHealth?.connected ? "default" : "destructive"}>
              {calendarHealth?.connected ? "Connected" : "Disconnected"}
            </Badge>
          </div>
          {calendarHealth?.lastSync && (
            <div className="text-sm text-gray-600">
              Last sync: {new Date(calendarHealth.lastSync).toLocaleString()}
            </div>
          )}
          {calendarHealth?.error && (
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                {calendarHealth.error}
                {calendarHealth.requiresSetup && (
                  <div className="mt-2 text-sm">
                    <strong>Setup Required:</strong> Please configure GHL_ACCESS_TOKEN in your environment settings to enable calendar integration.
                  </div>
                )}
              </AlertDescription>
            </Alert>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// Manual Override Interface Component
function ManualOverrideInterface() {
  const [selectedMeetingId, setSelectedMeetingId] = useState<number | null>(null);
  const [overrideForm, setOverrideForm] = useState({
    newPipelineStage: '',
    newImpactType: 'positive' as 'positive' | 'neutral' | 'negative',
    overrideReason: '',
    newOutcomeNotes: ''
  });

  // Get mappings needing review
  const { data: reviewQueue, refetch: refetchReviewQueue } = useQuery<ReviewQueue>({
    queryKey: ['/api/opportunity-mapping/review-queue'],
    refetchInterval: false, // TEMPORARILY DISABLED - was 60000
  });

  // Get override statistics
  const { data: overrideStats } = useQuery<OverrideStats>({
    queryKey: ['/api/opportunity-mapping/override-stats']
  });

  // Get mapping details for selected meeting
  const { data: mappingDetails, refetch: refetchMappingDetails } = useQuery<MappingDetails>({
    queryKey: ['/api/opportunity-mapping/meeting', selectedMeetingId, 'mapping-details'],
    enabled: !!selectedMeetingId
  });

  // Manual override mutation
  const overrideMutation = useMutation({
    mutationFn: async (data: any) => {
      return apiRequest(`/api/opportunity-mapping/manual-override/${selectedMeetingId}`, {
        method: 'POST',
        data
      });
    },
    onSuccess: () => {
      refetchReviewQueue();
      refetchMappingDetails();
      setOverrideForm({
        newPipelineStage: '',
        newImpactType: 'positive',
        overrideReason: '',
        newOutcomeNotes: ''
      });
    }
  });

  const handleOverrideSubmit = () => {
    if (!selectedMeetingId || !overrideForm.newPipelineStage || !overrideForm.overrideReason) {
      return;
    }

    overrideMutation.mutate(overrideForm);
  };

  return (
    <div className="space-y-6">
      {/* Override Statistics */}
      <Card>
        <CardHeader>
          <CardTitle>Manual Override Statistics</CardTitle>
          <CardDescription>
            Overview of manual corrections and approvals
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-2">
              <div className="text-2xl font-bold">{overrideStats?.totalOverrides || 0}</div>
              <div className="text-sm text-gray-600">Total Overrides</div>
            </div>
            <div className="space-y-2">
              <div className="text-2xl font-bold text-green-600">{overrideStats?.approvals || 0}</div>
              <div className="text-sm text-gray-600">Approvals</div>
            </div>
            <div className="space-y-2">
              <div className="text-2xl font-bold text-red-600">{overrideStats?.rejections || 0}</div>
              <div className="text-sm text-gray-600">Rejections</div>
            </div>
            <div className="space-y-2">
              <div className="text-2xl font-bold text-blue-600">{overrideStats?.corrections || 0}</div>
              <div className="text-sm text-gray-600">Corrections</div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Review Queue */}
        <Card>
          <CardHeader>
            <CardTitle>Mappings Needing Review</CardTitle>
            <CardDescription>
              Low confidence mappings that may need manual correction
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {reviewQueue?.mappings && reviewQueue.mappings.length > 0 ? (
                reviewQueue.mappings.map((item: any, idx: number) => (
                  <div key={idx} className="border rounded-lg p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-sm truncate">
                        {item.meeting?.title || 'Unknown Meeting'}
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedMeetingId(item.mapping.meetingId)}
                      >
                        Review
                      </Button>
                    </div>
                    <div className="flex items-center gap-4 text-xs text-gray-600">
                      <span>Stage: {item.mapping.pipelineStage}</span>
                      <span>Confidence: {item.mapping.confidence}%</span>
                      <span>Method: {item.mapping.mappingMethod}</span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center text-gray-500 py-8">
                  No mappings need review at this time
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Manual Override Form */}
        <Card>
          <CardHeader>
            <CardTitle>Manual Override</CardTitle>
            <CardDescription>
              {selectedMeetingId ? `Override mapping for Meeting ID: ${selectedMeetingId}` : 'Select a meeting to override its mapping'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {selectedMeetingId ? (
              <div className="space-y-4">
                {/* Current Mapping Info */}
                {mappingDetails?.currentMapping && (
                  <div className="bg-gray-50 p-3 rounded border">
                    <div className="text-sm font-medium mb-2">Current Mapping:</div>
                    <div className="text-xs space-y-1">
                      <div>Stage: {mappingDetails.currentMapping.pipelineStage}</div>
                      <div>Confidence: {mappingDetails.currentMapping.confidence}%</div>
                      <div>Method: {mappingDetails.currentMapping.mappingMethod}</div>
                      <div>Status: {mappingDetails.currentMapping.opportunityStatus}</div>
                    </div>
                  </div>
                )}

                {/* Override Form */}
                <div className="space-y-3">
                  <div>
                    <label className="text-sm font-medium">New Pipeline Stage</label>
                    <input
                      type="text"
                      className="w-full border rounded px-3 py-2 mt-1"
                      value={overrideForm.newPipelineStage}
                      onChange={(e) => setOverrideForm(prev => ({ ...prev, newPipelineStage: e.target.value }))}
                      placeholder="Enter new pipeline stage"
                    />
                  </div>

                  <div>
                    <label className="text-sm font-medium">Override Reason</label>
                    <textarea
                      className="w-full border rounded px-3 py-2 mt-1"
                      rows={3}
                      value={overrideForm.overrideReason}
                      onChange={(e) => setOverrideForm(prev => ({ ...prev, overrideReason: e.target.value }))}
                      placeholder="Explain why this override is needed"
                    />
                  </div>

                  <Button
                    onClick={handleOverrideSubmit}
                    disabled={!overrideForm.newPipelineStage || !overrideForm.overrideReason || overrideMutation.isPending}
                    className="w-full"
                  >
                    {overrideMutation.isPending ? 'Applying Override...' : 'Apply Override'}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="text-center text-gray-500 py-8">
                <Settings className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>Select a meeting from the review queue to apply manual overrides</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// Meeting Details Modal Component
function MeetingDetailsModal({ meeting, isOpen, onClose }: { 
  meeting: PipelineMapping | null; 
  isOpen: boolean; 
  onClose: () => void; 
}) {
  // Fetch GHL details for the meeting
  const { data: ghlLinks } = useQuery({
    queryKey: [`/api/ghl/meetings/${meeting?.id}/links`],
    enabled: isOpen && !!meeting?.id
  });

  if (!meeting) return null;

  const ghlDetails = ghlLinks?.links?.[0];
  const contact = ghlDetails?.contact;
  const opportunities = ghlDetails?.opportunities || [];

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Meeting Details
          </DialogTitle>
          <DialogDescription>
            Complete information about this Zoom meeting and associated GHL data
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-6">
          {/* Meeting Information */}
          <div className="bg-blue-50 p-4 rounded-lg">
            <h3 className="font-medium text-lg mb-3 text-blue-900">Meeting Information</h3>
            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-2">
                <span className="font-medium min-w-16">Title:</span>
                <span>{meeting.title}</span>
              </div>
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-blue-600" />
                <span className="font-medium min-w-16">Host:</span>
                <span>{meeting.hostName}</span>
                {meeting.hostEmail && (
                  <span className="text-gray-600">({meeting.hostEmail})</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-blue-600" />
                <span className="font-medium min-w-16">Date:</span>
                <span>{new Date(meeting.startTime).toLocaleDateString()}</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-blue-600" />
                <span className="font-medium min-w-16">Time:</span>
                <span>{new Date(meeting.startTime).toLocaleTimeString()}</span>
              </div>
              <div className="flex items-center gap-2">
                <Hash className="h-4 w-4 text-blue-600" />
                <span className="font-medium min-w-16">ID:</span>
                <span className="font-mono text-xs">{meeting.id}</span>
              </div>
              {meeting.zoomUserId && (
                <div className="flex items-center gap-2">
                  <Hash className="h-4 w-4 text-blue-600" />
                  <span className="font-medium min-w-16">Zoom ID:</span>
                  <span className="font-mono text-xs">{meeting.zoomUserId}</span>
                </div>
              )}
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-blue-600" />
                <span className="font-medium min-w-16">Duration:</span>
                <span>{Math.round(meeting.duration / 60)} minutes</span>
              </div>
            </div>
          </div>

          {/* Pipeline Mapping Information */}
          {meeting.pipelineMapping && (
            <div className="bg-green-50 p-4 rounded-lg">
              <h3 className="font-medium text-lg mb-3 text-green-900">Pipeline Mapping</h3>
              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-green-600" />
                  <span className="font-medium min-w-20">Stage:</span>
                  <span>{meeting.pipelineMapping.stage}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Target className="h-4 w-4 text-green-600" />
                  <span className="font-medium min-w-20">Status:</span>
                  <span>{meeting.pipelineMapping.opportunityStatus}</span>
                </div>
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-green-600" />
                  <span className="font-medium min-w-20">Confidence:</span>
                  <span>{meeting.pipelineMapping.confidence}%</span>
                </div>
              </div>
            </div>
          )}

          {/* GHL Details */}
          <div className="bg-purple-50 p-4 rounded-lg">
            <h3 className="font-medium text-lg mb-3 text-purple-900">GHL Details</h3>
            {ghlDetails && contact ? (
              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2">
                  <Hash className="h-4 w-4 text-purple-600" />
                  <span className="font-medium min-w-24">Contact ID:</span>
                  <span className="font-mono text-xs">{ghlDetails.contactId}</span>
                </div>
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 text-purple-600" />
                  <span className="font-medium min-w-24">Contact Name:</span>
                  <span>{contact.firstName && contact.lastName ? `${contact.firstName} ${contact.lastName}` : 'Not available'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-purple-600" />
                  <span className="font-medium min-w-24">Contact Email:</span>
                  <span>{contact.email || 'Not available'}</span>
                </div>
                {contact.companyName && (
                  <div className="flex items-center gap-2">
                    <Target className="h-4 w-4 text-purple-600" />
                    <span className="font-medium min-w-24">Company:</span>
                    <span>{contact.companyName}</span>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-purple-600" />
                  <span className="font-medium min-w-24">Confidence:</span>
                  <span>{ghlDetails.confidenceScore || 0}%</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-purple-600" />
                  <span className="font-medium min-w-24">Match Method:</span>
                  <span className="capitalize">{ghlDetails.matchMethod}</span>
                </div>
                {ghlDetails.verifiedByUser && (
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="text-xs">
                      User Verified
                    </Badge>
                  </div>
                )}
                
                {/* Opportunity Information */}
                {opportunities && opportunities.length > 0 ? (
                  <div className="mt-3 pt-3 border-t border-purple-200">
                    <div className="flex items-center gap-2 mb-2">
                      <Target className="h-4 w-4 text-purple-600" />
                      <span className="font-medium">Linked Opportunities:</span>
                    </div>
                    <div className="space-y-2">
                      {opportunities.slice(0, 2).map((opportunity: any, index: number) => (
                        <div key={index} className="bg-purple-100 p-2 rounded border">
                          <div className="flex items-center gap-2">
                            <Hash className="h-3 w-3 text-purple-500" />
                            <span className="font-mono text-xs">{opportunity.ghlOpportunityId}</span>
                          </div>
                          <div className="font-medium text-sm">{opportunity.name}</div>
                          <div className="flex items-center justify-between text-xs text-purple-700">
                            <span>Status: {opportunity.status}</span>
                            {opportunity.monetaryValue && (
                              <span>${opportunity.monetaryValue}</span>
                            )}
                          </div>
                        </div>
                      ))}
                      {opportunities.length > 2 && (
                        <div className="text-xs text-purple-600">
                          +{opportunities.length - 2} more opportunities
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 pt-3 border-t border-purple-200">
                    <div className="flex items-center gap-2 text-sm text-purple-600">
                      <AlertCircle className="h-4 w-4" />
                      <span>No opportunities linked to this contact</span>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-sm text-gray-600">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4" />
                  <span>No GHL contact link found for this meeting</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function OpportunityMapping() {
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedMeeting, setSelectedMeeting] = useState<PipelineMapping | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const queryClient = useQueryClient();

  const handleMeetingClick = (meeting: PipelineMapping) => {
    setSelectedMeeting(meeting);
    setIsModalOpen(true);
  };

  // Fetch mapping statistics
  const { data: stats } = useQuery<MappingStats>({
    queryKey: ['/api/opportunity-mapping/stats']
  });

  // Fetch pipeline mappings
  const { data: pipelineMappings = [] } = useQuery<PipelineMapping[]>({
    queryKey: ['/api/opportunity-mapping/pipeline-mappings']
  });

  // GHL-based opportunity mapping mutation
  const ghlOpportunityMapping = useMutation({
    mutationFn: async (options: { limit?: number; forceRefresh?: boolean }) => {
      return apiRequest('/api/opportunity-mapping/process', {
        method: 'POST',
        body: JSON.stringify(options)
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/opportunity-mapping/stats'] });
      queryClient.invalidateQueries({ queryKey: ['/api/opportunity-mapping/pipeline-mappings'] });
    }
  });

  // Legacy process meetings mutation
  const processMeetingsMutation = useMutation({
    mutationFn: async (limit: number) => {
      return apiRequest('/api/opportunity-mapping/process-legacy', {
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
    mutationFn: async (title: string) => {
      return apiRequest('/api/opportunity-mapping/test-mapping', {
        method: 'POST',
        data: { title }
      });
    }
  });

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Opportunity Mapping</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">
            Link Zoom meetings to GHL opportunities using AI-powered mapping strategies
          </p>
        </div>
        <div className="flex gap-3">
          <Button 
            onClick={() => ghlOpportunityMapping.mutate({ limit: 25, forceRefresh: false })}
            disabled={ghlOpportunityMapping.isPending}
            className="flex items-center gap-2 bg-purple-600 hover:bg-purple-700"
          >
            <Target className="h-4 w-4" />
            {ghlOpportunityMapping.isPending ? 'Running GHL Mapping...' : 'Run GHL Opportunity Mapping'}
          </Button>
          <Button 
            onClick={() => processMeetingsMutation.mutate(25)}
            disabled={processMeetingsMutation.isPending}
            variant="outline"
            className="flex items-center gap-2"
          >
            <TrendingUp className="h-4 w-4" />
            {processMeetingsMutation.isPending ? 'Processing...' : 'Legacy Process'}
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="pipeline-mappings">Pipeline Mappings</TabsTrigger>
          <TabsTrigger value="recent-mappings">Recent Mappings</TabsTrigger>
          <TabsTrigger value="test-mapping">Test Mapping</TabsTrigger>
          <TabsTrigger value="manual-overrides">Manual Overrides</TabsTrigger>
        </TabsList>

        {/* Meeting Details Modal */}
        <MeetingDetailsModal 
          meeting={selectedMeeting}
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
        />

        <TabsContent value="overview" className="space-y-6">
          {/* Calendar Health Status */}
          <CalendarHealthCard />
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Total Meetings</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats?.totalMeetings || 0}</div>
                <p className="text-xs text-gray-600">Processed for mapping</p>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Mapped Successfully</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">{stats?.mappedMeetings || 0}</div>
                <p className="text-xs text-gray-600">
                  {stats?.totalMeetings ? Math.round((stats.mappedMeetings / stats.totalMeetings) * 100) : 0}% success rate
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Average Confidence</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats?.averageConfidence || 0}%</div>
                <p className="text-xs text-gray-600">Mapping accuracy</p>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Pipeline Mappings</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-blue-600">{stats?.pipelineMappings || 0}</div>
                <p className="text-xs text-gray-600">Direct pattern matches</p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="pipeline-mappings" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Recent Meetings with Pipeline Mappings</CardTitle>
              <CardDescription>
                Zoom meetings analyzed for automatic pipeline stage mapping with host information
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {pipelineMappings.map((meeting: PipelineMapping, index: number) => (
                  <div key={index} className="border rounded-lg p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <button
                          onClick={() => handleMeetingClick(meeting)}
                          className="font-medium text-lg text-left hover:text-blue-600 transition-colors cursor-pointer"
                        >
                          {meeting.title}
                        </button>
                        <div className="text-sm text-gray-600 mt-1">
                          {new Date(meeting.startTime).toLocaleString()} • {Math.round(meeting.duration / 60)} minutes
                        </div>
                      </div>
                      {meeting.pipelineMapping && (
                        <Badge variant="outline">{meeting.pipelineMapping.confidence}% confidence</Badge>
                      )}
                    </div>
                    
                    {/* Host Information */}
                    <div className="flex items-center gap-4 text-sm bg-gray-50 p-3 rounded">
                      <div className="flex items-center gap-2">
                        <Users className="h-4 w-4 text-blue-500" />
                        <span className="font-medium">Host:</span>
                        <span>{meeting.hostName}</span>
                      </div>
                      {meeting.hostEmail && (
                        <div className="text-gray-600">
                          {meeting.hostEmail}
                        </div>
                      )}
                      {meeting.hostDepartment && (
                        <div className="text-gray-600">
                          {meeting.hostDepartment}
                        </div>
                      )}
                      {meeting.hostUserType && (
                        <Badge variant="secondary" className="text-xs">
                          {meeting.hostUserType}
                        </Badge>
                      )}
                    </div>

                    {/* Pipeline Mapping */}
                    {meeting.pipelineMapping ? (
                      <div className="text-sm text-gray-600 bg-green-50 p-3 rounded">
                        <div className="flex items-center gap-2 mb-1">
                          <MapPin className="h-4 w-4 text-green-500" />
                          <span className="font-medium">Pipeline Stage:</span>
                          <span className="font-medium text-green-700">{meeting.pipelineMapping.stage}</span>
                        </div>
                        <div>
                          Status: <span className="font-medium">{meeting.pipelineMapping.opportunityStatus}</span>
                        </div>
                      </div>
                    ) : (
                      <div className="text-sm text-gray-500 bg-gray-50 p-3 rounded">
                        <div className="flex items-center gap-2">
                          <AlertCircle className="h-4 w-4" />
                          <span>No pipeline mapping found for this meeting</span>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
                
                {pipelineMappings.length === 0 && (
                  <div className="text-center text-gray-500 py-8">
                    <MapPin className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No meetings found. Pipeline mappings will appear here once meetings are processed.</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="recent-mappings" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Recent Opportunity Mappings</CardTitle>
              <CardDescription>
                Latest meetings mapped to GHL opportunities
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center text-gray-500 py-8">
                Recent mappings will appear here once meetings are processed
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="test-mapping" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Test Mapping Engine</CardTitle>
              <CardDescription>
                Test how meeting titles get mapped to pipeline stages
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium">Test Meeting Title</label>
                  <input
                    type="text"
                    className="w-full border rounded px-3 py-2 mt-1"
                    placeholder="Enter a meeting title to test..."
                    onKeyPress={(e) => {
                      if (e.key === 'Enter') {
                        testMappingMutation.mutate(e.currentTarget.value);
                      }
                    }}
                  />
                </div>
                
                <Button
                  onClick={() => {
                    const input = document.querySelector('input') as HTMLInputElement;
                    if (input?.value) {
                      testMappingMutation.mutate(input.value);
                    }
                  }}
                  disabled={testMappingMutation.isPending}
                >
                  {testMappingMutation.isPending ? 'Testing...' : 'Test Mapping'}
                </Button>

                {testMappingMutation.data && (
                  <div className="mt-4 p-4 border rounded-lg bg-gray-50">
                    <div className="text-sm font-medium mb-2">Mapping Result:</div>
                    <pre className="text-xs overflow-auto">
                      {JSON.stringify(testMappingMutation.data, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="manual-overrides" className="space-y-4">
          <ManualOverrideInterface />
        </TabsContent>
      </Tabs>
    </div>
  );
}