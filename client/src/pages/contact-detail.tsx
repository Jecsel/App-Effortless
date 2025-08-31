import { useParams, Link } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Calendar, Clock, Users, ExternalLink, Brain, ArrowLeft, Phone, Mail, Building, CheckCircle } from 'lucide-react';
import { format } from 'date-fns';

interface ContactMeeting {
  id: number;
  meeting: {
    id: number;
    title: string;
    startTime: string;
    duration: number;
    participants: string[];
    zoomMeetingId: string;
  };
  transcript: {
    id: number;
    content: any[];
    rawText: string;
  } | null;
  relationshipType: string;
  confidenceScore: number;
  matchMethod: string;
  verifiedByUser: boolean;
}

interface Contact {
  id: number;
  ghlContactId: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  companyName?: string;
  source?: string;
  tags?: string[];
  locationId: string;
  createdAt: string;
  updatedAt: string;
}

interface AnalysisData {
  analysisId: number;
  meetingId: number;
  overallConfidence: number;
  analysisData: any;
  meetingTitle: string;
  meetingDate: string;
  analyzedAt: string;
}

export default function ContactDetail() {
  const { ghlContactId } = useParams();

  // Fetch contact basic info
  const { data: contact, isLoading: contactLoading } = useQuery<Contact>({
    queryKey: [`/api/ghl/contacts/${ghlContactId}`],
    enabled: !!ghlContactId,
  });

  // Fetch contact meetings
  const { data: meetings = [], isLoading: meetingsLoading } = useQuery<ContactMeeting[]>({
    queryKey: [`/api/ghl/customers/${contact?.id}/meetings`],
    enabled: !!contact?.id,
  });

  // Fetch contact analyses
  const { data: analyses = [], isLoading: analysesLoading } = useQuery<AnalysisData[]>({
    queryKey: [`/api/ghl/customers/${contact?.id}/analyses`],
    enabled: !!contact?.id,
  });

  if (contactLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!contact) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md">
          <h1 className="text-xl font-semibold mb-2">Contact Not Found</h1>
          <p className="text-gray-600 mb-4">
            The contact you're looking for doesn't exist or you don't have permission to view it.
          </p>
          <Link href="/customers">
            <Button variant="outline">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Contacts
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const fullName = `${contact.firstName || ''} ${contact.lastName || ''}`.trim() || 'Unknown Contact';
  const meetingsWithAnalysis = meetings.filter(meeting => 
    analyses.some(analysis => analysis.meetingId === meeting.meeting.id)
  );

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <Link href="/customers">
            <Button variant="ghost" className="mb-4">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Contacts
            </Button>
          </Link>
          <div className="flex items-center gap-4 mb-4">
            <div className="w-16 h-16 bg-primary rounded-full flex items-center justify-center">
              <Users className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">{fullName}</h1>
              <p className="text-gray-600">{contact.companyName || 'No company'}</p>
            </div>
          </div>
        </div>

        {/* Contact Information */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
          <Card>
            <CardHeader>
              <CardTitle>Contact Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {contact.email && (
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-gray-500" />
                  <span className="text-sm">{contact.email}</span>
                </div>
              )}
              {contact.phone && (
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-gray-500" />
                  <span className="text-sm">{contact.phone}</span>
                </div>
              )}
              {contact.companyName && (
                <div className="flex items-center gap-2">
                  <Building className="w-4 h-4 text-gray-500" />
                  <span className="text-sm">{contact.companyName}</span>
                </div>
              )}
              {contact.source && (
                <div>
                  <span className="text-xs text-gray-500">Source:</span>
                  <Badge variant="outline" className="ml-2">{contact.source}</Badge>
                </div>
              )}
              {contact.tags && contact.tags.length > 0 && (
                <div>
                  <span className="text-xs text-gray-500 block mb-2">Tags:</span>
                  <div className="flex flex-wrap gap-1">
                    {contact.tags.map((tag, index) => (
                      <Badge key={index} variant="secondary" className="text-xs">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Meeting Summary */}
          <Card>
            <CardHeader>
              <CardTitle>Meeting Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Total Meetings:</span>
                  <span className="font-medium">{meetings.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">With Analysis:</span>
                  <span className="font-medium">{meetingsWithAnalysis.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Total Analyses:</span>
                  <span className="font-medium">{analyses.length}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {meetingsWithAnalysis.length > 0 && (
                <Link href={`/shared-analysis/${meetingsWithAnalysis[0].meeting.id}`}>
                  <Button className="w-full" data-testid="button-view-latest-analysis">
                    <Brain className="w-4 h-4 mr-2" />
                    View Latest Analysis
                  </Button>
                </Link>
              )}
              {meetings.length > 0 && (
                <Button 
                  variant="outline" 
                  className="w-full"
                  onClick={() => {
                    const firstMeeting = meetings[0];
                    window.open(`/meetings?search=${firstMeeting.meeting.title}`, '_blank');
                  }}
                  data-testid="button-view-meetings"
                >
                  <Calendar className="w-4 h-4 mr-2" />
                  View All Meetings
                </Button>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Meetings with Analysis Tasks */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle>Meetings & Analysis Tasks</CardTitle>
            <CardDescription>
              Click on any analysis button to view or start the analysis workflow for that meeting.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {meetingsLoading || analysesLoading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
                <span className="ml-2 text-sm text-gray-600">Loading meetings...</span>
              </div>
            ) : meetings.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                No meetings found for this contact.
              </div>
            ) : (
              <div className="space-y-4">
                {meetings.map((meeting) => {
                  const hasAnalysis = analyses.some(analysis => analysis.meetingId === meeting.meeting.id);
                  const analysisData = analyses.find(analysis => analysis.meetingId === meeting.meeting.id);
                  
                  return (
                    <div key={meeting.id} className="border rounded-lg p-4 hover:bg-gray-50 transition-colors">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <h3 className="font-medium text-gray-900">{meeting.meeting.title}</h3>
                            {hasAnalysis && (
                              <Badge variant="default" className="bg-green-100 text-green-800">
                                <CheckCircle className="w-3 h-3 mr-1" />
                                Analyzed
                              </Badge>
                            )}
                          </div>
                          
                          <div className="flex items-center gap-4 text-sm text-gray-600 mb-3">
                            <div className="flex items-center gap-1">
                              <Calendar className="w-4 h-4" />
                              {format(new Date(meeting.meeting.startTime), 'MMM dd, yyyy')}
                            </div>
                            <div className="flex items-center gap-1">
                              <Clock className="w-4 h-4" />
                              {Math.round(meeting.meeting.duration / 60)} min
                            </div>
                            <div className="flex items-center gap-1">
                              <Users className="w-4 h-4" />
                              {meeting.meeting.participants.length} participants
                            </div>
                          </div>

                          <div className="flex items-center gap-2 mb-3">
                            <Badge variant="outline" className="text-xs">
                              {meeting.confidenceScore}% confidence
                            </Badge>
                            <Badge variant="outline" className="text-xs capitalize">
                              {meeting.relationshipType}
                            </Badge>
                            {meeting.transcript && (
                              <Badge variant="secondary" className="text-xs">
                                Has Transcript
                              </Badge>
                            )}
                          </div>

                          {hasAnalysis && analysisData && (
                            <div className="text-xs text-gray-500">
                              Analyzed on {format(new Date(analysisData.analyzedAt), 'MMM dd, yyyy')} • 
                              Confidence: {analysisData.overallConfidence}%
                            </div>
                          )}
                        </div>

                        <div className="flex gap-2 ml-4">
                          {hasAnalysis ? (
                            <Link href={`/shared-analysis/${meeting.meeting.id}`}>
                              <Button size="sm" data-testid={`button-view-analysis-${meeting.meeting.id}`}>
                                <Brain className="w-4 h-4 mr-2" />
                                View Analysis
                              </Button>
                            </Link>
                          ) : meeting.transcript ? (
                            <Link href={`/shared-analysis/${meeting.meeting.id}`}>
                              <Button size="sm" variant="outline" data-testid={`button-start-analysis-${meeting.meeting.id}`}>
                                <Brain className="w-4 h-4 mr-2" />
                                Start Analysis
                              </Button>
                            </Link>
                          ) : (
                            <Button 
                              size="sm" 
                              variant="outline" 
                              disabled
                              data-testid={`button-no-transcript-${meeting.meeting.id}`}
                            >
                              No Transcript
                            </Button>
                          )}
                          
                          <Button 
                            size="sm" 
                            variant="ghost"
                            onClick={() => window.open(`/meetings/${meeting.meeting.id}`, '_blank')}
                            data-testid={`button-view-meeting-${meeting.meeting.id}`}
                          >
                            <ExternalLink className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}