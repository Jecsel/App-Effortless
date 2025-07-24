import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Calendar,
  Clock,
  Users,
  Video,
  Mail,
  User,
  Phone,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  MessageSquare,
  Download,
  Hash,
  RefreshCw,
  FileText
} from "lucide-react";
import type { Meeting } from "@shared/schema";

interface MeetingDetailsTranscriptModalProps {
  meeting: Meeting | null;
  isOpen: boolean;
  onClose: () => void;
}

interface TranscriptEntry {
  speaker: string;
  text: string;
  timestamp: string;
  duration?: number;
}

interface Transcript {
  id: number;
  content: TranscriptEntry[];
  rawText: string;
}

export default function MeetingDetailsTranscriptModal({ 
  meeting, 
  isOpen, 
  onClose 
}: MeetingDetailsTranscriptModalProps) {
  const [activeTab, setActiveTab] = useState("details");

  // Fetch transcript data
  const { data: transcript, isLoading: transcriptLoading, error: transcriptError } = useQuery<Transcript>({
    queryKey: ['/api/transcripts', meeting?.id],
    enabled: isOpen && !!meeting?.id,
  });

  // Fetch GHL links for additional meeting context
  const { data: ghlLinks, isLoading: ghlLoading } = useQuery({
    queryKey: [`/api/batch/meetings/links`],
    enabled: isOpen && !!meeting?.id,
    select: (data: any) => meeting?.id ? data?.[meeting.id] : null
  });

  if (!meeting) return null;

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  const formatDuration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
  };

  const getSpeakerInitials = (name: string) => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  const downloadTranscript = () => {
    if (!transcript) return;
    
    const content = transcript.content.map(entry => 
      `[${entry.timestamp}] ${entry.speaker}: ${entry.text}`
    ).join('\n\n');
    
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${meeting.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_transcript.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const links = ghlLinks?.links || [];
  const hasContacts = links.length > 0;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <Video className="h-5 w-5" />
            <span>{meeting.title}</span>
          </DialogTitle>
          <p className="text-sm text-gray-500 mt-1">
            {formatDate(meeting.startTime.toString())}
          </p>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="details" className="flex items-center space-x-2">
              <FileText className="h-4 w-4" />
              <span>Meeting Details</span>
            </TabsTrigger>
            <TabsTrigger value="transcript" className="flex items-center space-x-2">
              <MessageSquare className="h-4 w-4" />
              <span>Transcript</span>
              {transcriptLoading && <RefreshCw className="h-3 w-3 animate-spin" />}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="details" className="flex-1 overflow-hidden">
            <div className="h-full overflow-y-auto pr-4">
              <div className="space-y-6">
                {/* Meeting Information */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Meeting Information</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                      <div className="flex items-center space-x-2">
                        <Calendar className="h-4 w-4 text-gray-500" />
                        <span>{formatDate(meeting.startTime.toString())}</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Clock className="h-4 w-4 text-gray-500" />
                        <span>{formatDuration(meeting.duration)}</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <ExternalLink className="h-4 w-4 text-gray-500" />
                        <span>Meeting ID: {meeting.zoomMeetingId}</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Hash className="h-4 w-4 text-gray-500" />
                        <span>Internal ID: {meeting.id}</span>
                      </div>
                    </div>
                    
                    {/* Status Badge */}
                    <div className="flex items-center space-x-2">
                      <span className="text-sm font-medium">Status:</span>
                      <Badge className={
                        meeting.status === 'completed' ? 'bg-green-100 text-green-800' :
                        meeting.status === 'analyzing' ? 'bg-yellow-100 text-yellow-800' :
                        meeting.status === 'failed' ? 'bg-red-100 text-red-800' :
                        'bg-gray-100 text-gray-600'
                      }>
                        {meeting.status || 'pending'}
                      </Badge>
                    </div>
                  </CardContent>
                </Card>

                {/* Participants */}
                {meeting.participants && Array.isArray(meeting.participants) && meeting.participants.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg flex items-center space-x-2">
                        <Users className="h-5 w-5" />
                        <span>Participants ({meeting.participants.length})</span>
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        {meeting.participants.map((participant, index) => (
                          <div key={index} className="flex items-center space-x-3 p-2 border rounded-lg">
                            <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center">
                              <span className="text-white text-xs font-medium">
                                {getSpeakerInitials(participant.name)}
                              </span>
                            </div>
                            <div className="flex-1">
                              <div className="font-medium">{participant.name}</div>
                              {participant.email && (
                                <div className="text-sm text-gray-600">{participant.email}</div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Linked Contacts */}
                {hasContacts && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg flex items-center space-x-2">
                        <CheckCircle2 className="h-5 w-5 text-green-600" />
                        <span>Linked Contacts ({links.length})</span>
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        {links.map((link: any, index: number) => (
                          <div key={index} className="p-3 border rounded-lg bg-green-50">
                            <div className="flex items-center justify-between">
                              <div>
                                <div className="font-medium">
                                  {link.contact?.firstName} {link.contact?.lastName}
                                </div>
                                {link.contact?.email && (
                                  <div className="text-sm text-gray-600">{link.contact.email}</div>
                                )}
                              </div>
                              <Badge className="bg-green-100 text-green-800">
                                {Math.round(link.confidenceScore || 0)}% match
                              </Badge>
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="transcript" className="flex-1 flex flex-col min-h-0">
            <div className="flex-1 flex flex-col min-h-0">
              {transcriptLoading ? (
                <div className="flex items-center justify-center flex-1">
                  <div className="text-center">
                    <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-primary border-t-transparent"></div>
                    <p className="mt-4 text-sm text-gray-600">Loading transcript...</p>
                  </div>
                </div>
              ) : transcriptError ? (
                <div className="flex items-center justify-center flex-1">
                  <div className="text-center">
                    <AlertCircle className="h-12 w-12 mx-auto mb-3 text-red-500" />
                    <p className="text-sm text-red-600 mb-2">Failed to load transcript</p>
                    <p className="text-xs text-gray-500">Please try again later</p>
                  </div>
                </div>
              ) : !transcript || !transcript.content || transcript.content.length === 0 ? (
                <div className="flex items-center justify-center flex-1">
                  <div className="text-center">
                    <MessageSquare className="h-12 w-12 mx-auto mb-3 text-gray-400" />
                    <p className="text-sm text-gray-600 mb-2">No transcript available</p>
                    <p className="text-xs text-gray-500">
                      Transcripts are generated automatically when meetings are recorded with transcript features enabled.
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  {/* Transcript Header */}
                  <div className="flex items-center justify-between mb-4 p-3 bg-gray-50 rounded-lg">
                    <div className="text-sm text-gray-600">
                      <span className="font-medium">{transcript.content.length}</span> transcript entries
                    </div>
                    <Button variant="outline" size="sm" onClick={downloadTranscript}>
                      <Download className="h-4 w-4 mr-1" />
                      Download
                    </Button>
                  </div>

                  {/* Transcript Content */}
                  <div className="flex-1 overflow-y-auto min-h-0">
                    <div className="space-y-4 pr-4">
                      {transcript.content.map((entry, index) => (
                        <div key={index} className="flex space-x-4">
                          <div className="flex-shrink-0">
                            <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center">
                              <span className="text-white text-xs font-medium">
                                {getSpeakerInitials(entry.speaker)}
                              </span>
                            </div>
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center space-x-2 mb-1">
                              <span className="text-sm font-medium text-gray-900">{entry.speaker}</span>
                              <span className="text-xs text-gray-500">{entry.timestamp}</span>
                            </div>
                            <p className="text-sm text-gray-700 leading-relaxed">{entry.text}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          </TabsContent>
        </Tabs>

        {/* Footer */}
        <div className="flex items-center justify-between pt-4 border-t">
          <div className="flex items-center space-x-4 text-sm text-gray-600">
            <span>Duration: {formatDuration(meeting.duration)}</span>
            <span>•</span>
            <span>{Array.isArray(meeting.participants) ? meeting.participants.length : 0} Participants</span>
            {transcript && transcript.content && (
              <>
                <span>•</span>
                <span>{transcript.content.length} Transcript Entries</span>
              </>
            )}
          </div>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}