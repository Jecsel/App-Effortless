import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { 
  Search, 
  Calendar, 
  Users, 
  FileText, 
  Play, 
  Filter,
  Clock,
  Building2,
  Zap
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useLocation } from 'wouter';
import MeetingDetailsTranscriptModal from '@/components/meeting-details-transcript-modal';

interface Meeting {
  id: number;
  title: string;
  startTime: Date;
  duration: number;
  participants: any[];
  hasTranscript: boolean;
  status: string;
  platform?: string;
  userId: number;
  zoomUserId: string | null;
  zoomAccountId: string | null;
  zoomMeetingId: string;
  createdAt: Date | null;
}

interface TradieVAMeetingSearchProps {
  onMeetingSelect?: (meetingId: number) => void;
}

export function TradieVAMeetingSearch({ onMeetingSelect }: TradieVAMeetingSearchProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('recent');
  const [filterBy, setFilterBy] = useState('all');
  const [selectedMeeting, setSelectedMeeting] = useState<Meeting | null>(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const { toast } = useToast();
  const [, navigate] = useLocation();

  // Fetch all meetings
  const { data: meetingsData, isLoading, error } = useQuery({
    queryKey: ['/api/meetings'],
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  });

  // Filter and sort meetings
  const filteredMeetings = useMemo(() => {
    if (!meetingsData || !(meetingsData as any)?.meetings) return [];

    let meetings = (meetingsData as any).meetings as Meeting[];

    // Filter for TradieVA Strategy Sessions - must start with "TradieVA Strategy Session"
    meetings = meetings.filter((meeting: Meeting) => 
      meeting.title.toLowerCase().startsWith('tradieva strategy session')
    );

    // Apply search filter
    if (searchTerm) {
      meetings = meetings.filter((meeting: Meeting) =>
        meeting.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        meeting.participants?.some((p: any) => 
          p.name?.toLowerCase().includes(searchTerm.toLowerCase())
        )
      );
    }

    // Apply status filter
    if (filterBy !== 'all') {
      meetings = meetings.filter((meeting: Meeting) => {
        switch (filterBy) {
          case 'transcript':
            return meeting.hasTranscript;
          case 'no-transcript':
            return !meeting.hasTranscript;
          case 'recent':
            const weekAgo = new Date();
            weekAgo.setDate(weekAgo.getDate() - 7);
            return new Date(meeting.startTime) > weekAgo;
          default:
            return true;
        }
      });
    }

    // Apply sorting
    meetings.sort((a: Meeting, b: Meeting) => {
      switch (sortBy) {
        case 'recent':
          return new Date(b.startTime).getTime() - new Date(a.startTime).getTime();
        case 'oldest':
          return new Date(a.startTime).getTime() - new Date(b.startTime).getTime();
        case 'title':
          return a.title.localeCompare(b.title);
        case 'participants':
          return (b.participants?.length || 0) - (a.participants?.length || 0);
        default:
          return 0;
      }
    });

    return meetings;
  }, [meetingsData, searchTerm, sortBy, filterBy]);

  const formatDate = (date: Date | string) => {
    return new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatDuration = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  };

  const handleTestPhase = (meetingId: number, phase: number) => {
    if (onMeetingSelect) {
      onMeetingSelect(meetingId);
    }
    
    // Navigate to the appropriate demo page with meeting ID within the same app
    const routes = {
      1: `/smart-form-demo?meeting=${meetingId}`,
      2: `/phase-two-demo?meeting=${meetingId}`,
      3: `/phase-three-demo?meeting=${meetingId}`
    };
    
    // Navigate within the same application instead of opening new tab
    navigate(routes[phase as keyof typeof routes]);
    
    toast({
      title: `Phase ${phase} Test Started`,
      description: `Testing three-phase system with meeting #${meetingId}`,
    });
  };

  if (isLoading) {
    return (
      <Card className="w-full">
        <CardContent className="p-8">
          <div className="flex items-center justify-center space-x-2">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            <span className="text-lg">Loading TradieVA Strategy Sessions...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="w-full border-red-200">
        <CardContent className="p-8 text-center">
          <div className="text-red-600 mb-4">
            <Building2 className="h-12 w-12 mx-auto mb-2" />
            <h3 className="text-lg font-semibold">Unable to Load Meetings</h3>
            <p className="text-sm">Please check your connection and try again.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="w-full space-y-6">
      {/* Header */}
      <Card className="border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-600 rounded-full text-white">
              <Zap className="h-6 w-6" />
            </div>
            <div>
              <CardTitle className="text-2xl text-blue-800">
                TradieVA Strategy Session Test Hub
              </CardTitle>
              <p className="text-blue-600 mt-1">
                Search and test the three-phase smart form system with real strategy session meetings
              </p>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Search and Filter Controls */}
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                <Input
                  placeholder="Search by meeting title or participant name..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger className="w-40">
                  <SelectValue placeholder="Sort by" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="recent">Most Recent</SelectItem>
                  <SelectItem value="oldest">Oldest First</SelectItem>
                  <SelectItem value="title">Title A-Z</SelectItem>
                  <SelectItem value="participants">Most Participants</SelectItem>
                </SelectContent>
              </Select>
              <Select value={filterBy} onValueChange={setFilterBy}>
                <SelectTrigger className="w-40">
                  <SelectValue placeholder="Filter by" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Meetings</SelectItem>
                  <SelectItem value="transcript">Has Transcript</SelectItem>
                  <SelectItem value="no-transcript">No Transcript</SelectItem>
                  <SelectItem value="recent">Last 7 Days</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          
          <div className="mt-4 flex items-center justify-between">
            <p className="text-sm text-gray-600">
              Found {filteredMeetings.length} TradieVA Strategy Session meetings
            </p>
            <div className="flex gap-2">
              <Badge variant="outline" className="text-blue-600 border-blue-200">
                <FileText className="h-3 w-3 mr-1" />
                {filteredMeetings.filter((m: Meeting) => m.hasTranscript).length} with transcripts
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Meeting List */}
      <div className="space-y-4">
        {filteredMeetings.length === 0 ? (
          <Card className="border-gray-200">
            <CardContent className="p-8 text-center">
              <Search className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-700 mb-2">
                No Strategy Sessions Found
              </h3>
              <p className="text-gray-500">
                Try adjusting your search terms or filters to find more meetings.
              </p>
            </CardContent>
          </Card>
        ) : (
          filteredMeetings.map((meeting: Meeting) => (
            <Card key={meeting.id} className="hover:shadow-md transition-shadow border-l-4 border-l-blue-500">
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <h3 className="text-lg font-semibold text-gray-900">
                        {meeting.title}
                      </h3>
                      {meeting.hasTranscript && (
                        <Badge variant="outline" className="text-green-600 border-green-200">
                          <FileText className="h-3 w-3 mr-1" />
                          Transcript
                        </Badge>
                      )}
                    </div>
                    
                    <div className="flex flex-wrap items-center gap-4 text-sm text-gray-600 mb-4">
                      <div className="flex items-center gap-1">
                        <Calendar className="h-4 w-4" />
                        {formatDate(meeting.startTime)}
                      </div>
                      <div className="flex items-center gap-1">
                        <Clock className="h-4 w-4" />
                        {formatDuration(meeting.duration)}
                      </div>
                      <div className="flex items-center gap-1">
                        <Users className="h-4 w-4" />
                        {meeting.participants?.length || 0} participants
                      </div>
                    </div>

                    {meeting.participants && meeting.participants.length > 0 && (
                      <div className="flex flex-wrap gap-2 mb-4">
                        {meeting.participants.slice(0, 3).map((participant: any, index: number) => (
                          <Badge key={index} variant="secondary" className="text-xs">
                            {participant.name || participant.email || 'Unknown'}
                          </Badge>
                        ))}
                        {meeting.participants.length > 3 && (
                          <Badge variant="secondary" className="text-xs">
                            +{meeting.participants.length - 3} more
                          </Badge>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col gap-2 ml-4">
                    <div className="text-xs text-gray-500 text-right mb-2">
                      Test Three-Phase System
                    </div>
                    <div className="flex gap-1">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleTestPhase(meeting.id, 1)}
                        className="text-xs px-2 py-1 text-blue-600 border-blue-200 hover:bg-blue-50"
                      >
                        Phase 1
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleTestPhase(meeting.id, 2)}
                        className="text-xs px-2 py-1 text-indigo-600 border-indigo-200 hover:bg-indigo-50"
                      >
                        Phase 2
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleTestPhase(meeting.id, 3)}
                        className="text-xs px-2 py-1 text-purple-600 border-purple-200 hover:bg-purple-50"
                      >
                        Phase 3
                      </Button>
                    </div>
                    <Button 
                      size="sm" 
                      variant="ghost" 
                      className="text-xs w-full"
                      onClick={() => {
                        setSelectedMeeting(meeting);
                        setIsDetailsModalOpen(true);
                      }}
                    >
                      <Play className="h-3 w-3 mr-1" />
                      View Details
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Footer Stats */}
      {filteredMeetings.length > 0 && (
        <Card className="bg-gray-50">
          <CardContent className="p-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
              <div>
                <div className="text-2xl font-bold text-blue-600">{filteredMeetings.length}</div>
                <div className="text-xs text-gray-600">Strategy Sessions</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-green-600">
                  {filteredMeetings.filter((m: Meeting) => m.hasTranscript).length}
                </div>
                <div className="text-xs text-gray-600">With Transcripts</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-purple-600">
                  {filteredMeetings.reduce((sum: number, m: Meeting) => sum + (m.participants?.length || 0), 0)}
                </div>
                <div className="text-xs text-gray-600">Total Participants</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-orange-600">3</div>
                <div className="text-xs text-gray-600">Test Phases</div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Meeting Details Modal */}
      <MeetingDetailsTranscriptModal
        meeting={selectedMeeting}
        isOpen={isDetailsModalOpen}
        onClose={() => {
          setIsDetailsModalOpen(false);
          setSelectedMeeting(null);
        }}
      />
    </div>
  );
}