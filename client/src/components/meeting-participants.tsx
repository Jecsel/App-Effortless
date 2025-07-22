import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Users, Clock, Mail, User } from "lucide-react";

interface Participant {
  name: string;
  email?: string | null;
  duration?: number;
  joinTime?: string;
  leaveTime?: string;
}

interface MeetingParticipantsProps {
  participants: Participant[];
  meetingTitle?: string;
}

export default function MeetingParticipants({ participants, meetingTitle }: MeetingParticipantsProps) {
  const formatDuration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
  };

  const formatTime = (timeString?: string) => {
    if (!timeString) return null;
    try {
      return new Date(timeString).toLocaleTimeString('en-US', { 
        hour: '2-digit', 
        minute: '2-digit' 
      });
    } catch {
      return timeString;
    }
  };

  const getInitials = (name: string) => {
    if (!name || typeof name !== 'string') return '??';
    return name.split(' ').map(word => word[0] || '').join('').toUpperCase().slice(0, 2) || '??';
  };

  const hasDetailedInfo = participants.some(p => p.duration || p.joinTime || p.leaveTime);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center space-x-2">
          <Users className="h-5 w-5 text-primary" />
          <CardTitle>Meeting Attendees</CardTitle>
          <Badge variant="secondary">
            {participants.length} {participants.length === 1 ? 'participant' : 'participants'}
          </Badge>
        </div>
        {meetingTitle && (
          <CardDescription>
            Attendee information for "{meetingTitle}"
          </CardDescription>
        )}
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {participants.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p>No participant information available</p>
            </div>
          ) : (
            participants.map((participant, index) => (
              <div
                key={index}
                className="flex items-start space-x-3 p-3 rounded-lg border hover:bg-gray-50 transition-colors"
              >
                <Avatar className="h-10 w-10">
                  <AvatarFallback className="text-sm">
                    {getInitials(participant.name)}
                  </AvatarFallback>
                </Avatar>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center space-x-2 mb-1">
                    <h4 className="font-medium text-gray-900 truncate">
                      {participant.name || 'Unknown Participant'}
                    </h4>
                    {participant.name && participant.name.toLowerCase().includes('host') && (
                      <Badge variant="outline" className="text-xs">
                        Host
                      </Badge>
                    )}
                  </div>
                  
                  <div className="space-y-1">
                    {participant.email && (
                      <div className="flex items-center space-x-1 text-sm text-gray-600">
                        <Mail className="h-3 w-3" />
                        <span className="truncate">{participant.email}</span>
                      </div>
                    )}
                    
                    {hasDetailedInfo && (
                      <div className="flex flex-wrap gap-3 text-xs text-gray-500">
                        {participant.duration && (
                          <div className="flex items-center space-x-1">
                            <Clock className="h-3 w-3" />
                            <span>Duration: {formatDuration(participant.duration)}</span>
                          </div>
                        )}
                        
                        {participant.joinTime && (
                          <div className="flex items-center space-x-1">
                            <span>Joined: {formatTime(participant.joinTime)}</span>
                          </div>
                        )}
                        
                        {participant.leaveTime && (
                          <div className="flex items-center space-x-1">
                            <span>Left: {formatTime(participant.leaveTime)}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
          
          {participants.length > 0 && (
            <div className="pt-2 border-t border-gray-200">
              <div className="flex items-center justify-between text-sm text-gray-500">
                <div className="flex items-center space-x-1">
                  <Mail className="h-3 w-3" />
                  <span>
                    {participants.filter(p => p.email).length} of {participants.length} with email addresses
                  </span>
                </div>
                
                {hasDetailedInfo && (
                  <div className="flex items-center space-x-1">
                    <Clock className="h-3 w-3" />
                    <span>Attendance tracking enabled</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}