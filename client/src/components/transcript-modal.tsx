import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Download, X } from "lucide-react";
import LoadingOverlay from "@/components/loading-overlay";
import type { Meeting } from "@shared/schema";
import MeetingParticipants from "@/components/meeting-participants";
import MeetingContacts from "@/components/meeting-contacts";

interface TranscriptModalProps {
  meeting: Meeting;
  onClose: () => void;
}

export default function TranscriptModal({ meeting, onClose }: TranscriptModalProps) {
  const { data: transcript, isLoading } = useQuery({
    queryKey: ['/api/transcripts', meeting.id],
    enabled: !!meeting.id,
  });

  const { data: analysis } = useQuery({
    queryKey: ['/api/analysis', meeting.id],
    enabled: !!meeting.id,
  });

  const formatDate = (date: Date | string) => {
    const d = typeof date === 'string' ? new Date(date) : date;
    return d.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }) + ' at ' + d.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  const formatDuration = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}m ${remainingSeconds}s`;
  };

  const getSpeakerInitials = (name: string) => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  const downloadTranscript = () => {
    if (!transcript || !transcript.content) return;
    
    const content = transcript.content.map((entry: any) => 
      `[${entry.timestamp}] ${entry.speaker}: ${entry.text}`
    ).join('\n');
    
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${meeting.title}-transcript.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <div>
              <DialogTitle className="text-lg font-medium text-gray-900">
                {meeting.title}
              </DialogTitle>
              <p className="text-sm text-gray-500 mt-1">
                {formatDate(meeting.startTime)}
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </DialogHeader>
        
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-primary border-t-transparent"></div>
              <p className="mt-4 text-sm text-gray-600">Loading transcript...</p>
            </div>
          </div>
        ) : !transcript ? (
          <div className="text-center py-12">
            <p className="text-gray-500">No transcript available for this meeting.</p>
          </div>
        ) : (
          <>
            <div className="overflow-y-auto flex-1" style={{ maxHeight: 'calc(90vh - 200px)' }}>
              {/* Meeting Information Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 p-6 border-b">
                {/* Meeting Participants Section */}
                {meeting.participants && meeting.participants.length > 0 && (
                  <div>
                    <MeetingParticipants 
                      participants={meeting.participants.map(p => ({
                        name: p.name,
                        email: p.email || null,
                        duration: undefined, // Will be enhanced when syncing new meetings
                        joinTime: undefined,
                        leaveTime: undefined
                      }))} 
                      meetingTitle={meeting.title}
                    />
                  </div>
                )}
                
                {/* Linked Contacts Section */}
                <div>
                  <MeetingContacts meetingId={meeting.id} />
                </div>
              </div>
              
              <div className="space-y-4 p-6">
                {transcript.content && transcript.content.map((entry: any, index: number) => (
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
                      <p className="text-sm text-gray-700">{entry.text}</p>
                    </div>
                  </div>
                )) || <p className="text-gray-500">No transcript content available</p>}
              </div>
            </div>
            
            <div className="px-6 py-4 border-t border-gray-200 bg-gray-50">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4 text-sm text-gray-600">
                  <span>Duration: {formatDuration(meeting.duration)}</span>
                  <span>•</span>
                  <span>{meeting.participants.length} Participants</span>
                  {analysis && analysis.talkTimeRatio && (
                    <>
                      <span>•</span>
                      <span>Talk Ratio: {Math.round(analysis.talkTimeRatio)}% Customer</span>
                    </>
                  )}
                </div>
                <div className="flex space-x-2">
                  <Button variant="outline" size="sm" onClick={downloadTranscript}>
                    <Download className="h-4 w-4 mr-1" />
                    Download
                  </Button>
                  <Button size="sm" className="bg-primary text-white hover:bg-primary-dark">
                    Analyze Further
                  </Button>
                </div>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
