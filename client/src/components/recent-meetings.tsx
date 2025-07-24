import { useState, useMemo } from "react";
import { Search, Video, Download, Eye, Users, Link, Calendar, Clock, Hash, Mail, User, Target, TrendingUp, MapPin, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useQuery } from "@tanstack/react-query";
import TranscriptModal from "@/components/transcript-modal";
import { SalesAnalysisModal } from "@/components/sales-analysis-modal";
import { useBatchMeetingLinks } from "@/hooks/useBatchMeetingLinks";
import type { Meeting } from "@shared/schema";

interface RecentMeetingsProps {
  meetings: Meeting[];
}

// Meeting Details Modal Component for /meetings page
function MeetingDetailsModal({ meeting, isOpen, onClose }: { 
  meeting: Meeting | null; 
  isOpen: boolean; 
  onClose: () => void; 
}) {
  // Use batch hook for better performance
  const { data: batchData } = useBatchMeetingLinks(meeting?.id ? [meeting.id] : []);
  const ghlLinks = meeting?.id ? batchData?.[meeting.id] : null;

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
                <span>{meeting.hostName || 'Not available'}</span>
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
              <div className="flex items-center gap-2">
                <Hash className="h-4 w-4 text-blue-600" />
                <span className="font-medium min-w-16">Zoom ID:</span>
                <span className="font-mono text-xs">{meeting.zoomMeetingId}</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-blue-600" />
                <span className="font-medium min-w-16">Duration:</span>
                <span>{Math.round(meeting.duration / 60)} minutes</span>
              </div>
            </div>
          </div>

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

// Component to show linked contacts for a meeting in the table
function MeetingContactsBadge({ meetingId }: { meetingId: number }) {
  // Use batch hook for better performance
  const { data: batchData } = useBatchMeetingLinks([meetingId]);
  const links = batchData?.[meetingId]?.links || [];
  
  if (links.length === 0) {
    return null;
  }

  // Show contact names if available
  const contactNames = links.map(link => {
    if (link.contact?.firstName && link.contact?.lastName) {
      return `${link.contact.firstName} ${link.contact.lastName}`;
    } else if (link.contact?.firstName) {
      return link.contact.firstName;
    } else if (link.contact?.email) {
      return link.contact.email.split('@')[0];
    }
    return 'Unknown Contact';
  });

  return (
    <div className="mt-1 space-y-1">
      {contactNames.slice(0, 2).map((name, index) => (
        <div key={index} className="flex items-center space-x-1">
          <Link className="h-3 w-3 text-green-600" />
          <Badge variant="secondary" className="text-xs bg-green-100 text-green-800">
            {name}
          </Badge>
        </div>
      ))}
      {contactNames.length > 2 && (
        <div className="flex items-center space-x-1">
          <Badge variant="secondary" className="text-xs bg-gray-100 text-gray-600">
            +{contactNames.length - 2} more
          </Badge>
        </div>
      )}
    </div>
  );
}

export default function RecentMeetings({ meetings }: RecentMeetingsProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedMeeting, setSelectedMeeting] = useState<Meeting | null>(null);
  const [filter, setFilter] = useState("all");
  const [meetingTypeFilter, setMeetingTypeFilter] = useState("all");
  const [selectedMeetingForDetails, setSelectedMeetingForDetails] = useState<Meeting | null>(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);

  // Batch load all meeting links for better performance
  const meetingIds = useMemo(() => meetings.map(m => m.id), [meetings]);
  const { data: batchMeetingLinks, isLoading: batchLinksLoading } = useBatchMeetingLinks(meetingIds);

  const handleMeetingTitleClick = (meeting: Meeting) => {
    setSelectedMeetingForDetails(meeting);
    setIsDetailsModalOpen(true);
  };

  const filteredMeetings = useMemo(() => {
    return meetings.filter(meeting => {
      const matchesSearch = meeting.title.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesFilter = filter === "all" || meeting.status === filter;
      
      // Meeting type filter logic
      let matchesMeetingType = true;
      if (meetingTypeFilter === "tradieva") {
        matchesMeetingType = meeting.title.toLowerCase().includes('tradieva strategy session');
      } else if (meetingTypeFilter === "other") {
        matchesMeetingType = !meeting.title.toLowerCase().includes('tradieva strategy session');
      }
      
      return matchesSearch && matchesFilter && matchesMeetingType;
    });
  }, [meetings, searchTerm, filter, meetingTypeFilter]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-success/10 text-success';
      case 'analyzing':
        return 'bg-warning/10 text-warning';
      case 'failed':
        return 'bg-error/10 text-error';
      default:
        return 'bg-gray-100 text-gray-600';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'completed':
        return 'Analyzed';
      case 'analyzing':
        return 'Processing';
      case 'failed':
        return 'Failed';
      default:
        return 'Unknown';
    }
  };

  const formatDate = (date: Date | string) => {
    const d = typeof date === 'string' ? new Date(date) : date;
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const formatTime = (date: Date | string) => {
    const d = typeof date === 'string' ? new Date(date) : date;
    return d.toLocaleTimeString('en-US', {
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

  const getMeetingTypeLabel = () => {
    if (meetingTypeFilter === "tradieva") {
      return "TradieVA Strategy Sessions";
    } else if (meetingTypeFilter === "other") {
      return "Other Meetings";
    }
    return "Recent Meetings";
  };

  return (
    <section className="mb-8">
      <div className="bg-white rounded-lg shadow-material-1">
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-medium text-gray-900">{getMeetingTypeLabel()}</h2>
              <p className="text-sm text-gray-500">
                Showing {filteredMeetings.length} of {meetings.length} meetings
              </p>
            </div>
            <div className="flex items-center space-x-4">
              <div className="relative">
                <Input
                  type="text"
                  placeholder="Search meetings..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 pr-4 py-2 w-64"
                />
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
              </div>
              <Select value={meetingTypeFilter} onValueChange={setMeetingTypeFilter}>
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Meetings</SelectItem>
                  <SelectItem value="tradieva">TradieVA Strategy Sessions</SelectItem>
                  <SelectItem value="other">Other Meetings</SelectItem>
                </SelectContent>
              </Select>
              <Select value={filter} onValueChange={setFilter}>
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="analyzing">Processing</SelectItem>
                  <SelectItem value="failed">Failed</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
        
        {filteredMeetings.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <Video className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No meetings found</h3>
            <p className="text-gray-500">
              {meetings.length === 0 
                ? "Connect your Zoom account to start analyzing meetings"
                : "Try adjusting your search or filter criteria"
              }
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-[1700px] w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-[400px]">Meeting</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-[200px]">Date & Time</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-[140px]">Duration</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-[300px]">Participants</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-[160px]">Status</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-[360px]">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredMeetings.map((meeting) => (
                  <tr key={meeting.id} className="hover:bg-gray-50">
                    <td className="px-6 py-5 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center mr-3">
                          <Video className="text-primary w-4 h-4" />
                        </div>
                        <div>
                          <button
                            onClick={() => handleMeetingTitleClick(meeting)}
                            className="text-sm font-medium text-gray-900 hover:text-blue-600 transition-colors cursor-pointer text-left"
                          >
                            {meeting.title}
                          </button>
                          <div className="text-sm text-gray-500">ID: {meeting.zoomMeetingId}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-5 whitespace-nowrap">
                      <div className="text-sm text-gray-900">{formatDate(meeting.startTime)}</div>
                      <div className="text-sm text-gray-500">{formatTime(meeting.startTime)}</div>
                    </td>
                    <td className="px-6 py-5 whitespace-nowrap text-sm text-gray-900">
                      {formatDuration(meeting.duration)}
                    </td>
                    <td className="px-6 py-5 whitespace-nowrap">
                      <div>
                        <div className="flex -space-x-2 mb-1">
                          {meeting.participants.slice(0, 3).map((participant, index) => {
                            // Handle both string participants and object participants
                            const name = typeof participant === 'string' ? participant : participant?.name || 'Unknown';
                            const initials = name.split(' ').map(n => n[0] || '').join('').toUpperCase().slice(0, 2);
                            return (
                              <div
                                key={index}
                                className="inline-flex items-center justify-center h-8 w-8 rounded-full bg-gray-300 ring-2 ring-white"
                              >
                                <span className="text-xs font-medium text-gray-700">
                                  {initials || '??'}
                                </span>
                              </div>
                            );
                          })}
                          {meeting.participants.length > 3 && (
                            <div className="inline-flex items-center justify-center h-8 w-8 rounded-full bg-gray-500 ring-2 ring-white">
                              <span className="text-xs font-medium text-white">
                                +{meeting.participants.length - 3}
                              </span>
                            </div>
                          )}
                        </div>
                        <MeetingContactsBadge meetingId={meeting.id} />
                      </div>
                    </td>
                    <td className="px-6 py-5 whitespace-nowrap">
                      <Badge className={getStatusColor(meeting.status)}>
                        {getStatusText(meeting.status)}
                      </Badge>
                    </td>
                    <td className="px-6 py-5 whitespace-nowrap text-sm font-medium space-x-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedMeeting(meeting)}
                        className="text-primary hover:text-primary-dark"
                      >
                        <Eye className="h-4 w-4 mr-1" />
                        View
                      </Button>
                      <SalesAnalysisModal 
                        meetingId={meeting.id}
                        meetingTitle={meeting.title}
                        isTradieVA={meeting.title.toLowerCase().includes('tradieva strategy session')}
                        hasTranscript={!!meeting.hasTranscript}
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={meeting.status !== 'completed'}
                        className="text-gray-600 hover:text-gray-900"
                      >
                        <Download className="h-4 w-4 mr-1" />
                        Download
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedMeeting && (
        <TranscriptModal
          meeting={selectedMeeting}
          onClose={() => setSelectedMeeting(null)}
        />
      )}

      {/* Meeting Details Modal */}
      <MeetingDetailsModal 
        meeting={selectedMeetingForDetails}
        isOpen={isDetailsModalOpen}
        onClose={() => setIsDetailsModalOpen(false)}
      />
    </section>
  );
}
