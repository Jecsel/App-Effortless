import { useState, useRef, useCallback, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  ClipboardList,
  Brain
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

interface SubmissionData {
  id: number;
  fullName: string | null;
  coreObjectives: Array<{
    text?: string;
    isApproved?: boolean;
    id?: number;
    // Extended fields from newer data structure
    objective?: string;
    metric?: string;
    source?: string;
    category?: string;
    priority?: string;
    timebound?: string;
    confidence?: number;
    dependencies?: string[];
  }> | string[] | null;
  keyTasks: Array<{
    title: string;
    description: string;
    impactRating: number;
    effortRating: number;
    estimatedHours?: number;
    priority?: 'high' | 'medium' | 'low';
  }> | null;
  currentStep: number;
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
  
  // Fetch submission data for Analysis Form tab
  const { data: submissionData, isLoading: submissionLoading } = useQuery<{
    success: boolean;
    data: SubmissionData;
  }>({
    queryKey: ['/api/shared-analysis-workflow/submission/by-meeting', meeting?.id],
    enabled: isOpen && !!meeting?.id && activeTab === 'analysis-form',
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
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        <DialogHeader className="flex-shrink-0">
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

        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 min-h-0 flex flex-col">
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
            <TabsTrigger value="analysis-form" className="flex items-center space-x-2">
              <ClipboardList className="h-4 w-4" />
              <span>Analysis Form</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="details" className="flex-1 overflow-scroll min-h-0">
            <div className="h-full overflow-y-auto pr-4 pb-4">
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
                        {/* View Analysis Button */}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            window.open(`/general-analysis/${meeting.id}`, '_blank');
                          }}
                          className="flex items-center space-x-1"
                        >
                          <Brain className="h-4 w-4" />
                          <span>View Analysis</span>
                          <ExternalLink className="h-3 w-3" />
                        </Button>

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

          <TabsContent value="transcript" className="flex-1 overflow-scroll min-h-0">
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
          
          <TabsContent value="analysis-form" className="flex-1 overflow-scroll min-h-0">
            <div className="h-full overflow-y-auto pr-4 pb-4">
              <div className="space-y-6">
                {submissionLoading ? (
                  <Card>
                    <CardContent className="flex items-center justify-center py-12">
                      <RefreshCw className="h-8 w-8 animate-spin text-gray-400 mr-3" />
                      <span className="text-gray-500">Loading analysis data...</span>
                    </CardContent>
                  </Card>
                ) : submissionData?.data ? (
                  <>
                    {/* Core Role Objectives */}
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-lg flex items-center">
                          <Target className="h-5 w-5 mr-2" />
                          Core Role Objectives
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        {submissionData.data.coreObjectives && submissionData.data.coreObjectives.length > 0 ? (
                          <div className="space-y-3">
                            {(Array.isArray(submissionData.data.coreObjectives) ? 
                              submissionData.data.coreObjectives.map((objective: any) => {
                                // Handle different objective formats
                                if (typeof objective === 'string') {
                                  return { text: objective, isApproved: false };
                                } else if (typeof objective === 'object') {
                                  // Use 'objective' field if available, otherwise use 'text'
                                  return {
                                    text: objective.objective || objective.text || '',
                                    isApproved: objective.isApproved || false,
                                    metric: objective.metric,
                                    priority: objective.priority,
                                    timebound: objective.timebound,
                                    confidence: objective.confidence,
                                    category: objective.category
                                  };
                                }
                                return { text: '', isApproved: false };
                              }) : []
                            ).map((objective: any, index: number) => (
                              <div 
                                key={index}
                                className="flex items-start space-x-3 p-3 bg-gray-50 rounded-lg"
                              >
                                <div className="flex-shrink-0 mt-0.5">
                                  {objective.isApproved ? (
                                    <CheckCircle2 className="h-5 w-5 text-green-600" />
                                  ) : (
                                    <div className="h-5 w-5 rounded-full border-2 border-gray-300" />
                                  )}
                                </div>
                                <div className="flex-1">
                                  <p className="text-sm font-medium text-gray-900 mb-1">
                                    {objective.text}
                                  </p>
                                  {objective.metric && (
                                    <p className="text-sm text-gray-600 mb-1">
                                      <span className="font-medium">Metric:</span> {objective.metric}
                                    </p>
                                  )}
                                  {objective.timebound && (
                                    <p className="text-sm text-gray-600 mb-2">
                                      <span className="font-medium">Timeline:</span> {objective.timebound}
                                    </p>
                                  )}
                                  <div className="flex items-center space-x-2 flex-wrap">
                                    {objective.isApproved && (
                                      <Badge className="bg-green-100 text-green-800">
                                        Approved
                                      </Badge>
                                    )}
                                    {objective.priority && (
                                      <Badge 
                                        className={
                                          objective.priority === 'high' ? 'bg-red-100 text-red-800' :
                                          objective.priority === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                                          'bg-blue-100 text-blue-800'
                                        }
                                      >
                                        {objective.priority} priority
                                      </Badge>
                                    )}
                                    {objective.category && (
                                      <Badge variant="outline">
                                        {objective.category}
                                      </Badge>
                                    )}
                                    {objective.confidence && (
                                      <span className="text-xs text-gray-500">
                                        {Math.round(objective.confidence * 100)}% confidence
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-sm text-gray-500 italic">No core role objectives defined yet</p>
                        )}
                      </CardContent>
                    </Card>

                    {/* Key Tasks */}
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-lg flex items-center">
                          <Zap className="h-5 w-5 mr-2" />
                          Key Tasks
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        {submissionData.data.keyTasks && submissionData.data.keyTasks.length > 0 ? (
                          <div className="space-y-4">
                            {submissionData.data.keyTasks.map((task, index) => (
                              <div key={index} className="border-l-4 border-blue-500 pl-4 py-2">
                                <h4 className="font-medium text-sm text-gray-900 mb-1">
                                  {task.title}
                                </h4>
                                <p className="text-sm text-gray-600 mb-2">
                                  {task.description}
                                </p>
                                <div className="flex items-center space-x-4 text-xs">
                                  <div className="flex items-center space-x-1">
                                    <span className="font-medium text-gray-500">Impact:</span>
                                    <div className="flex items-center">
                                      {[...Array(10)].map((_, i) => (
                                        <div
                                          key={i}
                                          className={`h-2 w-2 rounded-full mx-0.5 ${
                                            i < task.impactRating ? 'bg-orange-500' : 'bg-gray-200'
                                          }`}
                                        />
                                      ))}
                                      <span className="ml-1 text-gray-600">({task.impactRating}/10)</span>
                                    </div>
                                  </div>
                                  <div className="flex items-center space-x-1">
                                    <span className="font-medium text-gray-500">Effort:</span>
                                    <div className="flex items-center">
                                      {[...Array(10)].map((_, i) => (
                                        <div
                                          key={i}
                                          className={`h-2 w-2 rounded-full mx-0.5 ${
                                            i < task.effortRating ? 'bg-purple-500' : 'bg-gray-200'
                                          }`}
                                        />
                                      ))}
                                      <span className="ml-1 text-gray-600">({task.effortRating}/10)</span>
                                    </div>
                                  </div>
                                  {task.estimatedHours && (
                                    <div className="flex items-center space-x-1">
                                      <Clock className="h-3 w-3 text-gray-500" />
                                      <span className="text-gray-600">{task.estimatedHours}h</span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-sm text-gray-500 italic">No key tasks defined yet</p>
                        )}
                      </CardContent>
                    </Card>

                    {/* Status Info */}
                    {submissionData.data.fullName && (
                      <Card>
                        <CardHeader>
                          <CardTitle className="text-sm text-gray-600">Submission Details</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="flex items-center justify-between text-sm">
                            <div>
                              <span className="font-medium text-gray-700">Name: </span>
                              <span className="text-gray-600">{submissionData.data.fullName}</span>
                            </div>
                            <div>
                              <span className="font-medium text-gray-700">Current Step: </span>
                              <Badge variant="outline">Step {submissionData.data.currentStep}</Badge>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    )}
                  </>
                ) : (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">Analysis Form</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="text-center py-12 text-gray-500">
                        <ClipboardList className="h-12 w-12 mx-auto mb-4 text-gray-400" />
                        <p className="text-lg font-medium">No Analysis Data Available</p>
                        <p className="text-sm mt-2">No shared analysis workflow has been started for this meeting</p>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            </div>
          </TabsContent>
        </Tabs>

        {/* Footer */}
        <div className="flex items-center justify-between pt-4 border-t flex-shrink-0">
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