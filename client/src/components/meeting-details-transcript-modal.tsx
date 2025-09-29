import { useState, useRef, useCallback, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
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
  FileText,
  Search,
  SkipBack,
  SkipForward,
  Play,
  Pause,
  Target,
  Zap,
  ArrowUp,
  ArrowDown,
  MapPin,
  Share2,
  CheckCircle,
  Circle,
  ClipboardList,
  UserCheck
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
  const [searchTerm, setSearchTerm] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [currentSearchMatchIndex, setCurrentSearchMatchIndex] = useState(0);
  const [contextSections, setContextSections] = useState<{
    start: number;
    key_moments: number[];
    speaker_changes: number[];
    questions: number[];
    decisions: number[];
    end: number;
  } | null>(null);
  
  // Refs for scrolling
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const entryRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Fetch transcript data first to avoid temporal dead zone
  const { data: transcript, isLoading: transcriptLoading, error: transcriptError } = useQuery<Transcript>({
    queryKey: ['/api/transcripts', meeting?.id],
    enabled: isOpen && !!meeting?.id,
  });

  // Fetch objectives and tasks data
  const { data: objectivesAndTasks, isLoading: objectivesLoading } = useQuery<{
    success: boolean;
    data: {
      coreObjectives: any[];
      keyTasks: any[];
      fullName?: string;
      businessName?: string;
    };
  }>({
    queryKey: [`/api/shared-workflow/meeting/${meeting?.id}/objectives-and-tasks`],
    enabled: isOpen && !!meeting?.id && activeTab === 'interactive',
  });

  // AI-powered context detection
  const detectContextSections = useCallback((transcriptData: Transcript) => {
    if (!transcriptData?.content?.length) return;
    
    const content = transcriptData.content;
    const sections = {
      start: 0,
      key_moments: [] as number[],
      speaker_changes: [] as number[],
      questions: [] as number[],
      decisions: [] as number[],
      end: Math.max(0, content.length - 1)
    };

    let lastSpeaker = '';
    
    content.forEach((entry, index) => {
      const text = entry.text.toLowerCase();
      
      // Detect speaker changes
      if (entry.speaker !== lastSpeaker && lastSpeaker !== '') {
        sections.speaker_changes.push(index);
      }
      lastSpeaker = entry.speaker;
      
      // Detect questions
      if (text.includes('?') || text.match(/\b(what|how|why|when|where|who|can you|could you|would you)\b/)) {
        sections.questions.push(index);
      }
      
      // Detect decisions/agreements
      if (text.match(/\b(decided|agreed|let's go|sounds good|perfect|great|that works|yes|absolutely|deal)\b/)) {
        sections.decisions.push(index);
      }
      
      // Detect key moments (pricing, timeline, next steps)
      if (text.match(/\b(price|cost|budget|timeline|deadline|next step|follow up|action item|contract|proposal)\b/)) {
        sections.key_moments.push(index);
      }
    });
    
    setContextSections(sections);
  }, []);

  // Search functionality - now transcript is available
  const searchResults = useCallback(() => {
    if (!searchTerm || !transcript?.content) return [];
    
    return transcript.content
      .map((entry, index) => ({
        index,
        entry,
        relevance: entry.text.toLowerCase().includes(searchTerm.toLowerCase()) ? 1 : 0
      }))
      .filter(result => result.relevance > 0)
      .map(result => result.index);
  }, [searchTerm, transcript]);

  // Get search matches
  const searchMatches = searchResults();

  // Scroll to specific entry
  const scrollToEntry = useCallback((index: number) => {
    if (entryRefs.current[index] && scrollContainerRef.current) {
      entryRefs.current[index]?.scrollIntoView({
        behavior: 'smooth',
        block: 'center'
      });
      setHighlightedIndex(index);
      
      // Auto-remove highlight after 3 seconds
      setTimeout(() => setHighlightedIndex(-1), 3000);
    }
  }, []);

  // Navigation functions
  const jumpToStart = () => scrollToEntry(0);
  const jumpToEnd = () => scrollToEntry(Math.max(0, (transcript?.content?.length || 1) - 1));
  const jumpToNextSpeakerChange = () => {
    if (!contextSections?.speaker_changes.length) return;
    const next = contextSections.speaker_changes.find(index => index > highlightedIndex);
    if (next !== undefined) scrollToEntry(next);
  };
  const jumpToKeyMoment = () => {
    if (!contextSections?.key_moments.length) return;
    const next = contextSections.key_moments.find(index => index > highlightedIndex);
    if (next !== undefined) scrollToEntry(next);
  };
  const jumpToQuestion = () => {
    if (!contextSections?.questions.length) return;
    const next = contextSections.questions.find(index => index > highlightedIndex);
    if (next !== undefined) scrollToEntry(next);
  };

  // Search navigation
  const jumpToNextSearchResult = () => {
    if (!searchMatches.length) return;
    
    // Cycle through all matches
    const nextMatchIndex = (currentSearchMatchIndex + 1) % searchMatches.length;
    setCurrentSearchMatchIndex(nextMatchIndex);
    scrollToEntry(searchMatches[nextMatchIndex]);
  };
  
  const jumpToPreviousSearchResult = () => {
    if (!searchMatches.length) return;
    
    // Cycle through all matches backwards
    const prevMatchIndex = currentSearchMatchIndex - 1 < 0 
      ? searchMatches.length - 1 
      : currentSearchMatchIndex - 1;
    setCurrentSearchMatchIndex(prevMatchIndex);
    scrollToEntry(searchMatches[prevMatchIndex]);
  };

  // Detect context sections when transcript loads
  useEffect(() => {
    if (transcript) {
      detectContextSections(transcript);
    }
  }, [transcript, detectContextSections]);
  
  // Reset search match index when search term changes
  useEffect(() => {
    setCurrentSearchMatchIndex(0);
  }, [searchTerm]);

  // Fetch GHL links for additional meeting context
  const { data: ghlLinks, isLoading: ghlLoading } = useQuery({
    queryKey: [`/api/batch/meetings/links`],
    enabled: isOpen && !!meeting?.id,
    select: (data: any) => meeting?.id ? data?.[meeting.id] : null
  });

  // Fetch share token for EVA Share URL
  const { data: shareInfo } = useQuery<{ shareToken: string | null; expiresAt?: Date; url?: string }>({
    queryKey: [`/api/meetings/${meeting?.id}/share-token`],
    enabled: isOpen && !!meeting?.id,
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
          <DialogDescription>
            View comprehensive meeting information, participant details, and transcript analysis
          </DialogDescription>
          <div className="text-sm text-gray-500 mt-1">
            {formatDate(meeting.startTime.toString())}
          </div>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <TabsList className="grid w-full grid-cols-3 flex-shrink-0">
            <TabsTrigger value="details" className="flex items-center space-x-2">
              <FileText className="h-4 w-4" />
              <span>Meeting Details</span>
            </TabsTrigger>
            <TabsTrigger value="transcript" className="flex items-center space-x-2">
              <MessageSquare className="h-4 w-4" />
              <span>Transcript</span>
              {transcriptLoading && <RefreshCw className="h-3 w-3 animate-spin" />}
            </TabsTrigger>
            <TabsTrigger value="interactive" className="flex items-center space-x-2">
              <FileText className="h-4 w-4" />
              <span>Interactive Form</span>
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
                    
                    {/* Status Badge and Action Buttons */}
                    <div className="flex items-center justify-between">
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
                      
                      <div className="flex items-center space-x-2">
                        {/* EVA Share URL Button */}
                        {shareInfo?.shareToken && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              window.open(`/share/typeform/${shareInfo.shareToken}`, '_blank');
                            }}
                            className="flex items-center space-x-1"
                          >
                            <Share2 className="h-4 w-4" />
                            <span>EVA Share URL</span>
                            <ExternalLink className="h-3 w-3" />
                          </Button>
                        )}
                        
                        {/* View in Zoom Button */}
                        {meeting.zoomMeetingId && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              // Remove any non-numeric characters from the meeting ID
                              const cleanMeetingId = meeting.zoomMeetingId!.replace(/\D/g, '');
                              // Open Zoom web portal with the meeting ID
                              window.open(`https://zoom.us/recording/management/detail?meeting_id=${cleanMeetingId}`, '_blank');
                            }}
                            className="flex items-center space-x-1"
                          >
                            <Video className="h-4 w-4" />
                            <span>View in Zoom</span>
                            <ExternalLink className="h-3 w-3" />
                          </Button>
                        )}
                      </div>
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
                {/* Enhanced Transcript Header with Intelligent Navigation */}
                <div className="space-y-3 mb-4 flex-shrink-0">
                  {/* Top row - Info and Download */}
                  <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="text-sm text-gray-600">
                      <span className="font-medium">{transcript.content.length}</span> transcript entries
                      {contextSections && contextSections.key_moments && contextSections.questions && (
                        <span className="ml-2 text-xs">
                          • {contextSections.key_moments.length} key moments 
                          • {contextSections.questions.length} questions
                        </span>
                      )}
                    </div>
                    <Button variant="outline" size="sm" onClick={downloadTranscript}>
                      <Download className="h-4 w-4 mr-1" />
                      Download
                    </Button>
                  </div>

                  {/* Search Bar */}
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <Input
                        placeholder="Search transcript..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                    {searchMatches.length > 0 && (
                      <div className="flex items-center gap-1">
                        <Button 
                          variant="outline" 
                          size="sm" 
                          onClick={jumpToPreviousSearchResult}
                          className="px-2"
                        >
                          <ArrowUp className="h-4 w-4" />
                        </Button>
                        <div className="px-2 text-sm text-gray-600">
                          {currentSearchMatchIndex + 1} of {searchMatches.length}
                        </div>
                        <Button 
                          variant="outline" 
                          size="sm" 
                          onClick={jumpToNextSearchResult}
                          className="px-2"
                        >
                          <ArrowDown className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* Intelligent Navigation Controls */}
                  <div className="flex flex-wrap gap-2 p-2 bg-blue-50 rounded-lg">
                    <div className="text-xs font-medium text-blue-700 mb-1 w-full">Quick Navigate:</div>
                    
                    {/* Basic Navigation */}
                    <Button variant="outline" size="sm" onClick={jumpToStart} className="text-xs h-8">
                      <SkipBack className="h-3 w-3 mr-1" />
                      Start
                    </Button>
                    <Button variant="outline" size="sm" onClick={jumpToEnd} className="text-xs h-8">
                      <SkipForward className="h-3 w-3 mr-1" />
                      End
                    </Button>

                    {/* Smart Context Navigation */}
                    {contextSections?.key_moments && contextSections.key_moments.length > 0 && (
                      <Button variant="outline" size="sm" onClick={jumpToKeyMoment} className="text-xs h-8">
                        <Target className="h-3 w-3 mr-1" />
                        Key Moment ({contextSections.key_moments.length})
                      </Button>
                    )}
                    
                    {contextSections?.questions && contextSections.questions.length > 0 && (
                      <Button variant="outline" size="sm" onClick={jumpToQuestion} className="text-xs h-8">
                        <MessageSquare className="h-3 w-3 mr-1" />
                        Question ({contextSections.questions.length})
                      </Button>
                    )}
                    
                    {contextSections?.speaker_changes && contextSections.speaker_changes.length > 0 && (
                      <Button variant="outline" size="sm" onClick={jumpToNextSpeakerChange} className="text-xs h-8">
                        <Users className="h-3 w-3 mr-1" />
                        Speaker Change ({contextSections.speaker_changes.length})
                      </Button>
                    )}
                  </div>
                </div>

                {/* Transcript Content - Enhanced with highlighting and refs */}
                <div ref={scrollContainerRef} className="flex-1 overflow-y-scroll min-h-0 pr-2 max-h-96">
                  <div className="space-y-4">
                    {transcript?.content?.map((entry, index) => {
                      const isHighlighted = highlightedIndex === index;
                      const isSearchMatch = searchMatches.includes(index);
                      const isKeyMoment = contextSections?.key_moments.includes(index);
                      const isQuestion = contextSections?.questions.includes(index);
                      const isSpeakerChange = contextSections?.speaker_changes.includes(index);
                      
                      // Highlight search terms in text
                      const highlightedText = searchTerm && isSearchMatch 
                        ? entry.text.replace(
                            new RegExp(`(${searchTerm})`, 'gi'),
                            '<mark class="bg-yellow-200 px-1 rounded">$1</mark>'
                          )
                        : entry.text;

                      return (
                        <div 
                          key={index} 
                          ref={(el) => entryRefs.current[index] = el}
                          className={`flex space-x-4 p-2 rounded-lg transition-all duration-300 ${
                            isHighlighted 
                              ? 'bg-blue-100 border-2 border-blue-300 shadow-lg' 
                              : isSearchMatch 
                                ? 'bg-yellow-50 border border-yellow-200'
                                : isKeyMoment
                                  ? 'bg-green-50 border-l-4 border-green-400'
                                  : isQuestion
                                    ? 'bg-purple-50 border-l-4 border-purple-400'  
                                    : isSpeakerChange
                                      ? 'bg-orange-50 border-l-4 border-orange-400'
                                      : ''
                          }`}
                        >
                          <div className="flex-shrink-0">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                              isHighlighted ? 'bg-blue-600' : 'bg-primary'
                            }`}>
                              <span className="text-white text-xs font-medium">
                                {getSpeakerInitials(entry.speaker)}
                              </span>
                            </div>
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center space-x-2 mb-1">
                              <span className="text-sm font-medium text-gray-900">{entry.speaker}</span>
                              <span className="text-xs text-gray-500">{entry.timestamp}</span>
                              
                              {/* Context indicators */}
                              {isKeyMoment && (
                                <Badge variant="outline" className="text-xs bg-green-100 text-green-700">
                                  <Target className="h-3 w-3 mr-1" />
                                  Key
                                </Badge>
                              )}
                              {isQuestion && (
                                <Badge variant="outline" className="text-xs bg-purple-100 text-purple-700">
                                  <MessageSquare className="h-3 w-3 mr-1" />
                                  Question
                                </Badge>
                              )}
                              {isSpeakerChange && (
                                <Badge variant="outline" className="text-xs bg-orange-100 text-orange-700">
                                  <Users className="h-3 w-3 mr-1" />
                                  Speaker
                                </Badge>
                              )}
                            </div>
                            <p 
                              className="text-sm text-gray-700 leading-relaxed"
                              dangerouslySetInnerHTML={{ __html: highlightedText }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </TabsContent>

          <TabsContent value="interactive" className="flex-1 min-h-0">
            <ScrollArea className="h-full w-full">
              <div className="p-6 space-y-6 pb-8">
                {objectivesLoading ? (
                  <div className="text-center py-8">
                    <RefreshCw className="h-8 w-8 animate-spin mx-auto mb-4 text-gray-400" />
                    <p className="text-sm text-gray-500">Loading objectives and tasks...</p>
                  </div>
                ) : objectivesAndTasks?.data ? (
                  <>
                    {/* Header with client info */}
                    {(objectivesAndTasks.data.fullName || objectivesAndTasks.data.businessName) && (
                      <div className="mb-6">
                        <h3 className="text-lg font-semibold mb-2">
                          {objectivesAndTasks.data.fullName}
                          {objectivesAndTasks.data.businessName && (
                            <span className="text-sm text-gray-500 ml-2">
                              - {objectivesAndTasks.data.businessName}
                            </span>
                          )}
                        </h3>
                        <Separator />
                      </div>
                    )}

                    {/* Core Role Objectives Section */}
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="flex items-center gap-2">
                          <UserCheck className="h-5 w-5 text-blue-500" />
                          Core Role Objectives
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        {Array.isArray(objectivesAndTasks.data.coreObjectives) && objectivesAndTasks.data.coreObjectives.length > 0 ? (
                          <div className="space-y-3">
                            {objectivesAndTasks.data.coreObjectives.map((objective: any, index: number) => {
                              const objText = typeof objective === 'string' ? objective : objective.text || objective;
                              const isApproved = typeof objective === 'object' ? objective.isApproved : false;
                              
                              return (
                                <div key={index} className="flex items-start gap-3">
                                  <div className="mt-0.5">
                                    {isApproved ? (
                                      <CheckCircle className="h-5 w-5 text-green-500" />
                                    ) : (
                                      <Circle className="h-5 w-5 text-gray-400" />
                                    )}
                                  </div>
                                  <div className="flex-1">
                                    <p className="text-sm">{objText}</p>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <p className="text-sm text-gray-500">No core role objectives defined yet.</p>
                        )}
                      </CardContent>
                    </Card>

                    {/* Key Tasks Section */}
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="flex items-center gap-2">
                          <ClipboardList className="h-5 w-5 text-purple-500" />
                          Key Tasks
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        {Array.isArray(objectivesAndTasks.data.keyTasks) && objectivesAndTasks.data.keyTasks.length > 0 ? (
                          <div className="space-y-4">
                            {objectivesAndTasks.data.keyTasks.map((task: any, index: number) => (
                              <div key={index} className="border-l-2 border-purple-200 pl-4">
                                <h4 className="font-medium text-sm mb-1">
                                  {task.title || task.category || `Task ${index + 1}`}
                                </h4>
                                {task.description && (
                                  <p className="text-sm text-gray-600 mb-2">{task.description}</p>
                                )}
                                {task.successExplanation && (
                                  <div className="bg-green-50 rounded p-2 mt-2">
                                    <p className="text-xs text-green-700">
                                      <strong>Success:</strong> {task.successExplanation}
                                    </p>
                                  </div>
                                )}
                                {Array.isArray(task.tasks) && task.tasks.length > 0 && (
                                  <div className="mt-2 space-y-1">
                                    {task.tasks.map((subtask: string, subIndex: number) => (
                                      <div key={subIndex} className="flex items-start gap-2">
                                        <span className="text-xs text-gray-400 mt-0.5">•</span>
                                        <span className="text-sm text-gray-700">{subtask}</span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                                {task.impact && task.effort && (
                                  <div className="flex gap-4 mt-2">
                                    <Badge variant="outline" className="text-xs">
                                      Impact: {task.impact}
                                    </Badge>
                                    <Badge variant="outline" className="text-xs">
                                      Effort: {task.effort}
                                    </Badge>
                                    {task.delegationScore && (
                                      <Badge 
                                        variant={task.delegationScore >= 70 ? "default" : "secondary"}
                                        className="text-xs"
                                      >
                                        Delegation Score: {task.delegationScore}%
                                      </Badge>
                                    )}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-sm text-gray-500">No key tasks defined yet.</p>
                        )}
                      </CardContent>
                    </Card>
                  </>
                ) : (
                  <div className="text-center py-8">
                    <FileText className="h-12 w-12 mx-auto mb-4 text-gray-400" />
                    <p className="text-lg font-medium text-gray-600">No Analysis Data Available</p>
                    <p className="text-sm text-gray-500 mt-2">
                      Complete the shared analysis workflow to see objectives and tasks here.
                    </p>
                  </div>
                )}
              </div>
            </ScrollArea>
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