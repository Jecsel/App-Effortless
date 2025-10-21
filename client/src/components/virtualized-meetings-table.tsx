import { useMemo, useState, useEffect, useCallback } from "react";
import { FixedSizeList as List, ListChildComponentProps } from 'react-window';
import { Search, Eye, Brain, Users, Calendar, Clock, Badge as BadgeIcon, Tag, Building2, Phone, Video, Filter, Check, User, FileText, Download, List as ListIcon, MessageSquare, Send, Mail, Link2, CheckSquare, CheckCircle, RefreshCw, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useBatchMeetingLinks } from "@/hooks/useBatchMeetingLinks";
import { SimpleAnalysisModal } from "./simple-analysis-modal";
import { TestModal } from "./test-modal";
import { AIAnalysisModal } from "./ai-analysis-modal";
import MeetingDetailsTranscriptModal from "./meeting-details-transcript-modal";
import { AnalysisVersionModal } from "./shared-analysis/AnalysisVersionModal";
import { AnalysisOptionsModal } from "./analysis-options-modal";
import type { Meeting, AnalysisVersion } from "@shared/schema";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import { useCroChatUrl } from "@/hooks/useCroChatUrl";

interface VirtualizedMeetingsTableProps {
  meetings: Meeting[];
  currentPage?: number;
  totalPages?: number;
  pageSize?: number;
  totalCount?: number;
  searchTerm?: string;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  onSearchChange?: (searchTerm: string) => void;
  isSearching?: boolean;
}

// Row height for virtual scrolling
const ROW_HEIGHT = 80;
const HEADER_HEIGHT = 120; // Space for filters
const MAX_VISIBLE_ROWS = 50; // Maximum number of rows to display at once
const MAX_LIST_HEIGHT = ROW_HEIGHT * MAX_VISIBLE_ROWS; // Max height before scrolling

interface MeetingRowData {
  meetings: Meeting[];
  batchData: any;
  onViewAnalysis: (meeting: Meeting, forceRegenerate?: boolean) => void;
  onViewDetails: (meeting: Meeting) => void;
  onViewInteractive: (meeting: Meeting) => void;
  onSendSms: (meeting: Meeting) => void;
  onSendEmail: (meeting: Meeting) => void;
  onUpdateGhl: (meeting: Meeting) => void;
  onSendToCroBot: (meeting: Meeting) => void;
  analyzingMeetingId: number | null;
  meetingAnalysisStatus: Record<number, { exists: boolean; createdAt?: string }>;
  showInteractiveButton: boolean;
  showAnalysisButton: boolean;
  sendingCroBotMeetingId: number | null;
}

interface MeetingRowProps extends ListChildComponentProps<MeetingRowData> {}

function MeetingRow({ index, style, data }: MeetingRowProps) {
  const { meetings, batchData, onViewAnalysis, onViewDetails, onViewInteractive, onSendSms, onSendEmail, onUpdateGhl, onSendToCroBot, analyzingMeetingId, meetingAnalysisStatus, showInteractiveButton, showAnalysisButton, sendingCroBotMeetingId } = data;
  const meeting = meetings[index];
  const links = batchData?.[meeting.id]?.links || [];
  const isAnalyzing = analyzingMeetingId === meeting.id;
  const hasAnalysis = meetingAnalysisStatus[meeting.id]?.exists || false;
  const isSendingToCroBot = sendingCroBotMeetingId === meeting.id;
  
  // Fetch CRO Bot chat URL for this meeting
  const { data: croChatData } = useCroChatUrl(meeting.id);
  
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'analyzing':
        return 'bg-yellow-100 text-yellow-800';
      case 'failed':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-600';
    }
  };

  const hasContacts = links.length > 0;
  const contactNames = links.map((link: any) => {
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
    <div style={style} className="px-4 border-b border-gray-200 hover:bg-gray-50">
      <div className="flex items-center justify-between h-full py-2">
        {/* Meeting Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center space-x-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center space-x-2 mb-1">
                <h3 className="font-medium text-sm text-gray-900 truncate">
                  {meeting.title}
                </h3>
                {/* Source Badge */}
                {meeting.source === 'manual' ? (
                  <Badge variant="outline" className="text-xs bg-purple-50 text-purple-700">
                    <FileText className="w-3 h-3 mr-1" />
                    Manual
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700">
                    <Video className="w-3 h-3 mr-1" />
                    Zoom
                  </Badge>
                )}
              </div>
              <div className="flex items-center space-x-2">
                <div className="flex items-center text-xs text-gray-500">
                  <Calendar className="w-3 h-3 mr-1" />
                  {new Date(meeting.startTime).toLocaleDateString()}
                </div>
                <div className="flex items-center text-xs text-gray-500">
                  <Clock className="w-3 h-3 mr-1" />
                  {new Date(meeting.startTime).toLocaleTimeString([], { 
                    hour: '2-digit', 
                    minute: '2-digit' 
                  })}
                </div>
                <div className="flex items-center text-xs text-gray-500">
                  <Users className="w-3 h-3 mr-1" />
                  {Array.isArray(meeting.participants) ? meeting.participants.length : (meeting.participants || 0)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Status & Links */}
        <div className="flex items-center space-x-3">
          {/* Contact Links */}
          {hasContacts && (
            <div className="flex items-center space-x-1">
              <BadgeIcon className="w-3 h-3 text-green-600" />
              <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded">
                {contactNames.slice(0, 1)[0]}
                {contactNames.length > 1 && ` +${contactNames.length - 1}`}
              </span>
            </div>
          )}

          {/* Status Badge */}
          <Badge className={`text-xs ${getStatusColor(meeting.status || 'pending')}`}>
            {meeting.status || 'pending'}
          </Badge>

          {/* Action Buttons */}
          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();

                onViewDetails(meeting);
              }}
              className="h-7 px-2"
            >
              <Eye className="w-3 h-3 mr-1" />
              Details
            </Button>
            
            {hasContacts && links[0]?.contact?.ghlContactId && (
              <Button
                variant="outline"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  const ghlContactId = links[0].contact.ghlContactId;
                  const externalUrl = `https://task-flow-sync.replit.app/contact/${ghlContactId}`;
                  window.open(externalUrl, '_blank');
                }}
                className="h-7 px-2 bg-orange-50 hover:bg-orange-100 border-orange-200 text-orange-700"
                title="View contact tasks"
                data-testid={`button-tasks-${meeting.id}`}
              >
                <CheckSquare className="w-3 h-3 mr-1" />
                Tasks
              </Button>
            )}
            
            {/* Analysis button with configurable visibility */}
            {showAnalysisButton && (
              <Button
                variant="outline"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onViewAnalysis(meeting, false);
                }}
                disabled={isAnalyzing}
                className="h-7 px-2 bg-purple-50 hover:bg-purple-100 border-purple-200 text-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
                title="Analyze meeting"
                data-testid={`button-analyze-${meeting.id}`}
              >
                {isAnalyzing ? (
                  <>
                    <svg
                      className="animate-spin h-3 w-3 mr-1"
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      ></circle>
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      ></path>
                    </svg>
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Brain className="w-3 h-3 mr-1" />
                    Analyze
                  </>
                )}
              </Button>
            )}
            
            {showInteractiveButton && (
              <Button
                variant="outline"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onViewInteractive(meeting);
                }}
                className="h-7 px-2 bg-blue-50 hover:bg-blue-100 border-blue-200 text-blue-700"
              >
                <ListIcon className="w-3 h-3 mr-1" />
                Interactive
              </Button>
            )}
            
            <Button
              variant="outline"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                onSendSms(meeting);
              }}
              className="h-7 px-2 bg-green-50 hover:bg-green-100 border-green-200 text-green-700"
              title="Send analysis link via SMS"
            >
              <MessageSquare className="w-3 h-3 mr-1" />
              SMS
            </Button>
            
            <Button
              variant="outline"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                onSendEmail(meeting);
              }}
              className="h-7 px-2 bg-blue-50 hover:bg-blue-100 border-blue-200 text-blue-700"
              title="Send analysis link via Email"
            >
              <Mail className="w-3 h-3 mr-1" />
              Email
            </Button>
            
            <Button
              variant="outline"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                onUpdateGhl(meeting);
              }}
              className="h-7 px-2 bg-orange-50 hover:bg-orange-100 border-orange-200 text-orange-700"
              title="Update GHL contact with analysis link"
            >
              <Link2 className="w-3 h-3 mr-1" />
              GHL
            </Button>
            
            <Button
              variant="outline"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                onSendToCroBot(meeting);
              }}
              disabled={isSendingToCroBot}
              className="h-7 px-2 bg-indigo-50 hover:bg-indigo-100 border-indigo-200 text-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
              title="Send transcript to CRO Bot"
              data-testid={`button-cro-bot-${meeting.id}`}
            >
              {isSendingToCroBot ? (
                <>
                  <svg
                    className="animate-spin h-3 w-3 mr-1"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    ></circle>
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    ></path>
                  </svg>
                  Sending...
                </>
              ) : (
                <>
                  <Send className="w-3 h-3 mr-1" />
                  CRO Bot
                </>
              )}
            </Button>
            
            {croChatData?.hasChatUrl && croChatData.chatUrl && (
              <Button
                variant="outline"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  window.open(croChatData.chatUrl, '_blank', 'noopener,noreferrer');
                }}
                className="h-7 px-2 bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-700"
                title="View CRO Bot chat conversation"
                data-testid={`button-view-cro-chat-${meeting.id}`}
              >
                <ExternalLink className="w-3 h-3 mr-1" />
                View Chat
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function VirtualizedMeetingsTable({ 
  meetings, 
  currentPage = 1, 
  totalPages = 1, 
  pageSize = 50, 
  totalCount = 0,
  searchTerm = "",
  onPageChange,
  onPageSizeChange,
  onSearchChange,
  isSearching = false
}: VirtualizedMeetingsTableProps) {
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [localSearchTerm, setLocalSearchTerm] = useState(searchTerm);
  const [filter, setFilter] = useState("all");
  const [meetingTypeFilter, setMeetingTypeFilter] = useState("all");
  const [userFilter, setUserFilter] = useState("all");
  const [analysisTasksFilter, setAnalysisTasksFilter] = useState("all");
  
  // Handle search debouncing
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (localSearchTerm !== searchTerm) {
        onSearchChange?.(localSearchTerm);
      }
    }, 1000);
    
    return () => clearTimeout(timeoutId);
  }, [localSearchTerm]);
  
  // Check for existing analysis for each meeting
  useEffect(() => {
    const checkAnalysisStatus = async () => {
      // Skip if no meetings
      if (!meetings || meetings.length === 0) {
        setMeetingAnalysisStatus({});
        return;
      }
      
      const statusMap: Record<number, { exists: boolean; createdAt?: string }> = {};
      
      // Check each meeting for existing analysis with better error handling
      await Promise.allSettled(meetings.map(async (meeting) => {
        // Skip if meeting doesn't have a valid ID
        if (!meeting?.id) {
          return;
        }
        
        try {
          const response = await apiRequest(`/api/general-analysis/meeting/${meeting.id}`, {
            method: 'GET'
          });
          
          statusMap[meeting.id] = {
            exists: true,
            createdAt: response.createdAt
          };
        } catch (error: any) {
          // Check if it's a 404 (expected for meetings without analysis)
          if (error?.response?.status === 404) {
            // This is normal - meeting doesn't have analysis yet
            statusMap[meeting.id] = { exists: false };
          } else {
            // For other errors, still mark as not existing but only log non-404 errors
            // Don't log to console as these may be temporary network issues
            statusMap[meeting.id] = { exists: false };
          }
        }
      }));
      
      setMeetingAnalysisStatus(statusMap);
    };
    
    // Add a small delay to prevent immediate API calls on mount
    const timeoutId = setTimeout(() => {
      checkAnalysisStatus();
    }, 100);
    
    return () => clearTimeout(timeoutId);
  }, [meetings]);
  const [selectedMeeting, setSelectedMeeting] = useState<Meeting | null>(null);
  const [showAnalysisModal, setShowAnalysisModal] = useState(false);
  const [selectedMeetingForDetails, setSelectedMeetingForDetails] = useState<Meeting | null>(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showSmsDialog, setShowSmsDialog] = useState(false);
  const [selectedMeetingForSms, setSelectedMeetingForSms] = useState<Meeting | null>(null);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [sendingSms, setSendingSms] = useState(false);
  const [selectedMeetingForEmail, setSelectedMeetingForEmail] = useState<Meeting | null>(null);
  const [showEmailDialog, setShowEmailDialog] = useState(false);
  const [emailAddress, setEmailAddress] = useState("");
  const [sendingEmail, setSendingEmail] = useState(false);
  const [isSendingToCroBot, setIsSendingToCroBot] = useState(false);
  const [sendingCroBotMeetingId, setSendingCroBotMeetingId] = useState<number | null>(null);
  const [croBotChatUrls, setCroBotChatUrls] = useState<Record<number, string>>({});
  const [showVersionModal, setShowVersionModal] = useState(false);
  const [versionModalData, setVersionModalData] = useState<{
    meeting: Meeting;
    versions: AnalysisVersion[];
    currentVersion: AnalysisVersion | null;
    currentCompletion: number;
  } | null>(null);
  const [analyzingMeetingId, setAnalyzingMeetingId] = useState<number | null>(null);
  
  // Interactive analysis modal state
  const [showInteractiveModal, setShowInteractiveModal] = useState(false);
  const [selectedMeetingForInteractive, setSelectedMeetingForInteractive] = useState<Meeting | null>(null);
  const [hasExistingAnalysis, setHasExistingAnalysis] = useState(false);
  const [checkingAnalysis, setCheckingAnalysis] = useState(false);
  const [isWaitingForAnalysis, setIsWaitingForAnalysis] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  
  // Video modal state
  const [showVideoModal, setShowVideoModal] = useState(false);
  const [selectedMeetingForVideo, setSelectedMeetingForVideo] = useState<Meeting | null>(null);
  const [selectedAction, setSelectedAction] = useState<'analyze' | 're-analyze' | 'clear' | null>(null);
  const [analysisInProgress, setAnalysisInProgress] = useState(false);
  const [analysisCompleted, setAnalysisCompleted] = useState(false);
  
  // State for tracking which meetings have existing analysis
  const [meetingAnalysisStatus, setMeetingAnalysisStatus] = useState<Record<number, { exists: boolean; createdAt?: string }>>({});

  // Batch load all meeting links for better performance
  const meetingIds = useMemo(() => meetings.map(m => m.id), [meetings]);
  const { data: batchData, isLoading: batchLinksLoading } = useBatchMeetingLinks(meetingIds);
  
  // Load Zoom accounts for user filter
  const { data: zoomAccountsData } = useQuery<{
    accounts: Array<{
      zoom_user_id: string;
      email: string;
      first_name: string;
      last_name: string;
      display_name: string;
      displayName: string;
    }>;
  }>({
    queryKey: ['/api/zoom/accounts-status'],
    refetchInterval: false,
  });

  // Fetch interactive button configuration
  const { data: buttonConfig } = useQuery<{showButton: boolean}>({
    queryKey: ['/api/config/interactive-button'],
    enabled: true
  });

  // Fetch analysis button configuration
  const { data: analysisButtonConfig } = useQuery<{showButton: boolean}>({
    queryKey: ['/api/config/analysis-button'],
    enabled: true
  });

  // Filter meetings based on local filters only (search is handled by backend)
  const filteredMeetings = useMemo(() => {
    return meetings.filter(meeting => {
      const matchesFilter = filter === "all" || meeting.status === filter;
      const matchesUser = userFilter === "all" || meeting.zoomUserId === userFilter;
      
      // Meeting type filter logic with precise matching
      let matchesMeetingType = true;
      if (meetingTypeFilter === "tradieva") {
        // Only match meetings that start with "TradieVA Strategy Session"
        matchesMeetingType = meeting.title.toLowerCase().startsWith('tradieva strategy session');
      } else if (meetingTypeFilter === "strategy") {
        // Strategy sessions that are NOT TradieVA Strategy Sessions
        matchesMeetingType = meeting.title.toLowerCase().includes('strategy') && 
                           !meeting.title.toLowerCase().startsWith('tradieva strategy session');
      } else if (meetingTypeFilter === "discovery") {
        matchesMeetingType = meeting.title.toLowerCase().includes('discovery');
      } else if (meetingTypeFilter === "follow-up") {
        matchesMeetingType = meeting.title.toLowerCase().includes('follow-up') || 
                           meeting.title.toLowerCase().includes('followup');
      } else if (meetingTypeFilter === "kickoff") {
        matchesMeetingType = meeting.title.toLowerCase().includes('kickoff') || 
                           meeting.title.toLowerCase().includes('kick-off');
      } else if (meetingTypeFilter === "other") {
        const title = meeting.title.toLowerCase();
        matchesMeetingType = !title.startsWith('tradieva strategy session') && 
                           !title.includes('strategy') && 
                           !title.includes('discovery') && 
                           !title.includes('follow-up') && 
                           !title.includes('followup') && 
                           !title.includes('kickoff') && 
                           !title.includes('kick-off');
      }
      
      // Analysis tasks filter logic
      let matchesAnalysisTasks = true;
      if (analysisTasksFilter === "with-tasks" && batchData) {
        // Check if meeting has a Tasks button (meaning it has analysis tasks)
        const meetingData = batchData[meeting.id];
        const hasLinks = meetingData?.links?.length > 0;
        const hasContact = hasLinks && meetingData.links[0]?.contact?.ghlContactId;
        matchesAnalysisTasks = !!hasContact; // Tasks button only appears when there's a contact with tasks
      }
      
      return matchesFilter && matchesMeetingType && matchesUser && matchesAnalysisTasks;
    });
  }, [meetings, filter, meetingTypeFilter, userFilter, analysisTasksFilter, batchData]);

  const handleViewAnalysis = useMemo(() => async (meeting: Meeting, forceRegenerate: boolean = false) => {
    try {
      // If not forcing regenerate, check if analysis exists first
      if (!forceRegenerate) {
        try {
          const existingAnalysis = await apiRequest(`/api/general-analysis/meeting/${meeting.id}`, {
            method: 'GET'
          });
          
          if (existingAnalysis && existingAnalysis.submissionId) {
            // Analysis exists, show modal with options
            setSelectedMeeting(meeting);
            setShowAnalysisModal(true);
            return;
          }
        } catch (error: any) {
          // If 404, no analysis exists, continue with creation
          // Don't log 404s as they're expected when no analysis exists
        }
      }
      
      setAnalyzingMeetingId(meeting.id);
      
      // Show appropriate loading toast
      toast({
        title: forceRegenerate ? "Regenerating Analysis" : "Analyzing Meeting",
        description: forceRegenerate 
          ? "Creating fresh analysis with latest data..." 
          : "Processing transcript and generating analysis...",
      });
      
      // Call the new general analysis endpoint with forceRegenerate flag
      const response = await apiRequest(`/api/general-analysis/generate/${meeting.id}`, {
        method: 'POST',
        data: { forceRegenerate }
      });
      
      // Check if we have the required data in the response
      if (!response.submissionId || !response.shareToken) {
        throw new Error("Invalid response from analysis endpoint");
      }
      
      // Generate the shareable link using the share token
      const shareableLink = `${window.location.origin}/share/general_form/${response.shareToken}`;
      
      // Update analysis status
      setMeetingAnalysisStatus(prev => ({
        ...prev,
        [meeting.id]: { exists: true, createdAt: new Date().toISOString() }
      }));
      
      // Show success toast with shareable link
      toast({
        title: response.isExisting ? "Analysis Retrieved" : "Analysis Complete",
        description: (
          <div className="flex flex-col gap-2">
            <span>{response.isExisting ? "Viewing existing analysis" : "Meeting analysis has been completed successfully!"}</span>
            <span className="text-xs text-muted-foreground">
              Shareable link: {shareableLink}
            </span>
          </div>
        ) as any,
      });
      
      // Navigate to the submission page
      setTimeout(() => {
        navigate(`/general-analysis/submission/${response.submissionId}`);
      }, 1000);
      
      setAnalyzingMeetingId(null);
      
    } catch (error: any) {
      console.error('Analysis error:', error);
      
      // Handle specific error cases
      let errorMessage = "An unexpected error occurred";
      if (error?.response?.status === 404) {
        errorMessage = "Meeting not found. Please refresh the page and try again.";
      } else if (error?.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error?.message) {
        errorMessage = error.message;
      }
      
      // Check for specific error messages
      if (errorMessage.includes('No transcript')) {
        toast({
          title: "No Transcript Available",
          description: "This meeting doesn't have a transcript. Please sync or upload a transcript first.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Analysis Failed",
          description: errorMessage,
          variant: "destructive",
        });
      }
      
      setAnalyzingMeetingId(null);
    }
  }, [navigate, toast]);

  // Handler for viewing existing analysis
  const handleViewExistingAnalysis = useCallback(async () => {
    if (!selectedMeeting) return;
    
    try {
      const existingAnalysis = await apiRequest(`/api/general-analysis/meeting/${selectedMeeting.id}`, {
        method: 'GET'
      });
      
      if (existingAnalysis && existingAnalysis.submissionId) {
        setShowAnalysisModal(false);
        navigate(`/general-analysis/submission/${existingAnalysis.submissionId}`);
      }
    } catch (error) {
      console.error('Error fetching existing analysis:', error);
      toast({
        title: "Error",
        description: "Failed to load existing analysis",
        variant: "destructive"
      });
    }
  }, [selectedMeeting, navigate, toast]);

  // Handler for clearing and re-analyzing
  const handleClearAndReanalyze = useCallback(async () => {
    if (!selectedMeeting) return;
    
    setShowAnalysisModal(false);
    // Call handleViewAnalysis with forceRegenerate = true
    handleViewAnalysis(selectedMeeting, true);
  }, [selectedMeeting, handleViewAnalysis]);

  const handleViewDetails = useMemo(() => (meeting: Meeting) => {
    setSelectedMeetingForDetails(meeting);
    setShowDetailsModal(true);
  }, []);

  // Helper function to check if meeting has existing analysis data
  const checkExistingAnalysis = async (meeting: Meeting): Promise<boolean> => {
    try {
      // Check for both sales analysis and shared analysis data
      const [salesResponse, shareResponse] = await Promise.allSettled([
        apiRequest(`/api/sales-analysis/meetings/${meeting.id}/sales-analysis`),
        apiRequest(`/api/share-analysis/meetings/${meeting.id}/share`, {
          method: 'POST',
          data: { mode: 'typeform', expiresInDays: 30 }
        })
      ]);

      const hasSalesAnalysis = salesResponse.status === 'fulfilled';
      const hasShareData = shareResponse.status === 'fulfilled' && 
                          shareResponse.value?.analysisData && 
                          Object.keys(shareResponse.value.analysisData).length > 0;

      return hasSalesAnalysis || hasShareData;
    } catch (error) {
      // Don't log errors - they're expected when checking for analysis
      return false;
    }
  };

  // Function to create and open the interactive analysis after clearing data
  // This version always runs comprehensive analysis regardless of existing data
  const createInteractiveAnalysisAfterClear = async (meeting: Meeting) => {
    // Don't show separate loading modal - analysis runs in background
    setAnalysisProgress(0);
    
    // We'll open the window later, after analysis is complete
    let newWindow: Window | null = null;

    try {
      // Step 1: Run sales analysis
      setAnalysisProgress(10);
      
      let analysisId: number | null = null;
      try {
        const analyzeResponse = await apiRequest(`/api/sales-analysis/meetings/${meeting.id}/analyze`, {
          method: 'POST',
          data: {}
        });
        
        // Get the analysis ID after creation  
        const newAnalysisResponse = await apiRequest(`/api/sales-analysis/meetings/${meeting.id}/sales-analysis`);
        analysisId = newAnalysisResponse.id;
        setAnalysisProgress(20);
      } catch (error) {
        console.warn('Could not create sales analysis, continuing anyway:', error);
      }

      // Step 2: Create new typeform-style shared link
      const shareResponse = await apiRequest(`/api/share-analysis/meetings/${meeting.id}/share`, {
        method: 'POST',
        data: { 
          expiresInDays: 30, 
          mode: 'typeform'
        }
      });

      const shareToken = shareResponse.shareUrl.split('/typeform/')[1];
      setAnalysisProgress(30);
      
      // Step 3: After clearing, trigger COMPREHENSIVE analysis for ALL Steps 1-3
      try {
        // Initialize the workflow first
        await apiRequest(`/api/shared-workflow/${shareToken}/initialize`, {
          method: 'POST'
        });
        
        // After clearing, we MUST trigger comprehensive analysis for ALL Steps 1-3
        // This ensures the master loading state waits for everything to complete
        await apiRequest(`/api/shared-workflow/${shareToken}/analyze-comprehensive`, {
          method: 'POST',
          data: { 
            forceAnalysis: true, // Force re-analysis even if data exists
            analyzeAllSteps: true, // Analyze ALL Steps 1-3 completely
            afterClear: true // Flag that this is after a clear action
          }
        });
        
        setAnalysisProgress(40);
        
        // Poll for completion
        let analysisComplete = false;
        const maxPollingTime = 60000; // 60 seconds
        const pollInterval = 2000; // Check every 2 seconds
        const startTime = Date.now();
        let pollCount = 0;
        
        while (!analysisComplete && (Date.now() - startTime) < maxPollingTime) {
          await new Promise(resolve => setTimeout(resolve, pollInterval));
          pollCount++;
          
          // Update progress based on time elapsed
          const elapsed = Date.now() - startTime;
          const progress = Math.min(90, 40 + (elapsed / maxPollingTime) * 50);
          setAnalysisProgress(progress);
          
          try {
            const pollResponse = await apiRequest(`/api/share-analysis/meetings/${meeting.id}/share`, {
              method: 'POST',
              data: { 
                mode: 'typeform', 
                expiresInDays: 30
              }
            });
            
            const aiConfidenceScores = pollResponse?.analysisData?.aiConfidenceScores;
            analysisComplete = aiConfidenceScores?.comprehensiveAnalysisCompleted === true;
            
            console.log(`⏳ [Clear] Polling #${pollCount}... Analysis complete: ${analysisComplete}`);
          } catch (error) {
            console.error('❌ [Clear] Polling error:', error);
          }
        }
        
        setAnalysisProgress(95);
        
      } catch (analysisError) {
        console.error('Selective analysis failed, falling back to basic:', analysisError);
        
        // Fallback: Just use the sales analysis data we already have
        try {
          await apiRequest(`/api/shared-workflow/${shareToken}/populate-from-sales`, {
            method: 'POST',
            data: { analysisId }
          });
          
        } catch (fallbackError) {
          console.error('Fallback analysis also failed:', fallbackError);
        }
      }

      // Step 3.5: Send the share link to GHL webhook (for cleared analyses)
      try {
        console.log('🔗 [Interactive Clear] Sending share link to GHL webhook:', {
          meetingId: meeting.id,
          shareUrl: shareResponse.shareUrl,
          timestamp: new Date().toISOString()
        });
        
        const ghlResponse = await apiRequest(`/api/share-analysis/meetings/${meeting.id}/update-ghl`, {
          method: 'POST',
          data: {
            mode: 'typeform',
            expiresInDays: 30
          }
        });
        
        if (ghlResponse.success) {
          console.log('✅ [Interactive Clear] Successfully sent to GHL:', ghlResponse.message);
        } else {
          console.warn('⚠️ [Interactive Clear] GHL update failed:', ghlResponse.message);
        }
      } catch (ghlError) {
        console.error('❌ [Interactive Clear] Failed to send to GHL webhook:', ghlError);
        // Don't block the workflow if GHL update fails
      }

      // Analysis complete
      setAnalysisProgress(100);
      
      // Step 4: Now open the window and navigate to the typeform URL
      if (shareResponse.shareUrl) {
        // Open window after analysis is complete to avoid popup blockers
        const windowFeatures = 'width=1200,height=800,left=100,top=100,toolbar=no,menubar=no,scrollbars=yes,resizable=yes';
        newWindow = window.open(shareResponse.shareUrl, '_blank', windowFeatures);
        
        if (!newWindow) {
          throw new Error('Please allow popups for this site to open the interactive analysis');
        }
        
        toast({
          title: "Fresh Analysis Created",
          description: "A new comprehensive analysis has been created with all data populated.",
        });
      } else {
        throw new Error('Failed to create share link');
      }
    } catch (error) {
      // Reset progress on error
      setAnalysisProgress(0);
      
      // Close the window if it was opened
      if (newWindow) {
        newWindow.close();
      }
      throw error;
    }
  };

  // Function to create and open the interactive analysis
  const createInteractiveAnalysis = async (meeting: Meeting, versionId?: number) => {
    // First, check if analysis is already complete
    let analysisComplete = false;
    let shareUrl = '';
    
    try {
      // Try to get existing share data to check if analysis is complete
      const existingShareResponse = await apiRequest(`/api/share-analysis/meetings/${meeting.id}/share`, {
        method: 'POST',
        data: { 
          mode: 'typeform', 
          expiresInDays: 30,
          versionId: versionId 
        }
      });
      
      // Check if comprehensive analysis is completed
      const aiConfidenceScores = existingShareResponse?.analysisData?.aiConfidenceScores;
      analysisComplete = aiConfidenceScores?.comprehensiveAnalysisCompleted === true;
      
      if (existingShareResponse?.shareUrl) {
        shareUrl = existingShareResponse.shareUrl;
      }
      
      console.log('🔍 [Interactive] Analysis status check:', { 
        analysisComplete, 
        hasShareUrl: !!shareUrl,
        comprehensiveAnalysisCompleted: aiConfidenceScores?.comprehensiveAnalysisCompleted 
      });
    } catch (error) {
      console.log('📝 [Interactive] No existing share data, will create new analysis');
    }
    
    // If analysis is not complete, poll for completion in background
    if (!analysisComplete) {
      // Track progress without showing separate modal
      setAnalysisProgress(0);
      
      // Trigger comprehensive analysis if needed
      if (!shareUrl) {
        try {
          const triggerResponse = await apiRequest(`/api/share-analysis/meetings/${meeting.id}/comprehensive-analysis`, {
            method: 'POST',
            data: { mode: 'typeform' }
          });
          console.log('✅ [Interactive] Comprehensive analysis triggered:', triggerResponse);
          setAnalysisProgress(10);
        } catch (error) {
          console.log('⚠️ [Interactive] Analysis trigger failed, continuing anyway:', error);
        }
      }
      
      // Poll for analysis completion (max 60 seconds)
      const maxPollingTime = 60000; // 60 seconds
      const pollInterval = 2000; // Check every 2 seconds
      const startTime = Date.now();
      let pollCount = 0;
      
      while (!analysisComplete && (Date.now() - startTime) < maxPollingTime) {
        await new Promise(resolve => setTimeout(resolve, pollInterval));
        pollCount++;
        
        // Update progress based on time elapsed
        const elapsed = Date.now() - startTime;
        const progress = Math.min(90, (elapsed / maxPollingTime) * 90);
        setAnalysisProgress(progress);
        
        try {
          const pollResponse = await apiRequest(`/api/share-analysis/meetings/${meeting.id}/share`, {
            method: 'POST',
            data: { 
              mode: 'typeform', 
              expiresInDays: 30,
              versionId: versionId 
            }
          });
          
          const aiConfidenceScores = pollResponse?.analysisData?.aiConfidenceScores;
          analysisComplete = aiConfidenceScores?.comprehensiveAnalysisCompleted === true;
          
          if (pollResponse?.shareUrl) {
            shareUrl = pollResponse.shareUrl;
          }
          
          console.log(`⏳ [Interactive] Polling #${pollCount}... Analysis complete: ${analysisComplete}`);
        } catch (error) {
          console.error('❌ [Interactive] Polling error:', error);
        }
      }
      
      // Analysis complete
      setAnalysisProgress(100);
      
      // Show completion status
      toast({
        title: analysisComplete ? "✅ Analysis Ready" : "⚠️ Analysis In Progress",
        description: analysisComplete 
          ? "Opening your interactive analysis now..." 
          : "Analysis is still processing, opening form with current data...",
        duration: 3000,
      });
    }
    
    // Now open the window after analysis is complete or timeout
    const windowFeatures = 'width=1200,height=800,left=100,top=100,toolbar=no,menubar=no,scrollbars=yes,resizable=yes';
    const newWindow = window.open('', '_blank', windowFeatures);
    if (!newWindow) {
      throw new Error('Please allow popups for this site to open the interactive analysis');
    }
    
    // Show loading page in the new window
    newWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Loading Analysis...</title>
        <style>
          body {
            display: flex;
            justify-content: center;
            align-items: center;
            height: 100vh;
            margin: 0;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
          }
          .loader {
            text-align: center;
          }
          .spinner {
            border: 4px solid rgba(255, 255, 255, 0.3);
            border-top: 4px solid white;
            border-radius: 50%;
            width: 40px;
            height: 40px;
            animation: spin 1s linear infinite;
            margin: 0 auto 20px;
          }
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        </style>
      </head>
      <body>
        <div class="loader">
          <div class="spinner"></div>
          <h2>Loading your interactive analysis...</h2>
          <p>Please wait while we load your saved data</p>
        </div>
      </body>
      </html>
    `);

    try {
      // Step 1: Check if meeting has analysis, if not, run it
      let analysisId: number | null = null;
      let hasExistingAnalysis = false;
      
      try {
        const analysisResponse = await apiRequest(`/api/sales-analysis/meetings/${meeting.id}/sales-analysis`);
        analysisId = analysisResponse.id;
        hasExistingAnalysis = true;
      } catch (error) {
        // Analysis doesn't exist, create it
        toast({
          title: "Running Analysis",
          description: "Analyzing meeting before creating interactive link...",
        });
        
        const analyzeResponse = await apiRequest(`/api/sales-analysis/meetings/${meeting.id}/analyze`, {
          method: 'POST',
          data: {}
        });
        
        // Get the analysis ID after creation
        const newAnalysisResponse = await apiRequest(`/api/sales-analysis/meetings/${meeting.id}/sales-analysis`);
        analysisId = newAnalysisResponse.id;
      }

      // Step 2: Get or create typeform-style shared link
      // The share endpoint will automatically return an existing link if one exists
      const shareResponse = await apiRequest(`/api/share-analysis/meetings/${meeting.id}/share`, {
        method: 'POST',
        data: { 
          expiresInDays: 30, 
          mode: 'typeform',
          versionId: versionId 
        }
      });

      // Check if this is an existing link (server now sends isExisting flag)
      const shareToken = shareResponse.shareUrl.split('/typeform/')[1];
      const isExistingLink = shareResponse.isExisting === true;
      
      // Step 3: Only run comprehensive AI analysis for NEW links (not existing ones with saved data)
      if (!isExistingLink && !hasExistingAnalysis && shareResponse.shareUrl && shareResponse.shareUrl.includes('/typeform/')) {
        toast({
          title: "Populating Fields",
          description: "Running AI analysis to prefill all form fields...",
        });

        try {
          // Initialize the workflow first
          await apiRequest(`/api/shared-workflow/${shareToken}/initialize`, {
            method: 'POST'
          });
          
          // Run comprehensive analysis to populate all fields
          await apiRequest(`/api/shared-workflow/${shareToken}/analyze-comprehensive`, {
            method: 'POST'
          });
          
          toast({
            title: "Analysis Complete",
            description: "All fields have been analyzed and prefilled.",
          });
        } catch (analysisError) {
          console.warn('Could not run comprehensive analysis, continuing anyway:', analysisError);
        }
      } else if (isExistingLink || hasExistingAnalysis) {
        toast({
          title: "Loading Saved Analysis",
          description: "Opening your existing analysis with all saved data.",
        });
      }

      // Step 3.5: Send the share link to GHL webhook
      try {
        console.log('🔗 [Interactive] Sending share link to GHL webhook:', {
          meetingId: meeting.id,
          shareUrl: shareResponse.shareUrl,
          timestamp: new Date().toISOString()
        });
        
        const ghlResponse = await apiRequest(`/api/share-analysis/meetings/${meeting.id}/update-ghl`, {
          method: 'POST',
          data: {
            mode: 'typeform',
            expiresInDays: 30
          }
        });
        
        if (ghlResponse.success) {
          console.log('✅ [Interactive] Successfully sent to GHL:', ghlResponse.message);
        } else {
          console.warn('⚠️ [Interactive] GHL update failed:', ghlResponse.message);
        }
      } catch (ghlError) {
        console.error('❌ [Interactive] Failed to send to GHL webhook:', ghlError);
        // Don't block the workflow if GHL update fails
      }

      // Step 4: Navigate the already-open window to the typeform URL
      if (shareResponse.shareUrl) {
        newWindow.location.href = shareResponse.shareUrl;
        toast({
          title: isExistingLink || hasExistingAnalysis ? "Saved Analysis Loaded" : "New Analysis Created",
          description: isExistingLink || hasExistingAnalysis
            ? "Your saved analysis has been loaded with all previous edits."
            : "A new interactive analysis has been created.",
        });
      } else {
        newWindow.close();
        throw new Error('Failed to create share link');
      }
    } catch (error) {
      // Close the window if there's an error
      newWindow.close();
      throw error;
    }
  };

  const handleViewInteractive = useMemo(() => async (meeting: Meeting) => {
    console.log('🔍 [DEBUG] Interactive button clicked:', {
      meetingId: meeting.id,
      title: meeting.title,
      timestamp: new Date().toISOString()
    });
    
    try {
      setSelectedMeetingForInteractive(meeting);
      setCheckingAnalysis(true);
      setShowInteractiveModal(true);
      console.log('🔍 [DEBUG] Modal state set, checking analysis...');
      
      // Check if meeting has existing analysis data
      const hasAnalysis = await checkExistingAnalysis(meeting);
      console.log('🔍 [DEBUG] Analysis check complete:', { hasAnalysis });
      setHasExistingAnalysis(hasAnalysis);
      setCheckingAnalysis(false);
      console.log('🔍 [DEBUG] Interactive modal should now be visible');
      
    } catch (error) {
      console.error('❌ [DEBUG] Failed to check analysis status:', error);
      setCheckingAnalysis(false);
      toast({
        title: "Failed to Load Analysis Options",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive"
      });
      setShowInteractiveModal(false);
    }
  }, [toast]);

  // Watch for analysis completion while video is showing
  useEffect(() => {
    if (analysisCompleted && showVideoModal) {
      console.log('✅ [DEBUG] Analysis completed while video showing, auto-navigating...');
      
      // Automatically close video modal and clean up
      setShowVideoModal(false);
      
      // Clean up all state
      setSelectedMeetingForVideo(null);
      setSelectedMeetingForInteractive(null);
      setSelectedAction(null);
      setAnalysisCompleted(false);
      setAnalysisInProgress(false);
      
      // The navigation should already have happened via createInteractiveAnalysis
      // Show success message
      toast({
        title: "Analysis Ready!",
        description: "Your analysis has been loaded in a new tab.",
      });
    }
  }, [analysisCompleted, showVideoModal, toast]);
  
  // Handler for when video modal continues to analysis
  const handleVideoContinue = async () => {
    if (!selectedMeetingForVideo) return;
    
    console.log('🔍 [DEBUG] Video continue clicked, checking analysis status...');
    
    // Check if analysis is already completed
    if (analysisCompleted) {
      console.log('✅ [DEBUG] Analysis already complete, navigating now...');
      // Hide video modal
      setShowVideoModal(false);
      
      // The analysis is done, navigation should happen automatically
      // Just clean up state
      setSelectedMeetingForVideo(null);
      setSelectedMeetingForInteractive(null);
      setSelectedAction(null);
      setAnalysisCompleted(false);
      return;
    }
    
    // If analysis is still in progress, keep video modal open
    if (analysisInProgress) {
      console.log('⏳ [DEBUG] Analysis still in progress, keeping video modal open...');
      
      // Don't hide the video modal - let user continue watching
      // The status indicator in the video modal will show progress
      toast({
        title: "Analysis Still Processing",
        description: "Please wait while your analysis completes. You can continue watching the video.",
      });
      
      // Don't set isWaitingForAnalysis - we want to keep video visible
      return;
    }
    
    // If analysis isn't running (shouldn't happen), close everything
    console.log('⚠️ [DEBUG] No analysis in progress, closing modal');
    setShowVideoModal(false);
    setSelectedMeetingForVideo(null);
    setSelectedMeetingForInteractive(null);
    setSelectedAction(null);
  };

  // Action handlers for interactive modal
  const handleAnalyzeAction = async () => {
    if (!selectedMeetingForInteractive) return;
    
    console.log('🔍 [DEBUG] Analyze button clicked for meeting:', selectedMeetingForInteractive.id);
    
    // Hide interactive modal and show video
    setShowInteractiveModal(false);
    setSelectedMeetingForVideo(selectedMeetingForInteractive);
    setSelectedAction('analyze');
    setShowVideoModal(true);
    
    // Start analysis immediately in the background
    setAnalysisInProgress(true);
    setAnalysisCompleted(false);
    
    toast({
      title: "Creating Interactive Analysis",
      description: "Analysis processing while you watch...",
    });
    
    createInteractiveAnalysis(selectedMeetingForInteractive)
      .then(() => {
        console.log('✅ [DEBUG] Background analysis completed');
        setAnalysisCompleted(true);
        setAnalysisInProgress(false);
      })
      .catch((error) => {
        console.error('❌ [DEBUG] Background analysis failed:', error);
        setAnalysisInProgress(false);
        toast({
          title: "Failed to Create Analysis",
          description: error instanceof Error ? error.message : "Please try again",
          variant: "destructive"
        });
      });
  };

  const handleReAnalyzeAction = async () => {
    if (!selectedMeetingForInteractive) return;
    
    console.log('🔍 [DEBUG] Re-analyze button clicked for meeting:', selectedMeetingForInteractive.id);
    
    // Hide interactive modal and show video
    setShowInteractiveModal(false);
    setSelectedMeetingForVideo(selectedMeetingForInteractive);
    setSelectedAction('re-analyze');
    setShowVideoModal(true);
    
    // Start re-analysis immediately in the background
    setAnalysisInProgress(true);
    setAnalysisCompleted(false);
    
    toast({
      title: "Re-analyzing Meeting",
      description: "Updating analysis while you watch...",
    });
    
    createInteractiveAnalysis(selectedMeetingForInteractive)
      .then(() => {
        console.log('✅ [DEBUG] Background re-analysis completed');
        setAnalysisCompleted(true);
        setAnalysisInProgress(false);
      })
      .catch((error) => {
        console.error('❌ [DEBUG] Background re-analysis failed:', error);
        setAnalysisInProgress(false);
        toast({
          title: "Failed to Re-analyze",
          description: error instanceof Error ? error.message : "Please try again",
          variant: "destructive"
        });
      });
  };

  const handleClearAction = async () => {
    if (!selectedMeetingForInteractive) return;
    
    console.log('🔍 [DEBUG] Clear button clicked for meeting:', selectedMeetingForInteractive.id);
    
    // Hide interactive modal and show video
    setShowInteractiveModal(false);
    setSelectedMeetingForVideo(selectedMeetingForInteractive);
    setSelectedAction('clear');
    setShowVideoModal(true);
    
    // Start clear and analysis immediately in the background
    setAnalysisInProgress(true);
    setAnalysisCompleted(false);
    
    toast({
      title: "Clearing and Recreating Analysis",
      description: "Processing while you watch...",
    });
    
    // Execute clear operation and create fresh analysis
    const clearAndAnalyze = async () => {
      try {
        // Clear old sales analysis data (for backward compatibility)
        try {
          await apiRequest(`/api/sales-analysis/meetings/${selectedMeetingForInteractive.id}/clear`, {
            method: 'DELETE'
          });
          console.log('✅ Old sales analysis cleared successfully');
        } catch (clearError: any) {
          if (clearError?.message?.includes('404') || clearError?.message?.includes('No analysis found')) {
            console.log('ℹ️ No old sales analysis to clear');
          } else {
            throw clearError;
          }
        }
        
        // Clear new shared workflow data
        try {
          await apiRequest(`/api/shared-workflow/meetings/${selectedMeetingForInteractive.id}/clear`, {
            method: 'DELETE'
          });
          console.log('✅ Shared workflow data cleared successfully');
        } catch (workflowError: any) {
          if (workflowError?.message?.includes('404') || workflowError?.message?.includes('No workflow analysis found')) {
            console.log('ℹ️ No shared workflow data to clear');
          } else {
            throw workflowError;
          }
        }
        
        // Create fresh analysis
        await createInteractiveAnalysisAfterClear(selectedMeetingForInteractive);
        
        console.log('✅ [DEBUG] Background clear and analysis completed');
        setAnalysisCompleted(true);
        setAnalysisInProgress(false);
      } catch (error) {
        console.error('❌ [DEBUG] Background clear/analysis failed:', error);
        setAnalysisInProgress(false);
        toast({
          title: "Failed to Clear Analysis",
          description: error instanceof Error ? error.message : "Please try again",
          variant: "destructive"
        });
      }
    };
    
    clearAndAnalyze();
  };

  const handleSendSms = useMemo(() => (meeting: Meeting) => {
    console.log('🔍 [SMS Debug] SMS button clicked:', {
      meetingId: meeting.id,
      title: meeting.title,
      hasAnalysis: meeting.status === 'completed',
      analysisStatus: meeting.status,
      timestamp: new Date().toISOString()
    });
    setSelectedMeetingForSms(meeting);
    setShowSmsDialog(true);
    setPhoneNumber("");
  }, []);

  const handleSendEmail = useMemo(() => (meeting: Meeting) => {
    console.log('📧 [Email Debug] Email button clicked:', {
      meetingId: meeting.id,
      title: meeting.title,
      hasAnalysis: meeting.status === 'completed',
      analysisStatus: meeting.status,
      timestamp: new Date().toISOString()
    });
    setSelectedMeetingForEmail(meeting);
    setShowEmailDialog(true);
    setEmailAddress("");
  }, []);

  const handleSendToCroBot = useMemo(() => async (meeting: Meeting) => {
    try {
      console.log('🤖 [CRO Bot] Sending transcript to webhook:', {
        meetingId: meeting.id,
        title: meeting.title,
        timestamp: new Date().toISOString()
      });
      
      setIsSendingToCroBot(true);
      setSendingCroBotMeetingId(meeting.id);
      
      // Send to webhook
      const response = await fetch(`/api/cro-webhook/send/${meeting.id}`, {
        method: 'POST',
        credentials: 'include',
      });
      
      const result = await response.json();
      
      if (!response.ok) {
        throw new Error(result.error || 'Failed to send to CRO Bot');
      }
      
      // Show success with chat URL
      if (result.chatUrl) {
        toast({
          title: "✅ Sent to CRO Bot",
          description: (
            <div className="space-y-2">
              <p>Transcript sent successfully!</p>
              <a 
                href={result.chatUrl} 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-blue-600 hover:underline flex items-center"
              >
                Open Chat URL →
              </a>
            </div>
          ),
        });
        
        // Store the chat URL for display
        setCroBotChatUrls(prev => ({
          ...prev,
          [meeting.id]: result.chatUrl
        }));
      } else {
        toast({
          title: "✅ Sent to CRO Bot",
          description: "Transcript sent successfully!",
        });
      }
      
    } catch (error) {
      console.error('[CRO Bot] Error:', error);
      toast({
        title: "❌ Failed to send to CRO Bot",
        description: error instanceof Error ? error.message : 'Failed to send transcript',
        variant: "destructive"
      });
    } finally {
      setIsSendingToCroBot(false);
      setSendingCroBotMeetingId(null);
    }
  }, [toast]);

  const handleUpdateGhl = useMemo(() => async (meeting: Meeting) => {
    try {
      console.log('GHL Manual Trigger');
      console.log('🔗 [GHL Update] Button clicked:', {
        meetingId: meeting.id,
        title: meeting.title,
        hasAnalysis: meeting.status === 'completed',
        timestamp: new Date().toISOString()
      });

      // Check if meeting has analysis
      if (meeting.status !== 'completed') {
        toast({
          title: "No Analysis Available",
          description: "Please run an analysis for this meeting first",
          variant: "destructive"
        });
        return;
      }

      // Extract client name from title for user feedback
      let clientName = 'client';
      const titleParts = meeting.title.split(' - ');
      if (titleParts.length > 1) {
        clientName = titleParts[titleParts.length - 1].trim();
      } else if (meeting.title.toLowerCase().includes('with ')) {
        const withIndex = meeting.title.toLowerCase().indexOf('with ');
        clientName = meeting.title.substring(withIndex + 5).trim();
      }

      toast({
        title: "Updating GHL Contact",
        description: `Syncing analysis link for ${clientName}...`,
      });

      const response = await fetch(`/api/share-analysis/meetings/${meeting.id}/update-ghl`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          mode: 'typeform',
          expiresInDays: 30
        }),
      });

      const result = await response.json();
      console.log('📥 [GHL Update] Response:', result);

      if (result.success) {
        toast({
          title: "GHL Contact Updated",
          description: result.message || `Successfully updated ${result.contactName}'s GHL record`,
        });
      } else {
        toast({
          title: "Update Failed",
          description: result.message || "Failed to update GHL contact",
          variant: "destructive"
        });
      }
    } catch (error) {
      console.error('Failed to update GHL:', error);
      toast({
        title: "Update Failed",
        description: "Failed to update GHL contacts. Please try again.",
        variant: "destructive"
      });
    }
  }, [toast]);

  const handleSendSmsSubmit = async () => {
    if (!selectedMeetingForSms || !phoneNumber) {
      toast({
        title: "Missing Information",
        description: "Please enter a phone number",
        variant: "destructive"
      });
      return;
    }

    console.log('🚀 [SMS Debug] Starting SMS send process:', {
      meetingId: selectedMeetingForSms.id,
      title: selectedMeetingForSms.title,
      phoneNumber,
      hasAnalysis: selectedMeetingForSms.status === 'completed',
      analysisStatus: selectedMeetingForSms.status,
      timestamp: new Date().toISOString()
    });

    setSendingSms(true);
    try {
      // First, create the typeform share link
      console.log('📝 [SMS Debug] Step 1: Creating typeform share link...');
      const shareResponse = await apiRequest(
        `/api/share-analysis/meetings/${selectedMeetingForSms.id}/share`,
        {
          method: 'POST',
          data: { mode: 'typeform', expiresInDays: 30 },
        }
      );

      console.log('✅ [SMS Debug] Share link created:', {
        success: !!shareResponse.shareUrl,
        shareUrl: shareResponse.shareUrl,
        token: shareResponse.token,
        hasAnalysisData: !!shareResponse.analysisData,
        fieldsCount: shareResponse.analysisData ? Object.keys(shareResponse.analysisData).length : 0
      });

      if (!shareResponse.shareUrl) {
        throw new Error('Failed to create share link');
      }

      // Then send the SMS
      console.log('📱 [SMS Debug] Step 2: Sending SMS...');
      const smsResponse = await apiRequest(
        `/api/share-analysis/meetings/${selectedMeetingForSms.id}/share-sms`,
        {
          method: 'POST',
          data: { phoneNumber, mode: 'typeform', expiresInDays: 30 },
        }
      );

      console.log('📨 [SMS Debug] SMS send response:', {
        success: smsResponse.success,
        messageId: smsResponse.messageId,
        to: smsResponse.to,
        message: smsResponse.message,
        timestamp: new Date().toISOString()
      });

      if (smsResponse.success) {
        console.log('✅ [SMS Debug] SMS successfully sent to', phoneNumber);
        toast({
          title: "SMS Sent Successfully",
          description: `Analysis link sent to ${phoneNumber}`,
        });
        setShowSmsDialog(false);
        setPhoneNumber("");
      } else {
        throw new Error(smsResponse.message || 'Failed to send SMS');
      }
    } catch (error) {
      console.error('❌ [SMS Debug] Error in SMS send process:', error);
      console.error('[SMS Debug] Error details:', {
        message: error instanceof Error ? error.message : 'Unknown error',
        error,
        timestamp: new Date().toISOString()
      });
      toast({
        title: "Failed to Send SMS",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive"
      });
    } finally {
      setSendingSms(false);
      console.log('[SMS Debug] SMS send process complete');
    }
  };

  const handleSendEmailSubmit = async () => {
    if (!selectedMeetingForEmail || !emailAddress) {
      toast({
        title: "Missing Information",
        description: "Please enter an email address",
        variant: "destructive"
      });
      return;
    }

    console.log('🚀 [Email Debug] Starting email send process:', {
      meetingId: selectedMeetingForEmail.id,
      title: selectedMeetingForEmail.title,
      emailAddress,
      hasAnalysis: selectedMeetingForEmail.status === 'completed',
      analysisStatus: selectedMeetingForEmail.status,
      timestamp: new Date().toISOString()
    });

    setSendingEmail(true);
    try {
      // First, create the typeform share link
      console.log('📝 [Email Debug] Step 1: Creating typeform share link...');
      const shareResponse = await apiRequest(
        `/api/share-analysis/meetings/${selectedMeetingForEmail.id}/share`,
        {
          method: 'POST',
          data: { mode: 'typeform', expiresInDays: 30 },
        }
      );

      console.log('✅ [Email Debug] Share link created:', {
        success: !!shareResponse.shareUrl,
        shareUrl: shareResponse.shareUrl,
        token: shareResponse.token,
        hasAnalysisData: !!shareResponse.analysisData,
        fieldsCount: shareResponse.analysisData ? Object.keys(shareResponse.analysisData).length : 0
      });

      if (!shareResponse.shareUrl) {
        throw new Error('Failed to create share link');
      }

      // Then send the email
      console.log('📧 [Email Debug] Step 2: Sending email...');
      const emailResponse = await apiRequest(
        `/api/share-analysis/meetings/${selectedMeetingForEmail.id}/share-email`,
        {
          method: 'POST',
          data: { emailAddress, mode: 'typeform', expiresInDays: 30 },
        }
      );

      console.log('📨 [Email Debug] Email send response:', {
        success: emailResponse.success,
        to: emailResponse.to,
        message: emailResponse.message,
        timestamp: new Date().toISOString()
      });

      if (emailResponse.success) {
        console.log('✅ [Email Debug] Email successfully sent to', emailAddress);
        toast({
          title: "Email Sent Successfully",
          description: `Analysis link sent to ${emailAddress}`,
        });
        setShowEmailDialog(false);
        setEmailAddress("");
      } else {
        throw new Error(emailResponse.message || 'Failed to send email');
      }
    } catch (error) {
      console.error('❌ [Email Debug] Error in email send process:', error);
      console.error('[Email Debug] Error details:', {
        message: error instanceof Error ? error.message : 'Unknown error',
        error,
        timestamp: new Date().toISOString()
      });
      toast({
        title: "Failed to Send Email",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive"
      });
    } finally {
      setSendingEmail(false);
      console.log('[Email Debug] Email send process complete');
    }
  };

  // Data to pass to virtualized rows
  const itemData: MeetingRowData = useMemo(() => ({
    meetings: filteredMeetings,
    batchData,
    onViewAnalysis: handleViewAnalysis,
    onViewDetails: handleViewDetails,
    onViewInteractive: handleViewInteractive,
    onSendSms: handleSendSms,
    onSendEmail: handleSendEmail,
    onUpdateGhl: handleUpdateGhl,
    onSendToCroBot: handleSendToCroBot,
    analyzingMeetingId,
    meetingAnalysisStatus,
    showInteractiveButton: buttonConfig?.showButton ?? true, // Default to true if not configured
    showAnalysisButton: analysisButtonConfig?.showButton ?? true, // Default to true if not configured
    sendingCroBotMeetingId,
  }), [filteredMeetings, batchData, handleViewAnalysis, handleViewDetails, handleViewInteractive, handleSendSms, handleSendEmail, handleUpdateGhl, handleSendToCroBot, analyzingMeetingId, meetingAnalysisStatus, buttonConfig, analysisButtonConfig, sendingCroBotMeetingId]);

  return (
    <Card className="transition-opacity duration-200">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span>Meetings ({filteredMeetings.length})</span>
          {batchLinksLoading && (
            <div className="text-sm text-gray-500">Loading contact links...</div>
          )}
        </CardTitle>
        
        {/* Filters */}
        <div className="flex flex-col space-y-3 sm:flex-row sm:space-y-0 sm:space-x-3">
          <div className="flex-1">
            <div className="relative">
              {isSearching ? (
                <div className="absolute left-3 top-1/2 transform -translate-y-1/2">
                  <div className="h-4 w-4 border-2 border-gray-300 border-t-primary rounded-full animate-spin"></div>
                </div>
              ) : (
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              )}
              <Input
                placeholder="Search meetings..."
                value={localSearchTerm}
                onChange={(e) => setLocalSearchTerm(e.target.value)}
                className={`pl-10 ${isSearching ? 'opacity-70' : ''}`}
              />
            </div>
          </div>
          
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger className="w-full sm:w-36">
              <SelectValue placeholder="All Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="analyzing">Analyzing</SelectItem>
              <SelectItem value="failed">Failed</SelectItem>
            </SelectContent>
          </Select>

          <Select value={meetingTypeFilter} onValueChange={setMeetingTypeFilter}>
            <SelectTrigger className="w-full sm:w-52">
              <Video className="h-4 w-4 mr-2" />
              <SelectValue placeholder="All Types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">
                <div className="flex items-center">
                  <Check className="h-4 w-4 mr-2 text-green-600" />
                  All Types
                </div>
              </SelectItem>
              <SelectItem value="tradieva">
                <div className="flex items-center">
                  <Tag className="h-4 w-4 mr-2 text-blue-600" />
                  TradieVA Sessions
                </div>
              </SelectItem>
              <SelectItem value="strategy">
                <div className="flex items-center">
                  <Building2 className="h-4 w-4 mr-2 text-purple-600" />
                  Strategy Sessions
                </div>
              </SelectItem>
              <SelectItem value="discovery">
                <div className="flex items-center">
                  <Search className="h-4 w-4 mr-2 text-green-600" />
                  Discovery Calls
                </div>
              </SelectItem>
              <SelectItem value="follow-up">
                <div className="flex items-center">
                  <Phone className="h-4 w-4 mr-2 text-orange-600" />
                  Follow-up Calls
                </div>
              </SelectItem>
              <SelectItem value="kickoff">
                <div className="flex items-center">
                  <Video className="h-4 w-4 mr-2 text-red-600" />
                  Kickoff Meetings
                </div>
              </SelectItem>
              <SelectItem value="other">
                <div className="flex items-center">
                  <Filter className="h-4 w-4 mr-2 text-gray-600" />
                  Other Types
                </div>
              </SelectItem>
            </SelectContent>
          </Select>

          <Select value={userFilter} onValueChange={setUserFilter}>
            <SelectTrigger className="w-full sm:w-52">
              <User className="h-4 w-4 mr-2" />
              <SelectValue placeholder="All Users" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">
                <div className="flex items-center">
                  <Check className="h-4 w-4 mr-2 text-green-600" />
                  All Users
                </div>
              </SelectItem>
              {zoomAccountsData?.accounts?.map((account) => (
                <SelectItem key={account.zoom_user_id} value={account.zoom_user_id}>
                  <div className="flex items-center">
                    <User className="h-4 w-4 mr-2 text-blue-600" />
                    <div className="flex flex-col">
                      <span className="font-medium">
                        {account.displayName || `${account.first_name || ''} ${account.last_name || ''}`.trim() || 'Unknown User'}
                      </span>
                      <span className="text-xs text-gray-500">{account.email}</span>
                    </div>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={analysisTasksFilter} onValueChange={setAnalysisTasksFilter}>
            <SelectTrigger className="w-full sm:w-52">
              <CheckSquare className="h-4 w-4 mr-2" />
              <SelectValue placeholder="All Meetings" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">
                <div className="flex items-center">
                  <Check className="h-4 w-4 mr-2 text-green-600" />
                  All Meetings
                </div>
              </SelectItem>
              <SelectItem value="with-tasks">
                <div className="flex items-center">
                  <CheckSquare className="h-4 w-4 mr-2 text-orange-600" />
                  With Analysis Tasks
                </div>
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {/* Virtual List Container */}
        <div className={`border-t transition-opacity duration-200 ${isSearching ? 'opacity-70' : 'opacity-100'}`}>
          {filteredMeetings.length === 0 ? (
            <div className="flex items-center justify-center h-32 text-gray-500">
              <div className="text-center">
                <Users className="w-8 h-8 mx-auto mb-2 text-gray-400" />
                <p>No meetings found</p>
                <p className="text-sm text-gray-400">Try adjusting your search or filters</p>
              </div>
            </div>
          ) : (
            <List
              height={Math.min(MAX_LIST_HEIGHT, filteredMeetings.length * ROW_HEIGHT)}
              width="100%"
              itemCount={filteredMeetings.length}
              itemSize={ROW_HEIGHT}
              itemData={itemData}
              overscanCount={3}
            >
              {MeetingRow}
            </List>
          )}
        </div>
      </CardContent>

      {/* Pagination Controls */}
      {onPageChange && totalPages > 1 && (
        <div className="border-t p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-500">Items per page:</span>
                <Select 
                  value={pageSize.toString()} 
                  onValueChange={(value) => onPageSizeChange?.(Number(value))}
                >
                  <SelectTrigger className="w-[100px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="20">20</SelectItem>
                    <SelectItem value="50">50</SelectItem>
                    <SelectItem value="100">100</SelectItem>
                    <SelectItem value="200">200</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="text-sm text-gray-500">
                Showing {Math.min((currentPage - 1) * pageSize + 1, totalCount)} - {Math.min(currentPage * pageSize, totalCount)} of {totalCount} meetings
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onPageChange(currentPage - 1)}
                disabled={currentPage === 1}
                data-testid="button-prev-page"
              >
                Previous
              </Button>
              <div className="flex items-center gap-1">
                {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                  let pageNum;
                  if (totalPages <= 5) {
                    pageNum = i + 1;
                  } else if (currentPage <= 3) {
                    pageNum = i + 1;
                  } else if (currentPage >= totalPages - 2) {
                    pageNum = totalPages - 4 + i;
                  } else {
                    pageNum = currentPage - 2 + i;
                  }
                  return (
                    <Button
                      key={pageNum}
                      variant={pageNum === currentPage ? "default" : "outline"}
                      size="sm"
                      onClick={() => onPageChange(pageNum)}
                      className="min-w-[40px]"
                      data-testid={`button-page-${pageNum}`}
                    >
                      {pageNum}
                    </Button>
                  );
                })}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onPageChange(currentPage + 1)}
                disabled={currentPage === totalPages}
                data-testid="button-next-page"
              >
                Next
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Analysis Options Modal - Shows when clicking Analyze on meeting with existing analysis */}
      {selectedMeeting && showAnalysisModal && (
        <AnalysisOptionsModal
          isOpen={showAnalysisModal}
          meetingTitle={selectedMeeting.title || 'No title'}
          onClose={() => {
            setShowAnalysisModal(false);
            setSelectedMeeting(null);
          }}
          onViewAnalysis={handleViewExistingAnalysis}
          onClearAndReanalyze={handleClearAndReanalyze}
        />
      )}

      {/* Meeting Details & Transcript Modal */}
      <MeetingDetailsTranscriptModal
        meeting={selectedMeetingForDetails}
        isOpen={showDetailsModal}
        onClose={() => {
          setShowDetailsModal(false);
          setSelectedMeetingForDetails(null);
        }}
      />

      {/* Analysis Version Modal */}
      {versionModalData && (
        <AnalysisVersionModal
          isOpen={showVersionModal}
          onClose={() => {
            setShowVersionModal(false);
            setVersionModalData(null);
          }}
          onContinue={async (versionId) => {
            setShowVersionModal(false);
            const meeting = versionModalData.meeting;
            setVersionModalData(null);
            
            toast({
              title: "Loading Version",
              description: "Opening the selected version...",
            });
            
            await createInteractiveAnalysis(meeting, versionId);
          }}
          onStartFresh={async () => {
            setShowVersionModal(false);
            const meeting = versionModalData.meeting;
            setVersionModalData(null);
            
            toast({
              title: "Creating New Version",
              description: "Starting a fresh analysis...",
            });
            
            await createInteractiveAnalysis(meeting);
          }}
          onCompare={(versionId1, versionId2) => {
            setShowVersionModal(false);
            const meeting = versionModalData.meeting;
            const versions = versionModalData.versions;
            setVersionModalData(null);
            
            // Open comparison view (could be a new modal or route)
            toast({
              title: "Compare Feature Coming Soon",
              description: `Comparing versions ${versionId1} and ${versionId2} will be available soon.`,
            });
          }}
          versions={versionModalData.versions}
          currentVersion={versionModalData.currentVersion}
          currentCompletion={versionModalData.currentCompletion}
        />
      )}

      {/* Email Send Dialog */}
      <Dialog open={showEmailDialog} onOpenChange={setShowEmailDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Mail className="w-5 h-5 text-blue-600" />
              Send Analysis via Email
            </DialogTitle>
            <DialogDescription>
              {selectedMeetingForEmail && (
                <>
                  <div className="text-sm font-medium mt-2">
                    {selectedMeetingForEmail.title}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {new Date(selectedMeetingForEmail.startTime).toLocaleDateString()}
                  </div>
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="email">Email Address</Label>
              <Input
                id="email"
                type="email"
                placeholder="name@example.com"
                value={emailAddress}
                onChange={(e) => setEmailAddress(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !sendingEmail && emailAddress) {
                    handleSendEmailSubmit();
                  }
                }}
                disabled={sendingEmail}
              />
            </div>
            <div className="text-xs text-muted-foreground">
              The recipient will receive an email with a link to view and complete the analysis.
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowEmailDialog(false)}
              disabled={sendingEmail}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleSendEmailSubmit}
              disabled={sendingEmail || !emailAddress}
              className="bg-blue-600 hover:bg-blue-700"
            >
              {sendingEmail ? (
                <>
                  <Mail className="w-4 h-4 mr-2 animate-pulse" />
                  Sending...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 mr-2" />
                  Send Email
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Interactive Analysis Options Modal */}
      <Dialog open={showInteractiveModal} onOpenChange={setShowInteractiveModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Brain className="w-5 h-5 text-purple-600" />
              Interactive Analysis Options
            </DialogTitle>
            <DialogDescription>
              {selectedMeetingForInteractive && (
                <>
                  <div className="text-sm font-medium mt-2">
                    {selectedMeetingForInteractive.title}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {new Date(selectedMeetingForInteractive.startTime).toLocaleDateString()}
                  </div>
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          
          {checkingAnalysis ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
              <span className="ml-3 text-sm text-gray-600">Checking existing analysis...</span>
            </div>
          ) : (
            <div className="grid gap-3 py-4">
              {!hasExistingAnalysis ? (
                <Button
                  onClick={() => handleAnalyzeAction()}
                  className="bg-green-600 hover:bg-green-700 text-white justify-start h-auto p-4"
                  data-testid="button-analyze"
                >
                  <div className="flex flex-col items-start">
                    <div className="flex items-center gap-2 font-medium">
                      <Brain className="w-4 h-4" />
                      Analyze
                    </div>
                    <div className="text-xs opacity-90 mt-1">
                      Create new analysis with AI-powered insights
                    </div>
                  </div>
                </Button>
              ) : (
                <>
                  <Button
                    onClick={() => handleReAnalyzeAction()}
                    className="bg-blue-600 hover:bg-blue-700 text-white justify-start h-auto p-4"
                    data-testid="button-reanalyze"
                  >
                    <div className="flex flex-col items-start">
                      <div className="flex items-center gap-2 font-medium">
                        <Brain className="w-4 h-4" />
                        Re-analyze
                      </div>
                      <div className="text-xs opacity-90 mt-1">
                        Update existing analysis with fresh AI insights
                      </div>
                    </div>
                  </Button>
                  <Button
                    onClick={() => handleClearAction()}
                    variant="outline"
                    className="border-red-200 text-red-700 hover:bg-red-50 justify-start h-auto p-4"
                    data-testid="button-clear"
                  >
                    <div className="flex flex-col items-start">
                      <div className="flex items-center gap-2 font-medium">
                        <Badge className="w-4 h-4" />
                        Clear
                      </div>
                      <div className="text-xs opacity-90 mt-1">
                        Remove existing analysis data and start fresh
                      </div>
                    </div>
                  </Button>
                </>
              )}
            </div>
          )}
          
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowInteractiveModal(false)}
              disabled={checkingAnalysis}
            >
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Analysis Options Modal */}
      <Dialog open={showAnalysisModal} onOpenChange={setShowAnalysisModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Brain className="w-5 h-5 text-purple-600" />
              Analysis Already Exists
            </DialogTitle>
            <DialogDescription>
              This meeting has already been analyzed. What would you like to do?
              {selectedMeeting && (
                <div className="mt-2 p-2 bg-gray-50 rounded text-sm">
                  <strong>Meeting:</strong> {selectedMeeting.title}
                </div>
              )}
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4 space-y-3">
            <Button
              onClick={handleViewExistingAnalysis}
              className="w-full bg-purple-600 hover:bg-purple-700 text-white justify-start h-auto p-4"
              data-testid="button-view-analysis"
            >
              <div className="flex flex-col items-start w-full">
                <div className="flex items-center gap-2 font-medium">
                  <Eye className="w-4 h-4" />
                  View Analysis
                </div>
                <div className="text-xs opacity-90 mt-1">
                  Open the existing analysis results
                </div>
              </div>
            </Button>
            
            <Button
              onClick={handleClearAndReanalyze}
              variant="outline"
              className="w-full border-orange-200 text-orange-700 hover:bg-orange-50 justify-start h-auto p-4"
              data-testid="button-clear-reanalyze"
            >
              <div className="flex flex-col items-start w-full">
                <div className="flex items-center gap-2 font-medium">
                  <RefreshCw className="w-4 h-4" />
                  Clear & Re-analyze
                </div>
                <div className="text-xs opacity-90 mt-1">
                  Delete existing analysis and create a fresh one
                </div>
              </div>
            </Button>
          </div>
          
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowAnalysisModal(false)}
            >
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* YouTube Video Modal */}
      <Dialog open={showVideoModal} onOpenChange={setShowVideoModal}>
        <DialogContent className="sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Video className="w-5 h-5 text-blue-600" />
              Watch This Brief Introduction
            </DialogTitle>
            <DialogDescription>
              {selectedMeetingForVideo && (
                <div className="text-sm font-medium mt-2">
                  {selectedMeetingForVideo.title}
                </div>
              )}
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4 space-y-4">
            {/* Analysis Status Indicator */}
            {analysisInProgress && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 flex items-center gap-3">
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-blue-600 border-t-transparent"></div>
                <div className="flex-1">
                  <p className="text-sm font-medium text-blue-900">Analysis Running</p>
                  <p className="text-xs text-blue-700">Your analysis is processing in the background while you watch</p>
                </div>
              </div>
            )}
            {analysisCompleted && (
              <div className="bg-green-50 border border-green-200 rounded-lg p-3 flex items-center gap-3">
                <CheckCircle className="h-4 w-4 text-green-600" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-green-900">Analysis Complete!</p>
                  <p className="text-xs text-green-700">Click "Continue to Analysis" to view your form</p>
                </div>
              </div>
            )}
            
            {/* YouTube Embed */}
            <div className="relative" style={{ paddingBottom: '56.25%' }}>
              <iframe
                className="absolute top-0 left-0 w-full h-full rounded-lg"
                src="https://www.youtube.com/embed/hyUye8mKGps?autoplay=1"
                title="Interactive Analysis Introduction"
                frameBorder="0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
          
          <DialogFooter className="flex justify-between">
            <p className="text-xs text-gray-500 mr-auto">
              {analysisInProgress ? "Analysis processing while you watch..." : "This video explains how the interactive analysis works"}
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setShowVideoModal(false);
                  setSelectedMeetingForVideo(null);
                  setSelectedMeetingForInteractive(null);
                  setSelectedAction(null);
                  setAnalysisInProgress(false);
                  setAnalysisCompleted(false);
                }}
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleVideoContinue}
                className="bg-blue-600 hover:bg-blue-700"
                disabled={false}
              >
                {analysisCompleted ? "View Analysis" : analysisInProgress ? "Wait for Analysis" : "Continue to Analysis"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* SMS Send Dialog */}
      <Dialog open={showSmsDialog} onOpenChange={setShowSmsDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MessageSquare className="w-5 h-5" />
              Send Analysis via SMS
            </DialogTitle>
            <DialogDescription>
              Send the interactive analysis link to a phone number via SMS.
              {selectedMeetingForSms && (
                <div className="mt-2 p-2 bg-gray-50 rounded text-sm">
                  <strong>Meeting:</strong> {selectedMeetingForSms.title}
                </div>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="phone">
                Phone Number
              </Label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                <Input
                  id="phone"
                  type="tel"
                  placeholder="+1234567890"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className="pl-10"
                  disabled={sendingSms}
                />
              </div>
              <p className="text-xs text-gray-500">
                Include country code (e.g., +1 for US, +61 for Australia)
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowSmsDialog(false)}
              disabled={sendingSms}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleSendSmsSubmit}
              disabled={sendingSms || !phoneNumber}
              className="bg-green-600 hover:bg-green-700"
            >
              {sendingSms ? (
                <>
                  <MessageSquare className="w-4 h-4 mr-2 animate-pulse" />
                  Sending...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 mr-2" />
                  Send SMS
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}