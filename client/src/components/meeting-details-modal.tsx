import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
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
  MessageSquare
} from "lucide-react";
import { useCroChatUrl } from "@/hooks/useCroChatUrl";

interface MeetingDetailsProps {
  meetingLink: {
    id: number;
    meetingId: number;
    relationshipType: string;
    confidenceScore: number;
    matchMethod: string;
    verifiedByUser: boolean;
    meeting: {
      id: number;
      title: string;
      startTime: string;
      duration: number;
      participants: Array<{name: string; email?: string}>;
      zoomMeetingId: string;
    };
    transcript?: {
      id: number;
      content: Array<{
        speaker: string;
        text: string;
        timestamp: string;
        duration?: number;
      }>;
      rawText: string;
    } | null;
  } | null;
  isOpen: boolean;
  onClose: () => void;
}

export default function MeetingDetailsModal({ meetingLink, isOpen, onClose }: MeetingDetailsProps) {
  if (!meetingLink) return null;

  const { meeting, confidenceScore, matchMethod, relationshipType, verifiedByUser, transcript } = meetingLink;
  
  // Fetch CRO Bot chat URL for this meeting
  const { data: croChatData, isLoading: isChatLoading } = useCroChatUrl(meeting.id);

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  const formatDuration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
  };

  const getMatchMethodIcon = (method: string) => {
    switch (method) {
      case 'email':
        return <Mail className="h-4 w-4" />;
      case 'phone':
        return <Phone className="h-4 w-4" />;
      case 'name':
        return <User className="h-4 w-4" />;
      default:
        return <CheckCircle2 className="h-4 w-4" />;
    }
  };

  const getConfidenceColor = (score: number) => {
    if (score >= 95) return "text-green-600 bg-green-50 border-green-200";
    if (score >= 80) return "text-blue-600 bg-blue-50 border-blue-200";
    if (score >= 70) return "text-orange-600 bg-orange-50 border-orange-200";
    return "text-red-600 bg-red-50 border-red-200";
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <Video className="h-5 w-5" />
            <span>Meeting Details</span>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Meeting Information */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Meeting Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h3 className="font-medium text-lg mb-2">{meeting.title}</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div className="flex items-center space-x-2">
                    <Calendar className="h-4 w-4 text-gray-500" />
                    <span>{formatDate(meeting.startTime)}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Clock className="h-4 w-4 text-gray-500" />
                    <span>{formatDuration(meeting.duration)}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <ExternalLink className="h-4 w-4 text-gray-500" />
                    <span>Meeting ID: {meeting.zoomMeetingId}</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Matching Information */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Matching Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="text-center p-3 border rounded-lg">
                  <div className="flex items-center justify-center mb-2">
                    {getMatchMethodIcon(matchMethod)}
                  </div>
                  <div className="text-sm font-medium capitalize">{matchMethod} Match</div>
                  <div className="text-xs text-gray-600 mt-1">Match Method</div>
                </div>
                
                <div className={`text-center p-3 border rounded-lg ${getConfidenceColor(confidenceScore)}`}>
                  <div className="text-2xl font-bold">{confidenceScore}%</div>
                  <div className="text-sm font-medium">Confidence</div>
                  <div className="text-xs mt-1">
                    {confidenceScore >= 95 ? 'Excellent' : 
                     confidenceScore >= 80 ? 'Very Good' :
                     confidenceScore >= 70 ? 'Good' : 'Fair'}
                  </div>
                </div>
                
                <div className="text-center p-3 border rounded-lg">
                  {verifiedByUser ? (
                    <CheckCircle2 className="h-6 w-6 text-green-600 mx-auto mb-2" />
                  ) : (
                    <AlertCircle className="h-6 w-6 text-orange-600 mx-auto mb-2" />
                  )}
                  <div className="text-sm font-medium">
                    {verifiedByUser ? 'Verified' : 'Auto-Match'}
                  </div>
                  <div className="text-xs text-gray-600 mt-1">Status</div>
                </div>
              </div>

              <div className="p-3 bg-gray-50 rounded-lg">
                <div className="text-sm">
                  <span className="font-medium">Relationship:</span>
                  <Badge variant="outline" className="ml-2 capitalize">
                    {relationshipType}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* CRO Bot Chat Link */}
          {croChatData?.hasChatUrl && croChatData.chatUrl && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center space-x-2">
                  <MessageSquare className="h-5 w-5" />
                  <span>CRO Bot Conversation</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="p-4 bg-gradient-to-r from-emerald-50 to-green-50 rounded-lg border border-emerald-200">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-medium text-emerald-900">Customer Success Chat Available</div>
                        <div className="text-sm text-emerald-700 mt-1">
                          This meeting transcript has been processed by the CRO Bot
                        </div>
                      </div>
                      <CheckCircle2 className="h-6 w-6 text-emerald-600" />
                    </div>
                    
                    {croChatData.conversationId && (
                      <div className="text-xs text-emerald-700">
                        Conversation ID: <span className="font-mono">{croChatData.conversationId}</span>
                      </div>
                    )}
                    
                    <Button
                      onClick={() => window.open(croChatData.chatUrl, '_blank', 'noopener,noreferrer')}
                      className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
                      data-testid="button-open-cro-chat"
                    >
                      <ExternalLink className="h-4 w-4 mr-2" />
                      Open CRO Bot Conversation
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Participants */}
          {meeting.participants && meeting.participants.length > 0 && (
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
                      <div className="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center">
                        <User className="h-4 w-4 text-gray-600" />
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

          {/* Transcript Section */}
          {transcript && transcript.content && transcript.content.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center space-x-2">
                  <MessageSquare className="h-5 w-5" />
                  <span>Meeting Transcript</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="max-h-96 overflow-y-auto space-y-4">
                  {transcript.content.map((entry, index) => (
                    <div key={index} className="flex space-x-3 p-3 border rounded-lg">
                      <div className="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center flex-shrink-0">
                        <User className="h-4 w-4 text-gray-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-2 mb-1">
                          <span className="font-medium text-sm">{entry.speaker}</span>
                          <span className="text-xs text-gray-500">{entry.timestamp}</span>
                        </div>
                        <p className="text-sm text-gray-700 leading-relaxed">{entry.text}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* No Transcript Available */}
          {(!transcript || !transcript.content || transcript.content.length === 0) && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center space-x-2">
                  <MessageSquare className="h-5 w-5" />
                  <span>Meeting Transcript</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8 text-gray-500">
                  <MessageSquare className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p className="text-sm mb-2">No transcript available</p>
                  <p className="text-xs">
                    Transcripts are generated automatically by Zoom when recording is enabled with transcript features.
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Actions */}
          <div className="flex justify-between items-center">
            <div>
              {(!transcript || !transcript.content || transcript.content.length === 0) && (
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => {}}
                >
                  <MessageSquare className="h-4 w-4 mr-1" />
                  Sync Transcript
                </Button>
              )}
            </div>
            <div className="flex space-x-2">
              <Button variant="outline" onClick={onClose}>
                Close
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}